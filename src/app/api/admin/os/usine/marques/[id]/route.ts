import { OsErreur, corps, garde, ok, tenter } from "@/lib/os/http";
import { complete, lireMarque, modifierMarque, supprimerMarque } from "@local/marques";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ id: string }> };
/** Une marque : la lire, changer sa fiche (seuls les champs envoyés changent), la supprimer avec ses fichiers. */
export async function GET(_req: Request, { params }: P) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => {
    const m = lireMarque((await params).id);
    if (!m) throw new OsErreur(404, "Marque inconnue.");
    return ok({ marque: await complete(m) });
  });
}
export async function POST(req: Request, { params }: P) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => ok({ marque: await complete(modifierMarque((await params).id, await corps(req, 60_000))) }));
}
export async function DELETE(_req: Request, { params }: P) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => { supprimerMarque((await params).id); return ok({ supprimee: true }); });
}
