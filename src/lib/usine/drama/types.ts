import type { Etape } from "../entonnoir";
import type { Format, RefContexte } from "../types";

/**
 * Un drama : un film court joué, écrit à partir d'une big idea, qui vend sans en avoir l'air. Tout tient dans un document : l'histoire, le
 * casting, les lieux, une image et un plan par scène, le montage. Types partagés entre le serveur et l'écran, sans dépendance.
 */
export type EtatVisuel = "vide" | "file" | "cours" | "pret" | "echec";
/** Une image ou un plan : la consigne qui l'a fait, son fichier, ce qu'en dit le contrôleur. `perime` : la scène a changé depuis. */
export type Visuel = {
  statut: EtatVisuel; consigne: string; fichier: string | null; tache: string | null; cout: number | null; erreur: string | null; essais: number;
  perime: boolean; avis: { garder: boolean; note: string } | null; duree: number | null;
  /** Les essais précédents, du plus récent au plus ancien : on peut toujours revenir. */
  avant: { fichier: string; consigne: string; duree: number | null }[];
};
export const visuelVide = (): Visuel => ({ statut: "vide", consigne: "", fichier: null, tache: null, cout: null, erreur: null, essais: 0, perime: false, avis: null, duree: null, avant: [] });

/** Deux images par personne : le visage serré, puis la tenue en pied faite d'après lui. Une grille de vues ferait des jumeaux à l'écran. */
export type Perso = { id: string; nom: string; age: string; role: string; apparence: string; tenue: string; voix: string; visuel: Visuel; pied: Visuel };
export type Lieu = { id: string; nom: string; description: string; visuel: Visuel };
export type Replique = { perso: string; texte: string; jeu: string };
export type RoleScene = "accroche" | "conflit" | "escalade" | "bascule" | "produit" | "resolution" | "appel";
export const ROLES: Record<RoleScene, string> = { accroche: "Accroche", conflit: "Conflit", escalade: "Escalade", bascule: "Bascule", produit: "Produit", resolution: "Résolution", appel: "Appel" };
export type MotEntendu = { m: string; t: number; fin: number };
export type Scene = {
  id: string; role: RoleScene; titre: string; duree: number; lieu: string; persos: string[]; action: string; repliques: Replique[]; ecran: string; produit: boolean;
  image: Visuel; plan: Visuel; /** La voix off de la scène, dans un récit raconté. */ voix: Visuel; /** Le plan agrandi en 1080p, quand la finition est demandée. */ hd: Visuel;
  /** La coupe au montage, en secondes du plan tourné. `fin` absente : jusqu'au bout. */
  coupe: { debut: number; fin: number | null }; /** Taillée à la main : le monteur n'y touche plus. */ coupeMain?: boolean;
  mots: MotEntendu[] | null; cachee: boolean; volume: number;
};
export type Accroche = { id: string; titre: string; action: string; repliques: Replique[]; ecran: string };
export type Rendu3D = "reel" | "3d";
export type SousTitres = "mots" | "sobre" | "aucun";
export type Reglages = {
  duree: number; langue: "fr" | "en"; format: Format; etape: Etape; modele: string | null;
  /** Qui dessine les images et qui tourne les plans : un identifiant de `EtatUsine.imagesDrama` et de `EtatUsine.plans` (« codex », « vidlab:muse-video-2 », « kie:kling »…). */
  images: string; plans: string; qualite: "brouillon" | "final";
  sousTitres: SousTitres; musique: boolean;
  /** Le rendu : comme une vraie vidéo, ou en 3D de film d'animation. Les deux qui scalent (mesure sur 35 gagnantes). */
  rendu: Rendu3D; /** Une histoire racontée à la première personne, en voix off, au lieu d'être dialoguée. */ recit: boolean; /** La mention « fiction » posée au début et sur la carte. */ mention: boolean;
  /** Tout enchaîner jusqu'au film, sans s'arrêter. `plafond` : les crédits que l'enchaînement a le droit de dépenser. */
  auto: boolean; plafond: number;
};
export type Rendu = { statut: EtatVisuel; fichier: string | null; affiche: string | null; duree: number | null; erreur: string | null; le: string | null; creation: string | null; controles: { regle: string; ok: boolean; detail?: string }[]; perime: boolean; /** L'avis du directeur, qui a regardé le film fini. */ avis?: { note: number; verdict: string; points: { scene: string; probleme: string; correction: string }[] } | null; };
export type Origine = { genre: "gagnante"; id: string; annonceur: string; lien: string | null; vignette: string | null } | null;
export type Phase = "ecriture" | "relecture" | "mise-en-scene" | "retouche" | "analyse" | null;
export type Drama = {
  idee: string; titre: string; logline: string; ressort: string; origine: Origine;
  reglages: Reglages; persos: Perso[]; lieux: Lieu[]; scenes: Scene[]; accroches: Accroche[];
  carte: { titre: string; ligne: string; bouton: string }; annonce: { texte: string; titre: string; description: string };
  note: number | null; critique: string[];
  /** Ce que l'agent est en train de faire, en clair. */
  phase: Phase; etapeDite: string; erreur: string | null;
  musique: { statut: EtatVisuel; fichier: string | null; style: string; tache: string | null; volume: number };
  rendu: Rendu;
  /** Le fil avec l'agent : ce qu'on lui a demandé, ce qu'il a changé. */
  fil: { de: "moi" | "agent"; texte: string; le: string }[];
  depense: number;
  /** Le passage du monteur, et les prises qu'il a vues. */ calage?: "file" | "cours" | "fait"; prisesCalees?: string;
};
export type DramaVue = { id: string; version: number; contexte: RefContexte & { nom: string }; maj: string; doc: Drama; devis: Devis; modele: string | null };
export type DramaLigne = { id: string; titre: string; contexte: RefContexte & { nom: string }; maj: string; vignette: string | null; etat: string; duree: number; scenes: number; pret: boolean; enCours: boolean };
/** Ce que coûte ce qui reste à faire, en crédits (1 crédit = 0,005 $, l'unité de toute l'usine). */
export type Devis = { images: number; plans: number; /** Musique et passage en 1080p, au montage. */ finition: number };

/** Un moteur qui tourne les plans. `seconde` : crédits par seconde tournée, son compris ; `conseille` : dans la liste courte ; `pret` : sa clé est posée. */
export type MoteurPlan = { id: string; nom: string; maison: string; phrase: string; seconde: number; min: number; max: number; source: "vidlab" | "kie"; conseille: boolean; pret: boolean };
/** Un moteur qui dessine le casting, les décors et les images clés. Il doit savoir partir d'images de référence (le même visage d'un plan à l'autre). `image` : crédits par image. */
export type MoteurImage = { id: string; nom: string; maison: string; phrase: string; image: number; source: "codex" | "vidlab" | "kie"; conseille: boolean; pret: boolean };
export const PLANS_DEFAUT = "vidlab:muse-video-2";
export const IMAGES_DEFAUT = "codex";
/** Les durées proposées dans la barre. */
export const DUREES = [30, 60, 90, 120, 180, 240, 360] as const;
export const dureeDite = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60}` : ""}`);
export const REGLAGES_DRAMA: Reglages = { duree: 60, langue: "en", format: "9:16", etape: "tofu", modele: null, images: IMAGES_DEFAUT, plans: PLANS_DEFAUT, qualite: "brouillon", sousTitres: "sobre", musique: true, rendu: "reel", recit: false, mention: true, auto: false, plafond: 0 };

/** La durée d'une scène au montage. */
/** Le narrateur d'un récit : une voix, jamais une personne à l'image. */
export const NARRATEUR = "narrateur";
export const dureeScene = (s: Scene): number => {
  const pleine = s.plan.duree ?? s.duree;
  return Math.max(0.3, (s.coupe.fin ?? pleine) - s.coupe.debut);
};
export const visibles = (d: Drama) => d.scenes.filter((s) => !s.cachee);
export const dureeFilm = (d: Drama): number => visibles(d).reduce((n, s) => n + dureeScene(s), 0);
/** Ce qu'il reste à faire : c'est lui qui nomme l'unique bouton principal de l'éditeur. */
export type Suite = "ecrire" | "images" | "plans" | "monter" | "pret";
export function suiteDe(d: Drama): Suite {
  if (!d.scenes.length) return "ecrire";
  const s = visibles(d), a = (v: Visuel) => v.statut === "pret";
  if (s.some((x) => !a(x.image) && !a(x.plan))) return "images";
  if (s.some((x) => !a(x.plan))) return "plans";
  return d.rendu.statut === "pret" && !d.rendu.perime ? "pret" : "monter";
}
/** Toutes les images du décor et du casting. */
export const decorDe = (d: Drama): Visuel[] => [...d.persos.flatMap((p) => [p.visuel, p.pied]), ...d.lieux.map((l) => l.visuel)];
export const enTravail = (d: Drama) => Boolean(d.phase) || d.calage === "file" || d.calage === "cours" || decorDe(d).some((v) => v.statut === "file" || v.statut === "cours") || d.scenes.some((s) => [s.image, s.plan].some((v) => v.statut === "file" || v.statut === "cours")) || d.rendu.statut === "file" || d.rendu.statut === "cours" || d.musique.statut === "cours" || d.musique.statut === "file";

// ───────── Les sous-titres : même découpe à l’aperçu et dans le film ─────────
/** Des groupes de 2 à 4 mots, coupés sur la ponctuation et les silences. */
export function grouperMots(ms: MotEntendu[], max = 4, signes = 20): MotEntendu[][] {
  // D'abord les souffles : une phrase, ou ce qui précède un silence.
  const souffles: MotEntendu[][] = [];
  for (const m of ms) { const c = souffles.at(-1), d = c?.at(-1); if (!c || !d || /[.!?…]["”’]?$/.test(d.m) || m.t - d.fin > 0.6) souffles.push([m]); else c.push(m); }
  // Puis chaque souffle en parts égales : jamais un mot orphelin à la fin d'une phrase.
  return souffles.flatMap((s) => {
    const long = s.reduce((n, x) => n + x.m.length + 1, 0), parts = Math.max(1, Math.ceil(s.length / max), Math.ceil(long / (signes * 1.15)));
    const g: MotEntendu[][] = [[]]; let vu = 0;
    for (const m of s) { if (g.at(-1)!.length && g.length < parts && vu + m.m.length / 2 > (long / parts) * g.length) g.push([]); g.at(-1)!.push(m); vu += m.m.length + 1; }
    return g;
  });
}
