import sharp from "sharp";
import { OsErreur } from "@/lib/os/http";
import type { Masque } from "./edition-types";
import { jpegReference } from "./pieces-medias";

const unite = (n: unknown): n is number => typeof n === "number" && n >= 0 && n <= 1;
export function masqueValide(m: Masque): boolean {
  if (!m || m.type !== "masque" || !Array.isArray(m.rectangles) || !Array.isArray(m.traits) ||
      m.rectangles.length > 20 || m.traits.length > 100 || !(m.rectangles.length + m.traits.length)) return false;
  let points = 0;
  return m.rectangles.every(r => r && unite(r.x) && unite(r.y) && unite(r.l) && unite(r.h) && r.h > 0 && r.l > 0 &&
    r.x + r.l <= 1.000001 && r.y + r.h <= 1.000001)
    && m.traits.every(t => t && unite(t.rayon) && t.rayon > 0 && t.rayon <= 0.5 && Array.isArray(t.points) &&
      t.points.length > 0 && (points += t.points.length) <= 3000 &&
      t.points.every(p => Array.isArray(p) && p.length === 2 && p.every(unite)));
}

/** Coordonnées rapportées à l’image, jamais au cadre CSS. Le SVG est construit exclusivement avec des nombres. */
export async function pixelsMasque(m: Masque, w: number, h: number) {
  if (!masqueValide(m)) throw new OsErreur(400, "Redessine la zone à modifier.");
  const traits = m.traits.map(t => {
    const rayon = t.rayon * Math.min(w, h);
    const [[x,y]] = t.points;
    if (t.points.length === 1) return `<circle cx="${x*w}" cy="${y*h}" r="${rayon}"/>`;
    return `<polyline points="${t.points.map(([u,v]) => `${u*w},${v*h}`).join(" ")}" fill="none" stroke="white" stroke-width="${2*rayon}" stroke-linecap="round" stroke-linejoin="round"/>`;
  });
  const rectangles = m.rectangles.map(r => `<rect x="${r.x*w}" y="${r.y*h}" width="${r.l*w}" height="${r.h*h}"/>`);
  const dessin = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" fill="white">${rectangles.join("")}${traits.join("")}</svg>`;
  const masque = await sharp(Buffer.from(dessin)).extractChannel("alpha").threshold(128).raw().toBuffer();
  if (!masque.includes(255)) throw new OsErreur(400, "La zone est trop petite.");
  return masque;
}

const limite = { limitInputPixels: 25_000_000 };
const pixels = (source: Buffer) => sharp(source, limite).rotate().toColourspace("srgb").ensureAlpha();

export async function rasteriserMasque(source: Buffer, masque: Masque | null) {
  if (!masque) return null;
  if (!masqueValide(masque)) throw new OsErreur(400, "Redessine la zone à modifier.");
  const { width, height } = (await sharp(source, limite).metadata()).autoOrient;
  return { width, height, pixels: await pixelsMasque(masque, width, height) };
}

/** La référence peut être redressée et réduite pour tenir dans le budget du moteur.
 * Redessiner la sélection sur sa grille réelle, sans interpoler les bords du masque.
 * Garder la grille native pour le montage final. Les deux doivent couvrir des pixels. */
export async function preparerRetouche(source: Buffer, masque: Masque | null) {
  const native = await rasteriserMasque(source, masque);
  const jpeg = await jpegReference(source);
  let selection = native;
  if (native && masque) {
    const { width, height } = await sharp(jpeg).metadata();
    if (width !== native.width || height !== native.height)
      selection = { width, height, pixels: await pixelsMasque(masque, width, height) };
  }
  return { jpeg, native, selection };
}

export async function assemblerRetouche(source: Buffer, proposition: Buffer, masque: Masque | null) {
  const zone = await rasteriserMasque(source, masque);
  return composer(source, proposition, zone?.pixels);
}

/** Un modèle peut déborder. Seuls les pixels couverts sont recopiés. Le PNG évite une nouvelle perte JPEG hors zone. */
async function composer(source: Buffer, proposition: Buffer, zone?: Buffer) {
  const { data: original, info: { width, height } } = await pixels(source).raw().toBuffer({ resolveWithObject: true });
  const cible = await pixels(proposition).resize(width, height, { fit: "fill" }).raw().toBuffer();
  let change = false;
  for (let i=0; i<width*height; i++) {
    if (zone && !zone[i]) continue;
    for (let j=i*4; j<i*4+4; j++) {
      if (original[j] !== cible[j]) change = true;
      original[j] = cible[j];
    }
  }
  if (!change) return null;
  return sharp(original, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

type OutilImage = { outil: "retouche"; instruction: string } | { outil: "flou" | "gris" } | { outil: "couleur"; couleur: string };
export const OUTILS_IMAGE = 'operation = {"outil":"retouche","instruction":"résultat précis à obtenir dans la zone, avec les textes exacts"} ou {"outil":"flou"} ou {"outil":"gris"} ou {"outil":"couleur","couleur":"#abcdef"} pour remplir la zone d’une couleur unie. En absence de zone, pour une retouche locale, indique un rectangle normalisé dans la réponse à la racine, zone:{x,y,l,h}.';
export async function modifierImage(source: Buffer, masque: Masque | null, op: OutilImage, generer: (prompt: string, masquePng: Buffer | undefined, jpeg: Buffer) => Promise<Buffer>) {
  if (op?.outil === "retouche" && typeof op.instruction === "string" && op.instruction.trim() && op.instruction.length <= 3000) {
    const { jpeg, native, selection } = await preparerRetouche(source, masque);
    const png = selection ? await sharp(selection.pixels, { raw:{ width:selection.width, height:selection.height, channels:1 } })
      .toColourspace("b-w").png().toBuffer() : undefined;
    const portee = png ? "The second image is a mask aligned to the full photo. Edit only the white rectangles and brush strokes. Preserve all black areas. Return the photo alone without any selection marks." : "";
    const cible = await generer(`Edit the supplied photo in place. Same framing, size, geometry, composition and typography. ${portee} Desired result: ${op.instruction}`, png, jpeg);
    return composer(source, cible, native?.pixels);
  }
  const zone = await rasteriserMasque(source, masque);
  let cible: Buffer;
  if (op?.outil === "flou") cible = await pixels(source).blur(18).png().toBuffer();
  else if (op?.outil === "gris") cible = await pixels(source).greyscale().png().toBuffer();
  else if (op?.outil === "couleur" && masque && typeof op.couleur === "string" && /^#[a-f0-9]{6}$/i.test(op.couleur)) {
    cible = await sharp({ create: { width: 1, height: 1, channels: 3, background: op.couleur } }).png().toBuffer();
  } else throw new OsErreur(422, "Précise la retouche et la zone à modifier.");
  return composer(source, cible, zone?.pixels);
}
