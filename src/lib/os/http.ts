import { NextResponse } from "next/server";
import { requireAdmin, requireSuperAdmin } from "@local/session";
import { isPostgresMode } from "@/lib/db/pg";
import type { SessionView } from "@/lib/auth/store";

/** Réponses et gardes communes aux routes /api/admin/os/*. Une route = `const g = await garde(); if (g.refus) return g.refus;`. */
export const sansCache = { "Cache-Control": "private, no-store" } as const;
export const ok = <T>(data: T, init: { status?: number } = {}) => NextResponse.json(data, { status: init.status ?? 200, headers: sansCache });
export const refus = (message: string, status = 400) => NextResponse.json({ error: message }, { status, headers: sansCache });

export class OsErreur extends Error { constructor(public status: number, message: string) { super(message); } }

type Garde = { session: SessionView; moi: string; refus?: undefined } | { refus: NextResponse; session?: undefined; moi?: undefined };
export async function garde(niveau: "equipe" | "direction" = "equipe"): Promise<Garde> {
  if (!isPostgresMode()) return { refus: refus("Indisponible sans base de données.", 404) };
  const g = niveau === "direction" ? await requireSuperAdmin() : await requireAdmin();
  if (g.error) return { refus: g.error as NextResponse };
  return { session: g.session, moi: g.session.user.id };
}

/** Enveloppe une route : une `OsErreur` devient sa réponse, le reste une erreur 500 sans détail. */
export async function tenter(run: () => Promise<NextResponse>): Promise<NextResponse> {
  try { return await run(); }
  catch (e) {
    if (e instanceof OsErreur) return refus(e.message, e.status);
    console.error("[os]", e);
    return refus("Une erreur est survenue.", 500);
  }
}

export const estUuid = (v: unknown): v is string => typeof v === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(v);

/** La limite porte sur les octets reçus, même si le navigateur n'a pas annoncé de taille. */
export async function lireCorps(req: Request, limite: number, erreur = "Demande trop lourde."): Promise<Buffer> {
  const refus = new OsErreur(413, erreur);
  if (Number(req.headers.get("content-length")) > limite) throw refus;
  const flux = req.body?.getReader();
  if (!flux) throw new OsErreur(400, "Demande vide.");
  const blocs: Uint8Array[] = [];
  let taille = 0;
  for (;;) {
    const { done, value } = await flux.read();
    if (done) break;
    taille += value.byteLength;
    if (taille > limite) { await flux.cancel().catch(() => {}); throw refus; }
    blocs.push(value);
  }
  return Buffer.concat(blocs);
}

export async function corps<T = Record<string, unknown>>(req: Request, max = 200_000): Promise<T> {
  let b: unknown;
  try { b = JSON.parse(new TextDecoder().decode(await lireCorps(req, max))); }
  catch (e) {
    if (e instanceof OsErreur) throw e;
    throw new OsErreur(400, "Demande invalide.");
  }
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new OsErreur(400, "Demande invalide.");
  return b as T;
}
