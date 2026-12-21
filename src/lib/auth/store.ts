/** La personne qui travaille dans l'usine. En local, il n'y en a qu'une : celle du poste (local/session.ts). */
export type AuthUser = { id: string; email: string; user_metadata: Record<string, any>; app_metadata: Record<string, any>; created_at?: string; last_sign_in_at?: string | null };
export type SessionView = { sessionId: string; user: AuthUser; role: "admin" | "client" | null; isActive: boolean; isSuperAdmin: boolean; teamStatus: string | null; teamRole: string | null };
