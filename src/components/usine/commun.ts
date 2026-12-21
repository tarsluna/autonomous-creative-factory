import { estEtape, type Etape } from "@/lib/usine/entonnoir";
import { IMAGES_DEFAUT, PLANS_DEFAUT, REGLAGES_DRAMA, type MoteurImage, type MoteurPlan, type Reglages as ReglagesDrama } from "@/lib/usine/drama/types";
import { FORMATS, FORMAT_VSL, NOMBRE_MAX_MODE, estMode, mediaDe, type ContexteChoix, type Creation, type EtatUsine, type Format, type Media, type Mode, type ModeleMoteur, type MoteurId, type RefContexte, type TemplateVue } from "@/lib/usine/types";

/**
 * Les réglages du prochain lot, gardés d'une visite à l'autre. `mode` : ce que la barre lance (statique, vidéo, landing, VSL).
 * `vsl` : la VSL posée dans la landing : l'identifiant d'une VSL de la galerie, ou `nouvelle:<template>` pour la créer avec (un funnel entier).
 */
export type Reglages = {
  mode: Mode; contexte: RefContexte | null; nombre: number; /** Le cadre d'une pub (jamais le 16:9, réservé aux VSL). */ format: Format; moteurs: Record<Media, MoteurId | null>;
  /** L'étape de l'entonnoir : elle filtre les templates et le tirage au sort. */ etape: Etape | null; templates: string[]; consigne: string; documents: { cle: string; titre: string }[]; vsl: string | null; vslNom: string;
  /** Le mode Drama : durée, moteur des plans, qualité. */ drama: Pick<ReglagesDrama, "duree" | "plans" | "qualite" | "images" | "rendu" | "recit">;
  /** Le modèle choisi chez VidLab, par média ; vide : celui d'office. */ modeles: { image: string | null; video: string | null };
  /** La version de ces réglages gardés (voir lireReglages). */ v?: number;
};
const VERSION = 1;
export const REGLAGES: Reglages = { v: VERSION, mode: "image", contexte: null, nombre: 1, format: "4:5", moteurs: { image: "codex", video: null, landing: null }, etape: null, drama: { duree: REGLAGES_DRAMA.duree, plans: REGLAGES_DRAMA.plans, qualite: REGLAGES_DRAMA.qualite, images: REGLAGES_DRAMA.images, rendu: REGLAGES_DRAMA.rendu, recit: REGLAGES_DRAMA.recit }, templates: [], consigne: "", documents: [], vsl: null, vslNom: "", modeles: { image: null, video: null } };
const CLE = "usine:reglages";
export function lireReglages(): Reglages {
  try {
    const r = JSON.parse(localStorage.getItem(CLE) ?? "{}");
    const lu: unknown = estMode(r.mode) ? r.mode : estMode(r.media) ? r.media : REGLAGES.mode;
    // Les modes landing et VSL n'existent pas dans cette usine : un réglage gardé ailleurs revient au statique.
    const mode: Mode = lu === "video" || lu === "drama" ? lu : "image";
    const format = FORMATS.some((f) => f.id === r.format && f.id !== FORMAT_VSL) ? r.format : REGLAGES.format;
    const moteurs = { ...REGLAGES.moteurs, ...r.moteurs };
    const lireModele = (v: unknown) => (typeof v === "string" ? v.slice(0, 60) : null), modeles = { image: lireModele(r.modeles?.image), video: lireModele(r.modeles?.video) };
    return { ...REGLAGES, ...r, v: VERSION, mode, format, moteurs, modeles, etape: estEtape(r.etape) ? r.etape : null, drama: { ...REGLAGES.drama, ...r.drama }, consigne: "", vsl: typeof r.vsl === "string" ? r.vsl : null, vslNom: typeof r.vslNom === "string" ? r.vslNom : "" };
  } catch { return REGLAGES; }
}
/** Le média, le format et le nombre que ce mode lance vraiment : une VSL est une vidéo en 16:9, une à la fois ; une landing n'a pas de cadre. */
export const mediaDeReglages = (r: Pick<Reglages, "mode">): Media => mediaDe(r.mode);
export const formatDe = (r: Pick<Reglages, "mode" | "format">): Format => (r.mode === "vsl" ? FORMAT_VSL : r.mode === "landing" ? "4:5" : r.format);
export const nombreDe = (r: Pick<Reglages, "mode" | "nombre">): number => Math.max(1, Math.min(NOMBRE_MAX_MODE[r.mode], r.nombre));
export const garderReglages = (r: Reglages) => { try { localStorage.setItem(CLE, JSON.stringify(r)); } catch { /* navigation privée */ } };

export const memeContexte = (a: RefContexte | null, b: RefContexte | null) => Boolean(a && b && a.genre === b.genre && a.ref === b.ref);
export const trouverContexte = (e: EtatUsine | null, c: RefContexte | null): ContexteChoix | null => (!e || !c ? null : e.clients.find((x) => memeContexte(x, c)) ?? null);

/** Le moteur du lot : celui choisi s'il sait faire ce média, sinon le premier qui est prêt. Une VSL part chez l'agent motion, une landing se monte sur place. */
export function moteurActif(e: EtatUsine, r: Reglages): MoteurId {
  if (r.mode === "vsl") return "agent";
  if (r.mode === "landing") return "motion";
  const media = mediaDe(r.mode), voulu = r.moteurs[media];
  const bons = e.moteurs.filter((m) => m.medias.includes(media));
  if (voulu && bons.some((m) => m.id === voulu && m.pret)) return voulu;
  const ordre: MoteurId[] = media === "image" ? ["codex", "vidlab", "kie", "fal"] : ["motion", "vidlab", "kie", "fal"];
  return ordre.find((id) => bons.some((m) => m.id === id && m.pret)) ?? voulu ?? bons[0]!.id;
}
/** Les modèles qu'on peut choisir chez VidLab pour ce média, les conseillés d'abord. */
export const modelesVidlab = (e: EtatUsine, media: "image" | "video"): ModeleMoteur[] => (e.moteurs.find((m) => m.id === "vidlab")?.modeles ?? []).filter((m) => m.media === media);
/** Le modèle qui fera ce lot, quand VidLab le fait : celui choisi, sinon le premier conseillé. */
export function modeleActif(e: EtatUsine, r: Reglages): ModeleMoteur | null {
  if ((r.mode !== "image" && r.mode !== "video") || moteurActif(e, r) !== "vidlab") return null;
  const l = modelesVidlab(e, r.mode), voulu = r.modeles[r.mode];
  return l.find((m) => m.id === voulu) ?? l[0] ?? null;
}
const parmi = <T extends { id: string; pret: boolean }>(l: T[], id: string, defaut: string): T | null => l.find((p) => p.id === id && p.pret) ?? l.find((p) => p.id === defaut && p.pret) ?? l.find((p) => p.pret) ?? l.find((p) => p.id === id) ?? l[0] ?? null;
/** Qui tourne les plans et qui dessine les images d'un drama : le choix s'il est prêt, sinon celui d'office, sinon le premier prêt. */
export const planDe = (e: EtatUsine, id: string): MoteurPlan | null => parmi(e.plans, id, PLANS_DEFAUT);
export const imageDramaDe = (e: EtatUsine, id: string): MoteurImage | null => parmi(e.imagesDrama, id, IMAGES_DEFAUT);
export const credits = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${n >= 2 ? "crédits" : "crédit"}`;
/** Les templates de ce mode (ceux qu'on voit dans l'onglet Templates). */
export const duMode = (e: EtatUsine, mode: Mode): TemplateVue[] => e.templates.filter((t) => t.mode === mode);
export const tirables = (e: EtatUsine, r: Reglages): TemplateVue[] => { const m = moteurActif(e, r), f = formatDe(r); return e.templates.filter((t) => t.mode === r.mode && !t.surChoix && !t.archive && (!r.etape || t.etape === r.etape) && !(t.pro && r.contexte?.genre === "client") && !(t.grandPublic && r.contexte?.genre !== "client") && t.formats.includes(f) && t.moteurs.includes(m) && !t.visage); };

/** Un tirage varié : une famille ne revient qu'une fois toutes les autres passées. */
export function tirer(liste: TemplateVue[], n: number): string[] {
  const melange = <T,>(x: T[]) => { const l = [...x]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j]!, l[i]!]; } return l; };
  const pris: TemplateVue[] = [];
  let reste = melange(liste);
  while (pris.length < Math.min(n, liste.length)) {
    const compte = (f: string) => pris.filter((t) => t.famille === f).length;
    reste = [...reste].sort((a, b) => compte(a.famille) - compte(b.famille));
    pris.push(reste.shift()!);
  }
  return melange(pris).map((t) => t.id);
}

export const ratio = (c: Creation) => { if (c.largeur && c.hauteur) return c.largeur / c.hauteur; const f = FORMATS.find((x) => x.id === c.format)!; return f.l / f.h; };
export const enCours = (c: Creation) => c.statut === "ecriture" || c.statut === "attente" || c.statut === "generation";
export const ETATS: Record<Creation["statut"], string> = { ecriture: "Écriture des textes", attente: "Dans la file", generation: "Génération", prete: "Prête", echec: "Échec", annulee: "Annulée", indisponible: "Indisponible" };
export const minutes = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const pluriel = (n: number, un: string, des: string) => `${n} ${n > 1 ? des : un}`;

export function jourDe(iso: string): string {
  const d = new Date(iso), n = new Date(), z = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const j = Math.round((z(n) - z(d)) / 86_400_000);
  if (j <= 0) return "Aujourd’hui";
  if (j === 1) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (x) => x.toUpperCase());
}
