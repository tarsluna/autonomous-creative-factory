import { NextResponse } from "next/server";
import { OsErreur, garde, ok, sansCache, tenter } from "@/lib/os/http";
import { estGenre } from "@/lib/usine/contexte";
import type { RefContexte } from "@/lib/usine/types";
import { poserVisage, visage } from "@/lib/usine/visage";

export const dynamic = "force-dynamic";
const qui = (req: Request): RefContexte => {
  const s = new URL(req.url).searchParams, genre = s.get("genre"), ref = s.get("ref");
  if (!estGenre(genre) || !ref) throw new OsErreur(400, "Choisis d’abord pour qui.");
  return { genre, ref: ref.slice(0, 80) };
};
/** La photo du fondateur (`?genre=&ref=`) : la lire, ou la poser (le corps de la demande est l'image). */
export async function GET(req: Request) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => {
    const b = await visage(g.session, qui(req));
    if (!b) return new NextResponse(null, { status: 204, headers: sansCache });
    return new NextResponse(new Uint8Array(b), { headers: { ...sansCache, "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff" } });
  });
}
export async function POST(req: Request) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => {
    await poserVisage(g.session, qui(req), req);
    return ok({ pose: true });
  });
}
