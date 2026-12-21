import { corps, garde, ok, tenter } from "@/lib/os/http";
import { suivre } from "@/lib/usine/usine";

export const dynamic = "force-dynamic";
/** Les créations en cours, à jour : `{ids: [...]}`. */
export async function POST(req: Request) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => {
    const b = await corps<{ ids?: unknown }>(req);
    return ok({ creations: await suivre(g.session, Array.isArray(b.ids) ? b.ids.filter((x): x is string => typeof x === "string") : []) });
  });
}
