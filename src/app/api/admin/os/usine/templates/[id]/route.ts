import { corps, garde, ok, tenter } from "@/lib/os/http";
import { ecrireSysteme, ficheTemplate } from "@/lib/usine/fiche-template";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ id: string }> };
/** Le prompt système d'un template et tout ce qu'il faut pour le refaire. */
export async function GET(_: Request, { params }: P) { const g = await garde(); if (g.refus) return g.refus; return tenter(async () => ok(await ficheTemplate((await params).id))); }
export async function POST(req: Request, { params }: P) { const g = await garde(); if (g.refus) return g.refus; return tenter(async () => { const b = await corps<{ systeme?: string }>(req); return ok(await ecrireSysteme((await params).id, String(b.systeme ?? ""))); }); }
