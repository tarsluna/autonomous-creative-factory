import sharp from "sharp";
import { sql } from "@/lib/db/pg";
import { chargerContexte, type Contexte } from "../contexte";
import { cleMoteur } from "../cles";
import { priseEleven, timbre } from "../moteurs/eleven";
import * as vidlab from "../moteurs/vidlab";
import { composer } from "../moteurs/musique";
import { extraireSon } from "../moteurs/habillage";
import { caler as calerMots, dire as direVoix, repartirMots } from "../moteurs/voix";
import type { Reference } from "../moteurs/commun";
import { reduire, referencesScene } from "./references";
import { caler, regarder } from "./regard";
import { localUser } from "@local/session";
import { ecouterLocal, planche, poserMots, sonde } from "./ecoute";
import { mettreEnScene } from "./ecriture";
import { prendre, ranger } from "./fichiers";
import { lire, modifier } from "./magasin";
import { monterFilm } from "./montage";
import { obj, oui, penser, skill, txt } from "./penser";
import { agrandir, coutPlan, dessiner, modePlan, tournerPlan } from "./plans";
import { decorDe, dureeFilm, suiteDe, visibles, type Drama, type Lieu, type Perso, type Scene, type Visuel, visuelVide } from "./types";

/**
 * L'atelier : il prend ce qui est « en file » dans les dramas et le fabrique. Une image attend ses personnages et son lieu ; un plan attend
 * son image. Chaque résultat est regardé par un contrôleur avant d'être montré comme bon. Une tâche Kie payée garde son identifiant : après un
 * redémarrage, elle se relit au lieu de se repayer.
 */
export type Cible = `perso:${string}` | `pied:${string}` | `lieu:${string}` | `image:${string}` | `plan:${string}`;
export const visuelDe = (d: Drama, c: Cible): Visuel | null => {
  const [genre, id] = c.split(":") as [string, string];
  if (genre === "perso") return d.persos.find((p) => p.id === id)?.visuel ?? null;
  if (genre === "pied") return d.persos.find((p) => p.id === id)?.pied ?? null;
  if (genre === "lieu") return d.lieux.find((l) => l.id === id)?.visuel ?? null;
  const s = d.scenes.find((x) => x.id === id);
  return (genre === "image" ? s?.image : genre === "plan" ? s?.plan : null) ?? null;
};
const CAPACITE = { image: () => Number(process.env.USINE_DRAMA_IMAGES ?? 4), plan: () => 5, montage: () => 1 };
const G = globalThis as unknown as { __atelier?: { actifs: Map<string, "image" | "plan" | "montage" | "musique">; tourne: boolean; encore: boolean } };
const A = (G.__atelier ??= { actifs: new Map(), tourne: false, encore: false });
const compter = (g: string) => [...A.actifs.values()].filter((x) => x === g).length;
const dire = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);
export const contexteDe = (l: { contexte_genre: string; contexte_ref: string }): Promise<Contexte> => chargerContexte(localUser, { genre: l.contexte_genre, ref: l.contexte_ref }, []);

/** Met en file. `seulement` : ce qui manque ou est périmé ; un visuel prêt et à jour n'est jamais refait sans qu'on le demande. */
export function demander(v: Visuel, refaire = false): boolean {
  if (v.statut === "file" || v.statut === "cours") return false;
  if (v.statut === "pret" && !v.perime && !refaire) return false;
  v.statut = "file"; v.erreur = null; v.tache = null; v.essais = 0;
  return true;
}
export function demanderImages(d: Drama): number {
  let n = 0;
  const scenes = visibles(d).filter((s) => s.plan.statut !== "pret" || s.plan.perime);
  const persos = new Set(scenes.flatMap((s) => s.persos)), lieux = new Set(scenes.map((s) => s.lieu));
  for (const p of d.persos) if (persos.has(p.id)) { if (demander(p.visuel)) n++; if (demander(p.pied)) n++; }
  for (const l of d.lieux) if (lieux.has(l.id) && demander(l.visuel)) n++;
  for (const s of scenes) if (demander(s.image)) n++;
  return n;
}
export const demanderPlans = (d: Drama): number => visibles(d).reduce((n, s) => n + (demander(s.plan) ? 1 : 0), 0);

/** Un seul processus produit. Un second serveur ouvert sur la même base (un essai, une copie) ne tourne pas deux fois les mêmes scènes : il paierait deux fois. */
let garde: Promise<boolean> | null = null;
const seul = (): Promise<boolean> => (garde ??= (async () => {
  const { Client } = await import("pg"), c = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await c.connect(); c.on("error", () => { garde = null; });
    if ((await c.query("SELECT pg_try_advisory_lock(487824) AS ok")).rows[0]?.ok) return true;
  } catch { /* base pas encore prête : on réessaiera */ }
  await c.end().catch(() => {}); setTimeout(() => { garde = null; }, 20_000).unref();
  return false;
})());
export function reveiller() { if (A.tourne) { A.encore = true; return; } A.tourne = true; void boucle().finally(() => { A.tourne = false; if (A.encore) { A.encore = false; reveiller(); } }); }
async function boucle() {
  if (!await seul()) return;
  const ls = await sql<{ id: string; doc: Drama }>(`SELECT id::text, doc FROM usine_dramas WHERE archive_le IS NULL AND doc::text ~ '"(statut|calage)": "(file|cours)"' ORDER BY maj_le`).catch(() => []);
  for (const { id, doc: d } of ls) {
    const lancer = (cle: string, genre: "image" | "plan" | "montage" | "musique", faire: () => Promise<void>) => {
      if (A.actifs.has(cle)) return;
      A.actifs.set(cle, genre);
      void faire().catch((e) => console.error("[drama]", cle, dire(e))).finally(() => { A.actifs.delete(cle); reveiller(); });
    };
    const pretA = (v: Visuel | undefined) => v?.statut === "pret";
    const aFaire = (v: Visuel) => v.statut === "file" || v.statut === "cours";
    for (const [cible, v, avant] of [...d.persos.flatMap((p) => [[`perso:${p.id}`, p.visuel, null], [`pied:${p.id}`, p.pied, p.visuel]] as const), ...d.lieux.map((l) => [`lieu:${l.id}`, l.visuel, null] as const)]) {
      if (!aFaire(v) || (avant && avant.statut !== "pret" && avant.statut !== "echec" && avant.statut !== "vide")) continue;
      if (avant && avant.statut !== "pret") { await modifier(id, (x) => { const y = visuelDe(x, cible as Cible); if (y) { y.statut = "echec"; y.erreur = "Le visage n’est pas sorti. Relance-le d’abord."; } }); continue; }
      if (compter("image") < CAPACITE.image()) lancer(`${id}/${cible}`, "image", () => faireImage(id, cible as Cible));
    }
    for (const s of d.scenes) {
      const decor = [...s.persos.flatMap((p) => { const q = d.persos.find((z) => z.id === p); return q ? [q.visuel, q.pied] : []; }), d.lieux.find((l) => l.id === s.lieu)?.visuel].filter((v): v is Visuel => Boolean(v));
      if (aFaire(s.image)) {
        const casse = decor.find((v) => v.statut === "echec" || v.statut === "vide");
        if (decor.every(pretA)) { if (compter("image") < CAPACITE.image()) lancer(`${id}/image:${s.id}`, "image", () => faireImage(id, `image:${s.id}`)); }
        else if (casse?.statut === "vide") await modifier(id, (x) => { for (const p of x.persos) if (s.persos.includes(p.id)) for (const v of [p.visuel, p.pied]) if (v.statut === "vide") v.statut = "file"; for (const l of x.lieux) if (s.lieu === l.id && l.visuel.statut === "vide") l.visuel.statut = "file"; }).then(() => { A.encore = true; });
        else if (casse) await modifier(id, (x) => { const v = visuelDe(x, `image:${s.id}`); if (v) { v.statut = "echec"; v.erreur = "Un personnage ou le décor n’est pas sorti. Relance-le d’abord."; } });
      }
      if (aFaire(s.plan)) {
        if (pretA(s.image)) { if (compter("plan") < CAPACITE.plan()) lancer(`${id}/plan:${s.id}`, "plan", () => fairePlan(id, s.id)); }
        else if (s.image.statut === "echec") await modifier(id, (x) => { const v = visuelDe(x, `plan:${s.id}`); if (v) { v.statut = "echec"; v.erreur = "L’image de la scène n’est pas sortie. Relance-la d’abord."; } });
      }
    }
    if (d.calage === "file" || d.calage === "cours") { lancer(`${id}/coupes`, "montage", () => faireCoupes(id)); continue; }
    const enFinition = d.scenes.filter((s) => s.hd && aFaire(s.hd));
    for (const s of enFinition) if (compter("plan") < CAPACITE.plan()) lancer(`${id}/hd:${s.id}`, "plan", () => faireFinition(id, s.id));
    if ((d.musique.statut === "file" || d.musique.statut === "cours")) lancer(`${id}/musique`, "musique", () => faireMusique(id));
    if ((d.rendu.statut === "file" || d.rendu.statut === "cours") && d.musique.statut !== "file" && d.musique.statut !== "cours" && !enFinition.length && compter("montage") < CAPACITE.montage()) lancer(`${id}/montage`, "montage", () => faireMontage(id));
  }
}

// ───────── Les images ─────────
const VISAGE = (p: Perso) => `Identity photo of ${p.nom.toUpperCase()}, ${p.age}, an ordinary person, not a model. ${p.apparence} Head and shoulders only, facing the camera, neutral expression, mouth closed, plain grey t-shirt. Plain off-white wall, daylight from one window. Unretouched phone photo: visible pores, uneven skin tone, natural lips.`;
const PIED = (p: Perso) => `Image 1 is ${p.nom.toUpperCase()}'s face and hair: keep exactly this person, unchanged. Full-body photo of ${p.nom.toUpperCase()} standing, arms relaxed, hands empty, front view, head to shoes in frame. Outfit: ${p.tenue}. Plain off-white wall, window daylight. Phone photo, true colors, real fabric creases.`;
const DECOR = (l: Lieu) => `Location photo, empty of people, shot on a phone at eye level. ${l.description} Lived-in, ordinary, mixed real light, slight clutter, no readable text, no brand.`;
const carre = reduire;
const AVIS = obj({ garder: oui("vrai si l'image ou le plan est diffusable"), defaut: txt("le défaut principal, en français, 12 mots au plus, ou vide"), correction: txt("la phrase à ajouter à la consigne pour le corriger, en anglais, ou vide") });
type Avis = { garder: boolean; defaut: string; correction: string };
async function controler(images: { nom: string; octets: Buffer }[], quoi: string): Promise<Avis | null> {
  return penser<Avis>({ systeme: await skill("drama/controle-images"), message: `${quoi}\n\nIgnore une main gauche prise pour une droite, un objet de fond déplacé, un cadrage un peu différent : ces écarts ne se voient pas à l'écran.`, schema: AVIS, images, modele: "fort", effort: "low", ms: 180_000 }).catch(() => null);
}

async function faireImage(id: string, cible: Cible): Promise<void> {
  const [genre, quoi] = cible.split(":") as ["perso" | "pied" | "lieu" | "image", string];
  const suivre = async (tache: string) => { await modifier(id, (d) => { const v = visuelDe(d, cible); if (v) v.tache = tache; }); };
  try {
    await modifier(id, (d) => { const v = visuelDe(d, cible); if (!v) throw new Error("Scène retirée."); v.statut = "cours"; v.essais++; });
    let l = await lire(id);
    const ctx = await contexteDe(l);
    if (genre === "image" && !visuelDe(l.doc, cible)!.consigne.trim()) { await mettreEnScene(id, ctx, [quoi]); l = await lire(id); }
    const d = l.doc, v = visuelDe(d, cible)!;
    const s = genre === "image" ? d.scenes.find((x) => x.id === quoi)! : null;
    const consigne = v.consigne.trim() || (genre === "perso" ? VISAGE(d.persos.find((p) => p.id === quoi)!) : genre === "pied" ? PIED(d.persos.find((p) => p.id === quoi)!) : DECOR(d.lieux.find((x) => x.id === quoi)!));
    const visage = genre === "pied" ? d.persos.find((p) => p.id === quoi)!.visuel.fichier : null;
    const references: Reference[] = s ? await referencesScene(id, d, s, l.contexte_ref) : visage ? [{ octets: await carre(await prendre(id, visage)), role: "this person's face and hair: keep exactly this person." }] : [];
    const r = await dessiner(d.reglages.images, { prompt: consigne, format: genre === "perso" ? "4:5" : genre === "pied" ? "9:16" : d.reglages.format, tache: v.tache, suivre, references });
    const jpeg = await sharp(r.octets).flatten({ background: "#ffffff" }).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer();
    const fichier = await ranger(id, `${genre}-${quoi}`, "jpg", jpeg);
    const avis = s ? await controler([{ nom: "image.jpg", octets: await carre(jpeg, 1200) }, ...references.slice(0, 4).map((x, i) => ({ nom: `reference-${i + 1}.jpg`, octets: x.octets }))],
      `# UNE IMAGE CLÉ À CONTRÔLER\nimage.jpg est l'image ; reference-*.jpg sont ses références, dans l'ordre : ${references.slice(0, 4).map((x) => x.role).join(" | ")}\n\n# LA SCÈNE\n${s.action}\n\n# LA CONSIGNE\n${consigne.slice(0, 3000)}`) : null;
    await modifier(id, (x) => {
      const y = visuelDe(x, cible); if (!y) return;
      if (y.fichier) y.avant.unshift({ fichier: y.fichier, consigne: y.consigne, duree: null });
      y.avant = y.avant.slice(0, 8); y.consigne = consigne; y.fichier = fichier; y.tache = null; y.cout = (y.cout ?? 0) + (r.cout ?? 0); x.depense += r.cout ?? 0; y.erreur = null; y.perime = false;
      y.avis = avis ? { garder: avis.garder, note: avis.defaut } : null;
      // Un défaut franc se corrige tout seul une fois quand l'image ne coûte rien ; sinon il se montre.
      if (avis && !avis.garder && avis.correction && y.essais < 2 && (r.cout ?? 0) === 0) { y.statut = "file"; y.consigne = `${consigne}\n\nCORRECTION: ${avis.correction}`; } else y.statut = "pret";
      // Un visage refait demande une tenue refaite ; un casting ou un lieu refait, les images qui le montrent.
      if (genre === "perso") { const p = x.persos.find((q) => q.id === quoi); if (p?.pied.statut === "pret") p.pied.perime = true; }
      if (genre !== "image") for (const z of x.scenes) if ((genre === "lieu" ? z.lieu === quoi : z.persos.includes(quoi)) && z.image.statut === "pret") z.image.perime = true;
      if (genre === "image") { const z = x.scenes.find((q) => q.id === quoi); if (z && z.plan.statut === "pret") z.plan.perime = true; }
      x.rendu.perime = true;
    });
    await enchainer(id);
  } catch (e) {
    await modifier(id, (d) => { const v = visuelDe(d, cible); if (!v) return false; v.erreur = dire(e); v.statut = v.essais < 2 && !/forfait|clé|refusé/i.test(dire(e)) ? "file" : "echec"; if ((e as { definitif?: boolean }).definitif) v.tache = null; }).catch(() => {});
  }
}

// ───────── Les plans ─────────
/** La consigne du réalisateur, avec les répliques exactes posées à leur repère : entre guillemets depuis l'image clé, entre accolades en références. */
export function consignePlan(d: Drama, s: Scene): string {
  const langue = d.reglages.langue === "en" ? "English" : "French", refs = modePlan(d.reglages.plans) === "references";
  const citer = (i: number) => { const r = s.repliques[i]; return r ? (refs ? `{${r.texte.replace(/[{}]/g, "")}}` : `"${r.texte.replace(/["“”]/g, "'")}"`) : ""; };
  const posees = new Set<number>();
  let c = s.plan.consigne.trim().replace(/["{]?\{\{?\s*R(\d+)\s*\}?\}["}]?/gi, (_, n: string) => { posees.add(Number(n) - 1); return citer(Number(n) - 1); });
  const reste = s.repliques.map((r, i) => ({ r, i })).filter(({ i }) => !posees.has(i));
  if (reste.length && !d.reglages.recit) c += `\nSpoken lines still to place, in order: ${reste.map(({ r, i }) => `${d.persos.find((q) => q.id === r.perso)?.nom.toUpperCase() ?? "VOICE"} (on camera) says in ${langue}: ${citer(i)}`).join(" ")}`;
  return c;
}
const texteDit = (s: Scene) => s.repliques.map((r) => r.texte).join(" ").trim();
const voixPrete = (s: Scene) => s.voix?.statut === "pret" && !s.voix.perime && s.voix.consigne === texteDit(s) && Boolean(s.voix.fichier) && Boolean(s.mots);
/**
 * Toute la narration en une prise, coupée ensuite à chaque scène. VidLab compte la voix par tranche entamée de 1 000 caractères : une prise par
 * scène coûterait dix fois plus, et le ton changerait d'une scène à l'autre. Si l'écoute ne retrouve pas les mots, chaque scène refait la sienne.
 */
const prises = new Map<string, Promise<void>>();
async function priseUnique(id: string, voix: string): Promise<void> {
  const d = (await lire(id)).doc, manquantes = visibles(d).filter((s) => texteDit(s) && !voixPrete(s)), lots: Scene[][] = [];
  for (const s of manquantes) { const l = lots.at(-1); if (l && l.reduce((n, x) => n + texteDit(x).length + 2, 0) + texteDit(s).length < 4800) l.push(s); else lots.push([s]); }
  for (const lot of lots.filter((l) => l.length > 1)) {
    const textes = lot.map(texteDit), r = await vidlab.dire(textes.join("\n\n"), voix, d.reglages.langue, { tache: null, suivre: async () => {} });
    await modifier(id, (x) => { x.depense += r.cout; });
    const total = (await sonde(r.octets)).duree, mots = calerMots(textes, await ecouterLocal(r.octets, d.reglages.langue).catch(() => []));
    if (!mots) { console.warn("[drama] prise unique : mots non reconnus, une prise par scène."); continue; }
    const bornes = lot.map((_, p) => { const l = mots.filter((w) => w.phrase === p); return { a: l[0]!.t, b: l.at(-1)!.fin }; });
    for (const [p, s] of lot.entries()) {
      // La coupe tombe dans le silence entre deux scènes, un souffle avant le premier mot et après le dernier.
      const debut = p ? Math.max((bornes[p - 1]!.b + bornes[p]!.a) / 2, bornes[p]!.a - 0.25) : Math.max(0, bornes[0]!.a - 0.25);
      const fin = Math.min(p < lot.length - 1 ? (bornes[p]!.b + bornes[p + 1]!.a) / 2 : total, bornes[p]!.b + 0.4), duree = Number((fin - debut).toFixed(3));
      const fichier = await ranger(id, `voix-${s.id}`, "mp3", await extraireSon(r.octets, debut, duree));
      const poses = mots.filter((w) => w.phrase === p).map((w) => ({ m: w.m, t: Number((w.t - debut).toFixed(3)), fin: Number((w.fin - debut).toFixed(3)) }));
      await modifier(id, (x) => { const z = x.scenes.find((q) => q.id === s.id); if (!z) return; z.voix = { ...z.voix, statut: "pret", perime: false, consigne: textes[p]!, fichier, duree, cout: Number((r.cout / lot.length).toFixed(1)) }; z.mots = poses; });
    }
  }
}
/** La voix off d'une scène, dans un récit : dite une fois, gardée tant que le texte ne change pas. Elle donne sa durée au plan. */
async function faireVoix(id: string, d: Drama, s: Scene): Promise<{ duree: number; mots: NonNullable<Scene["mots"]> } | null> {
  const texte = texteDit(s);
  if (!texte) return null;
  if (s.voix.statut === "pret" && s.voix.consigne === texte && s.voix.fichier && s.mots) return { duree: s.voix.duree ?? s.duree, mots: s.mots };
  const heros = d.persos[0], femme = /\b(woman|female|girl|she|her|mother|mom|wife|femme|fille)\b/i.test(`${heros?.apparence} ${heros?.role} ${heros?.voix}`);
  // ElevenLabs en direct quand sa clé est là (il rend l'instant de chaque mot), sinon la même voix par VidLab, sinon par Kie.
  const langue = d.reglages.langue, voix = timbre("voix-off", langue, 0, femme ? "woman" : "man"), pas = { tache: null, suivre: async () => {} };
  const [eleven, cleV] = await Promise.all([cleMoteur("ELEVENLABS_API_KEY"), cleMoteur("VIDLAB_API_KEY")]);
  if (!eleven && cleV) {
    if (!prises.has(id)) prises.set(id, priseUnique(id, voix).catch((e) => console.warn("[drama] prise unique :", dire(e))).finally(() => prises.delete(id)));
    await prises.get(id);
    const z = (await lire(id)).doc.scenes.find((q) => q.id === s.id);
    if (z && voixPrete(z)) return { duree: z.voix.duree ?? z.duree, mots: z.mots! };
  }
  const directe = eleven ? await priseEleven(eleven, texte, langue, voix).catch((e) => { console.warn("[drama] voix ElevenLabs :", dire(e)); return null; }) : null;
  const v = directe ? { octets: directe.octets, cout: 0 } : cleV ? await vidlab.dire(texte, voix, langue, pas) : await direVoix(texte, pas, femme ? "Sarah" : "Brian", langue);
  const m = await sonde(v.octets), mots = directe ? directe.mots.map(([mot, t, fin]) => ({ m: mot, t, fin })) : poserMots(s.repliques, await ecouterLocal(v.octets, langue).catch(() => [])).mots;
  const fichier = await ranger(id, `voix-${s.id}`, "mp3", v.octets), poses = mots ?? repartirMots(s.repliques.map((r) => r.texte), 0.1, m.duree).map((x) => ({ m: x.m, t: x.t, fin: x.fin }));
  await modifier(id, (x) => { const z = x.scenes.find((q) => q.id === s.id); if (!z) return; z.voix = { ...z.voix, statut: "pret", consigne: texte, fichier, duree: m.duree, cout: v.cout }; z.mots = poses; x.depense += v.cout ?? 2; });
  return { duree: m.duree, mots: poses };
}
async function fairePlan(id: string, scene: string): Promise<void> {
  const cible = `plan:${scene}` as Cible;
  const suivre = async (tache: string) => { await modifier(id, (d) => { const v = visuelDe(d, cible); if (v) v.tache = tache; }); };
  try {
    await modifier(id, (d) => { const v = visuelDe(d, cible); if (!v) throw new Error("Scène retirée."); v.statut = "cours"; v.essais++; });
    let l = await lire(id);
    if (!visuelDe(l.doc, cible)!.consigne.trim()) { await mettreEnScene(id, await contexteDe(l), [scene]); l = await lire(id); }
    const d = l.doc, s = d.scenes.find((x) => x.id === scene)!, v = s.plan;
    const voix = d.reglages.recit ? await faireVoix(id, d, s) : null;
    const decor = await referencesScene(id, d, s, l.contexte_ref);
    const prompt = consignePlan(d, s), references = modePlan(d.reglages.plans) === "references" ? decor : [];
    const r = await tournerPlan(d.reglages.plans, { prompt, cle: await prendre(id, s.image.fichier!), references, duree: voix ? Math.max(4, Math.ceil(voix.duree + 0.4)) : s.duree, format: d.reglages.format }, { tache: v.tache, suivre });
    const [m, entendus] = [await sonde(r.octets), voix ? [] : await ecouterLocal(r.octets, d.reglages.langue).catch(() => [])];
    const { mots, fidele } = voix ? { mots: voix.mots, fidele: 1 } : poserMots(s.repliques, entendus);
    const fichier = await ranger(id, `plan-${scene}`, "mp4", r.octets);
    const avis = await controler([{ nom: "vues.jpg", octets: await planche(r.octets, m.duree) }, { nom: "image-cle.jpg", octets: await carre(await prendre(id, s.image.fichier!), 900) }],
      `# UN PLAN FILMÉ À CONTRÔLER\nvues.jpg : six vues du plan, dans l'ordre. image-cle.jpg : ce qui était demandé.\n\n# LA SCÈNE\n${s.action}\n\n${voix ? "# RÉCIT\nLa voix off est posée au montage : personne ne doit parler à l'image.\n\n" : ""}# CE QUI DEVAIT ÊTRE DIT\n${(voix ? [] : s.repliques).map((x) => `${x.perso} : ${x.texte}`).join("\n") || "(rien)"}\n\n# CE QU'ON ENTEND\n${entendus.map((e) => e.m).join(" ") || "(rien)"}`);
    await modifier(id, (x) => {
      const z = x.scenes.find((q) => q.id === scene); if (!z) return;
      const y = z.plan;
      if (y.fichier) y.avant.unshift({ fichier: y.fichier, consigne: y.consigne, duree: y.duree });
      y.avant = y.avant.slice(0, 8); y.statut = "pret"; y.fichier = fichier; y.tache = null; y.cout = (y.cout ?? 0) + r.cout; x.depense += r.cout; y.erreur = null; y.perime = false; y.duree = Number(m.duree.toFixed(2));
      z.hd = { ...visuelVide() };
      z.mots = s.repliques.length ? mots : null;
      const texteFaux = s.repliques.length > 0 && fidele < 0.8;
      y.avis = texteFaux ? { garder: false, note: "Le texte dit n’est pas exactement celui du scénario." } : avis ? { garder: avis.garder, note: avis.defaut } : null;
      z.coupeMain = false;
      // La coupe d'office : on entre juste avant la première réplique, on sort juste après la dernière. Une scène muette garde sa longueur.
      const a = mots?.[0]?.t ?? 0, b = mots?.at(-1)?.fin ?? m.duree;
      z.coupe = voix ? { debut: 0, fin: Number(Math.min(m.duree, voix.duree + 0.25).toFixed(2)) } : mots ? { debut: Number(Math.max(0, Math.min(a - 0.45, 1.2)).toFixed(2)), fin: Number(Math.min(m.duree, b + 0.7).toFixed(2)) } : { debut: 0, fin: null };
      x.rendu.perime = true;
    });
    await enchainer(id);
  } catch (e) {
    await modifier(id, (d) => { const v = visuelDe(d, cible); if (!v) return false; v.erreur = dire(e); v.statut = v.essais < 2 && Boolean(v.tache) && !(e as { definitif?: boolean }).definitif ? "file" : "echec"; if ((e as { definitif?: boolean }).definitif) v.tache = null; }).catch(() => {});
  }
}

// ───────── La musique et le montage ─────────
export const STYLE_MUSIQUE = "Sparse tense underscore for a realistic family drama, soft felt piano, low sustained cello, faint pulse, intimate, restrained, no drums, no melody hook, slow swell in the last third, instrumental";
/** Le monteur passe avant la musique : c'est lui qui dit laquelle. Sans lui, les coupes d'office tiennent. */
async function faireCoupes(id: string): Promise<void> {
  await modifier(id, (d) => { d.calage = "cours"; d.etapeDite = "Je choisis les coupes"; });
  const l = await lire(id);
  await caler(id, l.doc).catch((e) => console.warn("[drama] monteur :", dire(e)));
  await modifier(id, (d) => { d.calage = "fait"; d.etapeDite = ""; });
}
async function faireMusique(id: string): Promise<void> {
  const l = await modifier(id, (d) => { d.musique.statut = "cours"; return structuredClone(d); });
  try {
    const duree = Math.min(240, Math.ceil(dureeFilm(l) + 4));
    const style = l.musique.style || STYLE_MUSIQUE, tache = l.musique.tache, suivre = async (t: string) => { await modifier(id, (d) => { d.musique.tache = t; }); };
    // Par VidLab quand sa clé est là (un instrumental Suno, bouclé et taillé au montage), sinon ElevenLabs, sinon Suno par Kie.
    const m = (await cleMoteur("VIDLAB_API_KEY")) ? await vidlab.composer({ titre: l.titre || "Drama", style }, { tache: tache?.startsWith("vidlab") ? tache : null, suivre })
      : await composer({ titre: l.titre || "Drama", style, duree }, { tache: tache?.startsWith("vidlab") ? null : tache, suivre, facturer: async () => {} });
    const fichier = await ranger(id, "musique", "mp3", m.octets);
    await modifier(id, (d) => { d.musique.statut = "pret"; d.musique.fichier = fichier; d.musique.tache = null; d.depense += m.cout ?? 12; });
  } catch (e) {
    // Un film sans musique reste un film : on le monte, et on le dit.
    await modifier(id, (d) => { d.musique.statut = "echec"; d.fil.push({ de: "agent", texte: `La musique n’est pas sortie (${dire(e).slice(0, 80)}). Le film se monte sans.`, le: new Date().toISOString() }); });
  }
}
async function faireMontage(id: string): Promise<void> {
  try {
    let l = await lire(id);
    await modifier(id, (d) => { d.rendu.statut = "cours"; d.rendu.erreur = null; d.etapeDite = "J’assemble le film"; });
    // Un récit dont le texte a changé : on redit la voix de ces scènes, le plan reste. Une voix plus longue que son plan le signale.
    if (l.doc.reglages.recit) {
      for (const s of visibles(l.doc)) {
        const texte = s.repliques.map((r) => r.texte).join(" ").trim();
        if (!s.plan.fichier || !texte || (s.voix?.consigne === texte && !s.voix.perime)) continue;
        await modifier(id, (d) => { d.etapeDite = "Je redis la voix off"; });
        const v = await faireVoix(id, l.doc, { ...s, voix: { ...s.voix, consigne: "" } });
        if (v) await modifier(id, (d) => { const z = d.scenes.find((q) => q.id === s.id); if (!z) return; z.voix.perime = false; const D = z.plan.duree ?? z.duree; if (!z.coupeMain) z.coupe = { debut: 0, fin: Number(Math.min(D, v.duree + 0.25).toFixed(2)) }; if (v.duree > D + 0.2) z.plan.avis = { garder: false, note: "La voix off dépasse ce plan : raccourcis la phrase ou retourne le plan." }; });
      }
      l = await lire(id);
    }
    const r = await monterFilm(l);
    await modifier(id, (d) => { d.etapeDite = "Je regarde le film fini"; });
    const avis = await regarder(id, l.doc, await prendre(id, r.fichier), r.duree, r.controles, (await contexteDe(l).catch(() => null))?.texte).catch(() => null);
    await modifier(id, (d) => { d.etapeDite = ""; d.rendu = { avis: avis ?? null, statut: "pret", fichier: r.fichier, affiche: r.affiche, duree: r.duree, erreur: null, le: new Date().toISOString(), creation: r.creation, controles: r.controles, perime: false }; });
  } catch (e) { await modifier(id, (d) => { d.rendu.statut = "echec"; d.rendu.erreur = dire(e); }); }
}
/** Le passage en 1080p d'un plan. S'il échoue, le film se monte avec le plan d'origine, et le dit. */
async function faireFinition(id: string, scene: string): Promise<void> {
  const poser = (faire: (s: Scene, d: Drama) => void) => modifier(id, (d) => { const s = d.scenes.find((x) => x.id === scene); if (s) faire(s, d); });
  try {
    await poser((s) => { s.hd.statut = "cours"; });
    const l = await lire(id), s = l.doc.scenes.find((x) => x.id === scene)!;
    const r = await agrandir(await prendre(id, s.plan.fichier!), s.plan.duree ?? s.duree, { tache: s.hd.tache, suivre: async (tache) => { await poser((x) => { x.hd.tache = tache; }); } });
    const fichier = await ranger(id, `hd-${scene}`, "mp4", r.octets);
    await poser((x, d) => { x.hd = { ...visuelVide(), statut: "pret", fichier, consigne: s.plan.fichier!, cout: r.cout }; d.depense += r.cout; });
  } catch (e) { await poser((s, d) => { s.hd.statut = "echec"; s.hd.erreur = dire(e); d.fil.push({ de: "agent", texte: `La scène « ${s.titre} » garde sa définition : le passage en 1080p a échoué.`, le: new Date().toISOString() }); }); }
}
/** Lance le montage, et la musique d'abord s'il en faut une. */
export function demanderMontage(d: Drama) {
  if (d.reglages.qualite === "final") for (const s of visibles(d)) { s.hd ??= visuelVide(); if (s.hd.statut !== "cours" && (s.hd.statut !== "pret" || s.hd.consigne !== s.plan.fichier)) s.hd = { ...visuelVide(), statut: "file" }; }
  // Une nouvelle prise depuis le dernier calage : le monteur repasse. Sinon, les coupes de la personne restent.
  const prises = visibles(d).map((s) => s.plan.fichier).join("|");
  if (d.prisesCalees !== prises) { d.calage = "file"; d.prisesCalees = prises; }
  if (d.reglages.musique && !d.musique.fichier && d.musique.statut !== "cours") { d.musique.statut = "file"; }
  d.rendu.statut = "file"; d.rendu.erreur = null;
}
/** « Tout enchaîner » : quand une étape finit sans défaut, la suivante part, tant que la dépense reste sous le plafond accepté. */
export async function enchainer(id: string): Promise<void> {
  await modifier(id, (d) => {
    if (!d.reglages.auto || d.phase) return false;
    const s = visibles(d), occupe = decorDe(d).some((v) => ["file", "cours"].includes(v.statut)) || s.some((x) => [x.image, x.plan].some((v) => ["file", "cours"].includes(v.statut)));
    if (occupe || decorDe(d).some((v) => v.statut === "echec") || s.some((x) => x.image.statut === "echec" || x.plan.statut === "echec")) return false;
    const suite = suiteDe(d);
    if (suite === "images") demanderImages(d);
    else if (suite === "plans") {
      const prix = s.filter((x) => x.plan.statut !== "pret" || x.plan.perime).reduce((n, x) => n + coutPlan(d.reglages, x.duree), 0);
      if (d.depense + prix > d.reglages.plafond) { d.reglages.auto = false; d.fil.push({ de: "agent", texte: `Je m’arrête avant de tourner : il faut ${prix} crédits, au-delà du plafond accepté.`, le: new Date().toISOString() }); return; }
      demanderPlans(d);
    } else if (suite === "monter") demanderMontage(d); else d.reglages.auto = false;
  });
  reveiller();
}
