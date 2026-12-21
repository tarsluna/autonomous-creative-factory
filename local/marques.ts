import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import sharp from 'sharp'
import {sql} from '@/lib/db/pg'
import {OsErreur} from '@/lib/os/http'

/**
 * Les marques de l'usine, de A à Z, rangées sur ce poste : donnees/marques/<id>/
 *   marque.json   la fiche (offre, cible, ton, style, preuves, limites)
 *   documents/    tout ce que les rédacteurs lisent : étude, pages du site, avis, guide de marque (.md ou .txt)
 *   logo.png      posé sur la carte de fin des vidéos
 *   produit/      les vraies photos du produit, que le modèle d'image regarde avant de dessiner
 * Rien de tout ça ne part dans le dépôt (donnees/ est ignoré).
 */
export type Marque = {
  id: string; nom: string; langue: 'fr' | 'en'; secteur: string; offre: string; cible: string; zone: string
  promesse: string; chiffre: string; unite: string; garantie: string; prix: string; appel: string
  ton: string; style: string; couleur: string; fond: string; encre: string; limites: string
  douleurs: string[]; objections: string[]; objets: string[]; avis: boolean; mention: string
  cree_le: string; modifie_le: string
}
export type Fichier = { nom: string; titre: string; taille: number }
export type MarqueComplete = Marque & { documents: Fichier[]; produits: { nom: string; role: string }[]; logo: boolean; visage: boolean; complet: boolean; manque: string[] }

export const RACINE = () => path.resolve(process.cwd(), 'donnees', 'marques')
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const dossier = (id: string) => {
  if (!ID.test(id)) throw new OsErreur(400, 'Marque inconnue.')
  return path.join(RACINE(), id)
}
const lireJson = <T>(f: string, defaut: T): T => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) as T } catch { return defaut } }

const VIDE: Omit<Marque, 'id' | 'cree_le' | 'modifie_le'> = {
  nom: '', langue: 'fr', secteur: '', offre: '', cible: '', zone: '', promesse: '', chiffre: '', unite: '', garantie: '', prix: '', appel: '',
  ton: '', style: '', couleur: '#2f6bff', fond: '#0b0b0d', encre: '#f5f5f7', limites: '', douleurs: [], objections: [], objets: [], avis: false, mention: '',
}
const TEXTE = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+\n/g, '\n').trim().slice(0, max) : '')
const LISTE = (v: unknown) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : []).map((x) => TEXTE(x, 160)).filter(Boolean).slice(0, 12)
const COULEUR = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : d)

/** Ce qu'on garde d'une fiche envoyée par l'écran : chaque champ borné, rien d'autre. */
export function nettoyer(b: Record<string, unknown>, base: Omit<Marque, 'id' | 'cree_le' | 'modifie_le'> = VIDE) {
  const pris = <K extends keyof typeof VIDE>(k: K) => k in b
  return {
    nom: pris('nom') ? TEXTE(b.nom, 60) : base.nom,
    langue: pris('langue') ? (b.langue === 'en' ? 'en' : 'fr') as 'fr' | 'en' : base.langue,
    secteur: pris('secteur') ? TEXTE(b.secteur, 80) : base.secteur,
    offre: pris('offre') ? TEXTE(b.offre, 1200) : base.offre,
    cible: pris('cible') ? TEXTE(b.cible, 600) : base.cible,
    zone: pris('zone') ? TEXTE(b.zone, 80) : base.zone,
    promesse: pris('promesse') ? TEXTE(b.promesse, 200) : base.promesse,
    chiffre: pris('chiffre') ? TEXTE(b.chiffre, 24) : base.chiffre,
    unite: pris('unite') ? TEXTE(b.unite, 80) : base.unite,
    garantie: pris('garantie') ? TEXTE(b.garantie, 300) : base.garantie,
    prix: pris('prix') ? TEXTE(b.prix, 160) : base.prix,
    appel: pris('appel') ? TEXTE(b.appel, 60) : base.appel,
    ton: pris('ton') ? TEXTE(b.ton, 600) : base.ton,
    style: pris('style') ? TEXTE(b.style, 900) : base.style,
    couleur: pris('couleur') ? COULEUR(b.couleur, base.couleur) : base.couleur,
    fond: pris('fond') ? COULEUR(b.fond, base.fond) : base.fond,
    encre: pris('encre') ? COULEUR(b.encre, base.encre) : base.encre,
    limites: pris('limites') ? TEXTE(b.limites, 1200) : base.limites,
    douleurs: pris('douleurs') ? LISTE(b.douleurs) : base.douleurs,
    objections: pris('objections') ? LISTE(b.objections) : base.objections,
    objets: pris('objets') ? LISTE(b.objets) : base.objets,
    avis: pris('avis') ? b.avis === true : base.avis,
    mention: pris('mention') ? TEXTE(b.mention, 400) : base.mention,
  }
}

/** Les champs sans lesquels une pub ne se tient pas. */
export const manque = (m: Marque) => ([['nom', 'le nom'], ['offre', 'l’offre'], ['cible', 'la cible'], ['secteur', 'le secteur']] as const).filter(([k]) => !m[k].trim()).map(([, n]) => n)

/** Chaque marque a sa ligne `profiles` : les créations la citent (client_id). */
const inscrire = (id: string) => sql("INSERT INTO profiles(id,role) VALUES($1::uuid,'client') ON CONFLICT DO NOTHING", [id])

export function lireMarque(id: string): Marque | null {
  const m = lireJson<Marque | null>(path.join(dossier(id), 'marque.json'), null)
  return m && m.id === id ? { ...VIDE, ...m } : null
}
export async function listerMarques(): Promise<Marque[]> {
  const ids = fs.existsSync(RACINE()) ? fs.readdirSync(RACINE()).filter((x) => ID.test(x)) : []
  const ms = ids.map(lireMarque).filter((m): m is Marque => Boolean(m))
  await Promise.all(ms.map((m) => inscrire(m.id).catch(() => {})))
  return ms.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
}
export function documents(id: string): Fichier[] {
  const d = path.join(dossier(id), 'documents')
  if (!fs.existsSync(d)) return []
  return fs.readdirSync(d).filter((x) => /\.(md|txt)$/i.test(x)).sort().map((nom) => ({ nom, titre: nom.replace(/\.(md|txt)$/i, '').replace(/^\d+[ ._-]+/, ''), taille: fs.statSync(path.join(d, nom)).size }))
}
export const lireDocument = (id: string, nom: string) => fs.readFileSync(path.join(dossier(id), 'documents', sur(nom)), 'utf8')
export function produits(id: string): { nom: string; role: string }[] {
  const d = path.join(dossier(id), 'produit')
  if (!fs.existsSync(d)) return []
  const roles = lireJson<Record<string, string>>(path.join(d, 'roles.json'), {})
  return fs.readdirSync(d).filter((x) => /\.(png|jpe?g|webp)$/i.test(x)).sort().map((nom) => ({ nom, role: roles[nom] ?? '' }))
}
export const aLogo = (id: string) => fs.existsSync(path.join(dossier(id), 'logo.png'))
export const lireLogo = (id: string): Buffer | null => { try { return fs.readFileSync(path.join(dossier(id), 'logo.png')) } catch { return null } }

export async function complete(m: Marque): Promise<MarqueComplete> {
  const manques = manque(m)
  const visage = fs.existsSync(path.resolve(process.cwd(), 'donnees', 'fichiers', 'equipe', 'usine', 'visages', `client-${m.id}.jpg`))
  return { ...m, documents: documents(m.id), produits: produits(m.id), logo: aLogo(m.id), visage, complet: !manques.length, manque: manques }
}

export async function creerMarque(b: Record<string, unknown>): Promise<Marque> {
  const f = nettoyer(b)
  if (!f.nom) throw new OsErreur(400, 'Donne un nom à la marque.')
  const maintenant = new Date().toISOString(), m: Marque = { ...f, id: randomUUID(), cree_le: maintenant, modifie_le: maintenant }
  fs.mkdirSync(path.join(dossier(m.id), 'documents'), { recursive: true })
  fs.writeFileSync(path.join(dossier(m.id), 'marque.json'), JSON.stringify(m, null, 2))
  await inscrire(m.id)
  return m
}
export function modifierMarque(id: string, b: Record<string, unknown>): Marque {
  const m = lireMarque(id)
  if (!m) throw new OsErreur(404, 'Marque inconnue.')
  const suite: Marque = { ...m, ...nettoyer(b, m), id, cree_le: m.cree_le, modifie_le: new Date().toISOString() }
  if (!suite.nom) throw new OsErreur(400, 'Donne un nom à la marque.')
  fs.writeFileSync(path.join(dossier(id), 'marque.json'), JSON.stringify(suite, null, 2))
  return suite
}
export function supprimerMarque(id: string) {
  if (!lireMarque(id)) throw new OsErreur(404, 'Marque inconnue.')
  fs.rmSync(dossier(id), { recursive: true, force: true })
}

/** Un nom de fichier sûr : ni chemin, ni caractère étrange. */
const sur = (nom: string) => {
  const n = path.basename(nom).normalize('NFC').replace(/[’]/g, "'").replace(/[^\p{L}\p{N} ._'()-]/gu, '-').replace(/^\.+/, '').slice(0, 90)
  if (!n) throw new OsErreur(400, 'Nom de fichier refusé.')
  return n
}
export const DOC_MAX = 400_000
export function poserDocument(id: string, nom: string, texte: string) {
  if (!lireMarque(id)) throw new OsErreur(404, 'Marque inconnue.')
  const t = texte.replace(/\r\n/g, '\n').trim()
  if (!t) throw new OsErreur(400, 'Ce document est vide.')
  if (t.length > DOC_MAX) throw new OsErreur(413, 'Ce document est trop long (400 000 caractères au plus).')
  const base = sur(nom).replace(/\.(md|txt|pdf|docx?)$/i, '')
  const d = path.join(dossier(id), 'documents')
  fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(path.join(d, `${base}.md`), t)
  return `${base}.md`
}
export function retirerDocument(id: string, nom: string) { fs.rmSync(path.join(dossier(id), 'documents', sur(nom)), { force: true }) }

const IMAGE_MAX = 15 * 1024 * 1024
async function enImage(octets: Buffer, largeur: number, png: boolean) {
  if (!octets.length || octets.length > IMAGE_MAX) throw new OsErreur(400, 'Image vide ou trop lourde (15 Mo au plus).')
  const s = sharp(octets).rotate().resize({ width: largeur, height: largeur, fit: 'inside', withoutEnlargement: true })
  return (png ? s.png() : s.flatten({ background: '#ffffff' }).jpeg({ quality: 92 })).toBuffer().catch(() => { throw new OsErreur(400, 'Cette image ne se lit pas : choisis un PNG ou un JPEG.') })
}
export async function poserLogo(id: string, octets: Buffer) {
  if (!lireMarque(id)) throw new OsErreur(404, 'Marque inconnue.')
  fs.writeFileSync(path.join(dossier(id), 'logo.png'), await enImage(octets, 1200, true))
}
export function retirerLogo(id: string) { fs.rmSync(path.join(dossier(id), 'logo.png'), { force: true }) }
export async function poserProduit(id: string, octets: Buffer, role: string) {
  if (!lireMarque(id)) throw new OsErreur(404, 'Marque inconnue.')
  const d = path.join(dossier(id), 'produit')
  fs.mkdirSync(d, { recursive: true })
  if (produits(id).length >= 6) throw new OsErreur(400, 'Six photos de produit au plus : retire-en une avant.')
  const nom = `${Date.now().toString(36)}.png`
  fs.writeFileSync(path.join(d, nom), await enImage(octets, 1600, true))
  const roles = lireJson<Record<string, string>>(path.join(d, 'roles.json'), {})
  roles[nom] = TEXTE(role, 200)
  fs.writeFileSync(path.join(d, 'roles.json'), JSON.stringify(roles, null, 2))
  return nom
}
export function retirerProduit(id: string, nom: string) {
  const d = path.join(dossier(id), 'produit'), n = sur(nom)
  fs.rmSync(path.join(d, n), { force: true })
  const roles = lireJson<Record<string, string>>(path.join(d, 'roles.json'), {})
  delete roles[n]
  if (fs.existsSync(d)) fs.writeFileSync(path.join(d, 'roles.json'), JSON.stringify(roles, null, 2))
}
export const lireImage = (id: string, quoi: 'logo' | 'produit', nom?: string): Buffer | null => {
  try { return fs.readFileSync(quoi === 'logo' ? path.join(dossier(id), 'logo.png') : path.join(dossier(id), 'produit', sur(nom ?? ''))) } catch { return null }
}
