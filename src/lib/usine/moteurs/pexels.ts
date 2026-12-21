import { cleMoteur } from "../cles";
import { VISAGE_QUI_PARLE } from "../templates-video";
import { telecharger } from "./commun";

/**
 * Pexels, la banque de b-roll : de vraies vidéos de métier, libres de droits, cherchées en anglais. Suit la documentation officielle
 * (https://www.pexels.com/api/documentation/, lue) :
 *  - `GET https://api.pexels.com/v1/videos/search`, la clé seule dans l'en-tête `Authorization` (sans « Bearer ») ; l'ancien chemin
 *    `https://api.pexels.com/videos/` sera retiré, il ne sert qu'en secours s'il répond encore et que le nouveau ne répond pas ;
 *  - `query` (obligatoire), `orientation` (landscape, portrait, square), `size` (taille minimale : large 4K, medium Full HD, small HD),
 *    `locale`, `page`, `per_page` (15 par défaut, 80 au plus). La recherche vidéo n'a pas de filtre de durée : on trie ici ;
 *  - une vidéo : `id`, `width`, `height`, `url` (sa page Pexels), `duration` en secondes, `user` {name, url}, `video_files`
 *    (quality hd, sd ou hls, file_type, width, height, fps, link) ;
 *  - limites par défaut : 200 requêtes par heure, 20 000 par mois. `X-Ratelimit-Remaining` n'est rendu que sur une réponse 2xx ;
 *    un 429 veut dire que la limite est atteinte. Contourner la limite coupe l'accès : on garde les réponses 30 minutes, on compte
 *    les requêtes de l'heure et on s'arrête avant 200.
 * Licence (https://www.pexels.com/license/) : usage gratuit, pub permise, modification permise, attribution non obligatoire ; mais
 * personne d'identifiable montré sous un mauvais jour, aucune caution laissée entendre par une personne à l'image. D'où le choix des
 * gestes, mains, lieux et objets, jamais un visage en gros plan qui parle. Les guides de l'API demandent de créditer l'auteur quand
 * c'est possible et un lien visible vers Pexels : l'auteur et la page de chaque plan restent sur la création, le lien est à l'écran.
 */
export const PEXELS = "https://api.pexels.com/v1/videos/search";
const PEXELS_ANCIEN = "https://api.pexels.com/videos/search";
export const ENV_PEXELS = "PEXELS_API_KEY";
export const RAISON_PEXELS = "Pexels indisponible. Recherche sur Wikimedia Commons.";
export type Orientation = "portrait" | "landscape" | "square";
/** Un plan de la banque : `url`, le fichier MP4 le plus proche de 1080 px de large ; `page`, sa page Pexels (crédit). */
export type Clip = { source?: "Commons CC0"; id: number; url: string; duree: number; largeur: number; hauteur: number; auteur: string; auteurPage: string; page: string; requete: string };
export type Recherche = { requete: string; orientation: Orientation; dureeMin?: number; nombre?: number; eviter?: number[]; cle?: string | null };

type Fichier = { quality?: unknown; file_type?: unknown; width?: unknown; height?: unknown; link?: unknown };
type Video = { id?: unknown; width?: unknown; height?: unknown; url?: unknown; duration?: unknown; user?: { name?: unknown; url?: unknown }; video_files?: Fichier[] };

/** Une recherche propre : en anglais, sans accents, sans les mots qui appellent une personne qui parle, huit mots au plus. */
export function requeteBroll(brut: string): string | null {
  const mots = brut.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").toLowerCase().replace(/[^a-z0-9' -]+/g, " ").split(/\s+/)
    .filter((m) => m && !VISAGE_QUI_PARLE.test(m) && !/^(a|an|the)$/.test(m));
  const s = mots.slice(0, 8).join(" ").trim();
  return s.length >= 3 ? s : null;
}
/** L'adresse d'une recherche, telle que la documentation la décrit. */
export function adresseRecherche(q: Pick<Recherche, "requete" | "orientation" | "nombre">, base = PEXELS): string {
  const p = new URLSearchParams({ query: q.requete, orientation: q.orientation, size: "medium", locale: "en-US", page: "1", per_page: String(Math.max(15, Math.min(80, (q.nombre ?? 1) * 6))) });
  return `${base}?${p}`;
}
const nombre = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() ? Number(v) : NaN);
/** Le fichier MP4 le plus proche de 1080 px de large (à égalité, le plus grand). Jamais un flux HLS. */
export function fichierProche(fichiers: Fichier[] | undefined, cible = 1080): { url: string; largeur: number; hauteur: number } | null {
  const bons = (fichiers ?? []).flatMap((f) => {
    const l = nombre(f.width), h = nombre(f.height), url = typeof f.link === "string" ? f.link : "";
    return f.file_type === "video/mp4" && f.quality !== "hls" && l > 0 && h > 0 && /^https:\/\//.test(url) ? [{ url, largeur: l, hauteur: h }] : [];
  });
  bons.sort((a, b) => Math.abs(a.largeur - cible) - Math.abs(b.largeur - cible) || b.largeur - a.largeur);
  return bons[0] ?? null;
}
/** Le titre d'une vidéo, lu dans l'adresse de sa page (« /video/hands-sanding-wood-1234567/ »). */
const titreDe = (page: string) => (page.match(/\/video\/([^/?#]+)/)?.[1] ?? "").toLowerCase().replace(/-\d+$/, "").replace(/-/g, " ");
/** Une vidéo qui n'est pas du b-roll : une personne qui parle, un portrait, une interview (lu dans son titre). */
export const estVisageQuiParle = (page: string) => titreDe(page).split(/\s+/).some((m) => VISAGE_QUI_PARLE.test(m));

// Un titre atteste parfois l'outil ou le geste demandé. Un identifiant seul ne permet pas de trancher.
// Ces mots ne mesurent pas la qualité du rush : l'ordre de Pexels départage les ex æquo.
export function pertinenceBroll(clip: Clip): number {
  const mots = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !/^(?:the|with|for|and|from|into|close|shot|view|daylight|bright|hands?|person|man|woman)$/.test(w))
    .map((w) => w.replace(/s$/, "").replace(/^(smartphone|cellphone)$/, "phone"));
  const titre = titreDe(clip.page);
  if (!/[a-z]/.test(titre)) return 0;
  const termes = mots(clip.requete);
  if (!termes.length) return 0;
  const presents = new Set(mots(titre));
  return termes.filter((t) => presents.has(t)).length || -1;
}

/** Les vidéos d'une réponse, triées pour le b-roll : assez longues, pas de visage qui parle, une seule fois chacune. */
export function lireVideos(brut: unknown, q: Pick<Recherche, "requete" | "dureeMin" | "eviter">): Clip[] {
  const videos = ((brut ?? {}) as { videos?: Video[] }).videos;
  if (!Array.isArray(videos)) return [];
  const vus = new Set(q.eviter ?? []);
  return videos.flatMap((v): Clip[] => {
    const id = nombre(v.id), duree = nombre(v.duration), page = typeof v.url === "string" ? v.url : "", f = fichierProche(v.video_files);
    if (!Number.isFinite(id) || vus.has(id) || !f || !(duree > 0) || duree < (q.dureeMin ?? 0) || estVisageQuiParle(page)) return [];
    vus.add(id);
    return [{ id, url: f.url, duree, largeur: f.largeur, hauteur: f.hauteur, auteur: typeof v.user?.name === "string" ? v.user.name : "", auteurPage: typeof v.user?.url === "string" ? v.user.url : "", page, requete: q.requete }];
  });
}

// ───────── La limite de requêtes ─────────
const G = globalThis as unknown as { __pexels?: { heure: number[]; cache: Map<string, { at: number; brut: unknown }>; restant: number | null; pause: number } };
const etat = () => (G.__pexels ??= { heure: [], cache: new Map(), restant: null, pause: 0 });
const PAR_HEURE = 190, GARDE_MS = 30 * 60_000;
/** Remet la mémoire à zéro (essais). */
export const oublierPexels = () => { G.__pexels = undefined; };

async function demander(adresse: string, cle: string): Promise<unknown> {
  const e = etat(), maintenant = Date.now();
  const garde = e.cache.get(adresse);
  if (garde && maintenant - garde.at < GARDE_MS) return garde.brut;
  if (maintenant < e.pause) throw Object.assign(new Error("Pexels : limite de requêtes atteinte, reprise dans quelques minutes."), { definitif: true });
  e.heure = e.heure.filter((t) => maintenant - t < 3_600_000);
  if (e.heure.length >= PAR_HEURE || e.restant === 0) throw Object.assign(new Error("Pexels : limite de 200 requêtes par heure presque atteinte."), { definitif: true });
  e.heure.push(maintenant);
  let r = await fetch(adresse, { headers: { Authorization: cle }, signal: AbortSignal.timeout(20_000) });
  // Le chemin documenté d'abord ; l'ancien seulement s'il est le seul à répondre.
  if (r.status === 404 && adresse.startsWith(PEXELS)) { e.heure.push(Date.now()); r = await fetch(PEXELS_ANCIEN + adresse.slice(PEXELS.length), { headers: { Authorization: cle }, signal: AbortSignal.timeout(20_000) }); }
  if (r.status === 429) { e.pause = Date.now() + 10 * 60_000; throw Object.assign(new Error("Pexels : limite de requêtes atteinte (429)."), { definitif: true }); }
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error(`Pexels a refusé la clé (${r.status}). ${RAISON_PEXELS}`), { definitif: true });
  if (!r.ok) throw new Error(`Pexels ne répond pas (${r.status}).`);
  const restant = Number(r.headers.get("x-ratelimit-remaining"));
  if (Number.isFinite(restant) && r.headers.get("x-ratelimit-remaining") !== null) e.restant = restant;
  const brut = await r.json();
  e.cache.set(adresse, { at: Date.now(), brut });
  return brut;
}

/**
 * Des plans de b-roll pour une recherche en anglais : `nombre` vidéos d'au moins `dureeMin` secondes, dans l'orientation du film,
 * chacune avec le fichier le plus proche de 1080 px de large. Sans clé, le sélecteur passe directement à Commons.
 */
export async function chercherPexels(q: Recherche): Promise<Clip[]> {
  const cle = q.cle === undefined ? await cleMoteur(ENV_PEXELS) : q.cle;
  if (!cle) return [];
  const requete = requeteBroll(q.requete);
  if (!requete) return [];
  const n = Math.max(1, Math.min(10, q.nombre ?? 1));
  const clips = lireVideos(await demander(adresseRecherche({ requete, orientation: q.orientation, nombre: n }), cle), { requete, dureeMin: q.dureeMin, eviter: q.eviter });
  return clips.slice(0, n);
}
/** Le fichier d'un plan, pour le montage (gardé le temps de la recette, jamais renvoyé ailleurs). */
export async function telechargerBroll(c: Pick<Clip, "url">): Promise<Buffer> {
  const u = new URL(c.url);
  if (u.origin !== "https://videos.pexels.com" || u.username || u.password) throw new Error("Hôte Pexels refusé.");
  return telecharger(c.url);
}

/** Commons ne nécessite aucune configuration. Le connecteur Pexels reste facultatif. */
export async function etatPexels() {
  const cle = await cleMoteur(ENV_PEXELS).catch(() => null);
  const commons = { id: "commons" as const, nom: "Wikimedia Commons", phrase: "Plans vidéo CC0, recherche automatique sans clé", pret: true, raison: null, lien: "https://commons.wikimedia.org/" };
  return cle ? [{ id: "pexels" as const, nom: "Pexels", phrase: "Recherche prioritaire, puis Wikimedia Commons", pret: true, raison: null, lien: "https://www.pexels.com" }, commons] : [commons];
}
