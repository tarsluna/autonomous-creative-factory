import { randomUUID } from "node:crypto";
import { cleMoteur } from "../cles";
import type { Format, ModeleMoteur } from "../types";
import { dormir, presenterReferences, telecharger, type DemandeImage, type DemandeVideo, type Rendu } from "./commun";

/**
 * VidLab (vidlab.ai) : une seule clé pour les modèles d'image, de vidéo, de voix, de musique et de texte du marché. Le catalogue est lu chez
 * eux (`GET /v1/models`, sans clé) : un modèle sorti hier se choisit ici sans toucher au code, et chaque demande est bâtie d'après les champs
 * que le modèle déclare (durées, cadres, définitions, son, image de départ).
 *
 * Rien n'est payé deux fois : la clé d'idempotence est écrite dans la création AVANT le départ (`vidlab-cle:<clé>`), puis remplacée par
 * l'identifiant de la génération (`vidlab:<gen>`). Après un redémarrage, la même clé rend la même génération. Un échec n'est jamais facturé.
 * L'usine compte en crédits : 1 crédit = 0,005 $ (l'unité de Kie, gardée pour comparer).
 */
const API = "https://vidlab.ai/v1";
export const DOLLAR_PAR_CREDIT = 0.005;
export const enCredits = (usd: number) => Math.round((usd / DOLLAR_PAR_CREDIT) * 10) / 10;
export const IMAGE_DEFAUT = process.env.USINE_VIDLAB_IMAGE?.trim() || "gpt-image-2.6-sunburst";
export const VIDEO_DEFAUT = process.env.USINE_VIDLAB_VIDEO?.trim() || "muse-video-2";
/** Les prix d'office, en crédits, pour le devis : GPT Image 2.6 en 2K (0,02 $) et une seconde de Muse Video 2 (0,03 $). */
export const CREDITS_IMAGE = 4;
export const CREDITS_SECONDE = 6;
/** Une voix se paie par tranche entamée de 1 000 caractères (0,13 $), une musique au morceau. */
export const CREDITS_VOIX = 26;
export const CREDITS_MUSIQUE = 16;
export const creditsVoix = (caracteres: number) => Math.ceil(caracteres / 1000) * CREDITS_VOIX;
export const TEXTE_FORT = () => process.env.USINE_VIDLAB_TEXTE?.trim() || "claude-opus-5.5";
/** La liste courte, dans l'ordre montré. Le reste du catalogue se trouve sous « Tous les modèles ». */
const CONSEILLES: Record<"image" | "video", string[]> = {
  video: ["muse-video-2", "seedance-2.5", "kling-4.5-preview", "veo-3.1-fast", "wan-4-preview", "gemini-omni-1.2-flash"],
  image: ["gpt-image-2.6-sunburst", "nano-banana-3", "seedream-5.5", "gpt-image-2.6-flare", "flux-3"],
};
const PHRASES: Record<string, string> = {
  "muse-video-2": "Sorti en décembre : 4 à 30 s d’un trait, voix et sons justes, le moins cher",
  "seedance-2.5": "Le meilleur jeu d’acteur, plus cher",
  "kling-4.5-preview": "Coupes précises dans la prise, jusqu’à 45 s",
  "veo-3.1-fast": "Image de cinéma, prises de 8 s au plus",
  "wan-4-preview": "Économique, prises longues",
  "gemini-omni-1.2-flash": "Rapide, pour un brouillon",
  "gpt-image-2.6-sunburst": "Le plus fidèle au texte et aux visages de référence",
  "nano-banana-3": "Photo très réaliste, garde bien les visages",
  "seedream-5.5": "Rendu photo, le moins cher",
  "gpt-image-2.6-flare": "Plus rapide, un peu moins de détail",
  "flux-3": "Grain de photo d’art",
};

export class VidlabErreur extends Error {
  constructor(message: string, public code: string, public definitif: boolean) { super(message); }
}
type Param = { values?: unknown[]; min?: number; max?: number; integer?: boolean; required?: boolean };
export type Modele = { id: string; name: string; maker: string; kind: string; unit: string; prices: Record<string, number>; params: Record<string, Param>; status: string; featured?: boolean; description?: string };

// ───────── L'appel ─────────
const MESSAGES: Record<string, string> = {
  unauthorized: "VidLab refuse la clé : elle est fausse ou révoquée.", api_key_required: "VidLab : la clé manque.",
  api_wallet_exhausted: "Le solde VidLab est épuisé : rechargez le compte.", api_key_budget_exhausted: "Le budget de la clé VidLab est épuisé.",
  key_spend_limit_reached: "La clé VidLab a atteint sa limite de dépense.", key_quota_exceeded: "La clé VidLab a atteint son plafond total.",
  model_not_found: "VidLab ne connaît plus ce modèle.", model_retired: "Ce modèle a été retiré de VidLab.",
};
/** Les refus qu'une relance à l'identique ne changera pas. */
const DEFINITIFS = new Set(["invalid_input", "invalid_request", "unknown_field", "unauthorized", "api_key_required", "api_wallet_exhausted", "api_key_budget_exhausted", "key_quota_exceeded", "model_not_found", "model_retired", "generation_not_found", "invalid_idempotency_key"]);
async function appel<T>(chemin: string, init: { method?: string; json?: unknown; corps?: Buffer; tete?: Record<string, string>; ms?: number; cle?: string | null } = {}): Promise<T> {
  const cle = init.cle === undefined ? await cleMoteur("VIDLAB_API_KEY") : init.cle;
  if (!cle && init.cle !== null) throw new VidlabErreur("La clé VidLab n’est pas posée.", "api_key_required", true);
  const r = await fetch(`${API}${chemin}`, {
    method: init.method ?? (init.json !== undefined || init.corps ? "POST" : "GET"),
    headers: { ...(cle ? { authorization: `Bearer ${cle}` } : {}), ...(init.json !== undefined ? { "content-type": "application/json" } : {}), ...init.tete },
    body: init.corps ? new Uint8Array(init.corps) : init.json !== undefined ? JSON.stringify(init.json) : undefined, signal: AbortSignal.timeout(init.ms ?? 60_000),
  });
  const j = (await r.json().catch(() => ({}))) as { data?: T; error?: { message?: string; code?: string } } & Record<string, unknown>;
  if (!r.ok || j.error) {
    const code = j.error?.code ?? String(r.status);
    throw new VidlabErreur(MESSAGES[code] ?? `VidLab a refusé : ${String(j.error?.message ?? r.status).slice(0, 220)}`, code, DEFINITIFS.has(code) || (r.status >= 400 && r.status < 500 && r.status !== 409 && r.status !== 429));
  }
  return (j.data ?? j) as T;
}

/** Le solde, en dollars. `cle` : une clé à essayer avant de la garder. */
export async function solde(cle?: string): Promise<number | null> {
  const d = await appel<{ available_usd?: number }>("/balance", { ms: 20_000, ...(cle ? { cle } : {}) });
  return typeof d.available_usd === "number" ? d.available_usd : null;
}
export const soldeDit = (usd: number | null) => (usd === null ? null : `${usd.toFixed(2).replace(".", ",")} $`);

// ───────── Le catalogue ─────────
const G = globalThis as unknown as { __vidlab?: { at: number; liste: Modele[] } };
/** Tous les modèles, relus au plus toutes les dix minutes. Si VidLab ne répond pas, la dernière liste lue sert encore. */
export async function catalogue(): Promise<Modele[]> {
  const c = G.__vidlab;
  if (c && Date.now() - c.at < 600_000) return c.liste;
  try {
    const liste = await appel<Modele[]>("/models", { cle: null, ms: 25_000 });
    if (Array.isArray(liste) && liste.length) { G.__vidlab = { at: Date.now(), liste }; return liste; }
  } catch (e) { console.warn("[usine] catalogue VidLab :", e instanceof Error ? e.message : e); }
  return c?.liste ?? [];
}
export async function modeleVidlab(id: string): Promise<Modele> {
  const m = (await catalogue()).find((x) => x.id === id);
  if (!m) throw new VidlabErreur(`VidLab ne propose pas « ${id} ».`, "model_not_found", true);
  if (m.status !== "operational") throw new VidlabErreur(`${m.name} est en panne chez VidLab pour le moment. Choisissez un autre modèle.`, "model_down", true);
  return m;
}
const HAUTEUR: Record<string, number> = { "360p": 360, "480p": 480, "540p": 540, "720p": 720, "768p": 768, "1080p": 1080, "2k": 1440, "4k": 2160, draft: 480, hd: 720, fhd: 1080 };
const valeurs = (p: Param | undefined) => (Array.isArray(p?.values) ? p!.values! : []);
const prend = (m: Modele, champ: string) => Boolean(m.params?.[champ]);
/** Part d'une image de départ : il sait tourner un plan depuis l'image clé. */
export const partDuneImage = (m: Modele) => prend(m, "images") && m.kind === "video" && !["video"].some((k) => m.params[k]?.required);
/** Le prix d'une seconde, son compris quand le modèle le facture à part. */
function prixSeconde(m: Modele, definition: string | null, son: boolean): number {
  const p = m.prices ?? {}, base = definition ?? "*";
  return (son ? p[`${base}+audio`] : undefined) ?? p[base] ?? p["*"] ?? Math.min(...Object.values(p));
}
/** La définition d'un plan : la moins chère à partir de 480 lignes pour un brouillon, la plus proche de 1080 lignes pour un film fini. */
export function definitionDe(m: Modele, final: boolean): string | null {
  const vs = valeurs(m.params?.resolution).filter((v): v is string => typeof v === "string" && v in HAUTEUR);
  if (!vs.length) return null;
  const tri = [...vs].sort((a, b) => HAUTEUR[a]! - HAUTEUR[b]!);
  if (final) return tri.filter((v) => HAUTEUR[v]! <= 1080).at(-1) ?? tri[0]!;
  return tri.find((v) => HAUTEUR[v]! >= 480) ?? tri.at(-1)!;
}
export const hauteurDe = (definition: string | null) => (definition ? HAUTEUR[definition] ?? 720 : 720);
/** La durée la plus proche que le modèle sait tourner, jamais plus courte que demandé quand il le peut. */
export function dureeDe(m: Modele, voulue: number): number {
  const p = m.params?.duration, vs = valeurs(p).filter((v): v is number => typeof v === "number").sort((a, b) => a - b);
  if (vs.length) return vs.find((v) => v >= voulue) ?? vs.at(-1)!;
  const d = Math.max(p?.min ?? 1, Math.min(p?.max ?? 15, voulue));
  return p?.integer === false ? d : Math.ceil(d);
}
export function bornesDuree(m: Modele): { min: number; max: number } {
  const p = m.params?.duration, vs = valeurs(p).filter((v): v is number => typeof v === "number");
  return vs.length ? { min: Math.min(...vs), max: Math.max(...vs) } : { min: p?.min ?? 4, max: p?.max ?? 15 };
}
/** Le cadre : celui demandé s'il existe chez ce modèle, sinon le plus proche (le montage recadre). */
export function cadreDe(m: Modele, f: Format): string | null {
  const vs = valeurs(m.params?.aspect_ratio).filter((v): v is string => typeof v === "string");
  if (!vs.length) return null;
  const voulu = (s: string) => { const [a, b] = s.split(":").map(Number); return a && b ? a / b : NaN; };
  const cible = voulu(f);
  return vs.includes(f) ? f : vs.filter((v) => Number.isFinite(voulu(v))).sort((a, b) => Math.abs(voulu(a) - cible) - Math.abs(voulu(b) - cible))[0] ?? null;
}
const prixImage = (m: Modele) => m.prices?.["2k"] ?? m.prices?.["1k"] ?? m.prices?.["*"] ?? m.prices?.["2mp"] ?? Math.min(...Object.values(m.prices ?? { x: 0 }));
/** Les modèles qu'on peut choisir pour un média : ceux en service, la liste courte d'abord. */
export async function modelesDe(media: "image" | "video"): Promise<ModeleMoteur[]> {
  const rang = (id: string) => { const i = CONSEILLES[media].indexOf(id); return i < 0 ? 99 : i; };
  return (await catalogue())
    .filter((m) => m.kind === media && m.status === "operational" && prend(m, "prompt") && (media === "image" ? m.unit === "per_image" && !/svg|upscale/.test(m.id) : m.unit === "per_second" && prend(m, "duration") && !m.params.video?.required && !m.params.images?.required && !/translate|motion-control|videoedit|upscal/.test(m.id)))
    .map((m): ModeleMoteur => media === "image"
      ? { id: m.id, nom: m.name, maison: m.maker, media, prix: enCredits(prixImage(m)), phrase: PHRASES[m.id] ?? "", conseille: rang(m.id) < 99 }
      : { id: m.id, nom: m.name, maison: m.maker, media, prix: enCredits(prixSeconde(m, definitionDe(m, false), prend(m, "generate_audio"))), phrase: PHRASES[m.id] ?? "", conseille: rang(m.id) < 99, ...bornesDuree(m) })
    .sort((a, b) => rang(a.id) - rang(b.id) || a.prix - b.prix || a.nom.localeCompare(b.nom));
}

// ───────── Déposer un fichier ─────────
/** Dépose un fichier chez VidLab (gardé 7 jours) pour le donner à un modèle : image de référence, image de départ, plan à agrandir. */
export async function deposer(octets: Buffer, mime: string, nom = "fichier"): Promise<string> {
  for (let essai = 0; ; essai++) {
    try {
      const d = await appel<{ url?: string }>("/uploads", { corps: octets, tete: { "content-type": mime, "x-file-name": nom.replace(/[^a-z0-9._-]/gi, "-").slice(0, 80) }, ms: 180_000 });
      if (!d.url) throw new VidlabErreur("VidLab n’a pas gardé le fichier.", "upload", false);
      return d.url;
    } catch (e) { if (essai >= 2 || (e as VidlabErreur).definitif) throw e; await dormir(2_000 * (essai + 1)); }
  }
}

// ───────── Générer ─────────
type Generation = { id: string; status: "queued" | "running" | "succeeded" | "failed"; outputs?: { url: string; mime?: string }[]; price_usd?: number; error?: { code?: string; message?: string; retryable?: boolean } };
export type Pas = Pick<DemandeImage, "tache" | "suivre">;
export type Fait = { octets: Buffer; mime: string; url: string; cout: number; tache: string };
/** Une génération de n'importe quel modèle : créée (ou reprise par sa clé ou son identifiant), attendue, téléchargée. */
export async function generer(modele: string, entree: Record<string, unknown>, pas: Pas, ms: number, o: { fichier?: boolean } = {}): Promise<Fait> {
  let id = /^vidlab:(gen_[\w-]+)$/.exec(pas.tache ?? "")?.[1] ?? null;
  if (!id) {
    let cle = /^vidlab-cle:([\w:.-]{8,100})$/.exec(pas.tache ?? "")?.[1] ?? null;
    if (!cle) { cle = randomUUID(); await pas.suivre(`vidlab-cle:${cle}`, modele); }
    const g = await appel<Generation>("/generations", { json: { model: modele, input: entree }, tete: { "idempotency-key": cle }, ms: 90_000 });
    if (!g?.id) throw new VidlabErreur("VidLab n’a pas créé la génération.", "no_id", false);
    id = g.id; await pas.suivre(`vidlab:${id}`, modele);
  }
  const fin = Date.now() + ms;
  let rates = 0;
  for (;;) {
    if (Date.now() > fin) throw new Error("VidLab n’a pas répondu à temps. Relancer reprend la même génération.");
    let g: Generation;
    try { g = await appel<Generation>(`/generations/${encodeURIComponent(id)}?wait=30`, { ms: 50_000 }); rates = 0; }
    catch (e) {
      if (e instanceof VidlabErreur && e.definitif) throw Object.assign(e, { definitif: true });
      if (++rates > 10) throw e;
      await dormir(4_000); continue;
    }
    if (g.status === "failed") throw Object.assign(new Error(`VidLab : ${String(g.error?.message || g.error?.code || "échec sans raison").slice(0, 220)}`), { definitif: true });
    if (g.status === "succeeded") {
      const s = g.outputs?.[0];
      if (!s?.url) throw Object.assign(new Error("VidLab : génération réussie sans fichier."), { definitif: true });
      return { octets: o.fichier === false ? Buffer.alloc(0) : await telecharger(s.url), mime: s.mime ?? "application/octet-stream", url: s.url, cout: enCredits(g.price_usd ?? 0), tache: `vidlab:${id}` };
    }
    await dormir(1_500);
  }
}

// ───────── Images ─────────
const extension = (mime: string) => (mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg");
const mimeImage = (o: Buffer) => (o[0] === 0x89 && o[1] === 0x50 ? "image/png" : o[0] === 0x52 && o[1] === 0x49 ? "image/webp" : "image/jpeg");
/**
 * Une image. `images` : les images à suivre, dans l'ordre où la consigne les cite (« Image 1 », « Image 2 »…) ; `reference` : une
 * seule vraie photo (le visage du fondateur, ou l'image à retoucher, suivie de son `masque`). Une reprise ne les redépose pas.
 */
export async function image(d: DemandeImage): Promise<Rendu> {
  const m = await modeleVidlab(d.modele || IMAGE_DEFAUT), repris = /^vidlab:gen_/.test(d.tache ?? "");
  const sources = [...(d.references ?? []).map((r) => r.octets), ...(d.reference ? [d.reference] : []), ...(d.reference && d.masque ? [d.masque] : [])].slice(0, m.params.images?.max ?? 1);
  if (sources.length && !prend(m, "images")) throw new VidlabErreur(`${m.name} ne part pas d’une image de référence.`, "invalid_input", true);
  const images = repris ? [] : await Promise.all(sources.map((o, i) => { const mime = mimeImage(o); return deposer(o, mime, `reference-${i + 1}.${extension(mime)}`); }));
  const definition = valeurs(m.params.resolution).includes("2k") ? "2k" : (valeurs(m.params.resolution)[0] as string | undefined);
  const cadre = cadreDe(m, d.format);
  const r = await generer(m.id, { prompt: presenterReferences((d.references ?? []).slice(0, sources.length)) + d.prompt, ...(cadre ? { aspect_ratio: cadre } : {}), ...(definition ? { resolution: definition } : {}), ...(images.length ? { images } : {}) }, d, 20 * 60_000);
  return { octets: r.octets, mime: r.mime.startsWith("image/") ? r.mime : "image/png", modele: `${m.name} (VidLab)`, cout: r.cout, url: r.url };
}

// ───────── Vidéos ─────────
export type DemandePlan = { modele: string; prompt: string; duree: number; format: Format; son: boolean; final?: boolean; /** L'adresse de l'image de départ. */ depart?: string | null; /** Des images à suivre (jamais avec `depart`). */ references?: string[] };
/** Ce que le modèle recevra, et ce que ça coûtera : la même lecture sert au devis et au tournage. */
export function commandeVideo(m: Modele, d: Omit<DemandePlan, "modele">): { entree: Record<string, unknown>; duree: number; definition: string | null; credits: number } {
  const definition = definitionDe(m, Boolean(d.final)), duree = dureeDe(m, d.duree), sonore = prend(m, "generate_audio");
  const son = sonore ? (valeurs(m.params.generate_audio).includes(false) ? d.son : true) : null;
  const images = d.depart ? [d.depart] : (d.references ?? []).slice(0, m.params.images?.max ?? 0);
  // Un film parti d'une image prend le cadre de cette image quand le modèle sait le faire (« adaptive ») : l'image clé est déjà au bon cadre.
  const cadres = valeurs(m.params.aspect_ratio), cadre = d.depart && cadres.includes("adaptive") ? "adaptive" : cadreDe(m, d.format);
  const entree: Record<string, unknown> = {
    prompt: d.prompt.slice(0, m.params.prompt?.max ?? 20_000), duration: duree, ...(definition ? { resolution: definition } : {}), ...(cadre ? { aspect_ratio: cadre } : {}),
    ...(son !== null ? { generate_audio: son } : {}), ...(images.length ? { images } : {}), ...(images.length && prend(m, "image_mode") ? { image_mode: d.depart ? "first_frame" : "reference" } : {}),
  };
  return { entree, duree, definition, credits: enCredits(prixSeconde(m, definition, son === true) * duree) };
}
export async function tourner(d: DemandePlan, pas: Pas): Promise<Fait & { definition: string | null; nom: string }> {
  const m = await modeleVidlab(d.modele);
  if (d.depart && !prend(m, "images")) throw new VidlabErreur(`${m.name} ne part pas d’une image : choisissez un autre modèle pour les plans.`, "invalid_input", true);
  const c = commandeVideo(m, d), r = await generer(m.id, c.entree, pas, 50 * 60_000);
  return { ...r, cout: r.cout || c.credits, definition: c.definition, nom: m.name };
}
/** Le film d'un template vidéo simple (une consigne, un plan), par le modèle choisi dans la barre. */
export async function video(d: DemandeVideo): Promise<Rendu> {
  const id = d.modele || VIDEO_DEFAUT, m = await modeleVidlab(id);
  const r = await tourner({ modele: id, prompt: d.prompt, duree: d.duree, format: d.format, son: d.son, depart: d.depart ?? null, references: d.depart ? [] : d.references }, d);
  return { octets: r.octets, mime: "video/mp4", modele: `${m.name}${r.definition ? ` (${r.definition})` : ""}, VidLab`, cout: r.cout, url: r.url };
}
/** Le même plan, agrandi en 1080p sans toucher au jeu ni à la voix. */
export const PRIX_AGRANDIR = enCredits(0.01);
export async function agrandir(videoUrl: string, duree: number, pas: Pas): Promise<Fait> {
  return generer("vidlab-video-upscaler", { video: videoUrl, resolution: "1080p", duration: Math.max(2, Math.min(60, Math.ceil(duree))) }, pas, 40 * 60_000);
}

// ───────── Voix et musique ─────────
/** Une voix off (ElevenLabs V3 par VidLab). `voix` : un nom de voix ElevenLabs. */
export async function dire(texte: string, voix: string, langue: "fr" | "en", pas: Pas): Promise<Fait> {
  return generer("elevenlabs-v3", { text: texte.slice(0, 5000), voice: voix, extra: { language_code: langue } }, pas, 10 * 60_000);
}
/** Une musique instrumentale (Suno V6 par VidLab). */
export async function composer(m: { titre: string; style: string }, pas: Pas): Promise<Fait> {
  return generer("suno-v6", { prompt: m.style.slice(0, 3000), extra: { instrumental: true, title: m.titre.slice(0, 80), style: m.style.slice(0, 400) } }, pas, 20 * 60_000);
}

// ───────── Texte et regard ─────────
type Bloc = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
/**
 * Un modèle de texte de VidLab (Claude Opus par défaut), qui peut regarder des images déposées. Rend le texte et son prix en crédits.
 * `schema` : la forme JSON attendue, donnée au modèle comme sortie structurée (une réplique citée entre guillemets ne casse plus l'objet).
 * Si VidLab refuse ce champ pour un modèle, la demande repart sans lui.
 */
export async function ecrire(o: { systeme: string; message: string; images?: { nom: string; octets: Buffer }[]; modele?: string; jetons?: number; ms?: number; schema?: Record<string, unknown> }): Promise<{ texte: string; cout: number }> {
  const vues = await Promise.all((o.images ?? []).map((i) => deposer(i.octets, mimeImage(i.octets), i.nom)));
  const contenu: Bloc[] = [...vues.map((url): Bloc => ({ type: "image_url", image_url: { url } })), { type: "text", text: o.message }];
  let forme = o.schema ? { response_format: { type: "json_schema", json_schema: { name: "reponse", strict: false, schema: o.schema } } } : {};
  for (let essai = 0; ; essai++) {
    try {
      const d = await appel<{ choices?: { finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }[]; usage?: { price_usd?: number; completion_tokens?: number } }>("/chat/completions", { ms: o.ms ?? 8 * 60_000,
        json: { model: o.modele ?? TEXTE_FORT(), max_tokens: o.jetons ?? 24_000, ...forme, messages: [{ role: "system", content: o.systeme }, { role: "user", content: vues.length ? contenu : o.message }] } });
      const c = d.choices?.[0], texte = c?.message?.content ?? "";
      // Une réponse vide dit pourquoi : refus du modèle, limite de longueur atteinte avant le premier mot, ou rien du tout.
      if (!texte.trim()) throw new VidlabErreur(`Le modèle de texte de VidLab n’a rien rendu (${c?.message?.refusal ? `refus : ${String(c.message.refusal).slice(0, 120)}` : `fin « ${c?.finish_reason ?? "inconnue"} », ${d.usage?.completion_tokens ?? "?"} jetons`}).`, "empty", false);
      return { texte, cout: enCredits(d.usage?.price_usd ?? 0) };
    } catch (e) {
      const x = e as VidlabErreur;
      // Le champ de sortie structurée refusé par ce modèle : on repart sans lui, le contrat écrit dans le message suffit.
      if (o.schema && "response_format" in forme && x.definitif && /response_format|json_schema|schema/i.test(x.message)) { forme = {}; continue; }
      if (essai >= 1 || x.definitif) throw e;
      await dormir(3_000);
    }
  }
}
