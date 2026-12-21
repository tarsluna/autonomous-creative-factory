import { garde, ok, tenter } from "@/lib/os/http";
import { deposerPiece } from "@/lib/usine/pieces";

export const dynamic = "force-dynamic";

/** Corps binaire avec ?nom= ou objet JSON contenant le lien d'une page publique. */
export async function POST(req: Request) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok({ piece: await deposerPiece(g.session, req) }, { status: 201 }));
}
