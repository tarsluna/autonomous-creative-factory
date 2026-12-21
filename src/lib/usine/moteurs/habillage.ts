import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { lancer, programme } from "../commandes";
import { taille, type Format } from "../types";
import { IPS } from "./motion";
import { fondParole } from "./son-parole";

/**
 * Le montage d'une recette, en une passe de ffmpeg : le ou les films recadrés, les plans de b-roll posés sur leurs plages de temps,
 * l'habillage Motion par-dessus, la carte de fin, et le son (voix du film, voix off, musique) mis à niveau. Sans réseau. Niveaux : la parole vers -15 LUFS, la musique sous une voix vers
 * -27, une chanson seule vers -14 ; la musique s'éteint sur la carte.
 */
export type Montage = {
  format: Format;
  /** La durée gardée du film, en secondes, et celle de la carte. */
  duree: number; carte: number;
  /** Aucun film : un fond noir, que les plans de b-roll couvrent en entier. */
  films: Buffer[]; carton: Buffer | null;
  /** Les plans de b-roll : chacun recadré au format et posé de `debut` à `fin` (secondes du film), pris à `depart` dans son fichier. Le son du film continue dessous. */
  plans?: { octets: Buffer; debut: number; fin: number; depart?: number }[];
  /** L'habillage : un MOV avec couche alpha, de la durée du film. */
  habillage?: Buffer | null;
  /** Écran partagé (deux films) : l'instant où la moitié du bas prend tout l'écran. */
  bascule?: number | null;
  /** Le son du film : gardé en entier, en fond sous une voix, ou retiré. */
  son: "film" | "fond" | "aucun";
  voix?: Buffer | null; decalage?: number;
  musique?: Buffer | null; chanson?: Buffer | null;
  /** Identifiant de la prise parlée. Le fond original et ses accents restent sous la voix. */
  parole?: string;
  /** Conserver le montage avant incrustation pour retoucher ensuite un seul sous-titre. */
  sansHabillage?: (mp4: Buffer) => Promise<void>;
};

const ffprobe = () => programme("ffprobe") ?? "ffprobe";
/** La durée d'un film ou d'un son, sa taille, et s'il porte une piste audio. */
export async function mesurer(octets: Buffer, extension = "mp4"): Promise<{ duree: number; son: boolean; largeur: number; hauteur: number }> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-mesure-"));
  try {
    const f = path.join(dir, `m.${extension}`);
    await fs.writeFile(f, octets);
    const p = await lancer(ffprobe(), ["-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration", "-of", "json", f], { ms: 30_000 });
    const o = JSON.parse(p.sortie || "{}") as { streams?: { codec_type?: string; width?: number; height?: number }[]; format?: { duration?: string } };
    const v = o.streams?.find((s) => s.codec_type === "video");
    return { duree: Number(o.format?.duration) || 0, son: Boolean(o.streams?.some((s) => s.codec_type === "audio")), largeur: v?.width ?? 0, hauteur: v?.height ?? 0 };
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
/** Les premières secondes d'un son, en MP3, avec une fin en fondu : la chanson donnée en référence au film. */
export async function couperSon(octets: Buffer, duree: number, fondu = 0.4, extension = "mp3"): Promise<Buffer> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-son-"));
  try {
    const a = path.join(dir, `a.${extension}`), b = path.join(dir, "b.mp3");
    await fs.writeFile(a, octets);
    const r = await lancer(programme("ffmpeg")!, ["-y", "-loglevel", "error", "-i", a, "-t", String(duree), "-af", `afade=t=out:st=${Math.max(0, duree - fondu)}:d=${fondu}`, "-c:a", "libmp3lame", "-b:a", "160k", b], { ms: 60_000 });
    if (r.code !== 0) throw new Error(`Son illisible : ${r.erreur.slice(0, 160)}`);
    return await fs.readFile(b);
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/** Un morceau d'un son, de `debut` et pour `duree` secondes, avec deux fondus très courts : aucun clic à la coupe. */
export async function extraireSon(octets: Buffer, debut: number, duree: number): Promise<Buffer> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-son-"));
  try {
    // Taillé d'abord en WAV : l'encodeur MP3 refuse parfois une trame partielle laissée par une coupe.
    const a = path.join(dir, "a.mp3"), w = path.join(dir, "w.wav"), b = path.join(dir, "b.mp3"), ffmpeg = programme("ffmpeg")!;
    await fs.writeFile(a, octets);
    for (const args of [["-i", a, "-af", `atrim=start=${debut.toFixed(3)}:duration=${duree.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=${Math.max(0, duree - 0.05).toFixed(3)}:d=0.05`, "-c:a", "pcm_s16le", w], ["-i", w, "-c:a", "libmp3lame", "-b:a", "160k", b]]) {
      const r = await lancer(ffmpeg, ["-y", "-loglevel", "error", ...args], { ms: 60_000 });
      if (r.code !== 0) throw new Error(`Son illisible : ${r.erreur.slice(0, 160)}`);
    }
    return await fs.readFile(b);
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/** Les coupes franches d'un film, en secondes : le modèle ne coupe jamais exactement où la consigne le demande. */
export async function coupesDe(octets: Buffer): Promise<number[]> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-coupes-"));
  try {
    const f = path.join(dir, "f.mp4");
    await fs.writeFile(f, octets);
    const r = await lancer(programme("ffmpeg")!, ["-hide_banner", "-nostats", "-i", f, "-an", "-vf", "select='gt(scene,0.3)',showinfo", "-f", "null", "-"], { ms: 120_000 });
    return [...r.erreur.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1])).filter((x) => Number.isFinite(x) && x > 0.3);
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
/** Pose chaque coupe prévue sur la coupe vue la plus proche (à un cinquième du film près), sinon la garde. Rend le début, les coupes, la fin. */
export function accorder(prevues: number[], vues: number[], duree: number): number[] {
  const libres = [...vues].filter((v) => v < duree - 0.3);
  const coupes = prevues.map((p) => {
    const i = libres.reduce((meilleur, v, k) => (Math.abs(v - p) < Math.abs((libres[meilleur] ?? Infinity) - p) ? k : meilleur), -1);
    if (i < 0 || Math.abs(libres[i]! - p) > duree * 0.2) return p;
    return libres.splice(i, 1)[0]!;
  });
  return [0, ...coupes.sort((a, b) => a - b), duree];
}
const n3 = (x: number) => String(Math.round(x * 1000) / 1000);
/** Un plan de b-roll dans le graphe : son entrée ffmpeg, sa plage dans le film, l'instant où il commence dans son fichier. */
export type PlanGraphe = { entree: number; debut: number; fin: number; depart?: number };
/** Le graphe vidéo. Exporté pour les essais : il ne dépend que des tailles. */
export function grapheVideo(m: Pick<Montage, "format" | "duree" | "bascule">, sources: { largeur: number; hauteur: number }[], habillage: number | null, carton: number | null, plans: PlanGraphe[] = [], garderFond = false): string {
  const { l, h } = taille(m.format), D = n3(m.duree);
  const prendre = (i: number) => `[${i}:v]fps=${IPS},tpad=stop_mode=clone:stop_duration=2,trim=0:${D},setpts=PTS-STARTPTS`;
  const g: string[] = [];
  if (sources.length >= 2) {
    // Deux moitiés empilées : en haut le film « sans », désaturé ; en bas le film « avec », qui grandit jusqu'à couvrir l'écran à la bascule.
    const hh = h / 2, s = sources[1]!, k1 = Math.max(l / s.largeur, hh / s.hauteur), k2 = Math.max(l / s.largeur, h / s.hauteur);
    const T0 = n3(m.bascule ?? m.duree - 0.9), e = `(pow(clip((t-${T0})/0.8,0,1),2)*(3-2*clip((t-${T0})/0.8,0,1)))`;
    const zoom = `(${n3(k1)}+${n3(k2 - k1)}*${e})`;
    g.push(`${prendre(0)},scale=${l}:${hh}:force_original_aspect_ratio=increase:flags=lanczos,crop=${l}:${hh},hue=s=0.15,eq=brightness=-0.03,setsar=1[sans]`);
    g.push(`${prendre(1)},scale=w='2*trunc(${s.largeur}*${zoom}/2)':h='2*trunc(${s.hauteur}*${zoom}/2)':eval=frame:flags=bicubic,setsar=1[avec]`);
    g.push(`color=c=black:s=${l}x${h}:r=${IPS}:d=${D}[noir]`);
    g.push(`[noir][avec]overlay=x='(W-w)/2':y='${n3(h * 0.75)}-${n3(h * 0.25)}*${e}-h/2':eval=frame:shortest=1[a1]`);
    g.push(`[a1][sans]overlay=x=0:y='-${hh}*${e}':eval=frame:shortest=1,format=yuv420p[f]`);
  } else if (sources.length) {
    g.push(`${prendre(0)},scale=${l}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${l}:${h},setsar=1,format=yuv420p[f]`);
  } else {
    g.push(`color=c=black:s=${l}x${h}:r=${IPS}:d=${D},setsar=1,format=yuv420p[f]`);
  }
  // Le b-roll : chaque plan recadré au format, tenu sur sa dernière image s'il est trop court, décalé à son début, posé par-dessus le film.
  let base = "f";
  plans.filter((p) => p.fin - p.debut > 0.04).forEach((p, i) => {
    const L = n3(p.fin - p.debut);
    g.push(`[${p.entree}:v]setpts=PTS-STARTPTS,trim=start=${n3(p.depart ?? 0)}:duration=${L},setpts=PTS-STARTPTS,fps=${IPS},scale=${l}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${l}:${h},setsar=1,tpad=stop_mode=clone:stop_duration=${L},trim=duration=${L},format=yuv420p,setpts=PTS-STARTPTS+${n3(p.debut)}/TB[b${i}]`);
    g.push(`[${base}][b${i}]overlay=0:0:enable='between(t,${n3(p.debut)},${n3(p.fin - 0.001)})':eof_action=pass,format=yuv420p[f${i}]`);
    base = `f${i}`;
  });
  if (habillage !== null && garderFond) { g.push(`[${base}]split=2[sansHabillage][base]`); base = "base"; }
  if (habillage !== null) g.push(`[${base}][${habillage}:v]overlay=0:0:format=auto:eof_action=pass,format=yuv420p[fh]`);
  if (carton === null) g.push(`[${habillage !== null ? "fh" : base}]null[v]`);
  else g.push(`[${carton}:v]fps=${IPS},scale=${l}:${h},setsar=1,format=yuv420p[g]`, `[${habillage !== null ? "fh" : base}][g]concat=n=2:v=1:a=0[v]`);
  return g.join(";");
}
/** Le graphe du son : chaque piste mise à son niveau, puis le mélange, tenu jusqu'à la fin de la carte. `null` : un film muet. */
export function grapheSon(m: Pick<Montage, "duree" | "carte" | "son" | "decalage" | "parole">, pistes: { film: number | null; voix: number | null; musique: number | null; chanson: number | null }): string | null {
  const D = m.duree, TOT = n3(D + m.carte), g: string[] = [], noms: string[] = [];
  const net = "aresample=48000,aformat=channel_layouts=stereo";
  if (pistes.film !== null && m.son !== "aucun") {
    g.push(`[${pistes.film}:a]atrim=0:${n3(D)},asetpts=PTS-STARTPTS,afade=t=out:st=${n3(D - 0.2)}:d=0.2,${m.son === "fond" ? "loudnorm=I=-34:TP=-9:LRA=11" : "loudnorm=I=-15:TP=-1.5:LRA=11"},${net}[af]`); noms.push("[af]");
  }
  if (pistes.voix !== null) { const d = Math.round((m.decalage ?? 0) * 1000); g.push(`[${pistes.voix}:a]loudnorm=I=-15:TP=-1.5:LRA=11,${net},adelay=${d}|${d}[av]`); noms.push("[av]"); }
  if (pistes.musique !== null) {
    // Réserver la présence des consonnes. Sur les prises parlées, le thème remonte doucement à la carte.
    const place = m.parole ? `equalizer=f=2400:t=q:w=0.8:g=-4,volume='0.4+0.6*clip((t-${n3(D - 0.08)})/0.32,0,1)':eval=frame,` : "";
    g.push(`[${pistes.musique}:a]atrim=0:${TOT},asetpts=PTS-STARTPTS,loudnorm=I=-27:TP=-6:LRA=11,${net},${place}afade=t=in:d=0.4,afade=t=out:st=${n3(D + m.carte - 1.8)}:d=1.8[am]`); noms.push("[am]"); }
  if (pistes.chanson !== null) { g.push(`[${pistes.chanson}:a]atrim=0:${TOT},asetpts=PTS-STARTPTS,loudnorm=I=-14:TP=-1.5:LRA=11,${net},afade=t=out:st=${n3(D + 0.3)}:d=${n3(Math.max(0.5, m.carte - 0.8))}[ac]`); noms.push("[ac]"); }
  if (!noms.length) return null;
  g.push(`${noms.join("")}${noms.length > 1 ? `amix=inputs=${noms.length}:normalize=0:dropout_transition=0,alimiter=limit=0.83:level=0:latency=1,` : "anull,"}apad=whole_dur=${TOT},atrim=0:${TOT}[s]`);
  return g.join(";");
}

// Les instants sont des secondes dans le scénario. Au montage, arrondir les bornes, jamais la
// durée séparément : sinon on peut perdre une image entre deux plans ou juste avant la carte.
export function calerPlans(plans: PlanGraphe[], duree: number, plein: boolean): PlanGraphe[] {
  const cadre = (s: number) => Math.round(s * IPS) / IPS;
  const poses = plans.map((p) => ({ ...p, debut: cadre(p.debut), fin: cadre(p.fin) }));
  if (plein && (!poses.length || poses.some((p, i) => p.debut !== (poses[i - 1]?.fin ?? 0) || p.fin <= p.debut) ||
      poses[poses.length - 1]!.fin !== cadre(duree))) throw new Error("Un plan manque dans le montage 100 % b-roll.");
  return poses;
}

export async function assembler(m: Montage): Promise<Buffer> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-recette-"));
  try {
    const entrees: string[] = [];
    const poser = async (nom: string, octets: Buffer) => { const f = path.join(dir, nom); await fs.writeFile(f, octets); entrees.push(f); return entrees.length - 1; };
    const sources: { largeur: number; hauteur: number; son: boolean }[] = [];
    for (const [i, f] of m.films.entries()) { await poser(`film${i}.mp4`, f); sources.push(await mesurer(f)); }
    const plans: PlanGraphe[] = [];
    for (const [i, p] of (m.plans ?? []).entries()) plans.push({ entree: await poser(`broll${i}.mp4`, p.octets), debut: p.debut, fin: p.fin, depart: p.depart });
    const cales = calerPlans(plans, m.duree, !sources.length);
    const habillage = m.habillage ? await poser("habillage.mov", m.habillage) : null;
    const carton = m.carton ? await poser("carton.mp4", m.carton) : null;
    const voix = m.voix ? await poser("voix.mp3", m.voix) : null, chanson = m.chanson ? await poser("chanson.mp3", m.chanson) : null;
    const musique = m.musique ? await poser("musique.mp3", m.musique)
      : m.parole && !m.chanson ? await poser("fond.wav", fondParole(m.duree, m.carte, cales.map((p) => p.debut), m.parole)) : null;
    const son = grapheSon(m, { film: sources[0]?.son ? 0 : null, voix, musique, chanson });
    const sortie = path.join(dir, "sortie.mp4"), nu = path.join(dir, "sans-habillage.mp4");
    const garder = Boolean(m.sansHabillage && habillage !== null);
    const r = await lancer(programme("ffmpeg")!, ["-y", "-loglevel", "error", ...entrees.flatMap((f) => ["-i", f]), "-filter_complex", [grapheVideo(m, sources, habillage, carton, cales, garder), son].filter(Boolean).join(";"), "-map", "[v]",
      ...(son ? ["-map", "[s]", "-c:a", "aac", "-b:a", "160k", "-ar", "48000"] : []), "-t", n3(m.duree + m.carte), "-c:v", "libx264", "-r", String(IPS), "-g", String(IPS), "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", sortie,
      ...(garder ? ["-map", "[sansHabillage]", "-an", "-c:v", "libx264", "-preset", "fast", "-r", String(IPS), "-g", String(IPS), "-crf", "15", "-pix_fmt", "yuv420p", nu] : [])], { ms: 600_000 });
    if (r.code !== 0) throw new Error(`Montage impossible : ${r.erreur.slice(-300)}`);
    if (garder) await m.sansHabillage!(await fs.readFile(nu));
    return await fs.readFile(sortie);
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
