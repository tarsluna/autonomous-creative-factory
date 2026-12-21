import { corps, garde, ok, tenter } from "@/lib/os/http";
import { agirSur } from "@/lib/usine/usine";

export const dynamic = "force-dynamic";
/** Un geste sur plusieurs créatives : `{ids: [...], action: "favori"|"archiver"|"ranger", valeur?, genre?, ref?}`. */
export async function POST(req: Request) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok(await agirSur(g.session, await corps(req))));
}
