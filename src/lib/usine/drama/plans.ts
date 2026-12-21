import sharp from "sharp";
import { cleMoteur } from "../cles";
import { programme } from "../commandes";
import * as codex from "../moteurs/codex";
import { lieuCodex } from "../moteurs/codex-lieu";
import * as kie from "../moteurs/kie";
import { telecharger, type Reference, type Rendu } from "../moteurs/commun";
import * as vidlab from "../moteurs/vidlab";
import type { Format } from "../types";
import { IMAGES_DEFAUT, PLANS_DEFAUT, type MoteurImage, type MoteurPlan, type Reglages } from "./types";

/**
 * Qui tourne les plans et qui dessine les images d'un drama. VidLab d'abord : tout modèle vidéo de son catalogue qui sait partir d'une
 * image (Muse Video d'office, Seedance, Kling, Veo, Wan…) et tout modèle d'image qui suit des références. Kie reste en secours. Pour les
 * images, Codex passe devant quand il est installé (le forfait ChatGPT, 0 crédit).
 * Partir de l'image clé bat les références pour un drama : le cadre, les regards et la place de chacun sont déjà
 * fixés, donc personne ne joue face caméra. Le mode références ne sert qu'à Seedance par Kie.
 */
export type ModePlan = "depart" | "references";
type Pas = vidlab.Pas;
/** `cle` : l'image clé de la scène ; `references` : le casting et le décor, pour le mode références. */
export type Commande = { prompt: string; cle: Buffer; references: Reference[]; duree: number; format: Format };

type MoteurKie = MoteurPlan & { mode: ModePlan; modele: string; entree: (c: { prompt: string; cle: string; references: string[]; duree: number; format: Format }) => Record<string, unknown> };
const cadre = (f: Format) => (f === "4:5" ? "3:4" : f);
const KIE: MoteurKie[] = [
  { id: "kie:kling", nom: "Kling 4.5", maison: "Kuaishou, par Kie", phrase: "Coupes précises, voix justes, français compris", seconde: 8.8, min: 3, max: 15, source: "kie", conseille: false, pret: false, mode: "depart", modele: "kling-4.5-preview/image-to-video",
    entree: (c) => ({ prompt: `This is a ${c.duree}-second video. ${c.prompt}`, first_frame_url: c.cle, resolution: "480p", duration: c.duree }) },
  { id: "kie:seedance", nom: "Seedance 2.5", maison: "ByteDance, par Kie", phrase: "Le meilleur jeu d’acteur, trois fois le prix", seconde: 28, min: 4, max: 15, source: "kie", conseille: false, pret: false, mode: "depart", modele: "bytedance/seedance-2-5",
    entree: (c) => ({ prompt: c.prompt, first_frame_url: c.cle, aspect_ratio: "adaptive", resolution: "480p", duration: c.duree, generate_audio: true, output_format: "mp4" }) },
  { id: "kie:seedance-refs", nom: "Seedance, références", maison: "ByteDance, par Kie", phrase: "Pour un face caméra : part du casting, pas d’une image", seconde: 28, min: 4, max: 15, source: "kie", conseille: false, pret: false, mode: "references", modele: "bytedance/seedance-2-5",
    entree: (c) => ({ prompt: c.prompt, reference_image_urls: [...c.references, c.cle], omni_reference_task_type: "reference", aspect_ratio: cadre(c.format), resolution: "480p", duration: c.duree, generate_audio: true, output_format: "mp4" }) },
];
const IMAGE_KIE: MoteurImage = { id: "kie:gpt-image", nom: "GPT Image 2.6", maison: "OpenAI, par Kie", phrase: "Le même modèle, plus cher", image: kie.CREDITS_IMAGE, source: "kie", conseille: false, pret: false };

const IMAGE_CODEX: Omit<MoteurImage, "pret"> = { id: "codex", nom: "Codex", maison: "OpenAI, sur ce poste", phrase: "Forfait ChatGPT, 0 crédit", image: 0, source: "codex", conseille: true };
const codexPret = () => lieuCodex() === "poste" && Boolean(programme("codex")) && !codex.retour();

// ───────── Les listes, gardées en mémoire pour compter un devis sans attendre ─────────
const G = globalThis as unknown as { __dramaMoteurs?: { at: number; plans: MoteurPlan[]; images: MoteurImage[] } };
async function charger() {
  const c = G.__dramaMoteurs;
  if (c && Date.now() - c.at < 5_000) return c;
  const [v, k, videos, images, catalogue] = await Promise.all([cleMoteur("VIDLAB_API_KEY"), cleMoteur("KIE_API_KEY"), vidlab.modelesDe("video"), vidlab.modelesDe("image"), vidlab.catalogue()]);
  const fiche = new Map(catalogue.map((m) => [m.id, m]));
  const plans: MoteurPlan[] = [
    ...videos.filter((m) => { const f = fiche.get(m.id); return f && vidlab.partDuneImage(f); }).map((m): MoteurPlan => ({ id: `vidlab:${m.id}`, nom: m.nom, maison: m.maison, phrase: m.phrase, seconde: m.prix, min: m.min ?? 4, max: Math.min(m.max ?? 15, 30), source: "vidlab", conseille: m.conseille, pret: Boolean(v) })),
    ...KIE.map(({ entree: _e, modele: _m, mode: _o, ...m }) => ({ ...m, pret: Boolean(k) })),
  ];
  const dessins: MoteurImage[] = [
    { ...IMAGE_CODEX, pret: codexPret() },
    ...images.filter((m) => (fiche.get(m.id)?.params.images?.max ?? 0) >= 6).map((m): MoteurImage => ({ id: `vidlab:${m.id}`, nom: m.nom, maison: m.maison, phrase: m.phrase, image: m.prix, source: "vidlab", conseille: m.conseille, pret: Boolean(v) })),
    { ...IMAGE_KIE, pret: Boolean(k) },
  ];
  return (G.__dramaMoteurs = { at: Date.now(), plans, images: dessins });
}
export const oublierMoteurs = () => { G.__dramaMoteurs = undefined; };
export const moteursPlan = async (): Promise<MoteurPlan[]> => (await charger()).plans;
export const moteursImage = async (): Promise<MoteurImage[]> => (await charger()).images;
/** Le moteur demandé s'il est prêt, sinon celui d'office, sinon le premier prêt : une seule clé posée suffit toujours. */
const trouver = <T extends { id: string; pret: boolean }>(liste: T[], id: string, defaut: string): T | undefined => liste.find((m) => m.id === id && m.pret) ?? liste.find((m) => m.id === defaut && m.pret) ?? liste.find((m) => m.pret) ?? liste.find((m) => m.id === id) ?? liste[0];
/** La fiche d'un moteur de plan, lue en mémoire (elle l'est dès qu'un drama s'ouvre). Sans elle : Muse Video, 6 crédits la seconde. */
const SECOURS: MoteurPlan = { id: PLANS_DEFAUT, nom: "Muse Video 2", maison: "Meta", phrase: "", seconde: 6, min: 4, max: 30, source: "vidlab", conseille: true, pret: true };
export const moteurPlan = (id: string): MoteurPlan => trouver(G.__dramaMoteurs?.plans ?? [], id, PLANS_DEFAUT) ?? SECOURS;
export const moteurImage = (id: string): MoteurImage => trouver(G.__dramaMoteurs?.images ?? [], id, IMAGES_DEFAUT) ?? { ...IMAGE_CODEX, pret: true };
export const modePlan = (id: string): ModePlan => KIE.find((m) => m.id === moteurPlan(id).id)?.mode ?? "depart";
/** La durée qu'une scène aura vraiment chez ce moteur. */
export const dureeTournee = (id: string, duree: number) => { const m = moteurPlan(id); return Math.max(m.min, Math.min(m.max, Math.ceil(duree))); };
export const coutPlan = (r: Pick<Reglages, "plans">, duree: number) => Math.round(moteurPlan(r.plans).seconde * dureeTournee(r.plans, duree));
export const coutImage = (r: Pick<Reglages, "images">) => moteurImage(r.images).image;
/** Les identifiants qu'on a le droit de choisir : ceux des listes, prêts ou non (une clé peut arriver après). */
export async function reglagesSurs(r: Reglages): Promise<Reglages> {
  const c = await charger();
  return { ...r, plans: (trouver(c.plans, r.plans, PLANS_DEFAUT) ?? SECOURS).id, images: (trouver(c.images, r.images, IMAGES_DEFAUT) ?? IMAGE_KIE).id };
}

// ───────── Dessiner ─────────
export async function dessiner(id: string, d: { prompt: string; format: Format; references: Reference[] } & Pas): Promise<Rendu> {
  await charger();
  const m = moteurImage(id);
  if (!m.pret) throw new Error(m.source === "codex" ? "Codex n’est pas disponible, et aucune clé VidLab ou Kie n’est posée." : `${m.source === "vidlab" ? "La clé VidLab" : "La clé Kie"} n’est pas posée : les images ne peuvent pas être dessinées.`);
  // Une image déjà partie ailleurs (moteur changé entre deux essais) ne se reprend pas chez un autre fournisseur.
  const tache = d.tache && (m.source === "vidlab") === d.tache.startsWith("vidlab") ? d.tache : null;
  if (m.source === "codex") return codex.image({ ...d, tache });
  return m.source === "vidlab" ? vidlab.image({ ...d, tache, modele: m.id.slice("vidlab:".length) }) : kie.image({ ...d, tache });
}

// ───────── Tourner ─────────
const jpeg = (o: Buffer, l: number) => sharp(o).flatten({ background: "#ffffff" }).resize({ width: l, height: l, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer();
export async function tournerPlan(id: string, c: Commande, pas: Pas): Promise<{ octets: Buffer; cout: number; url: string }> {
  await charger();
  const m = moteurPlan(id), duree = dureeTournee(id, c.duree);
  if (!m.pret) throw new Error(`${m.source === "vidlab" ? "La clé VidLab" : "La clé Kie"} n’est pas posée : les plans ne peuvent pas être tournés.`);
  if (m.source === "vidlab") {
    // Une génération déjà partie garde son image de départ : on ne la redépose pas.
    const depart = /^vidlab:gen_/.test(pas.tache ?? "") ? "https://media.vidlab.ai/reprise" : await vidlab.deposer(await jpeg(c.cle, 1920), "image/jpeg", "image-cle.jpg");
    const r = await vidlab.tourner({ modele: m.id.slice("vidlab:".length), prompt: `This is a ${duree}-second video. ${c.prompt}`, duree, format: c.format, son: true, depart }, pas);
    return { octets: r.octets, cout: r.cout, url: r.url };
  }
  const k = KIE.find((x) => x.id === m.id)!, envoyer = async (o: Buffer) => kie.deposer(o, "jpg", "image/jpeg");
  const cle = pas.tache ? "" : await envoyer(await jpeg(c.cle, 1920)), references = pas.tache || k.mode !== "references" ? [] : await Promise.all(c.references.map((r) => envoyer(r.octets)));
  const fiche = await kie.tacheKie(k.modele, k.entree({ prompt: c.prompt, cle, references, duree, format: c.format }), pas, 45 * 60_000), url = kie.fichierDe(fiche);
  return { octets: await telecharger(url), cout: fiche.cout ?? k.seconde * duree, url };
}
/** La finition : le même plan, agrandi en 1080p sans toucher au jeu ni à la voix. Crédits par seconde. */
export const creditsFinition = async () => ((await cleMoteur("VIDLAB_API_KEY")) ? vidlab.PRIX_AGRANDIR : 1.5);
export const CREDITS_FINITION = 2;
export async function agrandir(video: Buffer, duree: number, pas: Pas): Promise<{ octets: Buffer; cout: number }> {
  if (await cleMoteur("VIDLAB_API_KEY")) {
    const url = /^vidlab:gen_/.test(pas.tache ?? "") ? "https://media.vidlab.ai/reprise" : await vidlab.deposer(video, "video/mp4", "plan.mp4");
    const r = await vidlab.agrandir(url, duree, pas);
    return { octets: r.octets, cout: r.cout || vidlab.PRIX_AGRANDIR * duree };
  }
  const fiche = await kie.tacheKie("video/upscale", { video_url: pas.tache ? "" : await kie.deposer(video, "mp4", "video/mp4"), resolution: "1080P" }, pas, 50 * 60_000);
  return { octets: await telecharger(kie.fichierDe(fiche)), cout: fiche.cout ?? 1.5 * duree };
}
