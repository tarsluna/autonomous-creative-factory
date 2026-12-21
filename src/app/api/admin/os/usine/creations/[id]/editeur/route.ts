import { corps, garde, ok, tenter } from "@/lib/os/http";
import { demanderEdition, lireEdition } from "@/lib/usine/edition";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{id:string}> };

export async function GET(_req: Request, {params}: Ctx) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok(await lireEdition(g.session, (await params).id)));
}

export async function POST(req: Request, {params}: Ctx) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok(await demanderEdition(g.session, (await params).id, await corps(req))));
}
