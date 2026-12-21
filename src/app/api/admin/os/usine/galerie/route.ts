import { garde, ok, tenter } from "@/lib/os/http";
import { estGenre } from "@/lib/usine/contexte";
import { estMode } from "@/lib/usine/types";
import { galerie } from "@/lib/usine/usine";

export const dynamic = "force-dynamic";
/** Une page de la galerie : `?mode=&media=&genre=&ref=&template=&favoris=1&q=&suite=&limite=`. */
export async function GET(req: Request) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => {
    const s = new URL(req.url).searchParams;
    const media = s.get("media"), mode = s.get("mode"), genre = s.get("genre"), ref = s.get("ref");
    return ok(await galerie(g.session, {
      mode: estMode(mode) ? mode : null, media: media === "image" || media === "video" || media === "landing" ? media : null, contexte: estGenre(genre) && ref ? { genre, ref } : null, template: s.get("template"),
      favoris: s.get("favoris") === "1", q: s.get("q") ?? "", suite: s.get("suite"), limite: Number(s.get("limite")) || undefined,
    }));
  });
}
