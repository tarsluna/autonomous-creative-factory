import type {SessionView} from '@/lib/auth/store'

/** En local, une seule personne travaille dans l'usine : celle du poste. Pas de compte, pas de mot de passe ; le serveur n'écoute que 127.0.0.1. */
export const id = '00000000-0000-4000-8000-000000000001'
export const localUser: SessionView = {sessionId: 'local', user: {id, email: 'local@localhost', user_metadata: {}, app_metadata: {}}, role: 'admin', isActive: true, isSuperAdmin: true, teamStatus: 'active', teamRole: 'owner'}
export const sessionDe = async (user: string): Promise<SessionView | null> => (user === id ? localUser : null)
/** `clients: null` : tout est visible (aucune restriction par marque). */
export const lecteurDe = async (_session?: unknown): Promise<{clients: string[] | null; moi: string; direction: boolean}> => ({clients: null, moi: id, direction: true})
export const elementDrive = async (_session?: unknown, _id?: string): Promise<{cle: string; titre: string} | null> => null
export const canHandleMessages = (s: {user?: {id?: string}} | null | undefined) => s?.user?.id === id
export const requireAdmin = async () => ({session: localUser, error: null})
export const requireSuperAdmin = requireAdmin
export const agentsOuverts = (_session?: unknown): {id: string; nom: string}[] => []
export const transcrire = async (_octets?: unknown, _mime?: unknown): Promise<string> => { throw new Error('Transcription audio indisponible dans cette usine locale.') }
export function extraireJson<T = Record<string, unknown>>(texte: string): T | null {
  const brut = texte.replace(/```(?:json)?/gi, '')
  const debut = brut.indexOf('{'), fin = brut.lastIndexOf('}')
  if (debut < 0 || fin <= debut) return null
  try { return JSON.parse(brut.slice(debut, fin + 1)) as T } catch { return null }
}
