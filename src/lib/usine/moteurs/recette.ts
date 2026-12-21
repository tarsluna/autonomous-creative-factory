import sharp from "sharp";
import { archiverRecette } from "../edition-film-source";
import { doubler, plages, priseEleven, timbre, type Langue, type MemoireVoix } from "./eleven";
import { enLangue } from "../blocs";
import { cleMoteur } from "../cles";
import type { Template } from "../templates";
import { toutBroll, type Temps } from "../templates-video";
import type { Concept, Format, MoteurId } from "../types";
import type { Rendu } from "./commun";
import { poserBroll, type Broll } from "./broll";
import { illustrerParole } from "./inserts";
import { accorder, assembler, couperSon, coupesDe, mesurer } from "./habillage";
import { MOTEURS_IMAGE, MOTEURS_VIDEO, moteurFond } from "./index";
import { PRIX_GROK_SECONDE } from "../templates-drama";
import { grok, CREDITS_IMAGE, CREDITS_SECONDE, deposer as deposerKie } from "./kie";
import { rendreScene } from "./motion";
import { composer, parolesCalees, type Morceau } from "./musique";
import { caler, cle, debuts, dire, ecouter as ecouterKie, grouper, repartirMots, type Entendu, type MotCale, type Pas } from "./voix";
import { ecouterLocal } from "../drama/ecoute";
import { telecharger } from "./commun";
import { CREDITS_IMAGE as CREDITS_IMAGE_VIDLAB, CREDITS_SECONDE as CREDITS_SECONDE_VIDLAB, deposer as deposerVidlab } from "./vidlab";

/**
 * Une recette : un film en plusieurs étapes (chanson ou voix, image de départ ou planche, film, écoute, habillage, montage).
 * Chaque étape payée note sa tâche dans un carnet, gardé dans la colonne `tache` : une relance reprend là où le travail s'est arrêté
 * et ne repaie que ce qui manque. Une étape refusée par le moteur sort du carnet, les autres y restent.
 */
export type Tournage = {
  creation?: string;
  langue?: Langue;
  memoireVoix?: MemoireVoix;
  t: Template; concept: Concept; prompt: string; format: Format; moteur: MoteurId; marque: string; logo: string | null;
  tache: string | null; suivre: (tache: string, modele: string, cout?: number) => Promise<void>;
  /** Un film plus court que celui du template (exemples, essais). */
  duree?: number;
  /** Le moteur de l'image de départ ; sans lui, Codex sur le poste, sinon Kie. */
  image?: "codex" | "vidlab" | "kie";
  /** Le modèle choisi chez VidLab. */
  modele?: string | null;
  /** Les photos du vrai produit, quand le film le montre : il part alors d'une image où l'emballage est exact. */
  produit?: import("./commun").Reference[];
};
export type Carnet = Record<string, string>;
export function lireCarnet(tache: string | null): Carnet {
  if (!tache) return {};
  try { const o = JSON.parse(tache) as unknown; if (o && typeof o === "object" && !Array.isArray(o)) return Object.fromEntries(Object.entries(o as Record<string, unknown>).filter(([, v]) => typeof v === "string")) as Carnet; } catch { /* une ancienne tâche simple */ }
  return { film: tache };
}

function coutCarnet(carnet: Carnet) {
  const couts = Object.entries(carnet).filter(([cle]) => cle.startsWith("cout:"));
  if (!couts.length) return undefined;
  // L'écoute est facturée en centièmes. Le stockage numeric accepte aussi les
  // fractions plus petites. Écarter seulement le bruit des additions flottantes.
  return Number(couts.reduce((s, [, montant]) => s + Number(montant), 0).toPrecision(15));
}

/** Une écriture lente d'une branche ne doit pas écraser le suivi d'une autre.
 * Un échec est transmis à son appelant sans empêcher les sauvegardes suivantes. */
export function suivreEtapes(carnet: Carnet, modele: string, suivre: Tournage["suivre"]) {
  let ecriture = Promise.resolve();
  const noter = () => {
    const tache = JSON.stringify(carnet), cout = coutCarnet(carnet);
    const enregistrer = () => suivre(tache, modele, cout);
    ecriture = ecriture.then(enregistrer, enregistrer);
    return ecriture;
  };
  const etape = async <T extends { cout: number | null }>(nom: string, attendu: number, faire: (p: Pas) => Promise<T>): Promise<T> => {
    // Une ligne par tâche, même si sa fiche est relue. Une facture absente au
    // prochain passage ne doit pas remplacer le coût réel par le devis.
    const cleCout = `cout:${nom}`;
    const facturer = async (reel: number | null) => {
      const montant = String(reel ?? carnet[cleCout] ?? attendu);
      if (carnet[cleCout] === montant) return;
      carnet[cleCout] = montant;
      await noter();
    };
    try {
      const s = await faire({ tache: carnet[nom] ?? null, suivre: async (id) => { carnet[nom] = id; await noter(); }, facturer });
      if (carnet[cleCout] === undefined) await facturer(s.cout);
      return s;
    } catch (e) {
      if ((e as { definitif?: boolean }).definitif && carnet[nom] && carnet[cleCout] === undefined) { delete carnet[nom]; await noter().catch(() => {}); }
      throw Object.assign(e instanceof Error ? e : new Error(String(e)), { carnet: true });
    }
  };
  return { noter, etape, total: () => coutCarnet(carnet) ?? 0 };
}

/** Le cadre du film chez le moteur, en pixels, pour y tailler l'image de départ. */
const TAILLES: Record<string, [number, number]> = { "3:4": [1104, 1472], "9:16": [1080, 1920], "1:1": [1280, 1280], "16:9": [1280, 720], "4:3": [1280, 960] };
const CADRE: Record<Format, string> = { "4:5": "3:4", "9:16": "9:16", "1:1": "1:1", "16:9": "16:9" };
/** Le montage et les rendus Motion occupent le processeur : un seul à la fois dans ce processus. */
let file: Promise<unknown> = Promise.resolve();
const seul = <T>(faire: () => Promise<T>): Promise<T> => { const p = file.then(faire, faire); file = p.catch(() => {}); return p; };
const borner = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const lignes = (c: Concept, k: string) => { const v = c.textes[k]; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" ? [v] : []; };
const CARTE = 3, DECALAGE = 0.2;
const court = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").replace(/[.\s]+$/, "").slice(0, 90);

const renduLocal = { mesurer, rendreScene, assembler };
export async function tourner(x: Tournage, { mesurer, rendreScene, assembler } = renduLocal): Promise<{ octets: Buffer; modele: string; cout: number | null }> {
  const { t, concept: c, format: f } = x, r = t.recette ?? {};
  const moteur = MOTEURS_VIDEO[x.moteur as keyof typeof MOTEURS_VIDEO];
  if (!moteur) throw new Error("Ce moteur ne fait pas de vidéos.");
  if ((r.grok || r.image || r.voix || r.musique || r.second) && x.moteur !== "kie") throw new Error("Ce template passe par Kie.");
  const carnet = lireCarnet(x.tache);
  // Un fichier se dépose chez celui qui tourne : une seule clé suffit.
  const deposer = (o: Buffer, extension: string, mime: string) => (x.moteur === "vidlab" ? deposerVidlab(o, mime, `fichier.${extension}`) : deposerKie(o, extension, mime));
  const { noter, etape, total } = suivreEtapes(carnet, "recette", x.suivre);
  const plein = toutBroll(t);
  const parole = r.grok || r.broll && !plein && !r.voix && !r.musique && r.sous === "ugc" ? t.id : undefined;
  const langue = x.langue ?? "fr";
  // whisper écoute sur place, sans crédit ; l'écoute de Kie ne sert que s'il n'entend rien.
  const ecouter = async (url: string, p: Pas) => { const mots = await ecouterLocal(await telecharger(url), langue).catch(() => [] as Entendu[]); return mots.length ? { mots, cout: 0 } : ecouterKie(url, p); };
  const dialogue = Boolean(r.dits && !r.voix && !r.musique?.paroles);
  const eleven = dialogue || r.voix || r.musique?.paroles ? await cleMoteur("ELEVENLABS_API_KEY") : null;
  // Sans clé ElevenLabs, un dialogue garde la voix jouée par le film. Seul le chant en a besoin.
  if (r.musique?.paroles && !eleven) throw new Error("Clé ElevenLabs requise pour un clip chanté.");
  const dits = (r.dits?.(c) ?? []).map((s) => s.trim()).filter(Boolean);
  let duree = borner(Math.round(x.duree ?? t.duree ?? 5), 4, 30), temps: Temps | undefined = x.duree ? duree : undefined;
  let cales: MotCale[] | null = null, voix: Buffer | null = null, chanson: Morceau | null = null, audios: string[] | undefined, note = "";

  // 1. Ce qui s'entend d'abord et donne au film sa durée et ses coupes : la chanson, ou la voix off.
  if (r.musique?.paroles) {
    const m = r.musique;
    // La chanson est demandée à la durée du template, même pour un film d'essai plus court : il n'en prendra que le début.
    chanson = await etape("musique", 12, (p) => composer({ titre: c.titre, style: m.style(c), paroles: m.paroles!(c), duree: t.duree ?? duree }, p));
    let entendus: Entendu[] = [];
    const morceau = chanson;
    if (morceau.id) entendus = (await etape("paroles", 1, (p) => parolesCalees(morceau.tache, morceau.id!, p)).catch(() => ({ mots: [] as Entendu[] }))).mots;
    cales = caler(dits, entendus);
    if (!cales) cales = caler(dits, (await etape("ecoute", 3, (p) => ecouter(morceau.url, p)).catch(() => ({ mots: [] as Entendu[] }))).mots);
    const long = morceau.duree ?? (await mesurer(morceau.octets, "mp3")).duree;
    let coupe: number | null = null;
    if (cales) {
      // Le film s'arrête à la fin du dernier vers qui tient dans sa durée, jamais au milieu d'un mot. Si la chanson est plus longue que lui, le chanteur s'arrête là et elle s'éteint sous la carte de fin.
      const fins = dits.map((_, p) => Math.max(...cales!.filter((w) => w.phrase === p).map((w) => w.fin)));
      const tiennent = fins.filter((s) => s <= duree - 0.2);
      if (tiennent.length) duree = borner(Math.ceil(tiennent[tiennent.length - 1]! + 0.3), 4, duree);
      if (tiennent.length && (tiennent.length < fins.length || long > duree + CARTE)) { coupe = tiennent[tiennent.length - 1]! + 0.3; cales = cales.filter((w) => w.fin <= coupe!); }
    } else { cales = repartirMots(dits, 0.4, Math.min(duree, long || duree)); note = " (paroles réparties sans écoute)"; }
    temps = duree;
    audios = [await deposer(await couperSon(morceau.octets, coupe ?? Math.min(duree, long || duree), 0.25), "mp3", "audio/mpeg")];
  } else if (r.voix) {
    const phrases = r.voix(c).map((s) => s.trim()).filter(Boolean);
    if (!phrases.length) throw new Error("La voix off n’est pas écrite.");
    const v = eleven && !carnet.voix
      ? await priseEleven(eleven, phrases.join(" "), langue, timbre(t.id, langue, 0), x.memoireVoix)
      : await etape("voix", 6, (p) => dire(phrases.join(" "), p, undefined, langue));
    voix = v.octets;
    const dv = (await mesurer(v.octets, "mp3")).duree;
    if (!dv) throw new Error("La voix rendue est illisible.");
    if (dv + DECALAGE > 30) throw Object.assign(new Error("Voix off trop longue, raccourcir le texte avant de relancer."), { controleFilm: true });
    const reperes = "mots" in v ? v.mots.map(([m,a,b]) => ({ m,a,b })) :
      (await etape("ecoute", 3, (p) => ecouter(v.url, p)).catch(() => ({ mots: [] as Entendu[] }))).mots;
    cales = caler(phrases, reperes) ?? repartirMots(phrases, 0, dv);
    cales = cales.map((w) => ({ ...w, t: w.t + DECALAGE, fin: w.fin + DECALAGE }));
    duree = borner(Math.ceil(DECALAGE + dv + 0.3), 4, 30);
    // Une coupe par phrase, un rien avant son premier mot.
    const d = debuts(cales, phrases.length).map((s, i) => (i === 0 || Number.isNaN(s) ? NaN : Math.max(0.5, s - 0.12)));
    temps = [0, ...d.slice(1).map((s, i) => (Number.isNaN(s) ? (duree * (i + 1)) / phrases.length : s)), duree];
  }

  // 2. L'image d'avant le film : sa première image, ou la planche du personnage. Son adresse reste dans le carnet.
  let depart: string | undefined, references: string[] | undefined;
  if (r.image) {
    if (!carnet.image_url) {
      const nom = carnet.image ? (String(carnet.image).startsWith("vidlab") ? "vidlab" : "kie") : x.image ?? moteurFond(), format = r.image.format?.(f) ?? f;
      const img: Rendu = await etape("image", nom === "kie" ? CREDITS_IMAGE : nom === "vidlab" ? CREDITS_IMAGE_VIDLAB : 0, (p) => MOTEURS_IMAGE[nom].image({ prompt: r.image!.prompt(c, f), format, ...p }));
      if (r.image.usage === "depart") {
        const [l, h] = TAILLES[r.cadre?.(f) ?? CADRE[f]] ?? TAILLES["3:4"]!;
        carnet.image_url = await deposer(await sharp(img.octets).flatten({ background: "#ffffff" }).resize(l, h, { fit: "cover", position: "centre" }).jpeg({ quality: 92 }).toBuffer(), "jpg", "image/jpeg");
      } else carnet.image_url = img.url ?? await deposer(await sharp(img.octets).flatten({ background: "#ffffff" }).resize({ width: 1536, withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer(), "jpg", "image/jpeg");
      await noter();
    } else if (carnet.image && carnet["cout:image"] === undefined) {
      // Ancien carnet : seul Kie fournissait un identifiant pour cette image.
      carnet["cout:image"] = String(CREDITS_IMAGE);
      await noter();
    }
    if (r.image.usage === "depart") depart = carnet.image_url; else references = [carnet.image_url];
  }
  // Un film qui montre notre produit part d'une image où l'emballage est le vrai : un modèle vidéo seul invente un pot sans étiquette.
  // Dessinée d'après les photos du produit, par Codex (0 crédit), sinon VidLab, sinon Kie ; si elle ne sort pas, le film se tourne sans elle.
  if (!r.image && !r.grok && !plein && x.produit?.length) {
    if (!carnet.image_url) {
      const scene = x.prompt.replace(/"[^"]*"/g, "").replace(/\s+/g, " ").slice(0, 1800);
      const nom = carnet.image ? (carnet.image.startsWith("vidlab") ? "vidlab" : "kie") : moteurFond();
      const img = await etape("image", nom === "kie" ? CREDITS_IMAGE : nom === "vidlab" ? CREDITS_IMAGE_VIDLAB : 0, (p) => MOTEURS_IMAGE[nom].image({ format: f, references: x.produit, ...p,
        prompt: `One photograph: the exact first frame of the video described below, a split second before anyone speaks, mouth closed. Same person, place, light, framing and phone-camera look. The product in the frame is our real product from the reference photos: same jar shape, lid, label artwork and wordmark, label facing the camera and readable, held or placed naturally. No caption, no subtitle, no added text, no logo other than the product label.\n\nTHE VIDEO: ${scene}` })).catch(() => null);
      if (img) {
        const [l, h] = TAILLES[r.cadre?.(f) ?? CADRE[f]] ?? TAILLES["9:16"]!;
        carnet.image_url = await deposer(await sharp(img.octets).flatten({ background: "#ffffff" }).resize(l, h, { fit: "cover", position: "centre" }).jpeg({ quality: 92 }).toBuffer(), "jpg", "image/jpeg");
        await noter();
      }
    }
    if (carnet.image_url) depart = carnet.image_url;
  }

  // Un plan filmé en priorité. Sans banque, seuls les objets nommés sur la prise peuvent être illustrés.
  const prendreBroll = async (): Promise<Broll | Awaited<ReturnType<typeof illustrerParole>> | null> => {
    if (!r.broll || !dits.length) return null;
    try {
      return await poserBroll({ mots: cales ?? repartirMots(dits, 0.3, Math.max(0.6, duree - 0.3)), duree, part: r.broll.part, requetes: r.broll.requetes(c), format: f });
    } catch (e) {
      if (plein) throw Object.assign(e instanceof Error ? e : new Error(String(e)), { carnet: true });
      if (parole && cales) {
        const dessins = await illustrerParole(cales, duree, r.broll.part).catch(() => null);
        if (dessins) return dessins;
      }
      note += ` (sans b-roll : ${court(e)})`;
      return null;
    }
  };

  // 3. Le ou les films (aucun pour un film tout en b-roll), et la musique de fond pendant ce temps.
  const son = t.son ?? false, cadre = r.cadre?.(f);
  if (dialogue && !dits.length) throw Object.assign(new Error("Le dialogue du film manque."), { controleFilm: true });
  const prompt = temps === undefined ? x.prompt : enLangue(t.prompt(c, f, temps), langue);
  const filmer = (nom: string, consigne: string) => etape(nom, (r.grok ? PRIX_GROK_SECONDE : x.moteur === "vidlab" ? CREDITS_SECONDE_VIDLAB : CREDITS_SECONDE) * duree, (p) => (r.grok ? grok : moteur.video)({ prompt: consigne, format: f, duree, son, depart, references, audios, cadre, modele: x.modele ?? null, ...p }));
  // Vérifier la couverture avant de commander la musique. La prise ElevenLabs est déjà mémorisée.
  const banque = plein ? await prendreBroll() : null;
  const consigneSecond = r.second?.(c, f, temps ?? duree);
  const commandes = [
    plein ? null : filmer("film", prompt),
    consigneSecond !== undefined ? filmer("film2", consigneSecond) : null,
    r.musique && !r.musique.paroles ? etape("musique", 12, (p) => composer({ titre: c.titre, style: r.musique!.style(c), duree: duree + CARTE + 2 }, p)) : null,
  ] as const;
  // La file libère la création dès que tourner rejette. Garder la prise jusqu'au
  // dernier accusé et à sa sauvegarde, même si le premier plan est refusé.
  const [film, second, fond] = await Promise.all(commandes).catch(async erreur => {
    await Promise.allSettled(commandes);
    throw erreur;
  });
  if (film) {
    const prise = await mesurer(film.octets), vraie = prise.duree;
    if (r.voix && cales && vraie + .04 < (cales.at(-1)?.fin ?? 0)) throw Object.assign(new Error("Le film s’arrête avant la fin de la voix ElevenLabs."), { controleFilm: true });
    if (r.grok && (!prise.son || vraie < 9.8 || vraie > 10.25 || prise.hauteur < 1900 || Math.abs(prise.largeur / prise.hauteur - 9 / 16) > 0.02))
      throw Object.assign(new Error("Prise Grok hors format ou sans dialogue. Vérifier la tâche avant une nouvelle génération."), { carnet: true, controleFilm: true });
    if (parole && !prise.son) throw Object.assign(new Error("Le moteur a rendu la prise parlée sans piste audio."), { carnet: true, definitif: true });
    if (vraie > 1 && vraie < duree) duree = Math.floor(vraie * 25) / 25;
  }

  // 4. Les sous-titres d'une voix jouée par le film : on écoute le film pour savoir quand chaque mot est dit.
  if (film && dits.length && !cales && r.habillage === "soustitres") {
    const entendu = film.url ? (await etape("ecoute", 3, (p) => ecouter(film.url!, p)).catch((e) => {
      if (r.grok) throw e;
      return { mots: [] as Entendu[] };
    })).mots : [];
    if (r.grok && cle(entendu.map((w) => w.m).join(" ")) !== cle(dits.join(" ")))
      throw Object.assign(new Error("Le dialogue entendu diffère du script. Contrôler la prise Grok avant diffusion."), { carnet: true, controleFilm: true });
    cales = caler(dits, entendu);
    if (!cales) note = " (sans sous-titres : voix non reconnue)";
  }
  if (r.grok && (!cales || !cales.some((w) => w.phrase === 1) || cales.some((w) => w.fin > duree - 1.4)))
    throw Object.assign(new Error("Contrôler le dialogue et le temps de lecture de la fin. La prise Grok est conservée."), { carnet: true, controleFilm: true });
  if (dialogue && eleven) {
    if (!cales || !film) throw Object.assign(new Error("Vérifier le dialogue et les repères avant le doublage ElevenLabs."), { controleFilm: true });
    const personne = c.scenes.passant || c.scenes.invite || c.scenes.personne || c.scenes.plan || "";
    const voixFilm = await doubler(plages(dits, cales, duree), duree, (texte, i) =>
      priseEleven(eleven, texte, langue, timbre(t.id, langue, i, personne), x.memoireVoix));
    voix = voixFilm.octets;
    cales = voixFilm.cales;
  }
  // Le b-roll d'un face caméra : posé sur les mots qu'on vient d'entendre, au moins la moitié du film.
  const broll = banque ?? (plein ? null : await prendreBroll());

  if (broll && r.broll && broll.part + 0.001 < r.broll.part) note += " (plans manquants, retour au visage)";
  // 5. L'habillage et la carte (Motion), puis le montage.
  return seul(async () => {
    const scene = { concept: c, format: f, marque: x.marque, logo: x.logo, fond: null };
    let plus: unknown = null, rendre = Boolean(r.habillage);
    if (r.habillage === "soustitres") {
      const fin = r.grok ? Math.max(duree - 2, (cales?.at(-1)?.fin ?? 0) + 0.04) : duree;
      const groupes = cales ? grouper(cales, r.sous ?? "sobre", lignes(c, "mots_forts"), fin) : [];
      plus = { style: r.sous ?? "sobre", groupes, ...(r.grok ? { appel: c.textes.appel, fin } : {}) };
      rendre = groupes.length > 0;
    }
    if (r.habillage === "legendes") {
      // Une légende par scène : on la cale sur les coupes que le film a vraiment faites.
      const n = lignes(c, "legendes").length, parts = n === 3 ? [1 / 3, 0.6] : Array.from({ length: Math.max(0, n - 1) }, (_, i) => (i + 1) / n);
      plus = { coupes: accorder(parts.map((p) => p * duree), film ? await coupesDe(film.octets).catch(() => []) : [], duree) };
    }
    if (r.habillage === "partage") plus = { t0: duree - 0.9 };
    const habillage = rendre ? await rendreScene({ ...scene, genre: r.habillage!, duree, plus }, { transparent: true }) : null;
    const carton = r.grok ? null : await rendreScene({ ...scene, genre: "carton", duree: CARTE });
    const montage = {
      format: f, duree, carte: r.grok ? 0 : CARTE, parole, films: !film ? [] : second ? [film.octets, second.octets] : [film.octets], carton, habillage, bascule: second ? duree - 0.9 : null,
      plans: broll?.plans.map((p) => ({ octets: p.octets, debut: p.debut, fin: p.fin, depart: p.depart })) ?? [],
      son: chanson || voix || !son || !film ? "aucun" : "film", voix, decalage: dialogue ? 0 : DECALAGE, musique: fond?.octets ?? null, chanson: chanson?.octets ?? null,
    } satisfies Parameters<typeof assembler>[0];
    const octets = x.creation ? await archiverRecette(x.creation, montage, rendre ? r.habillage : undefined, plus, Boolean(x.logo), assembler) : await assembler(montage);
    const sources = broll && !("dessins" in broll) ? [...new Set(broll.plans.map(p => p.clip.source ?? "Pexels"))].join(" + ") : "";
    if (broll && !("dessins" in broll)) {
      carnet.sources = JSON.stringify(broll.plans.map(p => ({ page: p.clip.page, auteur: p.clip.auteur, banque: p.clip.source ?? "Pexels", debut: p.debut, fin: p.fin })));
      await noter();
    }
    const auteurs = broll?.auteurs ?? [];
    const banqueDe = broll ? `${"dessins" in broll ? "inserts animés" : "b-roll " + sources} ${Math.round(broll.part * 100)} %${auteurs.length ? ` (vidéos de ${auteurs.slice(0, 3).join(", ")}${auteurs.length > 3 ? "…" : ""})` : ""}` : "";
    const plusDe = [film?.modele ?? "", banqueDe, parole ? "fond instrumental local" : "", r.image ? "image de départ" : "", rendre ? "habillage Motion" : "", voix ? `voix ElevenLabs ${langue.toUpperCase()}` : "", chanson || fond ? `musique ${(chanson ?? fond)!.moteur}` : ""].filter(Boolean).join(", ");
    return { octets, modele: `${plusDe}${note}`, cout: total() };
  });
}
