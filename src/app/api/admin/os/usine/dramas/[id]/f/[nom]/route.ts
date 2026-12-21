import { NextResponse } from "next/server";
import { garde, refus, tenter, estUuid } from "@/lib/os/http";
import { attachmentHeader, getObjectRange, objectSize, streamObject } from "@/lib/storage";
import { cleDe, mimeDe, nomSur } from "@/lib/usine/drama/fichiers";

export const dynamic = "force-dynamic";
/** Un fichier de drama, par tranches : le lecteur saute ainsi d'une scène à l'autre sans tout charger. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; nom: string }> }) {
  const g = await garde(); if (g.refus) return g.refus;
  return tenter(async () => {
    const { id, nom } = await params;
    if (!estUuid(id) || !nomSur(nom)) return refus("Fichier inconnu.", 404);
    const cle = cleDe(id, nom), taille = await objectSize(cle).catch(() => 0);
    if (!taille) return refus("Fichier absent.", 404);
    const tete: Record<string, string> = { "Content-Type": mimeDe(nom), "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=31536000, immutable", ...(new URL(req.url).searchParams.get("telecharger") ? { "Content-Disposition": attachmentHeader(nom) } : {}) };
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
    if (m && (m[1] || m[2])) {
      const fin = m[1] && m[2] ? Math.min(Number(m[2]), taille - 1) : taille - 1, debut = m[1] ? Number(m[1]) : Math.max(0, taille - Number(m[2]));
      if (debut > fin || debut >= taille) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${taille}` } });
      const dernier = Math.min(fin, debut + 8 * 1024 * 1024 - 1), o = await getObjectRange(cle, debut, dernier);
      return new NextResponse(new Uint8Array(o), { status: 206, headers: { ...tete, "Content-Range": `bytes ${debut}-${dernier}/${taille}`, "Content-Length": String(o.length) } });
    }
    const f = await streamObject(cle);
    return new NextResponse(f.body, { headers: { ...tete, "Content-Length": String(taille) } });
  });
}
