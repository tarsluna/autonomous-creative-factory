import { promises as fs } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { sql, withTransaction } from "@/lib/db/pg";
import { getObject, putObject } from "@/lib/storage";
import { archiverSource } from "./edition-film-source";
import { FOOT, enLangue } from "./blocs";
import { defauts, REGLE_SOURCE } from "./controle";
import { sessionDe } from "@local/session";
import { champPublicitaire } from "@/lib/ads-prompt-context";
import { chargerContexte, type Contexte } from "./contexte";
import { lecteurDe } from "@local/session";
import { exigerEdition, peutEditer } from "./edition-droits";
import { relire } from "./relectures";
import { creationsVisibles, dossierOriginal, DOSSIER_ACTIF } from "./visibilite";
import { CAPACITE, MOTEURS_IMAGE, MOTEURS_VIDEO, coutEstime, etatMoteurs, moteurFond } from "./moteurs";
import { CREDITS_IMAGE } from "./moteurs/kie";
import { CodexFerme } from "./moteurs/codex-lieu";
import { apercuVideo, logoDe, MODELE as MODELE_MOTION, monter, rendreScene } from "./moteurs/motion";
import { tourner } from "./moteurs/recette";
import { ecrire, exigerRedacteurReferences, type Commande } from "./redacteur";
import { chargerSkills, sansContenu } from "./skills";
import { templateParId, type Template } from "./templates";
import { visage } from "./visage";
import { score } from "./structure";
import { taille, type Concept, type Format, type Media, type MoteurId } from "./types";

/**
 * La file de production. Un lot passe par « écriture » (le rédacteur), puis chacune de ses créations par « génération » (son moteur).
 * Tout l'état est en base : on réserve une ligne par un UPDATE, donc deux processus ne font jamais deux fois la même, et une tâche
 * payée chez Kie ou Fal est reprise après un redémarrage grâce à son identifiant (`tache`).
 * `USINE_EXECUTEUR=local` : ce processus produit.
 */
export const executeurLocal = () => { const v = process.env.USINE_EXECUTEUR ?? process.env.OS_USINE_EXECUTEUR; return v ? v === "local" : process.env.NODE_ENV !== "production" || process.env.OS_EXECUTEUR === "vps"; };

type Lot = { id: string };
type Brief = { cree_par: string | null; format: Format; consigne: string; genre: Contexte["genre"]; ref: string; client_id: string | null; documents: string[]; pieces: string[]; gagnante: string | null };
export type Ligne = { id: string; /** Le modèle choisi chez VidLab ; vide : celui d'office. */ modele_voulu?: string | null; prise: string; lot_id: string | null; media: Media; template: string; concept: Concept; prompt: string; format: Format; moteur: MoteurId; tache: string | null; essais: number; contexte_nom: string; contexte_genre: Contexte["genre"]; contexte_ref: string; langue?: "fr" | "en"; gagnante?: string | null; marque: string | null; /** Qui a lancé la création : Codex sur le serveur prend son plan. */ cree_par: string | null };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").slice(0, 300);

// ───────── L'écriture d'un lot ─────────
/** Au départ et à chaque reprise, ne reprendre de l'instantané que les clés.
 * Les textes, le contexte de variation et les références sont relus pour cet acteur. */
async function relireBrief(id: string, commandes: Commande[], parent: string | null) {
  const [b] = await sql<Brief>(`SELECT cree_par,format,consigne,contexte_genre AS genre,contexte_ref AS ref,client_id,
    ARRAY(SELECT d->>'cle' FROM jsonb_array_elements(documents) d WHERE d->>'cle' IS NOT NULL) AS documents,
    ARRAY(SELECT p->>'id' FROM jsonb_array_elements(contexte->'references') p) AS pieces, contexte->'gagnante'->>'id' AS gagnante
    FROM usine_lots WHERE id=$1 AND statut='ecriture'`, [id]);
  const session = b?.cree_par && await sessionDe(b.cree_par);
  if (!session || (b.genre === "client" ? b.client_id !== b.ref : b.client_id !== null))
    throw new Error("Le dossier ou l’auteur du lot n’est plus disponible.");
  exigerEdition(session);
  const contexte = await chargerContexte(session,{genre:b.genre,ref:b.ref},b.documents);
  if (b.pieces.length) {
    await exigerRedacteurReferences();
    contexte.references = await (await import("./pieces")).lirePieces(session,b.pieces);
  }
  contexte.relectures = await relire(contexte,commandes.map(c => c.template),session.isSuperAdmin).catch(() => []);
  if (parent) {
    const [original] = await sql<{titre:string; concept:Partial<Concept>}>(`SELECT titre,concept FROM usine_creations
      WHERE id=$1 AND contexte_genre=$2 AND contexte_ref=$3 AND client_id IS NOT DISTINCT FROM $4::uuid AND archive_le IS NULL`,
      [parent,b.genre,b.ref,b.client_id]);
    if (!original) throw new Error("L’original de cette variation n’est plus dans le dossier.");
    const textes = Object.values(original.concept?.textes ?? {}).flat().map(x => typeof x === "string" ? x : "texte" in x ? x.texte : "").filter(Boolean);
    contexte.relectures.unshift({ origine:"original", repere:commandes[0]!.template.id, texte:champPublicitaire([original.titre,...textes].join(" / "),600) });
  }
  const [actuel] = await sql(`UPDATE usine_lots SET contexte=$2,documents=$3 WHERE id=$1 AND statut='ecriture'
    AND cree_par=$4 AND client_id IS NOT DISTINCT FROM $5::uuid RETURNING id`,
    [id,JSON.stringify(contexte),JSON.stringify(contexte.sources.map(({cle,titre})=>({cle,titre}))),session.user.id,b.client_id]);
  if (!actuel) throw new Error("Le dossier du lot a changé.");
  return { contexte, format:b.format, consigne:b.consigne, acteur:session.user.id };
}

export async function ecrireLot(lot: Lot, rediger = ecrire): Promise<void> {
  const rows = await sql<{ id: string; rang: number; template: string; format: Format; parent_id: string | null; origine: boolean }>(
    `SELECT c.id, c.rang, c.template, c.format, c.parent_id, ${dossierOriginal("c")} AS origine
      FROM usine_creations c WHERE c.lot_id=$1 AND c.statut='ecriture' ORDER BY c.rang`, [lot.id]);
  // Une correction sur un autre plan peut prendre plusieurs minutes. Un autre processus ne doit pas reprendre l’écriture active.
  const pouls = setInterval(() => {
    void sql("UPDATE usine_creations SET maj_le=now() WHERE lot_id=$1 AND statut='ecriture'", [lot.id]).catch(() => {});
  }, 30000);
  try {
    if (rows.some(r => !r.origine)) throw new Error("Une création a changé de dossier. Relance-la séparément.");
    const commandes: Commande[] = rows.flatMap((r) => { const t = templateParId(r.template); return t ? [{ rang: r.rang, template: t }] : []; });
    for (const r of rows.filter(r => !templateParId(r.template))) {
      await sql("UPDATE usine_creations SET statut='echec', erreur='Template inconnu', fini_le=now(), maj_le=now() WHERE id=$1 AND statut='ecriture'", [r.id]);
    }
    if (!commandes.length) throw new Error("Aucun template connu dans ce lot.");
    const { lus, manquants } = await chargerSkills([...commandes.flatMap((c) => c.template.skills), "copy-direct"]);
    if (!lus.length) throw new Error("Aucun skill lisible : le lot n’est pas écrit.");
    const { contexte, ...options } = await relireBrief(lot.id,commandes,rows[0]!.parent_id);
    const { copies, redacteur } = await rediger(contexte, commandes, lus, options);
    for (const c of copies) {
      const r = rows.find((x) => x.rang === c.rang)!, t = templateParId(r.template)!;
      const siens = lus.filter((s) => t.skills.includes(s.nom.split("/")[0]!)).map(sansContenu);
      const controles = [...c.controles, ...manquants.filter(m => t.skills.includes(m)).map(skill => ({
        regle: "Skill introuvable ou incomplet", skill, ok: false, bloquant: skill === t.id,
      }))];
      const [arret] = defauts(controles);
      if (arret) {
        const raison = t.source && controles.some(x => x.regle === REGLE_SOURCE && !x.ok) ? t.source
          : `Copie à reprendre (${score(controles)}/100) · ${arret.regle}${arret.detail ? ` (${arret.detail})` : ""}. Relancer réécrit la copie.`;
        await sql("UPDATE usine_creations SET titre=$2, concept=$3, controles=$4, statut='echec', erreur=$5, skills=$6, fini_le=now(), maj_le=now() WHERE id=$1 AND statut='ecriture'",
          [r.id, c.concept.titre, JSON.stringify(c.concept), JSON.stringify(controles), raison.slice(0, 300), JSON.stringify(siens)]);
        continue;
      }
      await sql("UPDATE usine_creations SET titre=$2, concept=$3, prompt=$4, skills=$5, controles=$6, statut='attente', maj_le=now() WHERE id=$1 AND statut='ecriture'",
        [r.id, c.concept.titre, JSON.stringify(c.concept), enLangue(t.prompt(c.concept, r.format), contexte.faits.langue), JSON.stringify(siens), JSON.stringify(controles)]);
    }
    await sql("UPDATE usine_lots SET statut='production', skills=$2, redacteur=$3 WHERE id=$1", [lot.id, JSON.stringify(lus.map(sansContenu)), redacteur]);
  } catch (e) {
    console.error("[usine] écriture :", message(e));
    await sql("UPDATE usine_creations SET statut='echec', erreur=$2, fini_le=now(), maj_le=now() WHERE lot_id=$1 AND statut='ecriture'", [lot.id, message(e)]);
    await sql("UPDATE usine_lots SET statut='echec', erreur=$2, fini_le=now() WHERE id=$1", [lot.id, message(e)]);
  } finally { clearInterval(pouls); }
}

// ───────── La production d'une création ─────────
/** Met une image au format exact (recadrage au centre), en JPEG, avec sa vignette. */
export async function preparerImage(octets: Buffer, format: Format): Promise<{ jpeg: Buffer; vignette: Buffer; largeur: number; hauteur: number }> {
  const { l, h } = taille(format);
  const m = await sharp(octets).metadata();
  const k = Math.max(1, Math.min(2, Math.min((m.width ?? l) / l, (m.height ?? h) / h)));
  const largeur = Math.round(l * k), hauteur = Math.round(h * k);
  const net = sharp(octets).flatten({ background: "#ffffff" }).resize(largeur, hauteur, { fit: "cover", position: "centre" });
  const jpeg = await net.jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer();
  return { jpeg, vignette: await vignetteDe(jpeg), largeur, hauteur };
}
export const vignetteDe = (image: Buffer) => sharp(image).resize({ width: 720, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
const cle = (id: string, nom: string) => `equipe/usine/${id}/${nom}`;

async function rangerImage(id: string, octets: Buffer, format: Format) {
  const p = await preparerImage(octets, format);
  const f = await putObject(cle(id, "original.jpg"), p.jpeg, "image/jpeg"), v = await putObject(cle(id, "vignette.webp"), p.vignette, "image/webp");
  return { fichier: f.key, vignette: v.key, mime: "image/jpeg", octets: p.jpeg.length, largeur: p.largeur, hauteur: p.hauteur, duree: null as number | null };
}
/** Le moment qui raconte le mieux chaque scène, pour son image d'attente. */
const MOMENT = { chiffre: 0.95, photo: 0.34, notifications: 0.52, conversation: 0.66, agenda: 0.58, carton: 0.3, typo: 0.62, tableau: 0.8 };
export async function rangerVideo(id: string, mp4: Buffer, genre: keyof typeof MOMENT) {
  const a = await apercuVideo(mp4, MOMENT[genre]);
  const f = await putObject(cle(id, "original.mp4"), mp4, "video/mp4"), v = await putObject(cle(id, "vignette.webp"), await vignetteDe(a.affiche), "image/webp");
  return { fichier: f.key, vignette: v.key, mime: "video/mp4", octets: mp4.length, largeur: a.largeur, hauteur: a.hauteur, duree: a.duree };
}

/**
 * Codex fermé pour la personne (plan pris ou retenu, serveur des agents absent) : le moteur prêt suivant que le template accepte reprend
 * la création. Rien n'a été fait ni payé : l'essai n'est pas compté, le lot continue.
 */
async function passerAuSuivant(c: Ligne, t: Template): Promise<boolean> {
  if(t.media==="image")return false;
  const etats = await etatMoteurs(c.cree_par);
  const suivant = t.moteurs.find((m) => m !== c.moteur && m in MOTEURS_IMAGE && etats.some((x) => x.id === m && x.pret));
  if (!suivant) return false;
  const pris = await sql<{ id: string }>("UPDATE usine_creations SET statut='attente', moteur=$2, essais=GREATEST(essais-1,0), tache=NULL, modele=NULL, modele_voulu=NULL, erreur=NULL, maj_le=now() WHERE id=$1 AND statut='generation' AND debut_le=$3 AND archive_le IS NULL RETURNING id::text", [c.id, suivant,c.prise]);
  return pris.length > 0;
}

class ProductionInterdite extends Error {
  constructor() { super("Production arrêtée. Le dossier, la création ou les droits de l’auteur ont changé."); }
}

/** La prise est identifiée par la date exacte du passage en génération. Une
 * ancienne exécution ne peut ni publier ni remettre en file la prise suivante. */
async function autoriserProduction(c: Ligne, verrou = false) {
  const session = c.cree_par && await sessionDe(c.cree_par);
  if (!session || !peutEditer(session)) throw new ProductionInterdite();
  const { clients } = await lecteurDe(session);
  const [ouverte] = await sql(`SELECT 1 FROM usine_creations c
    WHERE c.id=$1 AND c.cree_par=$2 AND c.debut_le=$3::timestamptz AND c.statut='generation' AND c.archive_le IS NULL
      AND c.contexte_genre=$4 AND c.contexte_ref=$5 AND c.lot_id IS NOT DISTINCT FROM $6::uuid
      AND ${DOSSIER_ACTIF} AND ${creationsVisibles("$7")} AND ${dossierOriginal("c")}
    ${verrou ? "FOR UPDATE OF c" : ""}`, [c.id,c.cree_par,c.prise,c.contexte_genre,c.contexte_ref,c.lot_id,clients]);
  if (!ouverte) throw new ProductionInterdite();
  return session;
}

export async function produire(c: Ligne): Promise<void> {
  const t = templateParId(c.template);
  let imageRendue = false;
  const suivre = async (tache: string, modele: string, cout?: number) => {
    const [prise] = await sql(`UPDATE usine_creations SET tache=$2, modele=$3, cout=COALESCE($5,cout), maj_le=now()
      WHERE id=$1 AND statut='generation' AND debut_le=$4 RETURNING id`, [c.id,tache,modele,c.prise,cout ?? null]);
    if (!prise) throw new ProductionInterdite();
    await autoriserProduction(c);
  };
  // Pour une commande unique, la même fiche peut être relue plusieurs fois avant l’archivage.
  const facturer = async (cout: number | null) => {
    // Si le tarif arrive en retard, réserver le devis sans écraser un coût réel déjà reçu.
    const estimation = c.moteur === "kie" && t ? coutEstime(t, c.moteur) : CREDITS_IMAGE;
    await sql("UPDATE usine_creations SET cout=COALESCE($2,cout,$3) WHERE id=$1 AND statut='generation' AND debut_le=$4",
      [c.id, cout, estimation,c.prise]);
  };
  // Une création longue reste vivante pour la reprise des lignes bloquées.
  const pouls = setInterval(() => { void sql("UPDATE usine_creations SET maj_le=now() WHERE id=$1 AND debut_le=$2 AND statut='generation'", [c.id,c.prise]).catch(() => {}); }, 30_000);
  try {
    if (!t) throw new Error("Ce template n’existe plus.");
    const session = await autoriserProduction(c);
    const marque = c.marque || c.contexte_nom;
    const logo = await logoDe(c.contexte_ref).catch(() => null);
    let range: Awaited<ReturnType<typeof rangerImage>> | Awaited<ReturnType<typeof rangerVideo>>, modele: string, cout: number | null;
    if (t.media === "image") {
      const m = MOTEURS_IMAGE[c.moteur as keyof typeof MOTEURS_IMAGE];
      if (!m) throw new Error("Ce moteur ne fait pas d’images.");
      const reference = t.visage ? await visage(session,{ genre: c.contexte_genre, ref: c.contexte_ref }) : null;
      if (t.visage && !reference) throw new Error("Photo du visage absente. Ajoutez la photo du fondateur sur cette carte.");
      // Le produit réel et la composition du template : le modèle les regarde avant de dessiner.
      const references = reference ? [] : await (await import("@local/produit")).referencesDe(t, c.concept, c.contexte_ref);
      if (reference || references.length) await autoriserProduction(c);
      const r = await m.image({ prompt: c.prompt, format: c.format, tache: c.tache, suivre, facturer, reference, references, acteur: c.cree_par, modele: c.modele_voulu ?? null });
      imageRendue = true;
      range = await rangerImage(c.id, r.octets, c.format); modele = r.modele; cout = r.cout;
    } else if (t.motion && c.moteur === "motion") {
      let fond: string | null = null; cout = 0; modele = MODELE_MOTION;
      if (t.motion.fond) {
        // Le fond est une image sans texte : Codex s'il est là, sinon VidLab, sinon Kie.
        // VidLab et Kie enregistrent une tâche pour le fond : une reprise retrouve ce même fournisseur.
        const nom = c.tache ? (c.tache.startsWith("vidlab") ? "vidlab" : "kie") : moteurFond();
        const cadre = t.motion.format ?? c.format;
        const r = await MOTEURS_IMAGE[nom].image({ prompt: t.motion.fond(c.concept, c.format), format: cadre, tache: c.tache, suivre, facturer });
        const p = await preparerImage(r.octets, cadre);
        await putObject(cle(c.id, "sources/fond.jpg"), p.jpeg, "image/jpeg");
        fond = `data:image/jpeg;base64,${p.jpeg.toString("base64")}`; cout = r.cout; modele = `${MODELE_MOTION}, fond ${nom === "codex" ? "Codex" : nom === "vidlab" ? "VidLab" : "Kie"}`;
      }
      await archiverSource(c.id, { type:"motion", genre:t.motion.genre, duree:t.motion.duree, logo:Boolean(logo), fichiers:fond ? ["fond.jpg"] : [] });
      range = await rangerVideo(c.id, await rendreScene({ genre: t.motion.genre, concept: c.concept, format: c.format, marque, ref: c.contexte_ref, logo, fond, duree: t.motion.duree }), t.motion.genre);
    } else if (t.recette) {
      // Un film en plusieurs étapes : chaque étape payée est notée dans `tache`, une relance ne repaie que ce qui manque.
      const produit = (await (await import("@local/produit")).referencesDe({ ...t, calque: false }, c.concept, c.contexte_ref).catch(() => []));
      const r = await tourner({ creation: c.id, t, concept: c.concept, prompt: c.prompt, format: c.format, moteur: c.moteur, modele: c.modele_voulu ?? null, marque, logo, tache: c.tache, suivre, produit,
        langue: c.langue ?? (c.contexte_ref?.endsWith("_en") ? "en" : "fr"),
        memoireVoix: {
          lire: async nom => {
            await autoriserProduction(c);
            return getObject(cle(c.id, `prises/${nom}`)).catch((e) => {
              if (e?.code === "ENOENT" || e?.name === "NoSuchKey" || e?.$metadata?.httpStatusCode === 404) return null;
              throw e;
            });
          },
          ecrire: async (nom, valeur) => { await putObject(cle(c.id, `prises/${nom}`), valeur, "application/json"); },
        } })
        .catch((e) => { throw Object.assign(e instanceof Error ? e : new Error(String(e)), { carnet: true }); });
      range = await rangerVideo(c.id, r.octets, "carton"); modele = r.modele; cout = r.cout;
    } else {
      const m = MOTEURS_VIDEO[c.moteur as keyof typeof MOTEURS_VIDEO];
      if (!m) throw new Error("Ce moteur ne fait pas de vidéos.");
      const r = await m.video({ prompt: c.prompt, format: c.format, tache: c.tache, suivre, facturer, duree: t.duree ?? 5, son: t.son ?? false, modele: c.modele_voulu ?? null });
      const carton = await rendreScene({ genre: "carton", concept: c.concept, format: c.format, marque, ref: c.contexte_ref, logo, fond: null, duree: t.motion?.duree ?? 3 });
      await putObject(cle(c.id, "sources/film.mp4"), r.octets, "video/mp4");
      range = await rangerVideo(c.id, await monter(r.octets, carton, c.format), "carton");
      const carte = t.motion?.duree ?? 3;
      await archiverSource(c.id, { type:"recette", carte, duree:range.duree!-carte, logo:Boolean(logo), fichiers:["film.mp4"], coupes:[] }); modele = r.modele; cout = r.cout;
    }
    await withTransaction(async () => {
      await autoriserProduction(c,true);
      await sql(`UPDATE usine_creations SET statut='prete', erreur=NULL, fichier_cle=$2, vignette_cle=$3, mime=$4, octets=$5, largeur=$6, hauteur=$7, duree=$8, modele=$9, cout=COALESCE(cout,$10), fini_le=now(), maj_le=now() WHERE id=$1 AND statut='generation'`,
        [c.id, range.fichier, range.vignette, range.mime, range.octets, range.largeur, range.hauteur, range.duree, modele, cout ?? (t ? coutEstime(t, c.moteur, c.modele_voulu) : null)]);
    });
  } catch (e) {
    console.error("[usine] génération :", c.template, message(e));
    // Codex fermé (plan pris, retenu, serveur absent) : la création part chez le moteur prêt suivant ; sans autre moteur, elle échoue avec la raison.
    if (e instanceof CodexFerme && t && (await passerAuSuivant(c, t).catch(() => false))) return;
    // Une coupure réseau ou une panne après rendu (montage, stockage) conserve l'identifiant payé.
    // Les recettes retirent déjà du carnet la seule étape refusée. Codex sans image garde sa règle de relance.
    const erreur = e as { carnet?: boolean; definitif?: boolean; controleFilm?: boolean };
    const garder = erreur.carnet === true || (!erreur.definitif && (c.moteur !== "codex" || imageRendue));
    const inutile = c.media==="image" || e instanceof ProductionInterdite || e instanceof CodexFerme || erreur.controleFilm === true || /clé|forfait|installé|refusé|n’existe plus|visage/i.test(message(e));
    await sql("UPDATE usine_creations SET statut=CASE WHEN essais<2 AND NOT $3::boolean THEN 'attente' ELSE 'echec' END, tache=CASE WHEN $4::boolean THEN tache END, erreur=$2, fini_le=CASE WHEN essais<2 AND NOT $3::boolean THEN NULL ELSE now() END, maj_le=now() WHERE id=$1 AND statut='generation' AND debut_le=$5", [c.id, message(e), inutile, garder,c.prise]);
  } finally { clearInterval(pouls); }
}

// ───────── La boucle ─────────
type EtatFile = { tourne: boolean; actifs: Map<string, Promise<void>> };
const G = globalThis as unknown as { __usineFile?: EtatFile };
const etat = (): EtatFile => (G.__usineFile ??= { tourne: false, actifs: new Map() });

/** Rend les lignes d'un processus arrêté en cours de route ; une tâche déjà payée garde son identifiant, donc elle se reprend. */
async function reprendre() {
  await sql("UPDATE usine_editions SET statut='attente' WHERE statut='travail' AND maj_le < now() - interval '3 minutes' AND NOT (id::text = ANY($1::text[]))", [[...etat().actifs.keys()]]);
  await sql("UPDATE usine_lots l SET statut='attente' WHERE l.statut='ecriture' AND l.cree_le < now() - interval '15 minutes' AND NOT EXISTS (SELECT 1 FROM usine_creations c WHERE c.lot_id=l.id AND c.statut='ecriture' AND c.maj_le > now() - interval '15 minutes') AND NOT (l.id::text = ANY($1::text[]))", [[...etat().actifs.keys()]]);
  await sql("UPDATE usine_creations SET statut='attente', maj_le=now() WHERE statut='generation' AND moteur<>'agent' AND maj_le < now() - interval '3 minutes' AND NOT (id::text = ANY($1::text[]))", [[...etat().actifs.keys()]]);
  await sql("UPDATE usine_lots l SET statut='fini', fini_le=now() WHERE l.statut='production' AND NOT EXISTS (SELECT 1 FROM usine_creations c WHERE c.lot_id=l.id AND c.statut IN ('ecriture','attente','generation'))");
}
async function prendreLot(): Promise<Lot | null> {
  const [l] = await sql<Lot>("UPDATE usine_lots SET statut='ecriture' WHERE id=(SELECT id FROM usine_lots WHERE statut='attente' ORDER BY cree_le FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING id::text");
  return l ?? null;
}
export async function prendreCreation(moteur: MoteurId): Promise<Ligne | null> {
  for (;;) {
    const [c] = await sql<Ligne>(`UPDATE usine_creations SET statut='generation', essais=essais+1, debut_le=clock_timestamp(), maj_le=now() WHERE id=(SELECT id FROM usine_creations WHERE statut='attente' AND moteur=$1 ORDER BY date_trunc('second', cree_le), rang FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING id::text, debut_le::text AS prise, lot_id::text, media, template, concept, prompt, format, moteur, tache, essais, contexte_nom, contexte_genre, contexte_ref, cree_par::text, modele_voulu, (SELECT l.contexte->'faits'->>'marque' FROM usine_lots l WHERE l.id=lot_id) AS marque, (SELECT l.contexte->'faits'->>'langue' FROM usine_lots l WHERE l.id=lot_id) AS langue, (SELECT l.contexte->'gagnante'->>'id' FROM usine_lots l WHERE l.id=lot_id) AS gagnante`, [moteur]);
    if (!c) return null;
    try {
      await autoriserProduction(c);
      return c;
    } catch (e) {
      if (!(e instanceof ProductionInterdite)) throw e;
      await sql(`UPDATE usine_creations SET statut='echec',erreur=$2,fini_le=now(),maj_le=now()
        WHERE id=$1 AND statut='generation' AND debut_le=$3`,[c.id,e.message,c.prise]);
    }
  }
}

/** Le ménage de chaque minute, dans le processus qui produit : références expirées, retouches interrompues. */
export function demarrerFilms(): void {
  const g = globalThis as { __usineFilms?: ReturnType<typeof setInterval> };
  if (g.__usineFilms || !executeurLocal()) return;
  let minutes = 0;
  g.__usineFilms = setInterval(() => {
    if (minutes++ % 10 === 0) void import("./pieces").then(m => m.purgerPieces())
      .catch(x => console.error("[usine] nettoyage des références",message(x)));
    // Reprendre une retouche interrompue même si le navigateur a été fermé entre-temps.
    if (!etat().tourne) void sql(`SELECT 1 FROM usine_editions WHERE statut='attente'
      OR (statut='travail' AND maj_le < now() - interval '3 minutes') LIMIT 1`)
      .then(rows => { if (rows.length) reveiller(); }).catch(x => console.error("[usine] retouches",message(x)));
  }, 60_000);
  // Le suivi ne retient pas le processus à lui seul (un essai ou un outil en ligne de commande se termine).
  g.__usineFilms.unref?.();
}

/** Réveille la file. Sans effet si elle tourne déjà, ou si ce processus n'est pas l'exécutant. */
export function reveiller(): void {
  demarrerFilms();
  const e = etat();
  if (e.tourne || !executeurLocal()) return;
  e.tourne = true;
  void (async () => {
    const parMoteur = new Map<string, MoteurId>();
    const editions = new Set<string>();
    const disponible = (m:MoteurId) => [...parMoteur.values()].filter(x => x === m).length < CAPACITE[m];
    const suivre = (id: string, p: Promise<void>) => {
      e.actifs.set(id, p.catch((x) => console.error("[usine]", message(x))).finally(() => {
        e.actifs.delete(id);
        parMoteur.delete(id);
        editions.delete(id);
      }));
    };
    try {
      const { prendreEdition, traiterEdition } = await import("./edition-file");
      let tours = 0;
      for (;;) {
        if (tours++ % 10 === 0) await reprendre();
        let pris = false;
        const ecritures = e.actifs.size - parMoteur.size + editions.size;
        if (ecritures < 2) {
          const medias: Media[] = [];
          if (disponible("motion")) medias.push("video","landing");
          if (disponible("kie")) medias.push("image");
          const tour = medias.length && await prendreEdition(medias);
          if (tour) {
            editions.add(tour.id);
            parMoteur.set(tour.id, tour.media === "image" ? "kie" : "motion");
            suivre(tour.id,traiterEdition(tour));
            continue;
          }
          const lot = await prendreLot();
          if (lot) { suivre(lot.id, ecrireLot(lot)); pris = true; }
        }
        for (const m of Object.keys(CAPACITE) as MoteurId[]) {
          if (!disponible(m)) continue;
          const c = await prendreCreation(m);
          if (c) { parMoteur.set(c.id, m); suivre(c.id, produire(c)); pris = true; }
        }
        if (pris) continue;
        if (!e.actifs.size) { await reprendre(); const [r] = await sql<{ n: string }>("SELECT ((SELECT count(*) FROM usine_editions WHERE statut='attente') + (SELECT count(*) FROM usine_lots WHERE statut='attente') + (SELECT count(*) FROM usine_creations WHERE statut='attente' AND moteur<>'agent'))::text AS n"); if (!Number(r?.n)) break; }
        await Promise.race([...e.actifs.values(), new Promise((r) => setTimeout(r, 2_500))]);
      }
    } catch (x) { console.error("[usine] file :", message(x)); }
    finally { e.tourne = false; }
  })();
}
