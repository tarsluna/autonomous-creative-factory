import { NextResponse } from "next/server";
import { OsErreur, corps, garde, lireCorps, ok, sansCache, tenter } from "@/lib/os/http";
import { complete, lireImage, lireMarque, poserDocument, poserLogo, poserProduit, retirerDocument, retirerLogo, retirerProduit } from "@local/marques";
import { remplirMarque } from "@local/remplir";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ id: string; quoi: string }> };
const IMAGE_MAX = 15 * 1024 * 1024;
const QUOI = new Set(["documents", "logo", "produit", "remplir"]);
async function lire(p: P["params"]) {
  const { id, quoi } = await p;
  if (!QUOI.has(quoi)) throw new OsErreur(404, "Fonction inconnue.");
  if (!lireMarque(id)) throw new OsErreur(404, "Marque inconnue.");
  return { id, quoi };
}
/**
 * Les pièces d'une marque. `documents` : un texte (JSON `{ nom, texte }`). `logo` et `produit` : le corps est l'image
 * (`?role=` dit ce que montre une photo de produit). `remplir` : l'IA lit les documents et propose la fiche.
 */
export async function GET(req: Request, { params }: P) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => {
    const { id, quoi } = await lire(params);
    if (quoi !== "logo" && quoi !== "produit") throw new OsErreur(405, "Lecture impossible ici.");
    const b = lireImage(id, quoi, new URL(req.url).searchParams.get("nom") ?? undefined);
    if (!b) return new NextResponse(null, { status: 404, headers: sansCache });
    return new NextResponse(new Uint8Array(b), { headers: { ...sansCache, "Content-Type": "image/png", "X-Content-Type-Options": "nosniff" } });
  });
}
export async function POST(req: Request, { params }: P) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => {
    const { id, quoi } = await lire(params), s = new URL(req.url).searchParams;
    if (quoi === "documents") {
      const b = await corps<{ nom?: unknown; texte?: unknown }>(req, 1_000_000);
      if (typeof b.nom !== "string" || typeof b.texte !== "string") throw new OsErreur(400, "Un document a un nom et un texte.");
      poserDocument(id, b.nom, b.texte);
    } else if (quoi === "logo") await poserLogo(id, await lireCorps(req, IMAGE_MAX, "Image trop lourde (15 Mo au plus)."));
    else if (quoi === "produit") await poserProduit(id, await lireCorps(req, IMAGE_MAX, "Image trop lourde (15 Mo au plus)."), s.get("role") ?? "");
    else return ok(await remplirMarque(id));
    return ok({ marque: await complete(lireMarque(id)!) });
  });
}
export async function DELETE(req: Request, { params }: P) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => {
    const { id, quoi } = await lire(params), nom = new URL(req.url).searchParams.get("nom") ?? "";
    if (quoi === "documents") retirerDocument(id, nom);
    else if (quoi === "logo") retirerLogo(id);
    else if (quoi === "produit") retirerProduit(id, nom);
    else throw new OsErreur(405, "Rien à retirer ici.");
    return ok({ marque: await complete(lireMarque(id)!) });
  });
}
