import { promises as fs } from "node:fs";
import path from "node:path";
import sharp from "sharp";

/**
 * La carte de fin d'une vidéo, aux couleurs de la marque (écran « Marques ») : sa photo de produit si elle en a une, sinon son logo,
 * sinon son nom en grand. Une seule pour les dramas et pour toutes les vidéos courtes : la marque se reconnaît d'une pub à l'autre.
 */
export type Carte = { titre: string; ligne: string; bouton: string };
export type Identite = { nom: string; fond: string; encre: string; accent: string; logo: Buffer | null; produit: Buffer | null; mention: string };
const ech = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** Les marges transparentes ou unies d'un logo s'enlèvent : elles le rapetisseraient à l'écran. */
const sansMarges = async (o: Buffer | null) => (o ? sharp(o).trim().png().toBuffer().catch(() => o) : null);
/** L'identité d'une marque enregistrée, ou `null` si la création n'en a pas. */
export async function identiteDe(ref: string | null | undefined): Promise<Identite | null> {
  if (!ref) return null;
  const { lireMarque, lireLogo, produits, lireImage } = await import("@local/marques");
  const m = (() => { try { return lireMarque(ref); } catch { return null; } })();
  if (!m) return null;
  const p = produits(ref)[0];
  return { nom: m.nom, fond: m.fond, encre: m.encre, accent: m.couleur, logo: await sansMarges(lireLogo(ref)), produit: p ? lireImage(ref, "produit", p.nom) : null, mention: m.mention };
}
/** Un bouton lisible sur la couleur d'accent : encre claire ou sombre selon sa luminance. */
const surAccent = (hex: string) => { const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 160 ? "#0b0b0d" : "#ffffff"; };
/** `allegation` : un astérisque ailleurs dans le film oblige aussi la mention légale de la marque. */
export async function pageCarte(c: Carte, m: Identite, l: number, h: number, allegation = false): Promise<string> {
  const police = `data:font/ttf;base64,${(await fs.readFile(path.join(process.cwd(), "content", "usine", "polices", "InterTight-SemiBold.ttf"))).toString("base64")}`;
  const k = Math.min(l / 1080, h / 1700);
  const data = async (o: Buffer, png: boolean) => `data:image/${png ? "png" : "jpeg"};base64,${(png ? await sharp(o).resize({ width: 1200, withoutEnlargement: true }).png().toBuffer() : await sharp(o).resize({ width: 1200, withoutEnlargement: true }).flatten({ background: m.fond }).jpeg({ quality: 90 }).toBuffer()).toString("base64")}`;
  const image = m.produit ? `<img class="p" src="${await data(m.produit, true)}">` : m.logo ? `<img class="l" src="${await data(m.logo, true)}">` : `<b class="mot">${ech(m.nom)}</b>`;
  const mention = m.mention.trim() && (allegation || /\*/.test(c.titre + c.ligne)) ? `<small>${ech(m.mention)}</small>` : "";
  const logoBas = m.produit && m.logo ? `<img class="lb" src="${await data(m.logo, true)}">` : "";
  return `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:T;src:url(${police});font-weight:100 900}*{box-sizing:border-box;margin:0}body{position:relative;width:${l}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${44 * k}px;padding:${150 * k}px ${80 * k}px;text-align:center;text-wrap:balance;font-family:T;background:${m.fond};color:${m.encre}}img.p{height:${700 * k}px;max-width:90%;object-fit:contain}img.l{max-height:${260 * k}px;max-width:70%;object-fit:contain}img.lb{position:absolute;top:${70 * k}px;max-height:${90 * k}px;max-width:40%;object-fit:contain}h1{font-size:${94 * k}px;line-height:1.02;letter-spacing:-.035em;font-weight:800;text-wrap:balance}p{font-size:${46 * k}px;line-height:1.28;font-weight:500;text-wrap:balance;opacity:.86}.b{background:${m.accent};color:${surAccent(m.accent)};border-radius:99px;padding:${30 * k}px ${68 * k}px;font-size:${48 * k}px;font-weight:700}.mot{font-size:${170 * k}px;letter-spacing:-.05em;font-weight:800;line-height:1}small{position:absolute;bottom:${70 * k}px;left:${80 * k}px;right:${80 * k}px;font-size:${24 * k}px;line-height:1.35;opacity:.72}</style>${logoBas}${image}<h1>${ech(c.titre)}</h1><p>${ech(c.ligne)}</p>${c.bouton ? `<span class="b">${ech(c.bouton)}</span>` : ""}${mention}`;
}
/** Les textes d'une création vidéo, rangés sur la carte : le titre, une ou deux lignes d'offre, l'appel. */
export function carteDesTextes(t: Record<string, unknown>): Carte {
  const lire = (k: string, entre: string) => (Array.isArray(t[k]) ? (t[k] as unknown[]).join(entre) : typeof t[k] === "string" ? (t[k] as string) : "").trim();
  return { titre: lire("titre", " "), ligne: lire("offre", ". ").replace(/([.!?])\. /g, "$1 "), bouton: lire("appel", " ") };
}
