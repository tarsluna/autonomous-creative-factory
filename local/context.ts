import {OsErreur} from '@/lib/os/http'
import type {Contexte} from '@/lib/usine/contexte'
import {documents, lireDocument, lireMarque, listerMarques, manque, type Marque} from './marques'

/**
 * Le contexte d'une création : une marque enregistrée dans l'écran « Marques » (local/marques.ts). Une marque est un « client » de
 * l'usine : ses créations portent son identifiant. L'usine d'origine avait aussi des niches et une offre maison : ici, il n'y a que des marques.
 */
const choix = (m: Marque) => {
  const manques = manque(m)
  return {genre: 'client' as const, ref: m.id, nom: m.nom, detail: [m.secteur, m.zone].filter(Boolean).join(' · ') || (manques.length ? `À compléter : ${manques.join(', ')}` : ''), complet: !manques.length}
}
export const listerClients = async (_session?: unknown) => (await listerMarques()).map(choix)
export const listerNiches = async () => [] as ReturnType<typeof choix>[]
export const estGenre = (v: unknown): v is 'client' => v === 'client'
export const estTest = (_nom?: string) => false

/** Les documents d'une marque se lisent tous, jusqu'à ce plafond : au-delà, les premiers (par nom) passent avant. */
const BUDGET = 120_000
function lus(id: string) {
  let reste = BUDGET
  return documents(id).flatMap((d) => {
    if (reste <= 0) return []
    const texte = lireDocument(id, d.nom).slice(0, Math.min(50_000, reste))
    reste -= texte.length
    return [{titre: d.titre, cle: `${id}/${d.nom}`, texte}]
  })
}
export async function chercherPieces(_s: unknown, q: string, c: {genre: string; ref: string} | null) {
  if (!c || !lireMarque(c.ref)) return []
  return documents(c.ref).filter((d) => d.titre.toLowerCase().includes(q.toLowerCase())).map((d) => ({titre: d.titre, cle: `${c.ref}/${d.nom}`, detail: 'Document de la marque', type: 'texte', vignette: null, url: ''}))
}

const ligne = (titre: string, v: string | string[]) => (Array.isArray(v) ? (v.length ? `${titre} :\n${v.map((x) => `- ${x}`).join('\n')}` : '') : v.trim() ? `${titre} : ${v.trim()}` : '')
/** La fiche, écrite comme les rédacteurs la lisent. Les documents suivent, chacun sous son titre. */
export function ficheTexte(m: Marque) {
  return [
    `# ${m.nom}`, ligne('Secteur', m.secteur), ligne('Zone', m.zone), ligne('Offre', m.offre), ligne('Cible', m.cible), ligne('Promesse', m.promesse),
    m.chiffre ? `Preuve chiffrée : ${m.chiffre} ${m.unite}`.trim() : '', ligne('Garantie', m.garantie), ligne('Prix public', m.prix), ligne('Appel à l’action', m.appel),
    ligne('Ton de la marque', m.ton), ligne('Style visuel', m.style), ligne('Ce qu’on ne dit jamais, règles et mentions', m.limites),
    ligne('Douleurs de la cible', m.douleurs), ligne('Objections', m.objections), ligne('Objets vrais du métier', m.objets),
    m.avis ? 'Les témoignages des documents peuvent être cités.' : 'Aucun témoignage ni avis client ne doit être cité.',
  ].filter(Boolean).join('\n')
}

export async function chargerContexte(_s: unknown, c: {genre: string; ref: string}, _pieces: string[] = []): Promise<Contexte> {
  const m = c.genre === 'client' ? lireMarque(c.ref) : null
  if (!m) throw new OsErreur(404, 'Marque inconnue. Crée-la dans « Marques ».')
  const manques = manque(m)
  if (manques.length) throw new OsErreur(409, `La fiche de ${m.nom} est incomplète : ajoute ${manques.join(', ')}.`)
  const docs = lus(m.id)
  const texte = [ficheTexte(m), ...docs.map((d) => `## Document : ${d.titre}\n${d.texte}`)].join('\n\n')
  const garantie = m.garantie.trim() || null
  return {
    genre: 'client', ref: m.id, nom: m.nom, clientId: m.id, texte,
    sources: docs.map((d) => ({cle: d.cle, titre: d.titre, caracteres: d.texte.length})),
    faits: {
      marque: m.nom, cible: m.cible, langue: m.langue, accent: m.couleur, chiffre: m.chiffre.trim() || null, unite: m.unite.trim() || null, periode: null,
      garantie, garantieComplete: garantie, promesse: m.promesse.trim() || m.offre, metier: m.secteur, offre: m.offre, zone: m.zone,
      prixPublic: m.prix.trim() || null, accordAvis: m.avis, resultat: null, douleurs: m.douleurs, objections: m.objections, objets: m.objets,
      avatar: [m.cible], reglementation: [m.limites, m.mention].filter((x) => x.trim()),
    },
  }
}
