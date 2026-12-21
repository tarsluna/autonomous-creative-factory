import { garde, ok, tenter } from "@/lib/os/http";
import { etatUsine } from "@/lib/usine/usine";

export const dynamic = "force-dynamic";
/** L'usine : templates, moteurs, niches, clients et production en cours. */
export async function GET() {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok(await etatUsine(g.session)));
}
