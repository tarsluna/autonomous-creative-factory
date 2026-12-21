import { cleMoteur } from "../cles";
import { programme } from "../commandes";
import type { Template } from "../templates";
import { coutRecette } from "../templates-video";
import type { EtatMoteur, Media, MoteurId } from "../types";
import * as codex from "./codex";
import type { DemandeImage, Rendu } from "./commun";
import { lieuCodex } from "./codex-lieu";
import * as fal from "./fal";
import * as kie from "./kie";
import { raisonIndisponible } from "./motion";
import { etatPexels } from "./pexels";
import * as vidlab from "./vidlab";

export const MOTEURS_IMAGE = { codex, vidlab, kie, fal };
export const MOTEURS_VIDEO = { vidlab, kie, fal };
/** Combien de créations à la fois par moteur. Motion occupe le processeur : une seule. */
export const CAPACITE: Record<MoteurId, number> = { codex: 4, vidlab: 8, kie: 6, fal: 6, motion: 1, agent: 0 };

let soldeV: { at: number; n: number | null } | null = null;
/** Le solde VidLab en dollars, relu au plus une fois par minute. `frais` : après une clé changée. */
export async function soldeVidlab(frais = false): Promise<number | null> {
  if (!frais && soldeV && Date.now() - soldeV.at < 60_000) return soldeV.n;
  const n = await vidlab.solde().catch(() => null);
  soldeV = { at: Date.now(), n };
  return n;
}

let solde: { at: number; n: number | null } | null = null;
async function soldeKie(): Promise<number | null> {
  if (solde && Date.now() - solde.at < 60_000) return solde.n;
  const n = await kie.credits().catch(() => null);
  solde = { at: Date.now(), n };
  return n;
}
/** L'état de chaque moteur : prêt ou non, et pourquoi. `_acteur` reste pour les appels existants. */
export async function etatMoteurs(_acteur?: string | null): Promise<EtatMoteur[]> {
  const [k, f, v] = await Promise.all([cleMoteur("KIE_API_KEY"), cleMoteur("FAL_KEY"), cleMoteur("VIDLAB_API_KEY")]);
  // Le catalogue se lit sans clé : les modèles se voient avant même que la clé soit posée.
  const [usd, images, videos] = await Promise.all([v ? soldeVidlab() : null, vidlab.modelesDe("image"), vidlab.modelesDe("video")]);
  const motion = raisonIndisponible();
  const cx = lieuCodex() !== "poste" ? "Codex est coupé (USINE_CODEX=non)." : !programme("codex") ? "Codex n’est pas installé ici." : codex.raisonEpuise();
  return [
    { id: "codex", nom: "Codex", phrase: "GPT Image, forfait ChatGPT, sans crédit", medias: ["image"], pret: !cx, raison: cx, credits: null },
    { id: "vidlab", nom: "VidLab", phrase: "Muse Video, Seedance, Kling, Veo, GPT Image : le modèle se choisit", medias: ["image", "video"], pret: Boolean(v), raison: v ? null : "Clé VidLab à relier dans Connexions.", credits: usd === null ? null : Math.round(vidlab.enCredits(usd)), modeles: [...images, ...videos] },
    { id: "kie", nom: "Kie", phrase: "GPT Image 2.6, Seedance 2.5 et Grok Imagine", medias: ["image", "video"], pret: Boolean(k), raison: k ? null : "Clé Kie à relier dans Connexions.", credits: k ? await soldeKie() : null },
    { id: "fal", nom: "Fal", phrase: "GPT Image 2.6 et Seedance 2.5", medias: ["image", "video"], pret: Boolean(f), raison: f ? null : "Clé Fal à poser (variable FAL_KEY).", credits: null },
    { id: "motion", nom: "Motion", phrase: "Texte animé sur place, sans crédit", medias: ["video"], pret: !motion, raison: motion, credits: null },
  ];
}
/** Une retouche d'image : Kie quand sa clé est posée (il lit le masque comme un vrai masque), sinon VidLab, à qui le masque est donné en seconde image. Une tâche commencée finit chez le même. */
export async function retoucher(d: DemandeImage): Promise<Rendu> {
  const chezVidlab = d.tache ? d.tache.startsWith("vidlab") : !(await cleMoteur("KIE_API_KEY"));
  if (chezVidlab && !(await cleMoteur("VIDLAB_API_KEY"))) throw new Error("Aucune clé pour la retouche. Ajoute une clé VidLab ou Kie dans Connexions.");
  return chezVidlab ? vidlab.image(d) : kie.image(d);
}
/** Les banques vidéo disponibles sans configuration supplémentaire. */
export const etatBanques = etatPexels;
/** Le moteur d'une création : celui demandé si le template le permet, sinon le premier que le template accepte et qui est prêt. */
export function moteurDe(t: Template, voulu: MoteurId, etats: EtatMoteur[]): MoteurId {
  if (t.moteurs.includes(voulu) && etats.some((e) => e.id === voulu && e.pret)) return voulu;
  return t.moteurs.find((m) => m === "agent" || etats.some((e) => e.id === m && e.pret)) ?? t.moteurs[0]!;
}
export const moteurParDefaut = (media: Media, etats: EtatMoteur[]): MoteurId => {
  const ordre: MoteurId[] = media === "image" ? ["codex", "vidlab", "kie", "fal"] : ["motion", "vidlab", "kie", "fal"];
  return ordre.find((m) => etats.some((e) => e.id === m && e.pret)) ?? ordre[0]!;
};
/** Le moteur des images de fond d'une scène Motion : Codex tant qu'il répond, sinon VidLab si sa clé est posée, sinon Kie. */
export const moteurFond = (): "codex" | "vidlab" | "kie" => (lieuCodex() === "poste" && programme("codex") && !codex.retour() ? "codex" : process.env.VIDLAB_API_KEY ? "vidlab" : "kie");
/** Le prix d'un modèle VidLab, lu dans le catalogue déjà chargé ; sans lui, celui du modèle d'office. */
function prixVidlab(media: "image" | "video", modele: string | null | undefined, etats?: EtatMoteur[]): number {
  const ms = etats?.find((e) => e.id === "vidlab")?.modeles?.filter((x) => x.media === media) ?? [];
  return (ms.find((x) => x.id === modele) ?? ms.find((x) => x.id === (media === "image" ? vidlab.IMAGE_DEFAUT : vidlab.VIDEO_DEFAUT)) ?? ms[0])?.prix ?? (media === "image" ? vidlab.CREDITS_IMAGE : vidlab.CREDITS_SECONDE);
}
/** Le coût attendu d'une création, en crédits (1 crédit = 0,005 $ ; 0 : sans crédit). `modele` et `etats` : pour VidLab, dont le prix dépend du modèle choisi. */
export function coutEstime(t: Template, m: MoteurId, modele?: string | null, etats?: EtatMoteur[]): number {
  if (t.cout !== undefined) return t.cout;
  if (m === "motion" && t.motion?.fond && moteurFond() === "kie") return kie.CREDITS_IMAGE;
  if (m === "motion" && t.motion?.fond && moteurFond() === "vidlab") return vidlab.CREDITS_IMAGE;
  if (m === "vidlab") return t.media === "image" ? Math.ceil(prixVidlab("image", modele, etats)) : Math.ceil(prixVidlab("video", modele, etats) * (t.duree ?? 5));
  if (m !== "kie") return 0;
  if (t.recette) return coutRecette(t);
  return t.media === "image" ? kie.CREDITS_IMAGE : kie.CREDITS_SECONDE * (t.duree ?? 5);
}
