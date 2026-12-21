import { randomUUID } from "node:crypto";
import { PRIX_GROK_SECONDE } from "../templates-drama";
import { cleMoteur } from "../cles";
import type { Format } from "../types";
import { attendre, presenterReferences, telecharger, type DemandeImage, type DemandeVideo, type Rendu } from "./commun";

/** Kie : GPT Image 2.6 pour les images, Seedance 2.5 pour les films. Une tâche créée est notée aussitôt : une relance la reprend sans la repayer. */
const API = "https://api.kie.ai/api/v1";
const DEPOT = "https://kieai.redpandaai.co/api/file-stream-upload";
export const MODELE_IMAGE = "gpt-image-2-6/sunburst-text-to-image";
/** Le même modèle, qui part d'une vraie photo. */
export const MODELE_PHOTO = "gpt-image-2-6/sunburst-image-to-image";
export const MODELE_VIDEO = "bytedance/seedance-2-5";
/** Crédits relevés : 18 par image 2K ; 28 par seconde de vidéo 480p, 63 en 720p. */
export const CREDITS_IMAGE = 18;
export const CREDITS_SECONDE = 28;

async function appel<T>(chemin: string, init: RequestInit = {}, avantEnvoi?: () => Promise<void>): Promise<T> {
  const cle = await cleMoteur("KIE_API_KEY");
  if (!cle) throw new Error("La clé Kie n’est pas reliée.");
  await avantEnvoi?.();
  const r = await fetch(`${API}${chemin}`, { ...init, headers: { authorization: `Bearer ${cle}`, "content-type": "application/json" }, signal: AbortSignal.timeout(60_000) });
  const j = (await r.json().catch(() => ({}))) as { code?: number; msg?: string; data?: T };
  if (!r.ok || (j.code !== undefined && j.code !== 200)) {
    const code = r.ok ? j.code : r.status;
    const refus = avantEnvoi && code && code >= 400 && code < 500 && code !== 408;
    throw Object.assign(new Error(`Kie a refusé : ${String(j.msg ?? r.status).slice(0, 200)}`),
      refus ? { definitif:true, commandeRefusee:true } : {});
  }
  return j.data as T;
}
export const credits = async (): Promise<number | null> => { const n = Number(await appel<number>("/chat/credit")); return Number.isFinite(n) ? n : null; };

/** Le fournisseur ne donne son identifiant qu’après acceptation. Écrire
 * l’intention avant le POST permet de distinguer un départ incertain d’une
 * commande jamais lancée, même après un redémarrage. */
const ENVOI = "kie:envoi:";
export const envoiKieIncertain = (id?: string | null) => Boolean(id?.startsWith(ENVOI));
const verifierEnvoi = () => Object.assign(new Error("Vérifier la commande Kie avant de continuer. Accusé de réception manquant."), { controleFilm:true });

async function creer(modele: string, input: Record<string, unknown>, suivre: DemandeImage["suivre"]): Promise<string> {
  let envoye = false;
  try {
    const d = await appel<{ taskId?: string }>("/jobs/createTask", { method:"POST", body:JSON.stringify({ model:modele, input }) }, async () => {
      await suivre(ENVOI + randomUUID(),modele);
      envoye = true;
    });
    if (typeof d?.taskId !== "string" || !d.taskId.trim()) throw verifierEnvoi();
    return d.taskId;
  } catch (e) {
    if (!envoye || (e as {commandeRefusee?:boolean})?.commandeRefusee) throw e;
    throw verifierEnvoi();
  }
}
/** La fiche d'une tâche finie : `resultat` (le JSON rendu par le modèle), `reponse` (sa forme déjà lue, quand Kie la donne). */
export type Fiche = { resultat: Record<string, unknown>; reponse: unknown; cout: number | null };
async function finir(tache: string, ms: number): Promise<Fiche> {
  return attendre(async () => {
    const d = await appel<{ state?: string; resultJson?: string; response?: unknown; failMsg?: string; failCode?: string; creditsConsumed?: number }>(`/jobs/recordInfo?taskId=${encodeURIComponent(tache)}`);
    if (d?.state === "fail") throw Object.assign(new Error(`Kie : ${d.failMsg || d.failCode || "échec sans raison"}`), { definitif: true, commandeRefusee: true });
    if (d?.state !== "success") return null;
    let resultat: Record<string, unknown> = {};
    try { resultat = JSON.parse(d.resultJson || "{}") as Record<string, unknown>; } catch { /* résultat illisible */ }
    const cout = d.creditsConsumed;
    return { resultat, reponse: d.response ?? null, cout: typeof cout === "number" && Number.isFinite(cout) && cout >= 0 ? cout : null };
  }, 6_000, ms);
}
/** Une tâche de n'importe quel modèle de Kie : créée, ou reprise par son identifiant, puis attendue. Sert à la voix, à la musique, à l'écoute. */
export async function tacheKie(modele: string, entree: Record<string, unknown>, d: Pick<DemandeImage, "tache" | "suivre" | "facturer">, ms: number): Promise<Fiche & { tache: string }> {
  let tache = d.tache;
  if (envoiKieIncertain(tache)) throw verifierEnvoi();
  if (!tache) { tache = await creer(modele, entree, d.suivre); await d.suivre(tache, modele); }
  const fiche = await finir(tache, ms);
  // Le coût est acquis même si la réponse n'a pas d'URL ou si le téléchargement échoue.
  await d.facturer?.(fiche.cout);
  return { ...fiche, tache };
}
/** Comme `tacheKie`, pour un modèle qui peut répondre tout de suite, sans tâche (les paroles calées de Suno) : sa réponse est alors rendue telle quelle. */
export async function demandeKie(modele: string, entree: Record<string, unknown>, d: Pick<DemandeImage, "tache" | "suivre">, ms: number): Promise<Fiche & { tache: string | null }> {
  if (d.tache) return { ...(await finir(d.tache, ms)), tache: d.tache };
  const r = await appel<Record<string, unknown>>("/jobs/createTask", { method: "POST", body: JSON.stringify({ model: modele, input: entree }) });
  if (typeof r?.taskId === "string" && r.taskId) { await d.suivre(r.taskId, modele); return { ...(await finir(r.taskId, ms)), tache: r.taskId }; }
  return { resultat: r ?? {}, reponse: r ?? null, cout: null, tache: null };
}
/** Le premier fichier rendu par une tâche. */
export function fichierDe(f: Fiche): string {
  const urls = Array.isArray(f.resultat.resultUrls) ? (f.resultat.resultUrls as unknown[]) : [];
  // Un succès sans URL reste une commande payée. Seul un refus du fournisseur libère son identifiant.
  if (typeof urls[0] !== "string" || !urls[0].trim()) throw new Error("Kie : tâche réussie sans fichier. Relancer reprend la même tâche.");
  return urls[0];
}
/** Dépose un fichier chez Kie (gardé 24 h) pour le donner à un modèle : image de départ, chanson de référence. La clé ne part que là. */
export async function deposer(octets: Buffer, extension: string, mime: string): Promise<string> {
  const cle = await cleMoteur("KIE_API_KEY");
  if (!cle) throw new Error("La clé Kie n’est pas reliée.");
  const nom = `${randomUUID()}.${extension}`, f = new FormData();
  f.append("file", new Blob([new Uint8Array(octets)], { type: mime }), nom); f.append("uploadPath", "usine"); f.append("fileName", nom);
  const r = await fetch(DEPOT, { method: "POST", headers: { authorization: `Bearer ${cle}` }, body: f, signal: AbortSignal.timeout(120_000) });
  const j = (await r.json().catch(() => ({}))) as { msg?: string; data?: { downloadUrl?: string } };
  if (!r.ok || !j.data?.downloadUrl) throw new Error(`Kie a refusé le fichier : ${String(j.msg ?? r.status).slice(0, 160)}`);
  return j.data.downloadUrl;
}

export async function image(d: DemandeImage): Promise<Rendu> {
  const refs = d.references ?? [], modele = d.reference || refs.length ? MODELE_PHOTO : MODELE_IMAGE;
  const commun = { prompt: presenterReferences(refs) + d.prompt, aspect_ratio: d.format, resolution: "2K", quality: "high" };
  const jpeg = (o: Buffer) => deposer(o, "jpg", "image/jpeg");
  const entree = d.tache ? commun
    : refs.length ? { ...commun, input_urls: await Promise.all(refs.slice(0, 16).map((r) => jpeg(r.octets))) }
    : d.reference ? { ...commun, input_urls: [await jpeg(d.reference), ...(d.masque ? [await deposer(d.masque, "png", "image/png")] : [])] }
    : { ...commun, background: "opaque", output_format: "png" };
  const r = await tacheKie(modele, entree, d, 25 * 60_000);
  const url = fichierDe(r);
  return { octets: await telecharger(url), mime: "image/png", modele, cout: r.cout ?? CREDITS_IMAGE, url };
}
/** Seedance ne connaît pas le 4:5 : on filme en 3:4, le montage recadre. */
const CADRE: Record<Format, string> = { "4:5": "3:4", "9:16": "9:16", "1:1": "1:1", "16:9": "16:9" };
/** Ce que le film suit : sa première image, ou des références (image du personnage, chanson). Seedance refuse les deux ensemble, et un film parti d'une image prend le cadre de cette image (« adaptive ») : la recette la taille donc au cadre voulu. */
export const appuis = (d: Pick<DemandeVideo, "depart" | "references" | "audios">): Record<string, unknown> =>
  d.depart ? { first_frame_url: d.depart } : { ...(d.references?.length ? { reference_image_urls: d.references } : {}), ...(d.audios?.length ? { reference_audio_urls: d.audios } : {}) };
export const MODELE_GROK = "grok-imagine/text-to-video";
export function entreeGrok(d: Pick<DemandeVideo, "format" | "duree" | "prompt">) {
  if (d.format !== "9:16" || d.duree !== 10 || !d.prompt.trim()) throw new Error("Grok Imagine attend une fiction verticale de dix secondes.");
  return { prompt: d.prompt, aspect_ratio: d.format, mode: "normal", duration: String(d.duree), resolution: "1080p" };
}
export async function grok(d: DemandeVideo): Promise<Rendu> {
  const r = await tacheKie(MODELE_GROK, entreeGrok(d), d, 40 * 60_000);
  const url = fichierDe(r);
  return { octets: await telecharger(url), mime: "video/mp4", modele: "Grok Imagine (1080p)", cout: r.cout ?? PRIX_GROK_SECONDE * d.duree, url };
}
export async function video(d: DemandeVideo): Promise<Rendu> {
  const r = await tacheKie(MODELE_VIDEO, { prompt: d.prompt, aspect_ratio: d.depart ? "adaptive" : d.cadre ?? CADRE[d.format], duration: d.duree, resolution: "480p", draft: true, generate_audio: d.son, output_format: "mp4", ...appuis(d) }, d, 40 * 60_000);
  const url = fichierDe(r);
  return { octets: await telecharger(url), mime: "video/mp4", modele: `${MODELE_VIDEO} (480p)`, cout: r.cout ?? CREDITS_SECONDE * d.duree, url };
}
