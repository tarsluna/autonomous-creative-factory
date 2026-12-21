import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db/pg";
import { OsErreur, estUuid } from "@/lib/os/http";
import type { RefContexte } from "../types";
import type { Drama } from "./types";

/** Lire et écrire un drama. Un seul processus écrit : un verrou par document évite qu'une image finie écrase une réplique corrigée. */
export type Ligne = { id: string; contexte_genre: RefContexte["genre"]; contexte_ref: string; contexte_nom: string; titre: string; doc: Drama; version: number; creation_id: string | null; maj_le: string };
const COLS = "id::text, contexte_genre, contexte_ref, contexte_nom, titre, doc, version, creation_id::text, maj_le";
export async function lire(id: string): Promise<Ligne> {
  if (!estUuid(id)) throw new OsErreur(404, "Drama introuvable.");
  const [l] = await sql<Ligne>(`SELECT ${COLS} FROM usine_dramas WHERE id=$1 AND archive_le IS NULL`, [id]);
  if (!l) throw new OsErreur(404, "Drama introuvable.");
  return l;
}
export const lister = () => sql<Ligne>(`SELECT ${COLS} FROM usine_dramas WHERE archive_le IS NULL ORDER BY maj_le DESC LIMIT 200`);
export async function creer(c: RefContexte & { nom: string }, doc: Drama, par: string): Promise<string> {
  const id = randomUUID();
  await sql("INSERT INTO usine_dramas(id,contexte_genre,contexte_ref,contexte_nom,titre,doc,cree_par) VALUES($1,$2,$3,$4,$5,$6,$7)", [id, c.genre, c.ref, c.nom, doc.titre, JSON.stringify(doc), par]);
  return id;
}
const G = globalThis as unknown as { __dramaVerrous?: Map<string, Promise<unknown>> };
const verrous = (G.__dramaVerrous ??= new Map());
/** Change le document sous verrou. `changer` modifie `d` sur place ; rendre `false` annule l'écriture. */
export function modifier<T>(id: string, changer: (d: Drama) => T | Promise<T>): Promise<T> {
  const avant = verrous.get(id) ?? Promise.resolve();
  const faire = async () => {
    const l = await lire(id);
    const r = await changer(l.doc);
    if (r !== false) await sql("UPDATE usine_dramas SET doc=$2, titre=$3, version=version+1, maj_le=now() WHERE id=$1", [id, JSON.stringify(l.doc), l.doc.titre.slice(0, 160)]);
    return r;
  };
  const p = avant.then(faire, faire);
  verrous.set(id, p.catch(() => {}));
  return p;
}
export const archiver = (id: string, oui: boolean) => sql("UPDATE usine_dramas SET archive_le=CASE WHEN $2::boolean THEN now() END WHERE id=$1", [id, oui]);
export const lierCreation = (id: string, creation: string) => sql("UPDATE usine_dramas SET creation_id=$2 WHERE id=$1", [id, creation]);
