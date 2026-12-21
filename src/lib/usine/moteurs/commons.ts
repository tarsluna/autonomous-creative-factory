import type { Clip, Orientation } from "./pexels";
import { VISAGE_QUI_PARLE } from "../templates-video";
import { mesurer } from "./habillage";

const BASE = "https://commons.wikimedia.org";
const AGENT = "autonomous-creative-factory/0.1 (local creative tool)";
const MAX = 48 * 1024 * 1024;
type Info = {
  url: string; width: number; height: number; size: number; duration: number; mime: string;
  extmetadata?: Record<string, { value?: string }>;
  derivatives?: Array<{ src: string; width: number; height: number; bandwidth?: number }>;
};
type Page = { pageid: number; title: string; videoinfo?: Info[] };
const lignes = new Map<string, { fin: number; pages: Page[] }>();
let reprise = 0;
export function oublierCommons() { lignes.clear(); reprise = 0; }

function autorise(url: string) {
  try {
    const u = new URL(url);
    return u.origin === "https://upload.wikimedia.org" && !u.username && !u.password &&
      /^\/wikipedia\/commons\/(?:transcoded\/)?[0-9a-f]\/[0-9a-f]{2}\/.+\.(webm|ogv|ogg|mp4)$/i.test(u.pathname);
  } catch { return false; }
}

const mots = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2)
  .map(w => w.replace(/s$/, "").replace(/^(cellphone|smartphone)$/, "phone"));
const horsSujet = /^(?:hand|person|people|man|woman|view|shot|close|detail|daylight|light|morning|empty|busy|indoors?|outdoors?|opening|using|working|holding|scrolling|typing|walking|checking|looking|showing|through|inside|from|into|and|with|for|the)$/;
// Un verbe, une machine ou un cadrage seuls ne prouvent jamais ce que l’on voit.
const generique = /^(?:machine|device|tool|room|door|screen|table|floor|wall|building|entrance|cutting|polishing|sanding|installing|making|showing|placing|turning|being|writing|reading|signing|interior|exterior|sunny|indoor|outdoor|background|work|desk|wooden|paper|closeup|store|approach)$/;
const sensibles = /\b(?:adult|nsfw|nude|naked|nudity|sexual|sex|porn|masturbation|bondage|orgasm|fapping|erotic|fetish|explicit|child|kid|children|girl|boy|minor|teen|war|killing|death|violence|gore|blood|military|weapon|accident|protest|election|brand|trademark|logo|celebrity|nespresso|philip|samsung|iphone|sony|redmi|wikipedia|screenshot|tutorial)\b/;
const interdits = /\b(?:interview|speech|portrait|celebrity|press conference|compilation|tutorial|animation|screencast|demo|trailer|logo|advertisement|youtube|new|news|podcast|tv|timelapse of people)\b/;

export function lireCommons(pages: Page[], requete: string, orientation: Orientation): Clip[] {
  const termes = mots(requete).filter(m => !horsSujet.test(m));
  const specifiques = termes.filter(m => !generique.test(m));
  const sujets = specifiques.length ? specifiques : termes.slice(-1);
  if (!sujets.length || sensibles.test(termes.join(" "))) return [];
  return pages.flatMap(p => {
    const v = p?.videoinfo?.[0], meta = v?.extmetadata;
    if (!v || !Number.isSafeInteger(p.pageid) || p.pageid <= 0 || !p.title?.startsWith("File:") ||
      meta?.License?.value !== "cc0" || meta.LicenseShortName?.value !== "CC0" ||
      !/^https?:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/(?:deed\.[a-z-]+)?$/i.test(meta.LicenseUrl?.value ?? "") ||
      !Number.isFinite(v.duration) || v.duration < 1 || v.duration > 180) return [];
    const titre = mots(p.title.slice(5));
    if (titre.some(w => VISAGE_QUI_PARLE.test(w)) || interdits.test(titre.join(" "))) return [];
    const tags = mots(String(meta.Categories?.value ?? "").slice(0, 1200));
    if (sensibles.test([...titre, ...tags].join(" "))) return [];
    const communs = sujets.filter(m => titre.includes(m) || tags.includes(m));
    if (communs.length < Math.min(2, sujets.length)) return [];
    if (!specifiques.length && !termes.every(m => titre.includes(m))) return [];
    const correspondance = termes.reduce((n, m) => n + (titre.includes(m) ? 4 : tags.includes(m) ? 1 : 0), 0);
    const fichiers = [{ src: v.url, width: v.width, height: v.height, taille: v.size },
      ...(Array.isArray(v.derivatives) ? v.derivatives : []).map(d => ({ ...d, taille: (d.bandwidth ?? 0) * v.duration / 8 }))];
    const f = fichiers.filter(d => autorise(d.src) && d.taille > 0 && d.taille <= MAX &&
      Number.isInteger(d.width) && Number.isInteger(d.height) && Math.min(d.width,d.height) >= 720 && Math.max(d.width,d.height) <= 4096)
      .sort((a,b) => Math.abs(1080 - Math.min(a.width,a.height)) - Math.abs(1080 - Math.min(b.width,b.height)))[0];
    if (!f) return [];
    const axe = orientation === "square" || (orientation === "portrait") === (f.height > f.width);
    const auteur = String(meta.Artist?.value ?? "").replace(/<[^>]*>|&[^;]{1,14};/g, " ").replace(/\s+/g," ").trim().slice(0,70);
    const page = BASE + "/?curid=" + p.pageid;
    const clip: Clip = { source: "Commons CC0", id: -p.pageid, url: f.src, duree: v.duration, largeur: f.width, hauteur: f.height,
      auteur: auteur || "Commons", auteurPage: page, page, requete };
    return [{ clip, score: correspondance * 5 + (axe ? 4 : 0) + (Math.min(f.width,f.height) >= 1080 ? 2 : 0) }];
  }).sort((a,b) => b.score - a.score).map(x => x.clip);
}

async function rechercher(q: string): Promise<Page[]> {
  const cache = lignes.get(q);
  if (cache && cache.fin > Date.now()) return cache.pages;
  if (Date.now() < reprise) return [];
  const params = new URLSearchParams({
    action: "query", format: "json", formatversion: "2", generator: "search", gsrnamespace: "6",
    gsrlimit: "24", gsrsearch: q + " filetype:video hastemplate:cc-zero", prop: "videoinfo",
    viprop: "url|size|mime|extmetadata|derivatives", viextmetadatafilter: "License|LicenseShortName|LicenseUrl|Categories|Artist",
  });
  const r = await fetch(BASE + "/w/api.php?" + params, { headers: { "User-Agent": AGENT }, redirect: "error", signal: AbortSignal.timeout(9000) });
  if (r.status === 429 || r.status === 503) reprise = Date.now() + Math.max(60, Number(r.headers.get("retry-after")) || 60) * 1000;
  if (!r.ok) { await r.body?.cancel(); return []; }
  const j = await r.json() as { query?: { pages?: Page[] } };
  const pages = Array.isArray(j?.query?.pages) ? j.query.pages : [];
  if (lignes.size >= 64) lignes.delete(lignes.keys().next().value!);
  lignes.set(q, { fin: Date.now() + 1800000, pages });
  return pages;
}

/** La recherche se limite aux mots décrivant le plan. Le brief et le script ne sont jamais joints. */
export async function chercherCommons(requete: string, orientation: Orientation, dureeMin = 0): Promise<Clip[]> {
  const termes = requete.toLowerCase().split(/[^a-z]+/).filter(m => m.length > 2 && !horsSujet.test(m.replace(/s$/, ""))).slice(0, 5);
  const sujets = termes.filter(m => !generique.test(m.replace(/s$/, "")));
  if (!termes.length || sensibles.test(mots(requete).join(" "))) return [];
  const essais = [...new Set([termes.join(" "), sujets.join(" "), sujets.at(-1), sujets[0]].filter(Boolean))].slice(0, 3);
  const vus = new Map<number, Clip>();
  for (const q of essais) {
    if (!q) continue;
    const clips = lireCommons(await rechercher(q).catch(() => []), requete, orientation);
    for (const c of clips) if (c.duree >= dureeMin) vus.set(c.id, c);
    if (vus.size >= 2) break;
  }
  return [...vus.values()].slice(0, 8);
}

export async function telechargerCommons(c: Clip) {
  if (!autorise(c.url)) throw new Error("Hôte vidéo refusé.");
  const r = await fetch(c.url, { headers: { "User-Agent": AGENT }, redirect: "error", signal: AbortSignal.timeout(30000) });
  if (!r.ok || !r.body || Number(r.headers.get("content-length")) > MAX ||
      !/^(?:video\/(?:ogg|webm|mp4)|application\/ogg)(?:$|;)/i.test(r.headers.get("content-type") ?? "")) {
    await r.body?.cancel();
    throw new Error("Vidéo Commons indisponible.");
  }
  const flux = r.body.getReader(), morceaux: Uint8Array[] = [];
  let poids = 0;
  for (;;) {
    const { value, done } = await flux.read();
    if (done) break;
    poids += value.byteLength;
    if (poids > MAX) { await flux.cancel(); throw new Error("Vidéo trop lourde."); }
    morceaux.push(value);
  }
  const octets = Buffer.concat(morceaux);
  if (octets.toString("ascii",0,4) !== "OggS" &&
      octets.toString("hex",0,4) !== "1a45dfa3" && octets.toString("ascii",4,8) !== "ftyp") throw new Error("Contenu vidéo invalide.");
  const prise = await mesurer(octets);
  if (Math.min(prise.largeur,prise.hauteur) < 720 || Math.max(prise.largeur,prise.hauteur) > 4096 ||
      !Number.isFinite(prise.duree) || prise.duree + 0.15 < c.duree) throw new Error("Plan incomplet.");
  return octets;
}
