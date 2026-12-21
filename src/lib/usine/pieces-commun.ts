import { Mo, PIECES_MAX, POIDS_MAX, poids, TYPES_PIECES } from "@/lib/os/pieces-commun";

export { PIECES_MAX };
export type GenreReference = "image" | "video" | "pdf" | "texte" | "lien";
export type PieceUsine = { id: string; nom: string; genre: GenreReference; octets: number };
export type ReferenceLue = Pick<PieceUsine, "id" | "nom" | "genre"> & { texte: string };

export const LIMITES = { ...POIDS_MAX, video: 50 * Mo, texte: Mo, lien: Mo };
export const TYPES = [
  ...TYPES_PIECES,
  { mime: "video/mp4", ext: "mp4", genre: "video" },
  { mime: "video/quicktime", ext: "mov", genre: "video" },
  { mime: "video/webm", ext: "webm", genre: "video" },
  { mime: "text/plain", ext: "txt", genre: "texte" },
  { mime: "text/markdown", ext: "md", genre: "texte" },
  { mime: "text/csv", ext: "csv", genre: "texte" },
] as const;
export const ACCEPTE = [...TYPES.flatMap(t => [t.mime, "." + t.ext]), ".jpeg"].join(",");

export function typeAnnonce(nom: string, mime: string) {
  const ext = /\.([a-z0-9]+)$/i.exec(nom)?.[1]?.toLowerCase();
  const annonce = mime.split(";")[0]!.trim().toLowerCase();
  const type = ext ? TYPES.find(t => t.ext === (ext === "jpeg" ? "jpg" : ext)) : TYPES.find(t => t.mime === annonce);
  if (!type || !annonce || annonce === "application/octet-stream" || annonce === type.mime) return type;
  if (type.genre === "texte" && ["text/plain", "text/x-markdown", "application/vnd.ms-excel"].includes(annonce)) return type;
  return undefined;
}

export function refusFichier(fichier: Pick<File, "name" | "size" | "type">): string | null {
  const t = typeAnnonce(fichier.name, fichier.type);
  if (!t) return "Choisis une image (PNG, JPEG, WebP, GIF), une vidéo (MP4, MOV, WebM), un PDF ou du texte (TXT, MD, CSV).";
  if (!fichier.size) return "Ce fichier est vide.";
  return fichier.size > LIMITES[t.genre] ? "Ce fichier dépasse la limite de " + poids(LIMITES[t.genre]) + "." : null;
}
