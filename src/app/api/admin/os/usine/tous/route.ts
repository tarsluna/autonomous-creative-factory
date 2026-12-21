import { corps, garde, ok, tenter } from "@/lib/os/http";
import { batchTous, clientsDuBatch } from "@/lib/usine/usine";

export const dynamic = "force-dynamic";
/** Le batch pour tous les clients : GET dit qui serait servi, POST lance un lot par client. */
export async function GET() {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok({ clients: await clientsDuBatch(g.session) }));
}
export async function POST(req: Request) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok(await batchTous(g.session, await corps(req)), { status: 201 }));
}
