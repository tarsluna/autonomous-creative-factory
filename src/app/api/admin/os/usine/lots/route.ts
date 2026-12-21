import { corps, garde, ok, tenter } from "@/lib/os/http";
import { creerLot, lireDemande } from "@/lib/usine/usine";

export const dynamic = "force-dynamic";
/** Lancer un lot de 1 à 10 créatives. */
export async function POST(req: Request) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok(await creerLot(g.session, lireDemande(await corps(req))), { status: 201 }));
}
