import { corps, garde, ok, tenter } from "@/lib/os/http";
import { complete, creerMarque, listerMarques } from "@local/marques";

export const dynamic = "force-dynamic";
/** Les marques de l'usine (local/marques.ts) : la liste, et en créer une. */
export async function GET() {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok({ marques: await Promise.all((await listerMarques()).map(complete)) }));
}
export async function POST(req: Request) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok({ marque: await complete(await creerMarque(await corps(req, 60_000))) }, { status: 201 }));
}
