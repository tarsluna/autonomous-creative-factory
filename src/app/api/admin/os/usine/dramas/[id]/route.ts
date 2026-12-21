import { corps, garde, lireCorps, ok, tenter } from "@/lib/os/http";
import { agirDrama, deposerDrama, vue } from "@/lib/usine/drama";
import type { Cible } from "@/lib/usine/drama/travaux";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ id: string }> };
/** `?v=` : la version déjà à l'écran ; si rien n'a bougé, la réponse est vide. */
export async function GET(req: Request, { params }: P) { const g = await garde(); if (g.refus) return g.refus; return tenter(async () => { const d = await vue((await params).id), v = new URL(req.url).searchParams.get("v"); return ok(v && Number(v) === d.version ? { inchange: true } : d); }); }
export async function POST(req: Request, { params }: P) {
  const g = await garde(); if (g.refus) return g.refus;
  return tenter(async () => {
    const id = (await params).id, cible = new URL(req.url).searchParams.get("cible");
    if (cible) return ok(await deposerDrama(id, cible as Cible, await lireCorps(req, 300 * 1024 * 1024), req.headers.get("content-type") ?? ""));
    return ok(await agirDrama(id, await corps(req)));
  });
}
