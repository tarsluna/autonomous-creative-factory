import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { envSobre, lancer, programme } from "../commandes";
import { caler, cle, type Entendu } from "../moteurs/voix";
import type { MotEntendu, Replique } from "./types";

/** L'écoute et l'image, sur cet ordinateur : whisper donne l'instant de chaque mot, ffmpeg les vues d'un plan. Sans réseau ni crédit. */
const MODELE = () => process.env.WHISPER_MODELE ?? path.join(os.homedir(), ".cache", "whisper-cpp", "ggml-large-v3-turbo-q5_0.bin");
const WHISPER = () => programme("whisper-cli") ?? path.join(os.homedir(), ".local", "bin", "whisper-cli");
const dansUnDossier = async <T>(faire: (dir: string) => Promise<T>): Promise<T> => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-ecoute-"));
  try { return await faire(dir); } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
};
// whisper prend tout le processeur : une écoute à la fois.
let file: Promise<unknown> = Promise.resolve();
const chacunSonTour = <T>(f: () => Promise<T>): Promise<T> => { const p = file.then(f, f); file = p.catch(() => {}); return p; };

export const ecouterLocal = (video: Buffer, langue: "fr" | "en"): Promise<Entendu[]> => chacunSonTour(() => dansUnDossier(async (dir) => {
  const src = path.join(dir, "s.mp4"), wav = path.join(dir, "s.wav");
  await fs.writeFile(src, video);
  const a = await lancer(programme("ffmpeg")!, ["-y", "-loglevel", "error", "-i", src, "-vn", "-ac", "1", "-ar", "16000", wav], { ms: 120_000, env: envSobre() });
  if (a.code !== 0) return [];
  const r = await lancer(WHISPER(), ["-m", MODELE(), "-f", wav, "-l", langue, "-ml", "1", "-sow", "-oj", "-of", path.join(dir, "t"), "-np"], { ms: 8 * 60_000, env: envSobre() });
  if (r.code !== 0) return [];
  const j = JSON.parse(await fs.readFile(path.join(dir, "t.json"), "utf8")) as { transcription?: { text: string; offsets: { from: number; to: number } }[] };
  return (j.transcription ?? []).flatMap((x) => { const m = x.text.trim(); return m && !/^[[(♪]/.test(m) ? [{ m, a: x.offsets.from / 1000, b: x.offsets.to / 1000 }] : []; });
}));
/** Les mots du scénario, posés sur ce qu'on entend. `fidele` : la part des mots écrits qu'on retrouve. */
export function poserMots(repliques: Replique[], entendus: Entendu[]): { mots: MotEntendu[] | null; fidele: number } {
  const dits = repliques.map((r) => r.texte), cales = caler(dits, entendus);
  // Whisper écrit « 52 » pour « fifty-two » : les nombres ne comptent ni pour ni contre.
  const nombre = /^(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[a-z]*|hundred|thousand|un|deux|trois|quatre|cinq|sept|huit|neuf|dix|onze|douze|quinze|vingt|trente|quarante|cinquante[a-z]*|soixante[a-z]*|cent|mille)$/;
  const ecrits = dits.join(" ").split(/\s+/).map(cle).filter((x) => x && !nombre.test(x)), sac = entendus.map((x) => cle(x.m)).filter((x) => x && !nombre.test(x));
  let n = 0; const reste = [...sac];
  for (const m of ecrits) { const i = reste.findIndex((x) => x === m || (m.length > 3 && x.length > 3 && (x.startsWith(m) || m.startsWith(x)))); if (i >= 0) { n++; reste.splice(i, 1); } }
  return { mots: cales?.map((c) => ({ m: c.m, t: c.t, fin: c.fin })) ?? null, fidele: ecrits.length ? n / ecrits.length : 1 };
}
export async function sonde(video: Buffer): Promise<{ duree: number; largeur: number; hauteur: number; son: boolean }> {
  return dansUnDossier(async (dir) => {
    const f = path.join(dir, "v.mp4"); await fs.writeFile(f, video);
    const r = await lancer(programme("ffprobe")!, ["-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height", "-of", "json", f], { ms: 30_000 });
    const j = JSON.parse(r.sortie || "{}") as { format?: { duration?: string }; streams?: { codec_type: string; width?: number; height?: number }[] };
    const v = j.streams?.find((s) => s.codec_type === "video");
    return { duree: Number(j.format?.duration ?? 0), largeur: v?.width ?? 0, hauteur: v?.height ?? 0, son: Boolean(j.streams?.some((s) => s.codec_type === "audio")) };
  });
}
/** `n` vues réparties sur le plan, en une planche de trois colonnes. */
export const planche = (video: Buffer, duree: number, n = 6, largeur = 420): Promise<Buffer> => dansUnDossier(async (dir) => {
  const f = path.join(dir, "v.mp4"), s = path.join(dir, "p.jpg");
  await fs.writeFile(f, video);
  const r = await lancer(programme("ffmpeg")!, ["-y", "-loglevel", "error", "-i", f, "-vf", `fps=${(n / Math.max(0.5, duree)).toFixed(4)}:start_time=0,scale=${largeur}:-2,tile=3x${Math.ceil(n / 3)}:padding=6`, "-frames:v", "1", "-q:v", "4", s], { ms: 60_000 });
  if (r.code !== 0) throw new Error(`Vues illisibles : ${r.erreur.slice(-160)}`);
  return fs.readFile(s);
});
export const vueA = (video: Buffer, t: number, largeur = 720): Promise<Buffer> => dansUnDossier(async (dir) => {
  const f = path.join(dir, "v.mp4"), s = path.join(dir, "p.jpg");
  await fs.writeFile(f, video);
  await lancer(programme("ffmpeg")!, ["-y", "-loglevel", "error", "-ss", t.toFixed(2), "-i", f, "-frames:v", "1", "-vf", `scale=${largeur}:-2`, "-q:v", "3", s], { ms: 60_000 });
  return fs.readFile(s);
});
