import { corps, garde, ok, tenter } from "@/lib/os/http";
import { agir, detail } from "@/lib/usine/usine";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
/** Une création : ses textes, sa consigne, les skills lus et les contrôles. */
export async function GET(_req: Request, { params }: Ctx) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok(await detail(g.session, (await params).id)));
}
/** `{action: "favori"|"archiver"|"refaire"|"variations", …}`. */
export async function POST(req: Request, { params }: Ctx) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok(await agir(g.session, (await params).id, await corps(req))));
}
