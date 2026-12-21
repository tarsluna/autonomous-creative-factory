/**
 * Ce que l'inbox accepte comme pièce jointe. Partagé par l'écran (refus tout de suite, avant l'envoi) et par le serveur (qui
 * refait le même contrôle sur les octets reçus : le type annoncé par le navigateur ne compte jamais). Aucun import serveur ici.
 */
export type GenrePiece = "pdf" | "image";
export type TypePiece = { mime: string; ext: string; genre: GenrePiece; nom: string };

/** Les seuls types acceptés. Rien d'exécutable, rien qui porte du script (pas de SVG, pas de HTML, pas d'archive). */
export const TYPES_PIECES: readonly TypePiece[] = [
  { mime: "application/pdf", ext: "pdf", genre: "pdf", nom: "PDF" },
  { mime: "image/png", ext: "png", genre: "image", nom: "Image PNG" },
  { mime: "image/jpeg", ext: "jpg", genre: "image", nom: "Image JPEG" },
  { mime: "image/webp", ext: "webp", genre: "image", nom: "Image WebP" },
  { mime: "image/gif", ext: "gif", genre: "image", nom: "Image GIF" },
];
/** Ce que le sélecteur de fichiers propose. */
export const ACCEPTE = "application/pdf,image/png,image/jpeg,image/webp,image/gif,.pdf,.png,.jpg,.jpeg,.webp,.gif";
export const Mo = 1024 * 1024;
/** Poids maximal d'une pièce, par genre. */
export const POIDS_MAX: Record<GenrePiece, number> = { pdf: 20 * Mo, image: 10 * Mo };
/** Pièces par message. */
export const PIECES_MAX = 6;
/** Ce qu'il faut lire d'un fichier pour reconnaître son type. */
export const OCTETS_SIGNATURE = 16;

const commence = (o: Uint8Array, signature: number[], a = 0) => o.length >= a + signature.length && signature.every((v, i) => o[a + i] === v);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** Le type réel d'un fichier, lu dans ses premiers octets. `null` : ce n'est aucun des types acceptés. */
export function typeReel(octets: Uint8Array): TypePiece | null {
  const de = (mime: string) => TYPES_PIECES.find((t) => t.mime === mime) ?? null;
  if (commence(octets, ascii("%PDF-"))) return de("application/pdf");
  if (commence(octets, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return de("image/png");
  if (commence(octets, [0xff, 0xd8, 0xff])) return de("image/jpeg");
  if (commence(octets, ascii("RIFF")) && commence(octets, ascii("WEBP"), 8)) return de("image/webp");
  if (commence(octets, ascii("GIF87a")) || commence(octets, ascii("GIF89a"))) return de("image/gif");
  return null;
}

/** « 340 Ko », « 1,2 Mo » : le poids comme on le lit. */
export function poids(octets: number): string {
  if (!Number.isFinite(octets) || octets <= 0) return "0 Ko";
  if (octets < Mo) return `${Math.max(1, Math.round(octets / 1024))} Ko`;
  const n = octets / Mo;
  return `${(n < 10 ? Math.round(n * 10) / 10 : Math.round(n)).toString().replace(".", ",")} Mo`;
}

/**
 * Pourquoi un fichier est refusé, en une phrase lisible, ou `null` s'il passe. Même règle des deux côtés :
 * vide, type réel hors liste, trop lourd pour son genre.
 */
export function refusPiece(nom: string, taille: number, type: TypePiece | null): string | null {
  const dit = nom.trim() ? `« ${nom.trim().slice(0, 60)} »` : "Ce fichier";
  if (!taille) return `${dit} est vide.`;
  if (!type) return `${dit} n’est pas accepté : un PDF ou une image (PNG, JPEG, WebP, GIF).`;
  const max = POIDS_MAX[type.genre];
  if (taille > max) return `${dit} est trop lourd (${poids(taille)}) : ${poids(max)} au plus pour ${type.genre === "pdf" ? "un PDF" : "une image"}.`;
  return null;
}

/** Le nom montré dans le fil : sans chemin ni caractère de contrôle, avec l'extension de son type réel. */
export function nomPiece(brut: unknown, ext: string): string {
  const base = String(brut ?? "").split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f"<>|:*?]/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
  const extensions = ext === "jpg" ? ["jpg", "jpeg"] : [ext];
  const gardee = extensions.find((e) => base.toLowerCase().endsWith(`.${e}`)) ?? ext;
  // Une seule extension, celle du type réel : « devis.pdf.exe » qui est un PDF devient « devis.pdf ».
  let sans = base.replace(/\.[a-z0-9]{1,5}$/i, "");
  for (const e of extensions) if (sans.toLowerCase().endsWith(`.${e}`)) sans = sans.slice(0, -e.length - 1);
  return `${sans.replace(/[. ]+$/, "") || "piece"}.${gardee}`;
}
