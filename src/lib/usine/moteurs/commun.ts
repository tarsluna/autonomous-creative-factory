import { lireFichierPublic } from "../pieces-web";
import type { Format } from "../types";

export type Reference = { octets: Buffer; role: string };
/** Le début de consigne qui dit au modèle ce que montre chaque image jointe. */
export const presenterReferences = (rs: Reference[]) => rs.length ? "REFERENCE IMAGES, in order. " + rs.map((r, i) => `Image ${i + 1}: ${r.role}`).join(" ") + " Never reproduce any wording, brand or person seen in a reference unless its role says so.\n\n" : "";

export type DemandeImage = {
  /** Montant total communiqué pour cette tâche, y compris si le fichier reste à récupérer. */
  facturer?: (cout: number | null) => Promise<void>;
  /** JPEG assaini fourni pour une retouche. Le moteur doit accepter la référence ou refuser le travail. */
  retouche?: Buffer;
  /** Masque PNG binaire. Les pixels blancs délimitent la retouche dans le JPEG. */
  masque?: Buffer;
  prompt: string; format: Format; tache: string | null; suivre: (tache: string, modele: string) => Promise<void>; /** Une vraie photo à garder (le visage du fondateur). Kie et VidLab. */ reference?: Buffer | null;
  /** Images que le modèle doit regarder avant de dessiner : le produit réel, la composition à suivre. Chacune dit son rôle, en anglais. */
  references?: Reference[];
  /** La personne qui a lancé la création. */ acteur?: string | null;
  /** Le modèle choisi chez le moteur (VidLab). Sans lui : celui d'office. */ modele?: string | null;
};
/** `depart` : la première image du film ; `references` et `audios` : ce que le film doit suivre (jamais avec `depart`) ; `cadre` : un cadre hors des trois formats. */
export type DemandeVideo = Omit<DemandeImage, "references"> & { duree: number; son: boolean; depart?: string; references?: string[]; audios?: string[]; cadre?: string };
/** `url` : l'adresse publique du fichier chez le moteur, pour le donner à un autre modèle sans le renvoyer. */
export type Rendu = { octets: Buffer; mime: string; modele: string; cout: number | null; url?: string };

export const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Interroge jusqu'à une réponse non nulle. Une erreur marquée `definitif` arrête ; les autres (réseau) se retentent. */
export async function attendre<T>(lire: () => Promise<T | null>, chaque: number, ms: number): Promise<T> {
  const fin = Date.now() + ms;
  let rates = 0;
  while (Date.now() < fin) {
    try { const r = await lire(); if (r !== null) return r; rates = 0; }
    catch (e) { if ((e as { definitif?: boolean }).definitif || ++rates > 8) throw e; }
    await dormir(chaque);
  }
  throw new Error("Le moteur n’a pas répondu à temps. Relancer reprend la même tâche.");
}
const MAX = 300 * 1024 * 1024;
export async function telecharger(url: string, maximum = MAX): Promise<Buffer> {
  if (!Number.isSafeInteger(maximum) || maximum < 1 || maximum > MAX) throw new Error("Limite de téléchargement invalide.");
  return lireFichierPublic(url, maximum);
}
