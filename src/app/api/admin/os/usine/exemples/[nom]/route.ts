import { NextResponse } from "next/server";
import { garde, refus, tenter } from "@/lib/os/http";
import { lireExemple } from "@/lib/usine/exemples";

export const dynamic = "force-dynamic";
/** L'exemple d'un template (`agenda.webp`, `film-geste.mp4`). */
export async function GET(_req: Request, { params }: { params: Promise<{ nom: string }> }) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => {
    const { nom } = await params;
    const octets = await lireExemple(nom);
    if (!octets) return refus("Exemple introuvable.", 404);
    return new NextResponse(new Uint8Array(octets), { headers: { "Content-Type": nom.endsWith(".mp4") ? "video/mp4" : "image/webp", "Content-Length": String(octets.length), "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
  });
}
