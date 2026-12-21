import type { MoteurImage, MoteurPlan } from "./drama/types";
import type { Etape } from "./entonnoir";
export type { Etape } from "./entonnoir";
/** L'usine à créatives : les types partagés entre le serveur et l'écran. Aucune dépendance. */

/** `landing` : une page de capture (HTML, opt-in), servie par l'OS ; sa vignette est une capture de la page. */
export type Media = "image" | "video" | "landing";
export type Format = "4:5" | "9:16" | "1:1" | "16:9";
export const FORMATS: { id: Format; nom: string; aide: string; l: number; h: number }[] = [
  { id: "4:5", nom: "4:5", aide: "Fil d’actualité", l: 1080, h: 1350 },
  { id: "9:16", nom: "9:16", aide: "Stories et reels", l: 1080, h: 1920 },
  { id: "1:1", nom: "1:1", aide: "Carré", l: 1080, h: 1080 },
  { id: "16:9", nom: "16:9", aide: "Paysage, VSL", l: 1920, h: 1080 },
];
/** Le format des VSL : le paysage, jamais proposé pour une pub du fil. */
export const FORMAT_VSL: Format = "16:9";
/** Les formats qu'on choisit dans la barre pour une image ou une vidéo de pub. */
export const FORMATS_PUB = FORMATS.filter((f) => f.id !== FORMAT_VSL);

/**
 * Ce que la barre lance. Une VSL est une vidéo (média `video`) de la famille `vsl`, en 16:9, montée par l'agent motion ;
 * une landing est un média à part. Les identifiants de leurs templates commencent par `vsl-` et `lp-`.
 */
/** `drama` : un film joué, écrit à partir d'une big idea, fabriqué dans son propre éditeur (src/lib/usine/drama). */
export type Mode = "image" | "video" | "drama" | "landing" | "vsl";
export const MODES: Mode[] = ["image", "video", "drama", "landing", "vsl"];
export const estMode = (v: unknown): v is Mode => MODES.includes(v as Mode);
export const mediaDe = (m: Mode): Media => (m === "vsl" || m === "drama" ? "video" : m);
export const estDrama = (template: string) => template === "drama" || template.startsWith("dr-");
export const estIdVsl = (template: string) => template.startsWith("vsl-");
export const modeDe = (c: { media: Media; template: string }): Mode => (c.media === "landing" ? "landing" : c.media === "video" && estIdVsl(c.template) ? "vsl" : c.media === "video" && estDrama(c.template) ? "drama" : c.media);
/** Une VSL à la fois ; trois landing pages au plus (des variantes de la même offre). */
export const NOMBRE_MAX_MODE: Record<Mode, number> = { image: 10, video: 10, drama: 1, landing: 3, vsl: 1 };
export const taille = (f: Format) => FORMATS.find((x) => x.id === f) ?? FORMATS[0]!;
export const estFormat = (v: unknown): v is Format => FORMATS.some((f) => f.id === v);

/** Le nombre de créatives d'un lot : de 1 à 10, quatre par défaut . */
export const NOMBRE_MIN = 1;
export const NOMBRE_MAX = 10;
export const NOMBRE_DEFAUT = 4;
export const bornerNombre = (v: unknown) => { const n = Number(v); return v === null || v === undefined || v === "" || !Number.isFinite(n) ? NOMBRE_DEFAUT : Math.max(NOMBRE_MIN, Math.min(NOMBRE_MAX, Math.round(n))); };

export const nombreDuMode = (mode: Mode, valeur?: unknown) => Math.min(NOMBRE_MAX_MODE[mode], bornerNombre(valeur));

/** `client` : une marque enregistrée. `niche` et `offre` viennent de l'usine d'origine et ne servent pas ici. */
export type GenreContexte = "niche" | "client" | "offre";
export type RefContexte = { genre: GenreContexte; ref: string };
export type ContexteChoix = RefContexte & { nom: string; detail: string; complet: boolean; slug?: string | null };

export type MoteurId = "codex" | "vidlab" | "kie" | "fal" | "motion" | "agent";
export const estMoteur = (v: unknown): v is MoteurId => v === "codex" || v === "vidlab" || v === "kie" || v === "fal" || v === "motion" || v === "agent";
/** Un modèle qu'on peut choisir chez un moteur (VidLab). `prix` : en crédits (1 crédit = 0,005 $), par image ou par seconde de film. */
export type ModeleMoteur = { id: string; nom: string; maison: string; media: "image" | "video"; prix: number; phrase: string; conseille: boolean; /** Vidéo : les durées qu'il sait tourner. */ min?: number; max?: number };
export type EtatMoteur = { id: MoteurId; nom: string; phrase: string; medias: Media[]; pret: boolean; raison: string | null; credits: number | null; /** Ceux qu'on peut choisir ; le premier conseillé de chaque média est pris d'office. */ modeles?: ModeleMoteur[] };
/** Une banque d'images (Pexels, pour le b-roll) : prête, ou ce qu'il manque. `lien` : sa page, montrée à l'écran comme ses règles le demandent. */
export type EtatBanque = { id: "pexels" | "commons"; nom: string; phrase: string; pret: boolean; raison: string | null; lien: string };

/** Une famille de concepts du skill « creatives-statiques » : la règle de diversité d'un lot se compte dessus. */
export type Famille = "natif" | "typo" | "photo" | "objet" | "comparaison" | "editorial" | "papier" | "personne" | "instant" | "motion" | "film" | "ugc" | "cartoon" | "musique" | "dessin" | "detournement" | "vsl" | "landing" | "drama" | "offre" | "remake";
export const FAMILLES: Record<Famille, string> = {
  natif: "Natif écran", typo: "Typographique", photo: "Photo du métier", objet: "Objet imprimé",
  comparaison: "Comparaison", editorial: "Éditorial", papier: "Papier", personne: "Visage", instant: "Pris sur le vif", motion: "Motion", film: "Film",
  ugc: "Face caméra", cartoon: "Dessin animé", musique: "Chanson", dessin: "Dessin", detournement: "Objet détourné", vsl: "VSL", landing: "Landing page", drama: "Drama", offre: "Offre", remake: "Remake",
};

export type TypeChamp = "texte" | "lignes" | "messages" | "notifs" | "paires";
export type Champ = { cle: string; nom: string; type: TypeChamp; aide: string; min?: number; max?: number; signes?: number; facultatif?: boolean; /** Recopié mot pour mot d’un document, jamais écrit. */ source?: boolean };
export type Message = { de: "eux" | "nous"; texte: string };
export type Paire = { titre: string; texte: string };
export type Textes = Record<string, string | string[] | Message[] | Paire[]>;

/** Ce que le rédacteur rend pour une création : les textes de l'image, la ou les scènes (en anglais), l'annonce Meta. */
export type Concept = {
  titre: string; textes: Textes; scenes: Record<string, string>; accent: string;
  annonce: { texte: string; titre: string; description: string };
};
export type SkillLu = { nom: string; titre: string; source: "bibliotheque" | "depot"; version: number | null; empreinte: string; caracteres: number };
export type Controle = { regle: string; skill: string; ok: boolean; detail?: string; bloquant?: boolean };

export type StatutCreation = "attente" | "ecriture" | "generation" | "prete" | "echec" | "annulee" | "indisponible";
export type Creation = {
  /** Dernière version privée disponible et présence d'un tour encore en file. */
  version: number; retouche: boolean;
  id: string; lot: string | null; parent: string | null; media: Media; mode: Mode; template: string; templateNom: string; famille: Famille | null;
  contexte: RefContexte & { nom: string }; titre: string; format: Format; moteur: MoteurId; modele: string | null;
  statut: StatutCreation; erreur: string | null; largeur: number | null; hauteur: number | null; duree: number | null; favori: boolean;
  origine: "usine" | "import" | "agent"; vignette: string | null; url: string | null; date: string; debut: string | null; cout: number | null;
  /** Landing : son adresse sur ce serveur (`/f/<slug>`), son lien public entier, la VSL qu'elle porte (une création vidéo) et le nombre de contacts reçus. */
  page: { adresse: string | null; lien: string | null; vsl: string | null; contacts: number } | null;
  /** La campagne où cette créative a été envoyée (la dernière), et où elle en est. */
  pub: { campagne: string; statut: StatutEnvoi; fil: string | null } | null;
  /** Film confié à l'agent motion (VSL, film motion) : où il en est, dit par l'agent (« voix 3/7 », « rendu 40 % ») ou par la file (« en file »). */
  etape: string | null;
};
export type DetailCreation = Creation & {
  textes: Textes; annonce: Concept["annonce"] | null; prompt: string; skills: SkillLu[]; controles: Controle[];
  consigne: string; documents: { cle: string; titre: string }[]; redacteur: string | null; freres: string[]; telecharger: string | null; poids: number | null;
  /** Le funnel. Landing : ses derniers contacts (prénom et date seulement) et la VSL posée dessus. VSL : les landing pages qui la portent. */
  funnel?: FunnelCreation;
};
export type VslPosee = { id: string; titre: string; statut: StatutCreation; vignette: string | null };
export type FunnelCreation = {
  contacts: { prenom: string; date: string; transmis: boolean }[];
  vsl: VslPosee | null;
  pages: { id: string; titre: string; adresse: string | null; contacts: number }[];
};
/** `envoye` : l'agent Ads y travaille ; `a_creer` : l'ad set se crée ; `a_valider` : en pause, dans Review ; `en_ligne` : il diffuse. */
export type StatutEnvoi = "envoye" | "a_creer" | "a_valider" | "en_ligne" | "echec" | "annule";
/** Un compte publicitaire et ses campagnes (inutilisé dans cette version locale). */
export type CompteCampagnes = { compte: string; nom: string; client: string | null; agent: string; campagnes: { id: string; nom: string; active: boolean; budgetJour: number | null }[]; erreur: string | null };
export type EnvoiFait = { id: string; agent: string; conversation: string | null };
export type PageGalerie = { creations: Creation[]; suite: string | null; total: number };

/** La pub gagnante dont un template reprend la forme : qui l'a diffusée, combien de temps, où la revoir. */
export type Inspiration = { annonceur: string; lien: string | null; jours: number | null; duplicatas: number | null; depense?: number | null; pourquoi: string };
export type TemplateVue = {
  /** Sa place dans l'entonnoir, et la raison pour laquelle il a été retiré du choix courant. */
  etape: Etape; archive: string | null; produit: boolean; inspirations: Inspiration[];
  id: string; nom: string; media: Media; mode: Mode; famille: Famille; idee: string; formats: Format[]; moteurs: MoteurId[];
  skills: string[]; pro: boolean; grandPublic: boolean; surChoix: boolean; visage: boolean; exemple: string | null; film: string | null; faites: number;
  /** La part du film en b-roll Pexels : 0 (aucun), 0,5 (face caméra), 1 (tout le film). */
  broll: number;
  voixEleven?: boolean;
};
export type EtatUsine = {
  /** Les moteurs qui tournent les plans d'un drama, avec leur prix à la seconde. */ plans: MoteurPlan[]; /** Ceux qui dessinent son casting et ses images clés. */ imagesDrama: MoteurImage[];
  modifiable: boolean;
  templates: TemplateVue[]; moteurs: EtatMoteur[]; banques: EtatBanque[]; niches: ContexteChoix[]; /** Les marques enregistrées (écran « Marques »). */ clients: ContexteChoix[];
  enCours: number; total: number; redacteur: { nom: string; pret: boolean };
};
export type LotCree = { lot: string; creations: string[] };
