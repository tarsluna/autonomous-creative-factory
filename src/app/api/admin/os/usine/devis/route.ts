import { corps, garde, ok, tenter } from "@/lib/os/http";
import { devis, lireReglages } from "@/lib/usine/usine";

export const dynamic = "force-dynamic";
/** Ce que coûterait un lot, avant de le lancer. */
export async function POST(req: Request) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok(await devis(lireReglages(await corps(req)), g.session.user.id)));
}
