import { getObject, putObject } from "@/lib/storage";

/** Les fichiers d'un drama : jamais remplacés, chaque essai a le sien. */
export const cleDe = (id: string, nom: string) => `equipe/usine/dramas/${id}/${nom}`;
const N = /^[a-z0-9][a-z0-9._-]{0,100}$/i;
export const nomSur = (nom: string) => N.test(nom) && !nom.includes("..");
const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", mp4: "video/mp4", mp3: "audio/mpeg", json: "application/json" };
export const mimeDe = (nom: string) => MIME[nom.split(".").pop() ?? ""] ?? "application/octet-stream";
export async function ranger(id: string, base: string, extension: string, octets: Buffer): Promise<string> {
  const nom = `${base}-${Date.now().toString(36)}.${extension}`;
  await putObject(cleDe(id, nom), octets, mimeDe(nom));
  return nom;
}
export const prendre = (id: string, nom: string) => getObject(cleDe(id, nom));
