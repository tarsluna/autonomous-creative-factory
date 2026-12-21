import { telecharger, type DemandeImage } from "./commun";
import { fichierDe, tacheKie } from "./kie";

/**
 * La voix et l'écoute, par Kie. `dire` : ElevenLabs lit un texte. `ecouter` : un modèle de transcription rend l'heure de chaque mot
 * d'un son ou d'un film. Le reste est du calcul, sans réseau : on connaît les mots (ils viennent du concept), on ne demande à
 * l'écoute que leurs instants. Un sous-titre n'est donc jamais un texte deviné par un modèle.
 */
export const MODELE_VOIX = "elevenlabs/text-to-speech-v4";
export const MODELE_ECOUTE = "nvidia/nemotron-3-5-transcribe";
/** Une voix française posée et chaleureuse de la bibliothèque d'ElevenLabs. */
export const VOIX = "Sarah";
export type Pas = Pick<DemandeImage, "tache" | "suivre" | "facturer">;
/** Un mot entendu, avec son début et sa fin en secondes. */
export type Entendu = { m: string; a: number; b: number };
/** Un mot du concept, calé : `t` son début, `fin` sa fin, `phrase` le rang de la phrase d'où il vient. */
export type MotCale = { m: string; t: number; fin: number; phrase: number };
export type Groupe = { a: number; b: number; mots: { m: string; t: number; f?: boolean; l?: boolean }[] };

export async function dire(texte: string, pas: Pas, voix = VOIX, langue: "fr" | "en" = "fr"): Promise<{ octets: Buffer; url: string; cout: number | null }> {
  const r = await tacheKie(MODELE_VOIX, { text: texte.slice(0, 4000), voice: voix, stability: 0.5, similarity_boost: 0.75, language_code: langue }, pas, 10 * 60_000);
  const url = fichierDe(r);
  return { octets: await telecharger(url), url, cout: r.cout };
}

const nombre = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN);
/** Lit une liste de mots horodatés, quelle que soit la façon dont le modèle nomme ses champs. */
export function lireMots(brut: unknown): Entendu[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const m = String(o.word ?? o.text ?? "").trim(), a = nombre(o.start ?? o.startS ?? o.start_s ?? o.start_time), b = nombre(o.end ?? o.endS ?? o.end_s ?? o.end_time);
    return m && Number.isFinite(a) ? [{ m, a, b: Number.isFinite(b) && b >= a ? b : a + 0.25 }] : [];
  });
}
/** Les mots d'un son ou d'un film (adresse publique), avec leurs instants. */
export async function ecouter(url: string, pas: Pas): Promise<{ mots: Entendu[]; cout: number | null }> {
  const r = await tacheKie(MODELE_ECOUTE, { audio_url: url, timestamps: true }, pas, 10 * 60_000);
  const o = (r.resultat.resultObject ?? r.resultat) as { url?: unknown; words?: unknown };
  let mots = lireMots(o.words);
  if (!mots.length && typeof o.url === "string") {
    const j = JSON.parse((await telecharger(o.url)).toString("utf8")) as { words?: unknown; segments?: { words?: unknown }[] };
    mots = lireMots(j.words);
    if (!mots.length && Array.isArray(j.segments)) mots = j.segments.flatMap((s) => lireMots(s?.words));
  }
  return { mots, cout: r.cout };
}

// ───────── Le calage (sans réseau) ─────────
export const cle = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
/** Les mots d'une phrase tels qu'on les écrit à l'écran : un signe isolé (« ? », « : ») reste collé au mot d'avant. */
export function motsDe(phrase: string): string[] {
  const sortie: string[] = [];
  for (const w of phrase.trim().split(/\s+/).filter(Boolean)) {
    if (!cle(w) && sortie.length) sortie[sortie.length - 1] += ` ${w}`; else sortie.push(w);
  }
  return sortie;
}
function ecart(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 1) return 2;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j;
}
const pareil = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a) || ecart(a, b) <= 1));

/**
 * Pose les mots connus sur les mots entendus : la plus longue suite commune, puis les mots non reconnus répartis entre leurs voisins.
 * Rend `null` quand moins de la moitié des mots est reconnue : mieux vaut aucun sous-titre qu'un sous-titre à côté de la voix.
 */
export function caler(dits: string[], entendus: Entendu[]): MotCale[] | null {
  const mots = dits.flatMap((p, phrase) => motsDe(p).map((m) => ({ m, phrase, k: cle(m) })));
  const h = entendus.map((e) => ({ ...e, k: cle(e.m) })).filter((e) => e.k);
  const n = mots.length, q = h.length;
  if (!n || !q) return null;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(q + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = q - 1; j >= 0; j--) L[i]![j] = pareil(mots[i]!.k, h[j]!.k) ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  if (L[0]![0]! < n * 0.5) return null;
  const pose: (Entendu | null)[] = Array.from({ length: n }, () => null);
  for (let i = 0, j = 0; i < n && j < q;) {
    if (pareil(mots[i]!.k, h[j]!.k) && L[i]![j] === L[i + 1]![j + 1]! + 1) { pose[i] = h[j]!; i++; j++; } else if (L[i + 1]![j]! >= L[i]![j + 1]!) i++; else j++;
  }
  const sortie: MotCale[] = mots.map((w, i) => ({ m: w.m, phrase: w.phrase, t: pose[i]?.a ?? NaN, fin: pose[i]?.b ?? NaN }));
  // Les trous : entre la fin du voisin d'avant et le début du voisin d'après, au prorata des lettres.
  for (let i = 0; i < n;) {
    if (!Number.isNaN(sortie[i]!.t)) { i++; continue; }
    let j = i; while (j < n && Number.isNaN(sortie[j]!.t)) j++;
    const lettres = mots.slice(i, j).reduce((s, w) => s + w.k.length + 1, 0);
    const apres = j < n ? sortie[j]!.t : NaN, avant = i > 0 ? sortie[i - 1]!.fin : NaN;
    const a = !Number.isNaN(avant) ? avant : Math.max(0, apres - lettres * 0.07), b = !Number.isNaN(apres) ? Math.max(apres, a) : a + lettres * 0.07;
    let x = a;
    for (let k = i; k < j; k++) { const d = ((b - a) * (mots[k]!.k.length + 1)) / lettres; sortie[k]!.t = x; sortie[k]!.fin = x + d; x += d; }
    i = j;
  }
  return sortie;
}
/** Sans écoute : les mots répartis sur la durée au prorata de leurs lettres, avec un souffle après chaque phrase. Pour une voix off seulement. */
export function repartirMots(dits: string[], debut: number, fin: number): MotCale[] {
  const mots = dits.flatMap((p, phrase) => { const ws = motsDe(p); return ws.map((m, i) => ({ m, phrase, poids: cle(m).length + 2 + (i === ws.length - 1 ? 5 : /[,;:]$/.test(m) ? 2 : 0) })); });
  const total = mots.reduce((s, w) => s + w.poids, 0) || 1;
  let x = debut;
  return mots.map((w) => { const d = ((fin - debut) * w.poids) / total, t = x; x += d; return { m: w.m, phrase: w.phrase, t, fin: t + d * ((cle(w.m).length + 2) / w.poids) }; });
}
/** Le début de chaque phrase, pour couper le film dessus. */
export const debuts = (mots: MotCale[], phrases: number): number[] => Array.from({ length: phrases }, (_, p) => mots.find((w) => w.phrase === p)?.t ?? NaN);

// Cherche la meilleure découpe du souffle entier. Les déterminants restent avec leur nom,
// une syllabe isolée ne clignote pas entre deux groupes et un mot long peut rester seul.
function paquetsParles(ws: MotCale[]): MotCale[][] {
  const cout = new Array<number>(ws.length + 1).fill(Infinity), suite: number[] = [];
  cout[ws.length] = 0;
  for (let i = ws.length - 1; i >= 0; i--) {
    let n = 0;
    for (let j = i; j < Math.min(i + 3, ws.length); j++) {
      const w = ws[j]!;
      n += w.m.length + (j > i ? 1 : 0);
      if (j > i && n > 20) break;
      const suspendu = j + 1 < ws.length && /^(le|la|les|un|une|des|du|au|aux|ce|ces|cet|cette|sa|son|ses|mon|ma|mes|votre|vos|leur|leurs|de|a|et|sur|en|dans|pour|que|qui)$/i.test(cle(w.m));
      const bref = (ws[j + 1]?.t ?? w.fin) - ws[i]!.t < 0.38;
      const score = cout[j + 1]! + 3 + (suspendu ? 7 : 0) + (bref ? 5 : 0) + (j === i ? 2 : 0);
      if (score < cout[i]!) { cout[i] = score; suite[i] = j + 1; }
    }
  }
  const paquets: MotCale[][] = [];
  for (let i = 0; i < ws.length; i = suite[i]!) paquets.push(ws.slice(i, suite[i]));
  return paquets;
}

/**
 * Les sous-titres, en groupes affichés l'un après l'autre. « ugc » : deux ou trois mots à la fois ; « sobre » : une ligne courte ;
 * « karaoke » : deux vers à la fois, le second à la ligne. `forts` : les mots écrits en or. `fin` : la fin du film.
 */
export function grouper(mots: MotCale[], style: "ugc" | "sobre" | "karaoke", forts: string[], fin: number): Groupe[] {
  const or = new Set(forts.flatMap((x) => x.split(/\s+/)).map(cle).filter((k) => k.length > 2));
  const vus = mots.filter((w) => w.t < fin - 0.15);
  // La longueur de chaque vers : deux vers courts s'affichent ensemble, un vers long s'affiche seul.
  const vers = new Map<number, number>();
  for (const w of mots) vers.set(w.phrase, (vers.get(w.phrase) ?? 0) + w.m.length + 1);
  const maxMots = 6, maxSignes = 30;
  // D'abord les souffles : un vers (karaoké), ou ce qui se dit d'un trait entre deux ponctuations.
  const souffles: MotCale[][] = [];
  for (const w of vus) {
    const p = souffles[souffles.length - 1], d = p?.[p.length - 1];
    const neuf = !p || !d || (style === "karaoke"
      ? w.phrase !== d.phrase && (w.phrase - p[0]!.phrase >= 2 || (vers.get(p[0]!.phrase) ?? 0) + (vers.get(w.phrase) ?? 0) > 72 || w.t - d.fin > 2.5)
      : w.phrase !== d.phrase || /[.?!…:;]$/.test(d.m) || w.t - d.fin > 0.9 || (style === "ugc" && /,$/.test(d.m)));
    if (neuf) souffles.push([w]); else p.push(w);
  }
  // Puis chaque souffle en groupes de même taille : jamais un mot seul en fin de phrase quand on peut l'éviter.
  const couper = (ws: MotCale[], max: number): MotCale[][] => {
    const g: MotCale[][] = [];
    for (const w of ws) { const p = g[g.length - 1]; if (!p || p.length >= max || p.reduce((x, y) => x + y.m.length + 1, 0) + w.m.length > maxSignes) g.push([w]); else p.push(w); }
    return g;
  };
  const paquets = style === "karaoke" ? souffles : souffles.flatMap((ws) => {
    if (style === "ugc") return paquetsParles(ws);
    const large = couper(ws, maxMots), egal = couper(ws, Math.ceil(ws.length / large.length));
    return egal.length <= large.length ? egal : large;
  });
  const groupes = paquets.map((p, i) => {
    const dernier = p[p.length - 1]!, suite = paquets[i + 1]?.[0]?.t ?? Infinity;
    const b = Math.min(fin, suite - dernier.fin < 1 ? suite : dernier.fin + 0.6);
    return { a: Math.max(0, p[0]!.t - 0.06), b: Math.min(fin, Math.max(b, p[0]!.t + 0.3)), mots: p.map((w, j) => ({ m: w.m, t: w.t, ...(or.has(cle(w.m)) ? { f: true } : {}), ...(j > 0 && w.phrase !== p[j - 1]!.phrase ? { l: true } : {}) })) };
  });
  // Un groupe s'efface quand le suivant paraît : jamais deux lignes l'une sur l'autre, même une image.
  for (let i = 0; i + 1 < groupes.length; i++) groupes[i]!.b = Math.min(groupes[i]!.b, groupes[i + 1]!.a);
  return groupes;
}
