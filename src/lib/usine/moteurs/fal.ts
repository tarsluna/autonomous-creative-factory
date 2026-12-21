import { cleMoteur } from "../cles";
import { taille, type Format } from "../types";
import { attendre, telecharger, type DemandeImage, type DemandeVideo, type Rendu } from "./commun";

/** Fal, par sa file d'attente : les mêmes modèles que Kie (GPT Image 2.6, Seedance 2.5). S'ouvre dès que la clé FAL_KEY est posée. */
const FILE = "https://queue.fal.run";
export const MODELE_IMAGE = "openai/gpt-image-2.6/sunburst/text-to-image";
export const MODELE_VIDEO = "bytedance/seedance-2.5/text-to-video";

async function appel<T>(url: string, init: RequestInit = {}): Promise<T> {
  const cle = await cleMoteur("FAL_KEY");
  if (!cle) throw new Error("La clé Fal n’est pas reliée.");
  // La clé ne part que chez Fal, même si une réponse donnait une autre adresse.
  if (new URL(url).hostname !== "queue.fal.run") throw new Error("Adresse Fal refusée.");
  const r = await fetch(url, { ...init, headers: { authorization: `Key ${cle}`, "content-type": "application/json" }, signal: AbortSignal.timeout(60_000) });
  const j = (await r.json().catch(() => ({}))) as T & { detail?: unknown };
  if (!r.ok) throw Object.assign(new Error(`Fal a refusé (${r.status}) : ${JSON.stringify(j.detail ?? "").slice(0, 160)}`), { definitif: r.status < 500 && r.status !== 429 });
  return j;
}
/** `tache` garde l'adresse de suivi : c'est elle qu'on relit après un redémarrage. */
async function produire<T>(modele: string, entree: Record<string, unknown>, d: Pick<DemandeImage, "tache" | "suivre" | "facturer">, ms: number): Promise<T> {
  let base = d.tache;
  if (!base) {
    const r = await appel<{ request_id?: string; response_url?: string }>(`${FILE}/${modele}`, { method: "POST", body: JSON.stringify(entree) });
    if (!r.response_url) throw new Error("Fal n’a pas créé la tâche.");
    base = r.response_url;
    await d.suivre(base, modele);
  }
  const suivi = base;
  await attendre(async () => { const s = await appel<{ status?: string }>(`${suivi}/status`); return s.status === "COMPLETED" ? true : null; }, 5_000, ms);
  return appel<T>(suivi);
}
const PIXELS: Record<Format, { width: number; height: number }> = { "4:5": { width: 1600, height: 2000 }, "9:16": { width: 1152, height: 2048 }, "1:1": { width: 1600, height: 1600 }, "16:9": { width: 2048, height: 1152 } };
export async function image(d: DemandeImage): Promise<Rendu> {
  const r = await produire<{ images?: { url: string }[] }>(MODELE_IMAGE, { prompt: d.prompt, image_size: PIXELS[d.format], quality: "high", background: "opaque", num_images: 1, output_format: "png" }, d, 25 * 60_000);
  if (!r.images?.[0]?.url) throw new Error("Fal n’a pas rendu d’image.");
  return { octets: await telecharger(r.images[0].url), mime: "image/png", modele: MODELE_IMAGE, cout: null };
}
export async function video(d: DemandeVideo): Promise<Rendu> {
  if (d.depart || d.references?.length || d.audios?.length) throw new Error("Ce template passe par Kie : Fal ne prend ici ni image de départ ni référence.");
  const l = taille(d.format);
  const r = await produire<{ video?: { url: string } }>(MODELE_VIDEO, { prompt: d.prompt, resolution: "480p", duration: String(d.duree), aspect_ratio: l.l === l.h ? "1:1" : d.format === "9:16" ? "9:16" : "3:4", generate_audio: d.son }, d, 40 * 60_000);
  if (!r.video?.url) throw new Error("Fal n’a pas rendu de vidéo.");
  return { octets: await telecharger(r.video.url), mime: "video/mp4", modele: `${MODELE_VIDEO} (480p)`, cout: null, url: r.video.url };
}
