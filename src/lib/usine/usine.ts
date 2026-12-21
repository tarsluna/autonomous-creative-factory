import { randomUUID } from "node:crypto";
import { sql, withTransaction } from "@/lib/db/pg";
import type { SessionView } from "@/lib/auth/store";
import { elementDrive, lecteurDe } from "@local/session";
import { OsErreur, estUuid } from "@/lib/os/http";
import { chargerContexte, estGenre, estTest, listerClients, listerNiches } from "./contexte";
import { exigerEdition, peutEditer, sansSecrets } from "./edition-droits";
import { exigerSansRetouche } from "./edition-modele";
import { fichierOriginal, vignetteOriginale } from "./liens";
import { executeurLocal, reveiller } from "./file";
import { coutEstime, etatBanques, etatMoteurs, moteurDe, moteurParDefaut } from "./moteurs";
import { visage } from "./visage";
import { lireIdsPieces, verifierPieces } from "./pieces";
import { exigerRedacteurReferences, NOMS_REDACTEUR, moteurTexte } from "./redacteur";
import { TEMPLATES, nomTemplate, repartir, templateParId, templatesPour, tirable, tirer } from "./templates";
import { exemplesLivres } from "./exemples";
import { archive, etapeDe, type Etape } from "./entonnoir";
import { modelesDrama, moteursImage, moteursPlan } from "./drama";
import { CONTACT_DE_LA_PAGE, creationsVisibles, DOSSIER_ACTIF, DOSSIER_PAGE, dossierOriginal, PAGE_AVEC_VSL, VSL_DE_LA_PAGE } from "./visibilite";
import { FORMAT_VSL, nombreDuMode, estFormat, estIdVsl, estMode, estMoteur, mediaDe, modeDe, type Concept, type Creation, type DetailCreation, type EtatUsine, type Format, type LotCree, type Media, type Mode, type MoteurId, type PageGalerie, type Inspiration, type RefContexte, type TemplateVue } from "./types";

/** L'usine à créatives, côté serveur : ce que les routes (et, demain, les agents) appellent. */

const ADRESSE = "/api/admin/os/usine/fichier/";
type Rang = {
  mesures: { largeur: number; hauteur: number; octets: number } | null;
  version: number; retouche: boolean;
  id: string; lot_id: string | null; parent_id: string | null; media: Media; template: string; contexte_genre: RefContexte["genre"]; contexte_ref: string; contexte_nom: string;
  titre: string; format: Format; moteur: MoteurId; modele: string | null; statut: Creation["statut"]; erreur: string | null; largeur: number | null; hauteur: number | null; duree: string | null;
  favori: boolean; origine: Creation["origine"]; a_vignette: boolean; a_fichier: boolean; date: string; debut: string | null; cout: string | null; curseur: string; maj: string; pub: Creation["pub"];
  vsl_id: string | null; slug: string | null; contacts: number | null; etape: string | null;
};
const colonnes = (moi: string) => `c.id::text, COALESCE((SELECT max(v.numero) FROM usine_versions v WHERE v.creation_id=c.id),1) AS version,
  CASE WHEN c.media='landing' AND c.statut='prete' AND NOT (${DOSSIER_PAGE}) THEN 'indisponible' ELSE c.statut END AS statut,
  CASE WHEN c.media='video' THEN (SELECT v.composition->'mesures' FROM usine_versions v WHERE v.creation_id=c.id ORDER BY v.numero DESC LIMIT 1) END AS mesures,
  EXISTS (SELECT 1 FROM usine_editions ed WHERE ed.creation_id=c.id AND ed.contexte_ref=c.contexte_ref AND ed.statut IN ('attente','travail')) AS retouche,
  c.lot_id::text, c.parent_id::text, c.media, c.template, c.contexte_genre, c.contexte_ref, c.contexte_nom, c.titre, c.format, c.moteur, c.modele, c.erreur, c.largeur, c.hauteur,
  COALESCE((SELECT v.duree FROM usine_versions v WHERE v.creation_id=c.id ORDER BY v.numero DESC LIMIT 1),c.duree)::text AS duree, c.favori, c.origine, c.vignette_cle IS NOT NULL AS a_vignette, c.fichier_cle IS NOT NULL AS a_fichier, c.cree_le AS date, c.debut_le AS debut, c.cout::text, c.cree_le::text || '|' || c.id::text AS curseur, extract(epoch from c.maj_le)::bigint::text AS maj,
  (SELECT v.id::text FROM usine_creations v WHERE ${VSL_DE_LA_PAGE}) AS vsl_id, c.slug,
  CASE WHEN c.media='landing' THEN (SELECT count(*)::int FROM usine_contacts u WHERE ${CONTACT_DE_LA_PAGE}) END AS contacts,
  CASE WHEN c.moteur='agent' AND c.statut IN ('attente','generation') AND c.tache ~ '^\\s*\\{' THEN c.tache::jsonb->'etape'->>'texte' END AS etape,
  (SELECT jsonb_build_object('campagne', e.campagne_nom, 'statut', e.statut, 'fil', CASE WHEN e.cree_par=${moi} THEN e.conversation_id END)
    FROM usine_envois e WHERE e.creations @> ARRAY[c.id] AND e.statut<>'annule'
      AND (e.client_id = ANY($1::uuid[]) OR ($1::uuid[] IS NULL AND e.client_id IS NOT NULL))
    ORDER BY e.cree_le DESC LIMIT 1) AS pub`;
const versCreation = (r: Rang): Creation => sansSecrets<Creation>({
  version: r.version, retouche: r.retouche,
  id: r.id, lot: r.lot_id, parent: r.parent_id, media: r.media, mode: modeDe(r), template: r.template, templateNom: nomTemplate(r.template), famille: templateParId(r.template)?.famille ?? null,
  contexte: { genre: r.contexte_genre, ref: r.contexte_ref, nom: r.contexte_nom }, titre: r.titre, format: r.format, moteur: r.moteur, modele: r.modele, statut: r.statut,
  erreur: r.statut === "indisponible" ? "Cette page a quitté son dossier d’origine. Crée une nouvelle page dans le bon dossier." : r.erreur,
  largeur: r.mesures?.largeur ?? r.largeur, hauteur: r.mesures?.hauteur ?? r.hauteur, duree: r.duree === null ? null : Number(r.duree), favori: r.favori, origine: r.origine,
  vignette: r.a_vignette && r.statut !== "indisponible" ? `${ADRESSE}${r.id}?v=vignette&k=${r.maj}&version=${r.version}` : null,
  url: r.a_fichier && r.statut !== "indisponible" ? `${ADRESSE}${r.id}?k=${r.maj}&version=${r.version}` : null, date: new Date(r.date).toISOString(), debut: r.debut ? new Date(r.debut).toISOString() : null,
  cout: r.cout === null ? null : Number(r.cout), pub: r.pub ?? null, etape: r.etape ?? null,
  page: r.media === "landing" ? {
    adresse: r.slug && r.statut === "prete" ? `${ADRESSE_PAGE}${r.slug}` : null,
    // Cette copie locale ne sert pas les pages : sans origine publique posée, pas de lien .
    lien: r.slug && r.statut === "prete" && process.env.USINE_PAGES_ORIGIN?.trim() ? `${originePages()}${ADRESSE_PAGE}${r.slug}` : null,
    vsl: r.vsl_id, contacts: r.contacts ?? 0,
  } : null,
});
/** L'adresse publique d'une landing page : `/f/<slug>` sur ce serveur (src/app/f). */
export const ADRESSE_PAGE = "/f/";
/** L'origine des liens publics : celle de ce serveur, ou un nom plus court posé dans `USINE_PAGES_ORIGIN` (il doit mener au même serveur). */
export const originePages = () => process.env.USINE_PAGES_ORIGIN?.trim().replace(/\/+$/, "") ?? "";

// ───────── L'état de l'écran ─────────
const EXEMPLES = "/api/admin/os/usine/exemples/";
export async function etatUsine(session: SessionView): Promise<EtatUsine> {
  const l = await lecteurDe(session);
  const [moteurs, banques, niches, clients, exemples, comptes, texte, livres, modeles, plans, imagesDrama] = await Promise.all([
    etatMoteurs(session.user.id), etatBanques(), listerNiches(), listerClients(session),
    sql<{ template: string; id: string; maj: string; n: string }>(`SELECT DISTINCT ON (template) template, id::text, extract(epoch from maj_le)::bigint::text AS maj, count(*) OVER (PARTITION BY template)::text AS n
      FROM usine_creations c WHERE ${VISIBLES} AND statut='prete' AND vignette_cle IS NOT NULL AND archive_le IS NULL ORDER BY template, (rang<0) DESC, (contexte_genre<>'client') DESC, (origine='usine') DESC, cree_le DESC`, [l.clients]),
    sql<{ en_cours: string; total: string }>(`SELECT count(*) FILTER (WHERE statut IN ('ecriture','attente','generation'))::text AS en_cours, count(*)::text AS total FROM usine_creations c WHERE ${VISIBLES} AND archive_le IS NULL`, [l.clients]),
    moteurTexte(),
    exemplesLivres(),
    modelesDrama(), moteursPlan(), moteursImage(),
  ]);
  const enCours = Number(comptes[0]?.en_cours ?? 0);
  if (enCours) reveiller();
  const ex = new Map(exemples.map((e) => [e.template, e]));
  return {
    modifiable: peutEditer(session), moteurs, banques, niches, clients, enCours, total: Number(comptes[0]?.total ?? 0), redacteur: { nom: NOMS_REDACTEUR[texte], pret: texte !== "gabarit" },
    plans, imagesDrama, templates: [...TEMPLATES.map((t) => ({ etape: etapeDe(t), archive: archive(t.id), produit: Boolean(t.produit), inspirations: t.inspirations ?? [], id: t.id, nom: t.nom, media: t.media, mode: modeDe({ media: t.media, template: t.id }), famille: t.famille, idee: t.idee, formats: t.formats, moteurs: t.moteurs, skills: t.skills, pro: Boolean(t.pro), grandPublic: Boolean(t.grandPublic), surChoix: Boolean(t.surChoix), visage: Boolean(t.visage), exemple: livres.has(`${t.id}.webp`) ? `${EXEMPLES}${t.id}.webp?v=eleven-1` : ex.has(t.id) ? vignetteOriginale(ex.get(t.id)!.id, ex.get(t.id)!.maj) : null, film: livres.has(`${t.id}.mp4`) ? `${EXEMPLES}${t.id}.mp4?v=eleven-1` : t.media === "video" && ex.has(t.id) ? fichierOriginal(ex.get(t.id)!.id, ex.get(t.id)!.maj) : null, faites: Number(ex.get(t.id)?.n ?? 0), broll: t.recette?.broll?.part ?? 0, voixEleven: Boolean(t.recette?.dits) })), ...modeles.map((m): TemplateVue => ({ id: m.id, nom: m.nom, idee: String(m.idee ?? m.ressort ?? ""), etape: m.etape as Etape, archive: null, produit: true, inspirations: (m.inspirations as Inspiration[] | undefined) ?? [], media: "video", mode: "drama", famille: "drama", formats: ["9:16", "4:5", "1:1"], moteurs: ["kie"], skills: [], pro: false, grandPublic: false, surChoix: false, visage: false, broll: 0, faites: 0, exemple: livres.has(`${m.id}.webp`) ? `${EXEMPLES}${m.id}.webp` : null, film: livres.has(`${m.id}.mp4`) ? `${EXEMPLES}${m.id}.mp4` : null }))],
  };
}

// ───────── Lancer un lot ─────────
export type DemandeLot = {
  pieces?: string[];
  media: Media; mode: Mode; contexte: RefContexte; nombre: number; templates: string[]; format: Format; moteur: MoteurId | null; consigne: string; documents: { cle: string; titre: string }[];
  /** Landing : la VSL qu'elle porte : l'identifiant d'une VSL de la galerie, ou `nouvelle:<template>` pour la créer avec elle (un funnel entier). */
  vsl?: string | null;
  /** Le modèle choisi chez VidLab. Vide : celui d'office. */ modele?: string | null;
};
/** Le template d'une VSL quand la personne n'en choisit pas. */
export const VSL_DEFAUT = "vsl-motion-cartoon";
export function lireDemande(b: Record<string, unknown>): DemandeLot {
  const c = (b.contexte ?? {}) as Record<string, unknown>;
  if (!estGenre(c.genre) || typeof c.ref !== "string" || !c.ref) throw new OsErreur(400, "Choisis d’abord une marque.");
  return {
    ...lireReglages(b), pieces: lireIdsPieces(b.pieces), contexte: { genre: c.genre, ref: c.ref.slice(0, 80) },
    vsl: typeof b.vsl === "string" && (estUuid(b.vsl) || /^nouvelle:vsl-[a-z0-9-]{1,40}$/.test(b.vsl)) ? b.vsl : null,
    documents: (Array.isArray(b.documents) ? b.documents : []).flatMap((d): { cle: string; titre: string }[] => { const o = d as Record<string, unknown>; return typeof o?.cle === "string" && o.cle.length < 200 ? [{ cle: o.cle, titre: String(o.titre ?? "").slice(0, 160) }] : []; }).slice(0, 8),
  };
}
export function lireReglages(b: Record<string, unknown>) {
  // Le mode dit tout : une VSL est une vidéo en 16:9, une à la fois ; une landing n'a pas de cadre (4:5 est celui de sa vignette).
  const mode: Mode = estMode(b.mode) ? b.mode : b.media === "video" ? "video" : b.media === "landing" ? "landing" : "image";
  const format: Format = mode === "vsl" ? FORMAT_VSL : mode === "landing" ? "4:5" : estFormat(b.format) && b.format !== FORMAT_VSL ? b.format : "4:5";
  return {
    mode, media: mediaDe(mode), nombre: nombreDuMode(mode,b.nombre), format, moteur: mode === "image" || mode === "video" ? (estMoteur(b.moteur) ? b.moteur : null) : null,
    modele: typeof b.modele === "string" && /^[a-z0-9][a-z0-9.-]{1,60}$/.test(b.modele) ? b.modele : null,
    templates: Array.isArray(b.templates) ? b.templates.filter((x): x is string => typeof x === "string" && modeDuTemplate(x) === mode).slice(0, 10) : [], consigne: typeof b.consigne === "string" ? b.consigne.trim().slice(0, 2000) : "",
  };
}

const modeDuTemplate = (id: string): Mode | null => { const t = templateParId(id); return t ? modeDe({ media: t.media, template: t.id }) : null; };
/** Les templates d'un mode, dans l'ordre du registre. */
const templatesDuMode = (mode: Mode) => TEMPLATES.filter((t) => modeDe({ media: t.media, template: t.id }) === mode);

/**
 * Les modèles choisis passent à tour de rôle. Les modèles nécessitant une photo restent sur choix explicite.
 */
function templatesDuLot(d: Pick<DemandeLot, "media" | "mode" | "nombre" | "templates" | "format" | "contexte">, moteur: MoteurId) {
  const choisis = d.templates.map((id) => templateParId(id)!).filter((t) => t.media === d.media);
  if (choisis.length) return repartir(choisis, d.nombre);
  // Une VSL sans template choisi : le modèle par défaut. Une landing : ses modèles à tour de rôle (des variantes de page).
  if (d.mode === "vsl") { const t = templateParId(VSL_DEFAUT) ?? templatesDuMode("vsl")[0]; if (!t) throw new OsErreur(409, "Aucun template de VSL n’est installé."); return repartir([t], d.nombre); }
  if (d.mode === "landing") { const l = templatesDuMode("landing").filter((t) => tirable(t, d.contexte.genre)); if (!l.length) throw new OsErreur(409, "Aucun template de landing page n’est installé."); return repartir(l, d.nombre); }
  const tous = templatesPour(d.media, moteur, d.format).filter((t) => !estIdVsl(t.id));
  const liste = tous.filter((t) => tirable(t, d.contexte.genre) && !t.visage);
  if (!liste.length) throw new OsErreur(409, "Aucun template ne sort dans ce format avec ce moteur.");
  return tirer(liste, d.nombre);
}

/** Le verrou partagé empêche un rangement concurrent jusqu'à l'insertion de la page. */
async function verifierVsl(session: SessionView, id: string, dossier: RefContexte) {
  if (!estUuid(id)) throw new OsErreur(404, "VSL introuvable.");
  const { clients } = await lecteurDe(session);
  const [v] = await sql<{ genre: string; ref: string; client_id: string | null; origine: boolean }>(
    `SELECT c.contexte_genre AS genre, c.contexte_ref AS ref, c.client_id, ${dossierOriginal("c")} AS origine
       FROM usine_creations c WHERE c.id=$2 AND ${VISIBLES} AND c.media='video'
         AND c.template LIKE 'vsl-%' AND c.archive_le IS NULL AND c.statut<>'annulee' FOR SHARE`, [clients,id]);
  if (!v) throw new OsErreur(404, "Cette VSL n’est plus dans la galerie.");
  if (!v.origine || v.genre !== dossier.genre || v.ref !== dossier.ref || v.client_id !== (dossier.genre === "client" ? dossier.ref : null))
    throw new OsErreur(409, "La VSL doit provenir du même dossier que la page.");
}

export async function creerLot(session: SessionView, d: DemandeLot, o: { groupe?: string | null; parent?: string | null; agent?: string | null; gagnante?: string | null } = {}): Promise<LotCree> {
  exigerEdition(session);
  if (mediaDe(d.mode) !== d.media || d.templates.some(id => modeDuTemplate(id) !== d.mode))
    throw new OsErreur(400, "Ce modèle ne correspond pas au mode choisi.");
  const etats = await etatMoteurs(session.user.id);
  // Une landing se monte sur place (moteur `motion` : la page et sa capture) ; une VSL part chez l'agent (son template le dit).
  const surPlace = d.media === "landing";
  const voulu = surPlace ? "motion" : d.moteur ?? moteurParDefaut(d.media, etats);
  const e = surPlace ? undefined : etats.find((x) => x.id === voulu);
  if (e && !e.medias.includes(d.media)) throw new OsErreur(409, `${e.nom} ne fait pas de ${d.media === "video" ? "vidéo" : "statique"}.`);
  if (e && !e.pret && d.mode !== "vsl") throw new OsErreur(409, `${e.nom} n’est pas prêt. ${e.raison ?? ""}`.trim());
  if (d.templates.some(id => templateParId(id)?.visage) && !await visage(session, d.contexte))
    throw new OsErreur(409, "Ajoutez la photo du fondateur ou retirez ce modèle avant de lancer le lot.");
  const ctx = await chargerContexte(session, d.contexte, d.documents.map((x) => x.cle));
  if (d.pieces?.length) {
    const pieces = await verifierPieces(session, d.pieces);
    await exigerRedacteurReferences();
    // L'analyse passe ensuite par la file de rédaction du lot, qui garde les lectures avec le contexte.
    ctx.references = pieces.map(({ id, nom, genre }) => ({ id, nom, genre, texte: "" }));
  }
  // Sans un seul fait à lire, les textes seraient inventés : on refuse plutôt que de produire à côté.
  if (d.contexte.genre === "client" && !ctx.texte.trim() && !d.consigne && !ctx.references?.length) throw new OsErreur(409, `Rien à lire sur ${ctx.nom} : choisis un document ou écris une consigne.`);
  if (o.gagnante) ctx.gagnante = { id: o.gagnante };
  const ts = templatesDuLot({ ...d, nombre: nombreDuMode(d.mode,d.nombre) }, voulu);
  // Le funnel : la landing porte une VSL. Celle de la galerie doit être une VSL que la personne voit ; une nouvelle se lance d'abord, avec le même contexte.
  let vsl: string | null = null, avec: string[] = [];
  if (d.media === "landing" && d.vsl) {
    if (d.vsl.startsWith("nouvelle:")) {
      const lot = await creerLot(session, { ...d, mode: "vsl", media: "video", nombre: 1, format: FORMAT_VSL, moteur: null, templates: [d.vsl.slice("nouvelle:".length)], vsl: null }, { groupe: o.groupe, agent: o.agent });
      vsl = lot.creations[0] ?? null; avec = lot.creations;
    } else vsl = d.vsl;
  }
  // La trace garde ce qui a vraiment été lu, pièces tirées automatiquement comprises.
  const documents = ctx.sources.map((s) => ({ cle: s.cle, titre: s.titre }));
  const sortie = await withTransaction(async () => {
    // Conserver le verrou partagé jusqu’à l’insertion du lot, face à la purge périodique.
    if (vsl) await verifierVsl(session,vsl,ctx);
    if (d.pieces?.length) await verifierPieces(session, d.pieces);
    const [l] = await sql<{ id: string }>(`INSERT INTO usine_lots(media,contexte_genre,contexte_ref,contexte_nom,client_id,nombre,format,moteur,consigne,documents,contexte,groupe,cree_par,agent_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id::text`,
      [d.media, ctx.genre, ctx.ref, ctx.nom, ctx.clientId, ts.length, d.format, voulu, d.consigne, JSON.stringify(documents), JSON.stringify(ctx), o.groupe ?? null, session.user.id, o.agent ?? null]);
    const ids: string[] = [], connu = d.modele && etats.find((x) => x.id === "vidlab")?.modeles?.some((x) => x.id === d.modele && x.media === d.media) ? d.modele : null;
    for (const [i, t] of ts.entries()) {
      const format = t.formats.includes(d.format) ? d.format : t.formats[0]!, moteur = moteurDe(t, voulu, etats);
      const [c] = await sql<{ id: string }>(`INSERT INTO usine_creations(lot_id,parent_id,rang,media,template,contexte_genre,contexte_ref,contexte_nom,client_id,titre,format,moteur,statut,origine,cree_par,agent_id,vsl_id,modele_voulu,cree_le)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'ecriture',$13,$14,$15,$16,$17, now() - ($3::int * interval '1 millisecond')) RETURNING id::text`,
        [l!.id, o.parent ?? null, i, d.media, t.id, ctx.genre, ctx.ref, ctx.nom, ctx.clientId, t.nom, format, moteur, o.agent ? "agent" : "usine", session.user.id, o.agent ?? null, vsl, moteur === "vidlab" ? connu : null]);
      ids.push(c!.id);
    }
    // La VSL lancée avec la landing paraît à côté d'elle dans la galerie.
    return { lot: l!.id, creations: [...ids, ...avec] };
  });
  reveiller();
  return sortie;
}

/** Ce que coûterait un lot, en crédits (1 crédit = 0,005 $), avant de le lancer. */
export async function devis(d: Pick<DemandeLot, "media" | "mode" | "nombre" | "templates" | "format" | "moteur" | "modele"> & { vsl?: string | null }, acteur?: string | null): Promise<{ moteur: MoteurId; parCreation: number; total: number }> {
  const etats = await etatMoteurs(acteur);
  const m = d.media === "landing" ? "motion" : d.moteur ?? moteurParDefaut(d.media, etats);
  const defaut = d.mode === "vsl" ? [templateParId(VSL_DEFAUT) ?? templatesDuMode("vsl")[0]].filter((t) => t !== undefined) : d.mode === "landing" ? templatesDuMode("landing") : templatesPour(d.media, m, d.format).filter((t) => !estIdVsl(t.id));
  const liste = d.templates.length ? d.templates.map((id) => templateParId(id)!) : defaut;
  const moyen = liste.length ? liste.reduce((s, t) => s + coutEstime(t, moteurDe(t, m, etats), d.modele, etats), 0) / liste.length : 0;
  // Un funnel : la VSL créée avec la landing compte aussi.
  const nouvelle = d.mode === "landing" && d.vsl?.startsWith("nouvelle:") ? templateParId(d.vsl.slice("nouvelle:".length)) : undefined;
  return { moteur: m, parCreation: Math.round(moyen), total: Math.round(moyen * d.nombre + (nouvelle ? coutEstime(nouvelle, "agent") : 0)) };
}

// ───────── Le batch pour tous les clients ─────────
export async function clientsDuBatch(session: SessionView) {
  return (await listerClients(session)).filter((c) => !estTest(c.nom));
}
export async function batchTous(session: SessionView, b: Record<string, unknown>): Promise<{ groupe: string; lots: number; creations: number; rates: string[] }> {
  exigerEdition(session);
  const r = lireReglages(b);
  const tous = await clientsDuBatch(session);
  const voulus = Array.isArray(b.clients) ? new Set(b.clients.filter(estUuid)) : null;
  const clients = voulus ? tous.filter((c) => voulus.has(c.ref)) : tous;
  if (!clients.length) throw new OsErreur(409, "Aucun client à servir.");
  const groupe = randomUUID();
  let lots = 0, creations = 0;
  const rates: string[] = [];
  for (const c of clients) {
    try { const l = await creerLot(session, { ...r, contexte: { genre: "client", ref: c.ref }, documents: [] }, { groupe }); lots++; creations += l.creations.length; }
    catch (e) { if (!(e instanceof OsErreur)) throw e; if (e.status === 409 && !lots) throw e; rates.push(c.nom); }
  }
  return { groupe, lots, creations, rates };
}

// ───────── La galerie ─────────
export type FiltresGalerie = { media?: Media | null; /** Le mode gagne sur le média : `vsl` et `video` se séparent par le template. */ mode?: Mode | null; contexte?: RefContexte | null; template?: string | null; favoris?: boolean; q?: string; suite?: string | null; limite?: number };
/** Qui voit quoi : la direction voit tout ; un membre, les créations de ses clients dont les siens. */
const VISIBLES = creationsVisibles("$1");
export async function galerie(session: SessionView, f: FiltresGalerie): Promise<PageGalerie> {
  const l = await lecteurDe(session);
  const p: unknown[] = [l.clients], ou = ["c.archive_le IS NULL", "c.statut<>'annulee'", VISIBLES];
  const v = (x: unknown) => { p.push(x); return `$${p.length}`; };
  if (f.mode) ou.push(`c.media=${v(mediaDe(f.mode))}${f.mode === "vsl" ? " AND c.template LIKE 'vsl-%'" : f.mode === "drama" ? " AND (c.template='drama' OR c.template LIKE 'dr-%')" : f.mode === "video" ? " AND c.template NOT LIKE 'vsl-%' AND c.template<>'drama' AND c.template NOT LIKE 'dr-%'" : ""}`);
  else if (f.media) ou.push(`c.media=${v(f.media)}`);
  if (f.contexte) ou.push(`c.contexte_genre=${v(f.contexte.genre)} AND c.contexte_ref=${v(f.contexte.ref)}`);
  if (f.template) ou.push(`c.template=${v(f.template)}`);
  if (f.favoris) ou.push("c.favori");
  if (f.q?.trim()) { const k = v(`%${f.q.trim().replace(/[%_\\]/g, "").slice(0, 80)}%`); ou.push(`(c.titre ILIKE ${k} OR c.contexte_nom ILIKE ${k} OR c.prompt ILIKE ${k} OR c.concept::text ILIKE ${k})`); }
  const total = (await sql<{ n: string }>(`SELECT count(*)::text AS n FROM usine_creations c WHERE ${ou.join(" AND ")}`, p))[0]?.n;
  if (f.suite) {
    const [d, id] = f.suite.split("|");
    if (!d || !estUuid(id) || !/^[\d\-: .+]{10,40}$/.test(d)) throw new OsErreur(400, "Suite illisible.");
    ou.push(`(c.cree_le, c.id) < (${v(d)}::timestamptz, ${v(id)}::uuid)`);
  }
  const n = Math.max(1, Math.min(120, f.limite ?? 48));
  const rows = await sql<Rang>(`SELECT ${colonnes(v(l.moi))} FROM usine_creations c WHERE ${ou.join(" AND ")} ORDER BY c.cree_le DESC, c.id DESC LIMIT ${n + 1}`, p);
  return { creations: rows.slice(0, n).map(versCreation), suite: rows.length > n ? rows[n - 1]!.curseur : null, total: Number(total ?? 0) };
}
/** Les créations demandées, à jour : l'écran suit ainsi celles qui se produisent sans relire toute la galerie. */
export async function suivre(session: SessionView, ids: string[]): Promise<Creation[]> {
  const l = await lecteurDe(session);
  const bons = ids.filter(estUuid).slice(0, 200);
  if (!bons.length) return [];
  reveiller();
  return (await sql<Rang>(`SELECT ${colonnes("$3")} FROM usine_creations c WHERE ${VISIBLES} AND c.id = ANY($2::uuid[])`, [l.clients, bons, l.moi])).map(versCreation);
}

async function une(session: SessionView, id: string) {
  if (!estUuid(id)) throw new OsErreur(404, "Création introuvable.");
  const l = await lecteurDe(session);
  const [r] = await sql<Rang & { concept: Partial<Concept>; prompt: string; skills: DetailCreation["skills"]; controles: DetailCreation["controles"]; octets: string | null; fichier_cle: string | null; vignette_cle: string | null; mime: string | null; consigne: string | null; documents: DetailCreation["documents"] | null; redacteur: string | null }>(
    `SELECT ${colonnes("$3")}, c.concept, c.prompt, c.skills, c.controles, c.octets::text, c.fichier_cle, c.vignette_cle, c.mime, l.consigne, l.documents, l.redacteur FROM usine_creations c LEFT JOIN usine_lots l ON l.id=c.lot_id
      AND l.client_id IS NOT DISTINCT FROM c.client_id AND l.contexte_genre=c.contexte_genre AND l.contexte_ref=c.contexte_ref
      WHERE ${VISIBLES} AND c.id=$2`, [l.clients, id, l.moi]);
  if (!r) throw new OsErreur(404, "Création introuvable.");
  return r;
}
/** Le funnel d'une création : les contacts et la VSL d'une landing, les landing pages d'une VSL. Rien pour une image ou une pub vidéo. */
async function funnelDe(session: SessionView, r: Rang): Promise<DetailCreation["funnel"]> {
  if (r.media !== "video" || !estIdVsl(r.template)) return undefined;
  const l = await lecteurDe(session);
  const pages = await sql<Rang>(`SELECT ${colonnes("$3")} FROM usine_creations c WHERE ${VISIBLES} AND c.vsl_id=$2 AND ${PAGE_AVEC_VSL} ORDER BY c.cree_le DESC LIMIT 12`, [l.clients, r.id, l.moi]);
  return { contacts: [], vsl: null, pages: pages.map(versCreation).map((p) => ({ id: p.id, titre: p.titre, adresse: p.page?.adresse ?? null, contacts: p.page?.contacts ?? 0 })) };
}
export async function detail(session: SessionView, id: string): Promise<DetailCreation> {
  const r = await une(session, id);
  const l = await lecteurDe(session);
  const freres = r.lot_id ? (await sql<{ id: string }>(`SELECT id::text FROM usine_creations c WHERE ${VISIBLES}
    AND lot_id=$2 AND archive_le IS NULL AND id<>$3 ORDER BY rang`, [l.clients, r.lot_id, r.id])).map((x) => x.id) : [];
  // Les titres du lot ont été lus avec les droits de son auteur, parfois plus larges.
  const pieces = await Promise.all((r.documents ?? []).map(({ cle }) => typeof cle === "string" ? elementDrive(l, cle) : null));
  const documents = pieces.flatMap(p => p ? [{ cle: p.cle, titre: p.titre }] : []);
  return sansSecrets<DetailCreation>({
    ...versCreation(r), textes: r.concept?.textes ?? {}, annonce: r.concept?.annonce?.texte || r.concept?.annonce?.titre ? r.concept.annonce : null, prompt: r.prompt, skills: r.skills ?? [], controles: r.controles ?? [],
    consigne: r.consigne ?? "", documents, redacteur: r.redacteur, freres, telecharger: r.a_fichier && r.statut !== "indisponible" ? `${ADRESSE}${r.id}?version=${r.version}&telecharger=1` : null, poids: r.mesures?.octets ?? (r.octets ? Number(r.octets) : null),
    funnel: await funnelDe(session, r),
  });
}
export async function fichier(session: SessionView, id: string, version?: number) {
  const r = await une(session, id);
  if (r.statut === "indisponible") throw new OsErreur(404,"Page indisponible.");
  const numero = version ?? r.version;
  const [v] = numero === 1 ? [r] : await sql<Pick<typeof r,"fichier_cle" | "vignette_cle" | "mime" | "concept">>(
    "SELECT fichier_cle,vignette_cle,mime,concept FROM usine_versions WHERE creation_id=$1 AND numero=$2", [id,numero]);
  if (!v) throw new OsErreur(404,"Version introuvable.");
  const ext = r.media === "video" ? "mp4" : r.media === "landing" ? "html" : v.mime === "image/png" ? "png" : v.mime === "image/webp" ? "webp" : "jpg";
  const nom = [r.contexte_nom, r.titre].filter(Boolean).join(" - ").replace(/[\\/:*?"<>|]/g, "").slice(0, 100);
  return { fichier: v.fichier_cle, vignette: v.vignette_cle, mime: v.mime, media: r.media, nom: `${nom} - v${numero}.${ext}`,
    maj: r.maj, slug: r.slug, concept: v.concept as Concept };
}

// ───────── Les gestes sur plusieurs créations ─────────
/** `favori`, `archiver` ou `ranger` (chez une marque), d'un coup. Rend les créations à jour. */
export async function agirSur(session: SessionView, b: Record<string, unknown>): Promise<{ creations: Creation[] }> {
  exigerEdition(session);
  const l = await lecteurDe(session);
  const ids = Array.isArray(b.ids) ? b.ids.filter(estUuid).slice(0, 200) : [];
  if (!ids.length) throw new OsErreur(400, "Choisis au moins une créative.");
  const ou = `${VISIBLES} AND c.id = ANY($2::uuid[])`, p: unknown[] = [l.clients, ids];
  if (b.action === "favori") await sql(`UPDATE usine_creations c SET favori=$3 WHERE ${ou}`, [...p, b.valeur === true]);
  else if (b.action === "archiver") {
    const lignes = await sql<{slug:string|null}>(`UPDATE usine_creations c SET archive_le=CASE WHEN $3::boolean THEN now() END,
      statut=CASE WHEN $3 AND statut IN ('attente','ecriture') THEN 'annulee' ELSE statut END WHERE ${ou} RETURNING slug`, [...p, b.valeur !== false]);
    await Promise.all(lignes.map(r => oublierLaPage(r.slug)));
  } else if (b.action === "ranger") {
    if (!estGenre(b.genre) || typeof b.ref !== "string") throw new OsErreur(400, "Choisis une marque.");
    const c = (await listerClients(session)).find((x) => x.ref === b.ref);
    if (!c) throw new OsErreur(404, "Cette marque n’existe pas.");
    await withTransaction(async () => {
      // La destination du formulaire et la marque de sa page restent liées, même
      // pendant sa génération ou après archivage. Ne pas déplacer la moitié d'un lot.
      const lignes = await sql<Pick<Rang,"id"|"media"|"contexte_genre"|"contexte_ref"|"statut">>(
        `SELECT c.id,c.media,c.contexte_genre,c.contexte_ref,c.statut FROM usine_creations c WHERE ${ou} ORDER BY c.id FOR UPDATE`,p);
      const deplacements = lignes.filter(r => r.contexte_genre !== c.genre || r.contexte_ref !== c.ref);
      await exigerSansRetouche(deplacements.map(r=>r.id));
      if (deplacements.some(r => ["ecriture","attente","generation"].includes(r.statut)))
        throw new OsErreur(409,"Attends la fin de la production avant de déplacer cette création.");
      if (deplacements.some(r => r.media === "landing"))
        throw new OsErreur(409,"Une landing page doit rester dans son dossier pour conserver le destinataire des contacts. Retire-la de la sélection.");
      const videos = deplacements.filter(r => r.media === "video").map(r => r.id);
      if (videos.length && (await sql(`SELECT 1 FROM usine_creations c WHERE c.vsl_id=ANY($1::uuid[]) AND ${PAGE_AVEC_VSL} LIMIT 1`,[videos])).length)
        throw new OsErreur(409,"Retire d’abord la VSL des pages qui l’utilisent.");
      if (deplacements.length) await sql(`UPDATE usine_creations SET contexte_genre=$2, contexte_ref=$3, contexte_nom=$4, client_id=$5::uuid
        WHERE id=ANY($1::uuid[])`, [deplacements.map(r=>r.id),c.genre,c.ref,c.nom,c.genre === "client" ? c.ref : null]);
    });
  } else throw new OsErreur(400, "Geste inconnu.");
  return { creations: await suivre(session, ids) };
}

// ───────── Les gestes sur une création ─────────
export async function agir(session: SessionView, id: string, b: Record<string, unknown>): Promise<{ ok: true; lot?: LotCree; creation?: Creation }> {
  exigerEdition(session);
  const r = await une(session, id);
  const rendre = async () => ({ ok: true as const, creation: (await suivre(session, [id]))[0] });
  if (b.action === "favori") { await sql("UPDATE usine_creations SET favori=$2 WHERE id=$1", [id, b.valeur === true]); return rendre(); }
  // Archiver retire de la galerie ; le fichier reste, et « Annuler » le remet.
  if (b.action === "archiver") {
    await sql("UPDATE usine_creations SET archive_le=CASE WHEN $2::boolean THEN now() END, statut=CASE WHEN $2 AND statut IN ('attente','ecriture') THEN 'annulee' ELSE statut END WHERE id=$1", [id, b.valeur !== false]);
    // Une landing retirée de la galerie n'est plus servie : son adresse répond « introuvable » tout de suite, pas dans trente secondes.
    if (r.media === "landing") await oublierLaPage(r.slug);
    return { ok: true };
  }
  // Le funnel : poser une VSL de la galerie sur une landing, la changer ou la retirer (`vsl` vide). La page publique suit aussitôt.
  if (b.action === "vsl") {
    if (r.statut === "indisponible") throw new OsErreur(409,"Cette page a quitté son dossier d’origine.");
    if (r.media !== "landing") throw new OsErreur(409, "Seule une landing page porte une VSL.");
    const vsl = typeof b.vsl === "string" && b.vsl ? b.vsl : null;
    await withTransaction(async () => {
      if (vsl) await verifierVsl(session,vsl,{genre:r.contexte_genre,ref:r.contexte_ref});
      const [page] = await sql(`UPDATE usine_creations SET vsl_id=$2, maj_le=now() WHERE id=$1
        AND contexte_genre=$3 AND contexte_ref=$4 AND client_id IS NOT DISTINCT FROM $5::uuid RETURNING id`,
        [id,vsl,r.contexte_genre,r.contexte_ref,r.contexte_genre === "client" ? r.contexte_ref : null]);
      if (!page) throw new OsErreur(409,"Le dossier de cette page a changé.");
    });
    await oublierLaPage(r.slug);
    return rendre();
  }
  const t = templateParId(r.template);
  if (b.action === "refaire") {
    if (t?.visage && !await visage(session, { genre: r.contexte_genre, ref: r.contexte_ref }))
      throw new OsErreur(409, "Ajoutez la photo du fondateur pour lancer cette création.");
    // Une reprise de rédaction a son propre lot. Ne jamais réactiver les autres
    // rangs ni déléguer à l'auteur initial les droits ou le coût de la relance.
    if (t && r.statut === "echec" && !r.prompt && r.lot_id) {
      const ctx = await chargerContexte(session,{genre:r.contexte_genre,ref:r.contexte_ref},(r.documents ?? []).map(d => d.cle));
      await withTransaction(async () => {
        const [ligne] = await sql<{ consigne:string; pieces:string[] }>(`SELECT
          CASE WHEN l.cree_par=$3 THEN l.consigne ELSE '' END AS consigne,
          ARRAY(SELECT p.id FROM jsonb_array_elements(l.contexte->'references') ref
            JOIN usine_pieces p ON p.id::text=ref->>'id' WHERE p.depose_par=$3 AND p.suppression_le IS NULL) AS pieces
          FROM usine_creations c LEFT JOIN usine_lots l ON l.id=c.lot_id
            AND (l.contexte_genre,l.contexte_ref,l.client_id) IS NOT DISTINCT FROM (c.contexte_genre,c.contexte_ref,c.client_id)
          WHERE c.id=$1 AND c.lot_id=$2 AND c.statut='echec' AND c.prompt='' AND c.tache IS NULL AND c.archive_le IS NULL
            AND c.contexte_genre=$4 AND c.contexte_ref=$5 AND c.client_id IS NOT DISTINCT FROM $6::uuid FOR UPDATE OF c`,
          [id,r.lot_id,session.user.id,ctx.genre,ctx.ref,ctx.clientId]);
        if (!ligne) throw new OsErreur(409,"La création a changé ou sa relance est déjà en cours.");
        if (ligne.pieces.length) {
          await exigerRedacteurReferences();
          ctx.references = (await verifierPieces(session,ligne.pieces)).map(({id,nom,genre}) => ({id,nom,genre,texte:""}));
        }
        const [lot] = await sql<{id:string}>(`INSERT INTO usine_lots(media,contexte_genre,contexte_ref,contexte_nom,client_id,nombre,format,moteur,consigne,documents,contexte,cree_par)
          VALUES ($1,$2,$3,$4,$5,1,$6,$7,$8,$9,$10,$11) RETURNING id`,
          [r.media,ctx.genre,ctx.ref,ctx.nom,ctx.clientId,r.format,r.moteur,ligne.consigne,
           JSON.stringify(ctx.sources.map(({cle,titre})=>({cle,titre}))),JSON.stringify(ctx),session.user.id]);
        await sql(`UPDATE usine_creations SET lot_id=$2,rang=0,cree_par=$3,agent_id=NULL,statut='ecriture',
          erreur=NULL,fini_le=NULL,maj_le=now() WHERE id=$1`,[id,lot!.id,session.user.id]);
      });
      reveiller();
      return rendre();
    }
    if (!t || !r.prompt) throw new OsErreur(409, "Cette créative importée ne se refait pas. Lance plutôt un lot avec son template.");
    // Une commande existante est liée au dossier dans lequel elle a été écrite.
    // Recontrôler ce dossier dans l’écriture, même si les deux clients sont ouverts.
    const dossierModifie = () => new OsErreur(409,"La création ou son dossier a changé. Lance un nouveau lot depuis le dossier actuel.");
    const dossier = `c.archive_le IS NULL AND ${DOSSIER_ACTIF} AND ${dossierOriginal("c")}`;
    const params = [r.contexte_genre,r.contexte_ref,r.contexte_genre === "client" ? r.contexte_ref : null];
    if (r.statut === "echec") {
      // Le moteur d'origine peut être fermé (forfait épuisé, clé retirée) : on relance avec un moteur prêt.
      const etats = await etatMoteurs(session.user.id);
      const pret = etats.some((e) => e.id === r.moteur && e.pret);
      const garder = Boolean(t.recette);
      // Une tâche conservée par la file est à reprendre chez son fournisseur, même après le dernier essai automatique.
      // Garder les médias payés. Une relance manuelle crée un nouveau cycle de messages
      // Motion, dont la clé doit rester stable si la file reprend le même départ.
      const [relance] = await sql(`UPDATE usine_creations c SET statut='attente', cree_par=$3,
        moteur=CASE WHEN tache IS NOT NULL AND moteur<>'agent' THEN moteur ELSE $2 END,
        essais=0, erreur=NULL, tache=CASE WHEN moteur<>'agent' THEN tache
          ELSE ((CASE WHEN tache ~ '^\\s*\\{' THEN tache::jsonb - 'film' - 'etape' ELSE '{}'::jsonb END)
            || jsonb_build_object('reprise',gen_random_uuid()))::text END, fini_le=NULL, maj_le=now()
        WHERE id=$1 AND statut='echec' AND ${dossier} AND contexte_genre=$4 AND contexte_ref=$5
          AND client_id IS NOT DISTINCT FROM $6::uuid RETURNING id`,
        [id, pret || garder ? r.moteur : moteurDe(t, moteurParDefaut(r.media, etats), etats), session.user.id,...params]);
      if (!relance) throw dossierModifie();
      reveiller();
      return rendre();
    }
    // Une landing refaite est une autre page, à une autre adresse ; elle garde la VSL de la première.
    const [n] = await sql<{ id: string }>(`INSERT INTO usine_creations(lot_id,parent_id,rang,media,template,contexte_genre,contexte_ref,contexte_nom,client_id,titre,concept,prompt,skills,controles,format,moteur,statut,origine,cree_par,vsl_id)
      SELECT lot_id,id,rang,media,template,contexte_genre,contexte_ref,contexte_nom,client_id,titre,concept,prompt,skills,controles,format,moteur,'attente','usine',$2,vsl_id FROM usine_creations c
      WHERE c.id=$1 AND c.statut='prete' AND ${dossier} AND c.contexte_genre=$3 AND c.contexte_ref=$4
        AND c.client_id IS NOT DISTINCT FROM $5::uuid FOR SHARE OF c RETURNING id::text`, [id, session.user.id,...params]);
    if (!n) throw dossierModifie();
    reveiller();
    return { ok: true, creation: (await suivre(session, [n.id]))[0] };
  }
  if (b.action === "variations") {
    if (!t) throw new OsErreur(409, "Ce visuel importé n’a pas de template à décliner.");
    const nombre = nombreDuMode(modeDe(r),b.nombre);
    const lot = await creerLot(session, {
      media: r.media, mode: modeDe(r), contexte: { genre: r.contexte_genre, ref: r.contexte_ref }, nombre, templates: [t.id], format: r.format, moteur: r.moteur === "agent" ? null : r.moteur, documents: r.documents ?? [],
      consigne: "Décline l’idée de l’original en vérifiant l’offre dans les faits et documents actuels. Change l’accroche et la scène à chaque fois.",
    }, { parent: id });
    return { ok: true, lot };
  }
  throw new OsErreur(400, "Geste inconnu.");
}
/** La page publique oublie sa version gardée : le prochain visiteur voit le changement. */
/** Les landing pages ne sont pas servies par cette usine : rien à oublier. */
async function oublierLaPage(_slug: string | null) {}
export { executeurLocal };
