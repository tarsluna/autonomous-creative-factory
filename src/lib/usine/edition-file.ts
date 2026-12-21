import { randomUUID } from "node:crypto";
import type { SessionView } from "@/lib/auth/store";
import { sql, withTransaction } from "@/lib/db/pg";
import { sessionDe } from "@local/session";
import { OsErreur } from "@/lib/os/http";
import { deleteObject, getObject, putObject } from "@/lib/storage";
import { chargerContexte, type Contexte } from "./contexte";
import { ajouterVersion } from "./edition";
import { cibleFilm, decisionAgent, demandeModification, interroger, type Decision, type Matieres } from "./edition-agent";
import { peutEditer, textePublic } from "./edition-droits";
import { modifierFilm } from "./edition-film";
import { modifierImage, preparerRetouche } from "./edition-image";
import { conflit, dossierEdition, montage, type Dossier, type Tour, type Version } from "./edition-modele";

import { rangerVideo, vignetteDe } from "./file";
import { retoucher } from "./moteurs";
import { CodexFerme } from "./moteurs/codex-lieu";
import { lirePieces } from "./pieces";
import { analyserVisuel, instantVideo } from "./pieces-medias";
import type { Media } from "./types";

export async function prendreEdition(medias: Media[] = ["image","video","landing"]) {
  const [tour] = await sql<Tour & {media:Media}>(`WITH candidat AS (
      SELECT e.id,c.media FROM usine_editions e JOIN usine_creations c ON c.id=e.creation_id
      WHERE e.statut='attente' AND c.media=ANY($1::text[]) ORDER BY e.cree_le FOR UPDATE OF e SKIP LOCKED LIMIT 1
    ) UPDATE usine_editions e SET statut='travail',essai=essai+1,maj_le=now()
    FROM candidat WHERE e.id=candidat.id RETURNING e.*,candidat.media`, [medias]);
  return tour;
}

async function verifier(t: Tour, verrou = false) {
  const session = await sessionDe(t.acteur);
  if (!session || !peutEditer(session)) throw new OsErreur(403,"Le droit de modification a changé.");
  const d = await dossierEdition(session,t.creation_id,verrou);
  if (d.actuelle.numero !== t.base || d.original.contexte_ref !== t.contexte_ref ||
    !d.fil.some(x => x.id === t.id && x.statut === "travail" && x.essai === t.essai)) throw conflit();
  return { d, session };
}

/** Le texte du lot assemble des documents lus par son auteur. On ne peut pas en
 * retrancher une source après coup. Relire les clés avec les droits du demandeur,
 * sans reprendre le texte, les titres ni les analyses de l’instantané. */
async function origineDuLot(session: SessionView, lot: string, contexte: Contexte) {
  const [ligne] = await sql<{ documents: string[]; pieces: string[] }>(`SELECT
    ARRAY(SELECT d->>'cle' FROM jsonb_array_elements(l.documents) d WHERE d->>'cle' IS NOT NULL) AS documents,
    ARRAY(SELECT p.id FROM jsonb_array_elements(l.contexte->'references') r
      JOIN usine_pieces p ON p.id::text=r->>'id'
      WHERE p.depose_par=$2 AND p.suppression_le IS NULL AND p.texte<>'') AS pieces
    FROM usine_lots l WHERE l.id=$1`, [lot, session.user.id]);
  if (!ligne) return;
  const dossier = ligne.documents.length ? await chargerContexte(session,contexte,ligne.documents) : contexte;
  return { ...dossier, references: await lirePieces(session,ligne.pieces) };
}

async function matieres(session: SessionView, d: Dossier, t: Tour, voir: typeof analyserVisuel): Promise<Matieres> {
  const o = d.original;
  // Un masque vide est un refus, même si le plan de vision est facultatif. Ne pas conserver les
  // pixels bruts pendant la rédaction. Le rendu revalide la zone sur les octets qu’il va modifier.
  let image: Buffer | undefined;
  if (o.media === "image" && t.selection?.type === "masque") {
    image = await getObject(d.actuelle.fichier_cle);
    await preparerRetouche(image,t.selection);
  }
  const contexte = await chargerContexte(session,{ genre:o.contexte_genre, ref:o.contexte_ref });
  const references = await lirePieces(session,t.pieces);
  const origine = o.lot ? await origineDuLot(session,o.lot,contexte) : undefined;
  const m: Matieres = { contexte, references, origine };
  if (o.media === "video") m.film = await montage(o,d.actuelle);
  // Un ancien plan sans lecture visuelle peut toujours répondre sur les textes et modifier la recette.
  try {
    if (o.media === "image") m.visuel = await voir(t.acteur,image ?? await getObject(d.actuelle.fichier_cle));
    else if (m.film) {
      const cible = t.selection && cibleFilm(m.film,t.selection);
      const instant = t.selection?.type === "instant" ? t.selection.temps : cible ? (cible.debut+cible.fin)/2 : .5;
      const image = await instantVideo(await getObject(d.actuelle.fichier_cle),instant);
      m.visuel = `Image à ${instant.toFixed(2)} s. ` + await voir(t.acteur,image);
    }
  } catch {
    m.visuel = "Lecture visuelle indisponible. Ne décris que ce que la source établit.";
  }
  return m;
}

async function appliquer(d: Dossier, t: Tour, decision: Decision, contexte: Matieres["contexte"]) {
  const o = d.original, v = d.actuelle;
  const id = randomUUID();
  let fichier: Buffer, vignette: Buffer, mime: string, nom: string;
  let concept = v.concept;
  if (o.media === "video") {
    const composition = await montage(o,v);
    const cible = cibleFilm(composition,t.selection,decision.plage);
    const film = await modifierFilm(await getObject(v.fichier_cle),composition,cible,decision.operation);
    const range = await rangerVideo(id,film.octets,"carton");
    film.composition.mesures = { largeur:range.largeur, hauteur:range.hauteur, octets:range.octets };
    return { ...v, fichier_cle:range.fichier, vignette_cle:range.vignette, composition:film.composition, duree:film.composition.duree };
  }
  if (o.media === "image") {
    const source = await getObject(v.fichier_cle);
    const masque = t.selection?.type === "masque" ? t.selection :
      decision.zone ? { type:"masque" as const, rectangles:[decision.zone], traits:[] } : null;
    const sortie = await modifierImage(source,masque,decision.operation as Parameters<typeof modifierImage>[2],async (prompt, masquePng, jpeg) => {
      const r = await retoucher({ prompt, format:o.format, acteur:t.acteur, tache:t.tache, reference:jpeg, masque:masquePng,
        suivre: async cle => {
          const [prise] = await sql("UPDATE usine_editions SET tache=$3 WHERE id=$1 AND essai=$2 AND statut='travail' RETURNING id",[t.id,t.essai,cle]);
          if (!prise) throw conflit();
        },
      });
      return r.octets;
    });
    if (!sortie) return null;
    fichier = sortie;
    vignette = await vignetteDe(fichier);
    mime = "image/png"; nom = "image.png";
  } else {
    throw new OsErreur(409,"Les landing pages ne se retouchent pas dans cette usine.");
  }
  const f = await putObject(`equipe/usine/${id}/${nom}`,fichier,mime);
  try {
    const apercu = await putObject(`equipe/usine/${id}/vignette.webp`,vignette,"image/webp");
    return { ...v, concept, fichier_cle:f.key, vignette_cle:apercu.key, mime };
  } catch (e) { await deleteObject(f.key).catch(() => {}); throw e; }
}

/** Reprise idempotente. Le modèle ne choisit jamais le fichier, le client, le numéro ni le masque dessiné. */
export async function traiterEdition(t: Tour, moteur = interroger, voir = analyserVisuel) {
  const pouls = setInterval(() => {
    void sql("UPDATE usine_editions SET maj_le=now() WHERE id=$1 AND essai=$2 AND statut='travail'",[t.id,t.essai]).catch(() => {});
  },30_000);
  let sortie: Version | null = null;
  try {
    const { d,session } = await verifier(t);
    const ecriture = demandeModification(t.instruction,t.question);
    let decision: Decision, contexte: Matieres["contexte"];
    if (t.decision) {
      decision = t.decision as Decision;
      contexte = await chargerContexte(session,{genre:d.original.contexte_genre,ref:t.contexte_ref});
    } else {
      const m = await matieres(session,d,t,voir);
      contexte = m.contexte;
      decision = decisionAgent(await moteur(d,t,m),ecriture);
      const [prise] = await sql("UPDATE usine_editions SET decision=$3 WHERE id=$1 AND essai=$2 AND statut='travail' RETURNING id",
        [t.id,t.essai,JSON.stringify(decision)]);
      if (!prise) throw conflit();
    }
    if (ecriture && decision.operation) {
      await verifier(t);
      sortie = await appliquer(d,t,decision,contexte);
    }
    const reponse = !sortie && decision.operation ? "Aucun changement visible. La version actuelle est conservée." : decision.reponse;
    await withTransaction(async () => {
      await verifier(t,true);
      if (sortie) await ajouterVersion(t.creation_id,sortie,t.base,t.base+1,decision.titre ?? "Retouche");
      const [fin] = await sql(`UPDATE usine_editions SET statut='fini',maj_le=now(),reponse=$3,version=$4
        WHERE id=$1 AND essai=$2 AND statut='travail' RETURNING id`,[t.id,t.essai,reponse,sortie ? t.base+1 : null]);
      if (!fin) throw conflit();
    });
  } catch (e) {
    const raison = e instanceof OsErreur || e instanceof CodexFerme ? textePublic(e.message) :
      "La retouche a échoué. Vérifie la sélection et la disponibilité de ton plan.";
    await sql(`UPDATE usine_editions SET statut='echec',maj_le=now(),reponse=$3
      WHERE id=$1 AND essai=$2 AND statut='travail'`,[t.id,t.essai,raison + " Aucune version créée."]);
    if (sortie) {
      // Une coupure après COMMIT ne doit jamais effacer les octets d’une version enregistrée.
      const [liee] = await sql("SELECT 1 FROM usine_versions WHERE creation_id=$1 AND fichier_cle=$2 LIMIT 1",[t.creation_id,sortie.fichier_cle]);
      if (!liee) await Promise.all([sortie.fichier_cle,sortie.vignette_cle].map(cle => cle && deleteObject(cle).catch(() => {})));
    }
  } finally { clearInterval(pouls); }
}
