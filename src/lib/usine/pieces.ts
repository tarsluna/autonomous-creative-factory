import { randomUUID } from "node:crypto";
import { setTimeout as attendre } from "node:timers/promises";
import { masquePublicitaire } from "@/lib/ads-prompt-context";
import type { SessionView } from "@/lib/auth/store";
import { getPool, sql, withTransaction } from "@/lib/db/pg";
import { sessionDe } from "@local/session";
import { transcrire } from "@local/session";
import { lecteurDe } from "@local/session";
import { estUuid, lireCorps, OsErreur } from "@/lib/os/http";
import { lirePdf } from "@/lib/os/pdf-texte";
import { nomPiece, typeReel } from "@/lib/os/pieces-commun";
import { deleteObject, getObject, putObject } from "@/lib/storage";
import type { Contexte } from "./contexte";
import { peutEditer } from "./edition-droits";
import { LIMITES, PIECES_MAX, refusFichier, typeAnnonce, type PieceUsine, type ReferenceLue } from "./pieces-commun";
import { analyserVideo, analyserVisuel, jpegReference, lireVideo } from "./pieces-medias";
import { lirePage } from "./pieces-web";

const SIGNES_MAX = 9000;
const droit = (s: SessionView) => {
  if (!peutEditer(s)) throw new OsErreur(403, "Tu ne peux pas joindre de références avec ce compte.");
};
const nettoyer = (texte: string) => masquePublicitaire(texte.replace(/\0/g, "").slice(0, SIGNES_MAX + 500))
  .trim().slice(0, SIGNES_MAX).replace(/[\uD800-\uDBFF]$/, "");

type Depot = Omit<PieceUsine, "id" | "octets"> & { texte: string; mime: string; contenu: Buffer };

export async function lireDepot(req: Request): Promise<Depot> {
  const nom = new URL(req.url).searchParams.get("nom");
  const mime = req.headers.get("content-type") ?? "";
  if (nom == null && mime.split(";")[0] === "application/json") {
    const brut = await lireCorps(req, 8192);
    let donnee: unknown;
    try { donnee = JSON.parse(brut.toString()); } catch { throw new OsErreur(400, "Lien illisible."); }
    const page = await lirePage((donnee as { url?: unknown } | null)?.url);
    const texte = nettoyer(page.texte);
    if (!texte) throw new OsErreur(422, "Cette page ne contient aucun texte lisible.");
    // Ni lien signé ni page HTML en réserve. On garde le texte de la page au moment de la demande.
    return { genre: "lien", nom: nettoyer(page.nom), texte, mime: "text/plain", contenu: Buffer.from(texte) };
  }
  const type = nom && typeAnnonce(nom, mime);
  if (!type) throw new OsErreur(415, "Type de fichier refusé.");
  const contenu = await lireCorps(req, LIMITES[type.genre], "La pièce jointe est trop lourde.");
  const erreur = refusFichier({ name: nom, type: mime, size: contenu.length });
  if (erreur) throw new OsErreur(400, erreur);
  const piece = { genre: type.genre, nom: nettoyer(nomPiece(nom, type.ext)), texte: "", mime: type.mime, contenu };
  const reconnu = typeReel(contenu);
  const refuser = () => new OsErreur(415, "Le contenu ne correspond pas au type de fichier.");
  if (type.genre === "video") {
    const webm = contenu.subarray(0, 4).toString("hex") === "1a45dfa3";
    if (type.ext === "webm" ? !webm : contenu.toString("ascii", 4, 8) !== "ftyp") throw refuser();
    await lireVideo(contenu, true);
    return piece;
  }
  if (type.genre === "texte") {
    if (reconnu) throw refuser();
    let texte: string;
    try { texte = new TextDecoder("utf-8", { fatal: true }).decode(contenu); } catch { throw refuser(); }
    if (/[\x00-\x08\x0b\x0c\x0e-\x1f]|<\s*(?:!doctype|html|script|iframe|svg)\b/i.test(texte)) throw refuser();
    piece.texte = nettoyer(texte);
  } else {
    if (reconnu?.mime !== type.mime) throw refuser();
    if (type.genre === "image") return { ...piece, mime: "image/jpeg", contenu: await jpegReference(contenu) };
    piece.texte = nettoyer(lirePdf(contenu, { caracteres: SIGNES_MAX }).texte);
  }
  if (!piece.texte) throw new OsErreur(422, "Aucun texte lisible dans ce document. Joins un extrait ou une capture.");
  return piece;
}

/** Les pièces retirées sont invisibles dès la réservation. Une panne de stockage
 * laisse la clé pour le passage suivant, sans maintenir de transaction pendant l’I/O. */
export async function purgerPieces() {
  await sql("DELETE FROM usine_tentatives_depot WHERE cree_le <= now() - interval '10 minutes'");
  // Plusieurs petits lots, sans relire un échec du stockage dans le même passage.
  // Une panne ou un arriéré important ne doit pas monopoliser le processus.
  const [{debut}] = await sql<{debut:string}>("SELECT clock_timestamp()::text AS debut");
  const fin = Date.now() + 60_000;
  do {
    const libres = await sql<{ id:string; fichier_cle:string }>(`WITH candidates AS (
      SELECT p.id FROM usine_pieces p WHERE p.cree_le < now() - interval '24 hours'
      AND (p.suppression_le IS NULL OR p.suppression_le < $1::timestamptz)
      AND (p.analyse_le IS NULL OR p.analyse_le < now() - interval '2 minutes')
      AND NOT EXISTS (SELECT 1 FROM usine_editions e WHERE e.acteur=p.depose_par AND p.id=ANY(e.pieces))
      AND NOT EXISTS (SELECT 1 FROM usine_lots l WHERE l.cree_par=p.depose_par
        AND l.contexte->'references' @> jsonb_build_array(jsonb_build_object('id',p.id)))
      ORDER BY coalesce(p.suppression_le,p.cree_le) LIMIT 12 FOR UPDATE SKIP LOCKED
    ) UPDATE usine_pieces SET suppression_le=now() FROM candidates
      WHERE usine_pieces.id=candidates.id
        AND pg_try_advisory_xact_lock(hashtextextended('usine:analyse:' || candidates.id::text,0))
      RETURNING usine_pieces.id,fichier_cle`,[debut]);
    if (!libres.length) break;
    await Promise.all(libres.map(async p => {
      try { await deleteObject(p.fichier_cle); } catch { return; }
      await sql("DELETE FROM usine_pieces WHERE id=$1 AND suppression_le IS NOT NULL",[p.id]);
    }));
  } while (Date.now() < fin);
}

/** Le verrou par auteur ne couvre que la réservation. La fenêtre glisse sur les
 * dix dernières minutes, y compris pour les décodages refusés et les dépôts en cours. */
async function reserverDepot(moi: string, id: string) {
  await withTransaction(async () => {
    await sql("SELECT pg_advisory_xact_lock(hashtextextended('usine:depot:' || $1::text,0))",[moi]);
    const [place] = await sql(`INSERT INTO usine_tentatives_depot(id,depose_par)
      SELECT $1,$2 WHERE (SELECT count(*) FROM usine_tentatives_depot
        WHERE depose_par=$2 AND cree_le > statement_timestamp() - interval '10 minutes') < 48
      RETURNING id`,[id,moi]);
    if (!place) throw new OsErreur(429, "Trop de références envoyées. Réessaie dans quelques minutes.");
  });
}

/** Dépôt privé dans le même stockage que les créations. Le navigateur ne reçoit que le nom et un identifiant. */
export async function deposerPiece(session: SessionView, req: Request): Promise<PieceUsine> {
  droit(session);
  const moi = session.user.id, id = randomUUID();
  await reserverDepot(moi,id);
  const { nom, genre, texte, contenu, mime } = await lireDepot(req);
  const octets = contenu.length;
  const cle = "equipe/usine/references/" + id;
  await putObject(cle, contenu, mime);
  try {
    await sql("INSERT INTO usine_pieces(id,depose_par,nom,genre,octets,fichier_cle,texte) VALUES($1,$2,$3,$4,$5,$6,$7)",
      [id, moi, nom, genre, octets, cle, texte]);
  } catch (e) {
    await deleteObject(cle).catch(() => {});
    throw e;
  }
  return { id, nom, genre, octets };
}

export function lireIdsPieces(valeur: unknown): string[] {
  if (valeur == null) return [];
  if (!Array.isArray(valeur) || valeur.length > PIECES_MAX || !valeur.every(estUuid))
    throw new OsErreur(400, "Joins au maximum " + PIECES_MAX + " références.");
  return [...new Set(valeur.map(id => id.toLowerCase()))];
}

type Ligne = PieceUsine & { texte: string; fichier_cle: string };
async function lignes(session: SessionView, valeurs: string[]) {
  droit(session);
  const ids = lireIdsPieces(valeurs);
  if (!ids.length) return [];
  const pieces = await sql<Ligne>(`SELECT id,nom,genre,octets,texte,fichier_cle FROM usine_pieces
    WHERE depose_par=$1 AND suppression_le IS NULL AND id=ANY($2::uuid[]) ORDER BY array_position($2::uuid[],id) FOR SHARE`, [session.user.id, ids]);
  if (pieces.length !== ids.length) throw new OsErreur(404, "Une référence n’est plus disponible. Joins-la à nouveau.");
  return pieces;
}

export async function verifierPieces(session: SessionView, ids: string[]): Promise<PieceUsine[]> {
  return (await lignes(session, ids)).map(({ id, nom, genre, octets }) => ({ id, nom, genre, octets }));
}

const moteurs = { voir:analyserVisuel, ecouter:transcrire };
async function analyser(session: SessionView, p: Ligne, services: typeof moteurs, verifier: () => Promise<void>) {
  const donnees = await getObject(p.fichier_cle).catch(() => null);
  if (!donnees) throw new OsErreur(404, "Référence introuvable. Joins-la à nouveau.");
  const voir = async (image: Buffer) => {
    await verifier();
    return services.voir(session.user.id, image, p.genre === "video" ? "video" : "image");
  };
  const ecouter = async (wav: Buffer) => {
    await verifier();
    return services.ecouter(session, wav);
  };
  const texte = nettoyer(p.genre === "video"
    ? await analyserVideo(donnees, voir, ecouter)
    : await voir(donnees));
  if (!texte) throw new OsErreur(422, "Référence illisible.");
  return texte;
}

/** La date de réservation peut expirer pendant un appel externe. Le verrou de session
 * reste pris jusqu’à la fin du travail ou la déconnexion, sans transaction ouverte.
 * La même connexion vérifie l’identité de la réservation avant chaque dépense. */
async function essayerAnalyse(session: SessionView, p: Ligne, services: typeof moteurs) {
  const cle = "usine:analyse:" + p.id;
  const params = [p.id, session.user.id, randomUUID()];
  const client = await getPool().connect();
  let verrou: boolean | undefined, perdue = false;
  const interrompue = () => { perdue = true; };
  client.on("error", interrompue);
  try {
    const prise = await client.query<{ok:boolean}>("SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS ok", [cle]);
    verrou = prise.rows[0].ok;
    if (!verrou) return;
    const reservation = await client.query(`UPDATE usine_pieces SET analyse_id=$3, analyse_le=now()
      WHERE id=$1 AND depose_par=$2 AND suppression_le IS NULL AND texte=''
      AND (analyse_le IS NULL OR analyse_le < now() - interval '2 minutes')`, params);
    if (!reservation.rowCount) return;
    const verifier = async () => {
      if (perdue) throw new OsErreur(409, "Cette analyse a été interrompue.");
      const r = await client.query(`UPDATE usine_pieces SET analyse_le=now()
        WHERE id=$1 AND depose_par=$2 AND analyse_id=$3 AND suppression_le IS NULL`, params).catch(() => null);
      if (!r?.rowCount) {
        perdue = true;
        throw new OsErreur(409, "Cette analyse a été interrompue.");
      }
    };
    const pouls = setInterval(() => { void verifier().catch(interrompue); },30_000);
    try {
      const texte = await analyser(session,p,services,verifier);
      // La transcription est facultative, la réservation ne l’est jamais.
      if (perdue) throw new OsErreur(409, "Cette analyse a été interrompue.");
      const range = await client.query(`UPDATE usine_pieces SET texte=$4, analyse_id=NULL, analyse_le=NULL
        WHERE id=$1 AND depose_par=$2 AND analyse_id=$3 AND suppression_le IS NULL`, [...params,texte]);
      if (!range.rowCount) throw new OsErreur(409, "Cette analyse a été interrompue.");
      return texte;
    } catch (e) {
      await client.query("UPDATE usine_pieces SET analyse_id=NULL, analyse_le=NULL WHERE id=$1 AND depose_par=$2 AND analyse_id=$3", params).catch(interrompue);
      throw e;
    } finally { clearInterval(pouls); }
  } finally {
    // Une connexion dont le déverrouillage est incertain ne doit pas revenir dans le pool.
    if (verrou && !perdue) await client.query("SELECT pg_advisory_unlock(hashtextextended($1,0))", [cle]).catch(interrompue);
    client.off("error", interrompue);
    client.release(perdue || verrou === undefined);
  }
}

async function analyseUnique(session: SessionView, p: Ligne, services: typeof moteurs) {
  const limite = Date.now() + 10 * 60_000;
  for (;;) {
    const texte = await essayerAnalyse(session,p,services);
    if (texte) return texte;
    const [piece] = await sql<{texte:string}>(`SELECT texte FROM usine_pieces
      WHERE id=$1 AND depose_par=$2 AND suppression_le IS NULL`, [p.id, session.user.id]);
    if (!piece) throw new OsErreur(404, "Référence introuvable. Joins-la à nouveau.");
    if (piece.texte) return piece.texte;
    if (Date.now() >= limite) throw new OsErreur(503, "L’analyse de la référence est encore en cours.");
    await attendre(1000);
  }
}

/** Dans les deux files, toutes les pièces sont autorisées avant de commencer l'analyse de la première. */
export async function lirePieces(session: SessionView, ids: string[], services = moteurs): Promise<ReferenceLue[]> {
  const resultat: ReferenceLue[] = [];
  for (const p of await lignes(session, ids)) {
    const texte = p.texte || await analyseUnique(session,p,services);
    resultat.push({ id: p.id, nom: p.nom, genre: p.genre, texte });
  }
  return resultat;
}

export async function lireReferencesLot(lot: { id: string; cree_par?: string | null; contexte: Contexte }) {
  const refs = lot.contexte.references;
  if (!refs?.length) return;
  const session = lot.cree_par && await sessionDe(lot.cree_par);
  const refus = new OsErreur(403, "Tu n’as plus accès aux références de ce lot.");
  if (!session || !peutEditer(session)) throw refus;
  const { clients } = await lecteurDe(session);
  if (lot.contexte.clientId && clients && !clients.includes(lot.contexte.clientId)) throw refus;
  lot.contexte.references = await lirePieces(session, refs.map(p => p.id));
  await sql("UPDATE usine_lots SET contexte=jsonb_set(contexte,'{references}',$2::jsonb) WHERE id=$1 AND cree_par=$3",
    [lot.id, JSON.stringify(lot.contexte.references), session.user.id]);
}
