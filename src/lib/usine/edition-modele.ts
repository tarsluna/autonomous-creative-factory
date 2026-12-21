import type { SessionView } from "@/lib/auth/store";
import { sql } from "@/lib/db/pg";
import { lecteurDe } from "@local/session";
import { estUuid, OsErreur } from "@/lib/os/http";
import { exigerEdition, peutEditer, sansSecrets } from "./edition-droits";
import { compositionFilm, limiteMontage, timelineFilm, type CompositionFilm } from "./edition-film";
import { masqueValide } from "./edition-image";
import { champsPage } from "./edition-page";
import type { EtatEditeur, SelectionEditeur, VersionEditeur } from "./edition-types";
import type { Concept, Format, GenreContexte, Media } from "./types";
import { creationsVisibles, DOSSIER_PAGE, VSL_DE_LA_PAGE } from "./visibilite";

export type Version = {
  numero: number; parent: number | null; titre: string; fichier_cle: string; vignette_cle: string | null;
  mime: string; concept: Concept; composition: CompositionFilm | null; duree: number | null; cree_le: Date;
};
export type CreationSource = Version & {
  id: string; media: Media; format: Format; template: string; prompt: string; moteur: string; modele: string | null;
  contexte_genre: GenreContexte; contexte_nom: string; contexte_ref: string; slug: string | null; vsl_id: string | null;
  largeur: number; hauteur: number; skills: unknown; controles: unknown; marque: string | null; consigne: string | null;
  page: unknown; lot: string | null;
};
export type Tour = {
  id: string; creation_id: string; acteur: string; base: number; contexte_ref: string;
  instruction: string; question: boolean; pieces: string[]; selection: SelectionEditeur | null;
  statut: "attente" | "travail" | "fini" | "echec"; essai: number; tache: string | null;
  reponse: string | null; decision: unknown; version: number | null;
};
export type Dossier = { original: CreationSource; versions: Version[]; actuelle: Version; fil: Tour[] };
export const conflit = () => new OsErreur(409, "La créative a changé. Recharge-la avant de poursuivre.");
export const enCours = (t: Tour) => t.statut === "travail" || t.statut === "attente";

/** Après le verrou de création, sur une nouvelle lecture. Une ancienne retouche
 * hors dossier occupe aussi l’index unique, sans donner accès à son contenu. */
export async function exigerSansRetouche(ids: string[]) {
  if (ids.length && (await sql(`SELECT 1 FROM usine_editions WHERE creation_id=ANY($1::uuid[])
    AND statut IN ('attente','travail') LIMIT 1`,[ids])).length)
    throw new OsErreur(409,"Une retouche est déjà en cours. Attends la fin avant de poursuivre.");
}

export async function dossierEdition(session: SessionView, id: string, verrou = false): Promise<Dossier> {
  if (!estUuid(id)) throw new OsErreur(404, "Créative introuvable.");
  if (verrou) exigerEdition(session);
  const l = await lecteurDe(session);
  // Ne jamais transmettre les identifiants de tâches ou les URL temporaires d'un fournisseur.
  const [original] = await sql<CreationSource>(`SELECT c.id, c.media, c.format, c.template, c.titre, c.moteur, c.modele,
    c.prompt, c.concept, c.skills, c.controles, c.contexte_genre, c.contexte_ref, c.contexte_nom,
    c.fichier_cle, c.vignette_cle, c.mime, c.duree::float8, c.largeur, c.hauteur, c.slug, c.page,
    (SELECT v.id FROM usine_creations v WHERE ${VSL_DE_LA_PAGE}) AS vsl_id,
    c.cree_le, 1 AS numero, NULL AS parent, NULL AS composition,
    l.id AS lot, l.consigne, l.contexte->'faits'->>'marque' AS marque
    FROM usine_creations c LEFT JOIN usine_lots l ON l.id=c.lot_id AND l.client_id IS NOT DISTINCT FROM c.client_id
    AND l.contexte_genre=c.contexte_genre AND l.contexte_ref=c.contexte_ref
    WHERE c.id=$2 AND ${creationsVisibles("$1")} AND c.archive_le IS NULL AND c.statut='prete'
    AND (c.media<>'landing' OR (${DOSSIER_PAGE}))
    AND c.fichier_cle IS NOT NULL ${verrou ? "FOR UPDATE OF c" : ""}`, [l.clients, id]);
  if (!original) throw new OsErreur(404, "Créative indisponible.");
  original.concept = { titre: original.titre, accent: "#8C4A2F", scenes: {}, textes: {}, annonce: { titre:"", texte:"", description:"" }, ...original.concept as Partial<Concept> };
  const versions = [original, ...await sql<Version>(`SELECT numero,parent,titre,fichier_cle,vignette_cle,mime,concept,
    composition,duree::float8,cree_le FROM usine_versions WHERE creation_id=$1 ORDER BY numero`, [id])];
  const fil = await sql<Tour>("SELECT * FROM usine_editions WHERE creation_id=$1 AND contexte_ref=$2 ORDER BY cree_le,id", [id, original.contexte_ref]);
  return { original, versions, actuelle: versions[versions.length-1], fil };
}

export async function montage(o: CreationSource, v: Version) {
  return compositionFilm({ id:o.id, format:o.format, template:o.template, concept:v.concept, duree:v.duree ?? 0,
    marque:o.marque || o.contexte_nom, contexte_ref:o.contexte_ref,
    client:o.contexte_genre === "client", composition:v.composition });
}

export function lireSelection(v: unknown, media: Media): SelectionEditeur | null {
  if (v == null) return null;
  const s = v as SelectionEditeur;
  if (media === "image" && s.type === "masque" && masqueValide(s)) return {
    type:"masque", rectangles:s.rectangles.map(({x,y,l,h}) => ({x,y,l,h})),
    traits:s.traits.map(({rayon,points}) => ({rayon,points})),
  };
  if (media === "video") {
    if (s.type === "scene" && Number.isInteger(s.indice) && s.indice >= 0 &&
        (s.element == null || (typeof s.element === "string" && s.element.length <= 120)))
      return {type:"scene",indice:s.indice,element:s.element};
    if (s.type === "instant" && Number.isFinite(s.temps) && s.temps >= 0) return {type:"instant",temps:s.temps};
  }
  if (media === "landing" && s.type === "champ" && typeof s.cle === "string" && /^[\w.]{1,120}$/.test(s.cle))
    return {type:"champ",cle:s.cle};
  throw new OsErreur(400, "La sélection ne correspond pas à cette créative.");
}

export async function etatEdition(session: SessionView, d: Dossier): Promise<EtatEditeur> {
  const versions = await Promise.all(d.versions.map(async (v): Promise<VersionEditeur> => {
    const url = `/api/admin/os/usine/fichier/${d.original.id}?version=${v.numero}`;
    const sortie: VersionEditeur = { numero:v.numero, titre:v.titre, date:new Date(v.cree_le).toISOString(),
      url, telecharger:url+"&telecharger=1" };
    if (d.original.media === "landing") sortie.champs = champsPage(v.concept);
    if (d.original.media === "video" && !limiteMontage(v.duree)) sortie.scenes = timelineFilm(await montage(d.original, v));
    return sortie;
  }));
  const messages: EtatEditeur["messages"] = [];
  for (const t of d.fil) {
    const selection = t.selection?.type === "masque" ? {type:"masque" as const,rectangles:[],traits:[]} : t.selection ?? undefined;
    messages.push({ role:"user", texte:t.instruction, nbPieces:t.pieces.length, selection });
    if (t.reponse) messages.push({ role:"assistant", texte:t.reponse, version:t.version ?? undefined });
  }
  const erreur = d.original.media === "video" ? limiteMontage(d.actuelle.duree) : undefined;
  const contexte = { genre:d.original.contexte_genre, ref:d.original.contexte_ref };
  return sansSecrets({ contexte, modifiable:peutEditer(session) && !erreur, erreur, actuelle:d.actuelle.numero, versions, messages, enCours:d.fil.some(enCours) });
}
