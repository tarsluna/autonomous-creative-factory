import { garde, ok, tenter } from "@/lib/os/http";
import { chercherPieces, estGenre } from "@/lib/usine/contexte";

export const dynamic = "force-dynamic";
/** Les pièces de l'espace Documents à tirer dans un lot : celles du contexte, ou une recherche (`?genre=&ref=&q=`). */
export async function GET(req: Request) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => {
    const s = new URL(req.url).searchParams;
    const genre = s.get("genre"), ref = s.get("ref");
    return ok({ pieces: await chercherPieces(g.session, (s.get("q") ?? "").slice(0, 80), estGenre(genre) && ref ? { genre, ref } : null) });
  });
}
