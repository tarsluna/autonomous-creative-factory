import { NextResponse } from "next/server";
import { garde, refus, tenter } from "@/lib/os/http";
import { attachmentHeader, getObjectRange, objectSize, streamObject } from "@/lib/storage";
import { fichier } from "@/lib/usine/usine";

export const dynamic = "force-dynamic";
/** L’adresse reste sur l’admin, y compris pour un objet distant. Chaque tranche repasse par les droits du dossier. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await garde();
  if (g.refus) return g.refus;
  return tenter(async () => {
    const s = new URL(req.url).searchParams;
    const id = (await params).id;
    const numero = s.get("version");
    if (numero !== null && !/^[1-9]\d{0,8}$/.test(numero)) return refus("Version inconnue.", 404);
    const f = await fichier(g.session, id, numero ? Number(numero) : undefined);
    const vignette = s.get("v") === "vignette";
    const page = f.media === "landing" && !vignette;
    const tele = s.get("telecharger") === "1" || (page && !numero);
    const cle = vignette ? f.vignette : f.fichier;
    if (!cle) return refus("Ce fichier n’est pas encore prêt.", 404);
    const mime = vignette ? "image/webp" : f.mime ?? "application/octet-stream";
    const tete: Record<string, string> = {
      "Content-Type": mime, "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-cache", "Content-Security-Policy": "sandbox; default-src 'none'",
      ...(tele || !/^(?:image\/(?:png|webp|jpeg|gif)|video\/(?:mp4|webm))$/.test(mime) ? { "Content-Disposition": attachmentHeader(f.nom) } : {}),
    };
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
    if (m && (m[1] || m[2])) {
      const taille = await objectSize(cle).catch(() => 0);
      const fin = m[1] && m[2] ? Math.min(Number(m[2]), taille - 1) : taille - 1;
      const debut = m[1] ? Number(m[1]) : Math.max(0, taille - Number(m[2]));
      if (debut > fin || debut >= taille) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${taille}` } });
      const dernier = Math.min(fin, debut + 8*1024*1024 - 1);
      const octets = await getObjectRange(cle, debut, dernier);
      return new NextResponse(new Uint8Array(octets), { status: 206, headers: { ...tete, "Content-Range": `bytes ${debut}-${dernier}/${taille}`, "Content-Length": String(octets.length) } });
    }
    const flux = await streamObject(cle).catch(() => null);
    if (!flux) return refus("Fichier absent du stockage de ce serveur.", 404);
    if (flux.size != null) tete["Content-Length"] = String(flux.size);
    return new NextResponse(flux.body, { headers: tete });
  });
}
