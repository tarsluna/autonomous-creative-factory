import { carteDesTextes, identiteDe, pageCarte } from "../carte-marque";
import { spawn } from "node:child_process";
import { existsSync, promises as fs, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { envSobre, lancer, programme } from "../commandes";
import { taille, type Format } from "../types";
import { pageScene, type DonneesScene, type GenreScene } from "./scenes";

/** Le moteur Motion : la page d'une scène, photographiée image par image dans Chromium, montée par ffmpeg. Aucun crédit, aucun réseau. */
export const IPS = 25;
export const MODELE = "Motion";

/** Le Chromium de Puppeteer : celui du serveur, sinon un exemplaire déjà présent sur le poste. Rien n'est téléchargé d'ici. */
export function chromium(): string | null {
  const dit = process.env.PUPPETEER_EXECUTABLE_PATH;
  if (dit && existsSync(dit)) return dit;
  const base = path.join(os.homedir(), ".cache", "puppeteer", "chrome-headless-shell");
  try {
    for (const v of readdirSync(base).sort().reverse()) for (const s of readdirSync(path.join(base, v))) {
      const p = path.join(base, v, s, "chrome-headless-shell");
      if (existsSync(p)) return p;
    }
  } catch { /* pas de Chromium sur ce poste */ }
  const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  return existsSync(mac) ? mac : null;
}
export const raisonIndisponible = (): string | null => (!chromium() ? "Chromium n’est pas installé ici." : !programme("ffmpeg") ? "ffmpeg n’est pas installé ici." : null);

const face = async (nom: string, fichier: string, plus = "") => `@font-face{font-family:${nom};src:url(data:font/woff2;base64,${(await fs.readFile(path.join(process.cwd(), "public", "fonts", fichier))).toString("base64")}) format("woff2");${plus}}`;
let police: string | null = null;
/** Les polices de plus, embarquées seulement dans les scènes qui s'en servent : Caveat pour le tableau et la pilule des pétales, Bricolage Grotesque pour les sous-titres (OFL). */
const EN_PLUS: Partial<Record<GenreScene, [string, string, string]>> = { tableau: ["Caveat", "Caveat-600-latin.woff2", "font-weight:600"], soustitres: ["Bricolage", "BricolageGrotesque-800-latin.woff2", "font-weight:800"] };
const enPlus = new Map<string, string>();
async function policeEmbarquee(genre?: GenreScene): Promise<string> {
  police ??= await (async () => {
    // Bodoni Moda : le Didot du Mac n'existe pas sur le serveur.
    return (await Promise.all([face("Jost", "Jost-latin.woff2", "font-weight:100 900"), face('"Bodoni Moda"', "BodoniModa-latin.woff2"), face('"Bodoni Moda"', "BodoniModa-italique-latin.woff2", "font-style:italic")])).join("");
  })();
  const p = genre ? EN_PLUS[genre] : undefined;
  if (!p) return police;
  if (!enPlus.has(p[0])) enPlus.set(p[0], await face(...p));
  return police + enPlus.get(p[0])!;
}
/** Le logo d'une marque enregistrée, prêt à poser dans une scène (coin bas des motions). */
export async function logoDe(ref: string | null | undefined): Promise<string | null> {
  const id = await identiteDe(ref);
  if (!id?.logo) return null;
  return `<img src="data:image/png;base64,${id.logo.toString("base64")}" alt="">`;
}

/** Rend une scène en MP4 muet (H.264, 25 images par seconde). `transparent` : un habillage sans fond, en MOV avec couche alpha, à poser sur un film. */
export async function rendreScene(d: DonneesScene, o: { transparent?: boolean; debut?: number; longueur?: number; vitesse?: number } = {}): Promise<Buffer> {
  return rendrePlage(d.format, o.longueur ?? d.duree, o, async page => {
    // La carte de fin porte la marque (le vrai pot, ses couleurs), pas un gabarit neutre.
    const { l, h } = taille(d.format), identite = d.genre === "carton" ? await identiteDe(d.ref) : null;
    await page.setContent(identite ? `${await pageCarte(carteDesTextes(d.concept.textes), identite, l, h)}<script>window.aller=function(){}</script>` : pageScene(d, await policeEmbarquee(d.genre)), { waitUntil: "load", timeout: 30_000 });
  });
}

/** Une retouche ne photographie que ses propres images, à l'horloge de la composition d'origine. */
export async function rendrePlage(format: Format, longueur: number, o: { transparent?: boolean; debut?: number; vitesse?: number },
  preparer: (page: import("puppeteer").Page) => Promise<void>): Promise<Buffer> {
  const raison = raisonIndisponible();
  if (raison) throw new Error(raison);
  const { l, h } = taille(format);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-motion-"));
  const puppeteer = (await import("puppeteer")).default;
  const nav = await puppeteer.launch({ headless: true, env: envSobre(), executablePath: chromium()!, args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none", "--hide-scrollbars", "--force-color-profile=srgb"] });
  try {
    const page = await nav.newPage();
    await page.setRequestInterception(true);
    page.on("request", (q) => { const u = q.url(); if (u.startsWith("data:") || u === "about:blank") void q.continue(); else void q.abort(); });
    await page.setViewport({ width: l, height: h, deviceScaleFactor: 1 });
    await preparer(page);
    await page.waitForFunction(() => typeof (window as unknown as { aller?: unknown }).aller === "function", { timeout: 15_000 });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
    const sortie = path.join(dir, o.transparent ? "scene.mov" : "scene.mp4");
    const codec = o.transparent ? ["-c:v", "qtrle", "-pix_fmt", "argb"] : ["-vf", "scale=out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-g", String(IPS), "-preset", "medium", "-crf", "17", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart"];
    const ff = spawn(programme("ffmpeg")!, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(IPS), "-c:v", "png", "-i", "-", ...codec, sortie], { stdio: ["pipe", "ignore", "pipe"] });
    let erreur = "";
    ff.stderr.on("data", (x) => { erreur += x; });
    ff.stdin.on("error", () => {});
    const fini = new Promise<number>((r) => { ff.on("close", (c) => r(c ?? 1)); ff.on("error", () => r(127)); });
    try {
      for (let i = 0; i < Math.round(longueur * IPS); i++) {
        await page.evaluate((t) => (window as unknown as { aller: (t: number) => void }).aller(t), (o.debut ?? 0) + i * (o.vitesse ?? 1) / IPS);
        const img = await page.screenshot({ type: "png", optimizeForSpeed: true, omitBackground: Boolean(o.transparent) });
        await new Promise<void>((ok, non) => ff.stdin.write(img, err => err ? non(err) : ok()));
      }
    } finally { ff.stdin.end(); }
    if ((await fini) !== 0) throw new Error(`Montage impossible : ${erreur.slice(0, 200)}`);
    return await fs.readFile(sortie);
  } finally {
    await nav.close().catch(() => {});
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Une page photographiée une fois, en PNG : la carte de fin d'un drama. Aucune requête ne sort. */
export async function photographier(html: string, l: number, h: number): Promise<Buffer> {
  const raison = raisonIndisponible();
  if (raison) throw new Error(raison);
  const nav = await (await import("puppeteer")).default.launch({ headless: true, env: envSobre(), executablePath: chromium()!, args: ["--no-sandbox", "--font-render-hinting=none", "--hide-scrollbars", "--force-color-profile=srgb"] });
  try {
    const page = await nav.newPage();
    await page.setViewport({ width: l, height: h, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "load", timeout: 30_000 });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
    return Buffer.from(await page.screenshot({ type: "png" }));
  } finally { await nav.close().catch(() => {}); }
}

/** Un film généré, recadré au format, suivi de sa carte de fin. Le son du film est gardé s'il en a un. */
export async function monter(film: Buffer, carton: Buffer, format: Format): Promise<Buffer> {
  const { l, h } = taille(format);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-montage-"));
  try {
    const a = path.join(dir, "film.mp4"), b = path.join(dir, "carton.mp4"), c = path.join(dir, "sortie.mp4");
    await Promise.all([fs.writeFile(a, film), fs.writeFile(b, carton)]);
    const son = /audio/.test((await lancer(programme("ffprobe") ?? "ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_type", "-of", "csv=p=0", a], { ms: 20_000 })).sortie);
    const v = `[0:v]scale=${l}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${l}:${h},fps=${IPS},setsar=1[f];[1:v]fps=${IPS},setsar=1[g];[f][g]concat=n=2:v=1:a=0[v]`;
    const r = await lancer(programme("ffmpeg")!, ["-y", "-loglevel", "error", "-i", a, "-i", b, "-filter_complex", son ? `${v};[0:a]apad=pad_dur=3[s]` : v, "-map", "[v]", ...(son ? ["-map", "[s]", "-c:a", "aac", "-b:a", "160k", "-shortest"] : []), "-c:v", "libx264", "-g", String(IPS), "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", c], { ms: 180_000 });
    if (r.code !== 0) throw new Error(`Montage impossible : ${r.erreur.slice(0, 200)}`);
    return await fs.readFile(c);
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/** Au-delà de cette durée (en secondes), un film est long : son affiche se prend dans son ouverture. */
const FILM_LONG = 45;
/** Les instants de l'ouverture essayés pour l'affiche d'un film long, en secondes. */
const OUVERTURE = [1.6, 2.6, 3.8, 5.5];
/** L'image d'attente d'une vidéo et ses mesures. */
export async function apercuVideo(mp4: Buffer, moment = 0.42): Promise<{ affiche: Buffer; largeur: number; hauteur: number; duree: number }> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-apercu-"));
  try {
    const f = path.join(dir, "v.mp4"), j = path.join(dir, "v.jpg");
    await fs.writeFile(f, mp4);
    const p = await lancer(programme("ffprobe") ?? "ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", f], { ms: 30_000 });
    const o = JSON.parse(p.sortie || "{}") as { streams?: { width: number; height: number }[]; format?: { duration?: string } };
    const duree = Number(o.format?.duration) || 0;
    // Un film long (une VSL) : son affiche est son ouverture, là où la promesse est écrite. On essaie quelques instants du début
    // et on garde l'image la plus fournie, pour ne jamais tomber sur un plan vide entre deux transitions.
    const instants = duree > FILM_LONG ? OUVERTURE.filter((s) => s < duree) : [Math.max(0, duree * moment)];
    let affiche: Buffer | null = null;
    for (const s of instants) {
      const r = await lancer(programme("ffmpeg")!, ["-y", "-loglevel", "error", "-ss", String(s), "-i", f, "-frames:v", "1", "-q:v", "2", j], { ms: 60_000 });
      if (r.code !== 0) continue;
      const image = await fs.readFile(j).catch(() => null);
      if (image && (!affiche || image.length > affiche.length)) affiche = image;
    }
    if (!affiche) throw new Error("Vidéo illisible.");
    return { affiche, largeur: o.streams?.[0]?.width ?? 1080, hauteur: o.streams?.[0]?.height ?? 1350, duree };
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
