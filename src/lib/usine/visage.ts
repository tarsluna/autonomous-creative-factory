import sharp from "sharp";
import type { SessionView } from "@/lib/auth/store";
import { lireCorps, OsErreur } from "@/lib/os/http";
import { getObject, putObject } from "@/lib/storage";
import { exigerEdition } from "./edition-droits";
import { listerClients } from "./contexte";
import type { RefContexte } from "./types";

/**
 * La vraie photo de la personne qui parle (template « La tête du fondateur »). Une par marque. Le modèle d'image part de cette photo : il n'invente jamais un visage.
 */
type Qui = { genre: string; ref: string };
const cle = (q: Qui) => `equipe/usine/visages/client-${q.ref}.jpg`;
const lireVisage = (q: Qui): Promise<Buffer | null> => getObject(cle(q)).catch(() => null);

/** Un membre ne touche qu'aux clients qui lui sont ouverts. */
async function permettre(session: SessionView, q: RefContexte): Promise<void> {
  if (q.genre === "client" && !(await listerClients(session)).some((c) => c.ref === q.ref)) throw new OsErreur(404, "Ce client n’est pas ouvert pour vous.");
}
export async function visage(session: SessionView, q: RefContexte): Promise<Buffer | null> { await permettre(session, q); return lireVisage(q); }
export const PHOTO_MAX = 15 * 1024 * 1024;
export async function poserVisage(session: SessionView, q: RefContexte, photo: Request | Buffer): Promise<void> {
  exigerEdition(session);
  await permettre(session, q);
  const octets = Buffer.isBuffer(photo) ? photo : await lireCorps(photo, PHOTO_MAX, "Cette photo est trop lourde (15 Mo au plus).");
  if (!octets.length || octets.length > PHOTO_MAX) throw new OsErreur(400, "Cette photo est vide ou trop lourde (15 Mo au plus).");
  // Redressée, remise en JPEG, sans les données cachées de la photo (lieu, appareil).
  const jpeg = await sharp(octets).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer().catch(() => null);
  if (!jpeg) throw new OsErreur(400, "Cette photo ne se lit pas : choisis un JPEG ou un PNG.");
  await putObject(cle(q), jpeg, "image/jpeg");
}
