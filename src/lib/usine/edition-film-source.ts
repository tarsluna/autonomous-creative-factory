import { OsErreur } from "@/lib/os/http";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Parser } from "htmlparser2";
import { getObject, putObject } from "@/lib/storage";
import { envSobre, lancer, programme } from "./commandes";
import type { CompositionFilm, PlanFilm } from "./edition-film";
import { logoDe, rendreScene } from "./moteurs/motion";
import type { Montage } from "./moteurs/habillage";
import type { GenreScene } from "./moteurs/scenes";
import type { Concept } from "./types";
import type { Groupe } from "./moteurs/voix";

/** Lecture sans navigateur du minutage déclaratif. Les chemins et scripts du film ne sont
 * jamais interprétés. Un calage dynamique reste dans la source, pas de durée inventée. */
export function pistesHyperframes(html: string) {
  const pistes: { id: string; piste: number; genre: string; debut:number; fin:number; depart:number; vitesse:number; volume:number }[] = [];
  const lecteur = new Parser({
    onopentag(balise, a) {
      if (pistes.length >= 500 || !("data-start" in a) || a["data-hidden"] === "true") return;
      const debut = Number(a["data-start"]), duree = Number(a["data-duration"]);
      if (!(debut >= 0 && duree > 0 && debut + duree <= 1200)) return;
      const nom = a.id || a["data-composition-id"];
      const id = /^[a-z0-9_-]{1,60}$/i.test(nom ?? "") ? nom : "clip-" + (pistes.length+1);
      const genre = ["video","audio"].includes(balise) ? balise : a["data-track-kind"] === "captions" ? "titres" : "scene";
      const lire = (k: string, defaut:number) => Number.isFinite(Number(a[k])) ? Number(a[k]) : defaut;
      pistes.push({ id, genre, piste:lire("data-track-index",0), debut, fin:debut+duree, depart:lire("data-media-start",0),
        vitesse:Math.max(.1,Math.min(10,lire("data-playback-rate",1))), volume:"muted" in a ? 0 : lire("data-volume",1) });
    },
  });
  lecteur.end(html);
  return pistes.sort((a,b) => a.debut-b.debut);
}

type Habillage = { groupes?: Groupe[]; fin?: number; appel?: string };
export type SourceFilm = { fichiers: string[] } & (
  | { type: "mp4"; hyperframes?: string; pistes?: ReturnType<typeof pistesHyperframes> }
  | { type: "motion"; genre: GenreScene; logo: boolean; duree: number; carte?: number }
  | { type: "recette"; duree: number; carte: number; logo: boolean; habillage?: GenreScene; plus?: Habillage;
      coupes: number[]; prises?: { debut: number; fin: number; depart?: number }[]; decalage?: number; bascule?: number | null }
);

export const cleFilm = (id: string, nom: string) => `equipe/usine/${id}/sources/${nom}`;
export async function archiverSource(id: string, source: SourceFilm) {
  await putObject(cleFilm(id, "source.json"), Buffer.from(JSON.stringify(source)), "application/json");
}

export async function archiverRecette(id: string, m: Montage, habillage: GenreScene | undefined, plus: unknown, logo: boolean,
  assembler: (m: Montage) => Promise<Buffer>) {
  const fichiers: string[] = [];
  const ranger = async (nom: string, contenu: Buffer, mime = "video/mp4") => {
    await putObject(cleFilm(id, nom), contenu, mime);
    fichiers.push(nom);
  };
  const mp4 = await assembler({ ...m, sansHabillage: f => ranger("nu.mp4", f) });
  for (const [i,v] of m.films.entries()) await ranger(`film-${i}.mp4`, v);
  const prises = m.plans ?? [];
  for (const [i,p] of prises.entries()) await ranger(`plan-${i}.mp4`, p.octets);
  for (const nom of ["voix","chanson","musique"] as const) {
    const son = m[nom];
    if (son) await ranger(nom + ".mp3", son, "audio/mpeg");
  }
  await archiverSource(id, {type:"recette", fichiers, duree:m.duree, carte:m.carte, habillage, plus:plus as Habillage,
    logo, coupes:prises.map(p => p.debut), prises:prises.map(({ debut, fin, depart }) => ({ debut, fin, depart })),
    decalage:m.decalage, bascule:m.bascule });
  return mp4;
}

/** Affecte exclusivement un chemin énuméré sur le serveur et déjà présent dans la scène. */
function remplacer(objet: unknown, chemin: string, valeur: string) {
  const cles = chemin.split(".");
  let cible = objet as Record<string, unknown>;
  for (const cle of cles) {
    if (!cible || !Object.hasOwn(cible, cle) || !/^[a-z0-9_]+$/.test(cle) || ["__proto__", "constructor", "prototype"].includes(cle))
      throw new OsErreur(422, "Élément introuvable dans la composition.");
    if (typeof cible[cle] === "string") { cible[cle] = valeur; return; }
    cible = cible[cle] as Record<string, unknown>;
  }
}

async function incruster(original: Buffer, couche: Buffer, p: PlanFilm) {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "usine-habillage-"));
  try {
    await Promise.all([writeFile(path.join(cwd,"nu.mp4"), original), writeFile(path.join(cwd,"couche.mov"), couche)]);
    const r = await lancer(programme("ffmpeg") ?? "ffmpeg", ["-v","error","-nostdin","-ss",String(p.depart),"-i","nu.mp4","-i","couche.mov",
      "-filter_complex",`[0:v]setpts=PTS/${p.vitesse},fps=25,tpad=stop_mode=clone:stop=3[f];[f][1:v]overlay=shortest=1:format=auto,format=yuv420p[v]`,
      "-map","[v]","-an","-c:v","libx264","-crf","15","plan.mp4"], {cwd, ms:120_000, env:envSobre()});
    if (r.code) throw new OsErreur(422, "Le sous-titre n’a pas pu être placé.");
    return await readFile(path.join(cwd,"plan.mp4"));
  } finally { await rm(cwd, {force:true, recursive:true}); }
}

/** Le conducteur typographique est calé sur les longueurs du premier texte.
 * Même après remplacement d'une phrase, aucune autre phrase ne se décale. */
export function debutsTypo(c: Concept, duree: number) {
  const mots = c.textes.phrases;
  const phrases = Array.isArray(mots) ? mots : [mots];
  const poids = phrases.map(s => 1 + .14 * String(s).split(/\s+/).length);
  const total = poids.reduce((a,b) => a+b, 0) || 1;
  let cumul = 0;
  return poids.map(p => {
    const debut = (duree-3) * cumul / total;
    cumul += p;
    return debut;
  });
}

export async function rendrePlan(c: CompositionFilm, p: PlanFilm) {
  const s = c.source;
  if (s.type === "mp4") throw new OsErreur(422, "Il ne reste que le film. Ajoute une légende ou sélectionne un autre plan.");
  const concept = structuredClone(c.concept);
  const plus = s.type === "recette" ? structuredClone(s.plus) : undefined;
  for (const [k,v] of Object.entries({...p.sortant?.champs,...p.champs})) {
    if (k === "appel" && plus?.appel) plus.appel = v;
    if (k.startsWith("groupes.")) remplacer(plus, k, v);
    else remplacer(concept.textes, k, v);
  }
  if (p.accent) concept.accent = p.accent;
  const genre = s.type === "motion" ? s.genre : p.rendu === "carte" ? "carton" : s.habillage;
  if (!genre) throw new OsErreur(422, "La scène d’origine n’est plus disponible.");
  const lire = (nom: string) => getObject(cleFilm(c.id, nom));
  const fond = s.fichiers.includes("fond.jpg") ? "data:image/jpeg;base64," + (await lire("fond.jpg")).toString("base64") : null;
  const calques = genre === "typo" ? {debuts:debutsTypo(c.concept,s.duree)} : plus;
  const duree = s.type === "recette" && p.rendu === "carte" ? s.carte : s.duree;
  const couche = await rendreScene({ genre, concept, format:c.format, marque:c.marque, ref:c.contexte_ref, logo:s.logo ? await logoDe(c.contexte_ref) : null, duree, fond, plus:calques },
    { debut:p.depart, longueur:p.fin-p.debut, vitesse:p.vitesse, transparent:p.rendu === "habillage" });
  return p.rendu === "habillage" ? incruster(await lire("nu.mp4"), couche, p) : couche;
}
