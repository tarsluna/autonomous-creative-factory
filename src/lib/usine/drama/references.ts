import sharp from "sharp";
import { produitsDe } from "@local/produit";
import { lireMarque, produits as photosProduit } from "@local/marques";
import type { Reference } from "../moteurs/commun";
import { prendre } from "./fichiers";
import type { Drama, Scene } from "./types";

/**
 * Les images de référence d'une scène, toujours dans le même ordre : pour chaque personnage le visage puis la tenue, le lieu, le produit.
 * Le réalisateur écrit d'après cette liste (`rolesScene`) et l'atelier envoie exactement la même (`referencesScene`).
 */
const majuscules = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
/** Le produit se voit si la scène le demande et que la marque a ses photos (écran « Marques »). */
const produits = (s: Scene, ref: string) => (s.produit ? produitsDe(ref) : Promise.resolve([] as Reference[]));
const rolesProduit = (s: Scene, ref: string): string[] => {
  const m = s.produit ? lireMarque(ref) : null;
  if (!m) return [];
  return photosProduit(ref).slice(0, 3).map((p) => `the ${m.nom} product${p.role.trim() ? ` (${p.role.trim()})` : ""}: exact shape, colour and label, text unchanged`);
};
export function rolesScene(d: Drama, s: Scene, ref: string): string[] {
  const l = d.lieux.find((x) => x.id === s.lieu);
  return [...s.persos.flatMap((id) => { const p = d.persos.find((q) => q.id === id); return p ? [`${majuscules(p.nom)}'s face and hair only`, `${majuscules(p.nom)}'s clothes only`] : []; }),
    ...(l ? [`${l.nom}: room, furniture and light only, not its camera angle`] : []), ...rolesProduit(s, ref)];
}
export const reduire = async (o: Buffer, l = 1400) => sharp(o).flatten({ background: "#ffffff" }).resize({ width: l, height: l, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
export async function referencesScene(id: string, d: Drama, s: Scene, ref: string): Promise<Reference[]> {
  const roles = rolesScene(d, s, ref), octets: Buffer[] = [];
  for (const p of s.persos) { const q = d.persos.find((x) => x.id === p); if (!q) continue; for (const v of [q.visuel, q.pied]) { if (!v.fichier) throw new Error(`L’image de ${q.nom} manque.`); octets.push(await reduire(await prendre(id, v.fichier))); } }
  const l = d.lieux.find((x) => x.id === s.lieu);
  if (l) { if (!l.visuel.fichier) throw new Error("L’image du lieu manque."); octets.push(await reduire(await prendre(id, l.visuel.fichier))); }
  const reste = roles.length - octets.length;
  if (reste > 0) octets.push(...(await produits(s, ref)).slice(0, reste).map((r) => r.octets));
  return octets.map((o, i) => ({ octets: o, role: `${roles[i]}.` }));
}
