import fs from "node:fs"
import path from "node:path"
import sharp from "sharp"
import type {Reference} from "@/lib/usine/moteurs/commun"
import type {Template} from "@/lib/usine/templates"
import {dossier, lireMarque, produits} from "./marques"

const memo = new Map<string, Buffer>()
export async function jpeg(f: string, largeur = 1200) {
  const k = f + largeur
  if (!memo.has(k)) memo.set(k, await sharp(f).flatten({background: "#ffffff"}).resize({width: largeur, withoutEnlargement: true}).jpeg({quality: 92}).toBuffer())
  return memo.get(k)!
}
/** Les mots qui disent qu'une image montre le produit (scènes en anglais, textes dans la langue de la marque). */
const PRODUIT = /\b(product|packag\w*|bottle|jar|box|tube|can|pack|flacon|pot|boîte|boite|bouteille|paquet|emballage|produit)\b/i

/** Les vraies photos du produit d'une marque, avec ce que le modèle doit en garder. `toutes` : sinon la première seulement. */
export async function produitsDe(ref: string, toutes = true): Promise<Reference[]> {
  const m = lireMarque(ref)
  if (!m) return []
  const ps = produits(ref).slice(0, toutes ? 3 : 1)
  return Promise.all(ps.map(async (p) => ({
    octets: await jpeg(path.join(dossier(ref), "produit", p.nom)),
    role: p.role.trim() ? `our real product (${p.role.trim()}): rebuild it exactly, same shape, label, wordmark and colours.` : `our real product, ${m.nom}: rebuild its shape, label artwork, wordmark and colours exactly.`,
  })))
}
/** Un produit se montre si le template le demande, ou si la scène écrite en parle. */
export const montreProduit = (t: Pick<Template, "produit">, texte: string) => Boolean(t.produit) || PRODUIT.test(texte)

export async function referencesDe(t: Template, concept: {textes: unknown; scenes: unknown}, ref: string): Promise<Reference[]> {
  const refs: Reference[] = []
  const texte = JSON.stringify([concept.scenes, concept.textes])
  if (montreProduit(t, texte)) refs.push(...await produitsDe(ref, Boolean(t.produit)))
  const exemple = `content/usine/exemples/${t.id}.webp`
  if (t.calque && fs.existsSync(exemple)) refs.push({octets: await jpeg(exemple, 900), role: "layout reference only: follow its composition, proportions, hierarchy, type character and photographic treatment. Replace all of its words, product and people with ours."})
  return refs
}
