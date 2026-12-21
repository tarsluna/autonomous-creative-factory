import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { masquePublicitaire } from "@/lib/ads-prompt-context";
import { OsErreur } from "@/lib/os/http";
import { typeReel } from "@/lib/os/pieces-commun";
import { envSobre, lancer, programme } from "./commandes";

/** Les métadonnées et les éventuelles données après l'image ne doivent pas arriver au moteur. */
export async function jpegReference(image: Buffer): Promise<Buffer> {
  const refus = new OsErreur(400, "Cette image est illisible ou trop grande.");
  if (typeReel(image)?.genre !== "image") throw refus;
  const source = sharp(image, { limitInputPixels: 25_000_000, pages: 1 }).rotate().flatten({ background: "white" });
  for (const [largeur, qualite] of [[1600, 88], [1200, 78], [900, 68], [640, 65]]) {
    const jpeg = await source.clone().resize(largeur, largeur, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: qualite }).toBuffer().catch(() => null);
    if (!jpeg) throw refus;
    if (jpeg.length <= 600_000) return jpeg;
  }
  throw refus;
}

/** Lecture d'une image de référence (ou de six vues d'une vidéo) par le modèle de regard relié : aucun outil, aucun accès aux fichiers. */
export async function analyserVisuel(_acteur: string, image: Buffer, genre: "image" | "video" = "image") {
  const jpeg = await jpegReference(image);
  try {
    return masquePublicitaire(await (await import("@local/editeur")).voirReference(jpeg, genre === "video"));
  } catch (e) {
    if (e instanceof OsErreur) throw e;
  }
  throw new OsErreur(503, "Impossible d’analyser l’image pour l’instant. Réessaie dans quelques minutes.");
}

type Piste = { codec_type: string; width: number; height: number; duration?: string; avg_frame_rate?: string };
const invalide = () => new OsErreur(400, "Vidéo illisible. Choisis un MP4, MOV ou WebM de 5 minutes au plus.");

/** N'accepter que les deux conteneurs indiqués. Pas de playlist, d'URL ou de piste externe. */
export async function lireVideo(octets: Buffer, verifierSeulement = false, instant?: number) {
  const ffmpeg = programme("ffmpeg"), sonde = programme("ffprobe");
  if (!ffmpeg || !sonde) throw new OsErreur(503, "Ce serveur ne sait pas lire les vidéos.");
  const dossier = await mkdtemp(join(tmpdir(), "usine-reference-"));
  const webm = octets.subarray(0, 4).toString("hex") === "1a45dfa3";
  const entree = ["-v", "error", "-max_alloc", "67108864", "-protocol_whitelist", "file",
    ...(webm ? ["-f", "matroska"] : ["-f", "mov", "-enable_drefs", "0", "-use_absolute_path", "0"])];
  const options = { cwd: dossier, ms: 10_000, env: envSobre() };
  try {
    await writeFile(join(dossier, "source"), octets, { mode: 0o600 });
    const r = await lancer(sonde, [...entree, "-show_entries", "stream=codec_type,width,height,duration,avg_frame_rate:format=duration", "-of", "json", "-i", "source"], options);
    if (r.code) throw invalide();
    const meta = JSON.parse(r.sortie) as { streams: Piste[]; format: { duration: string } };
    const duree = Number(meta.format.duration);
    const video = meta.streams.find(s => s.codec_type === "video");
    if (!video || !(duree > 0 && (instant !== undefined || duree <= 300)) || !(video.width * video.height <= 16_777_216)) throw invalide();
    if (verifierSeulement) return;
    // Un aperçu par sixième du film. Pour chaque portion, choisir la vue la plus représentative parmi quatre.
    const traitement = instant !== undefined ? ["-q:v", "2"] : ["-vf",
      "fps=24/" + duree + ",scale=480:480:force_original_aspect_ratio=decrease,pad=480:480:(ow-iw)/2:(oh-ih)/2,thumbnail=4,tile=3x2"];
    const planche = ["-map", "0:v:0", "-an", "-sn", "-dn", "-frames:v", "1", ...traitement, "planche.jpg"];
    // La piste son peut dépasser la vidéo. Garder la dernière image affichée, même à moins de 100 ms de la fin.
    const [num, den] = (video.avg_frame_rate ?? "").split("/").map(Number);
    const cadence = num / den, pas = Number.isFinite(cadence) && cadence > 0 ? 1 / cadence : 1 / 25;
    const derniere = Math.max(0, (Number(video.duration) || duree) - pas);
    // FFmpeg choisit la première image à partir de -ss. Viser le début de l’image affichée.
    const position = instant === undefined ? [] : ["-ss", String(Math.min(Math.floor(instant / pas + 1e-7) * pas, derniere))];
    const audio = instant === undefined && meta.streams.some(s => s.codec_type === "audio");
    const voix = ["-map", "0:a:0", "-map_metadata", "-1", "-vn", "-sn", "-dn", "-t", "180", "-ar", "16000", "-ac", "1", "voix.wav"];
    const rendu = await lancer(ffmpeg, ["-nostdin", ...entree, "-threads", "2", "-max_pixels", "16777216", ...position, "-i", "source",
      ...planche, ...(audio ? voix : [])], { ...options, ms: 60_000 });
    if (rendu.code) throw invalide();
    return {
      duree, planche: await readFile(join(dossier, "planche.jpg")),
      voix: audio ? await readFile(join(dossier, "voix.wav")) : null,
    };
  } catch { throw invalide(); }
  finally { await rm(dossier, { recursive: true, force: true }); }
}

/** Lire le photogramme sélectionné, même à la fin d'une longue VSL. */
export async function instantVideo(video: Buffer, secondes: number): Promise<Buffer> {
  if (!Number.isFinite(secondes) || secondes < 0) throw invalide();
  const extrait = await lireVideo(video, false, secondes);
  if (!extrait) throw invalide();
  return extrait.planche;
}

/** Sortie WAV mono 16 kHz, 16 bits. Une piste muette ne justifie aucun appel au service de dictée. */
function sonAudible(wav: Buffer) {
  const offset = wav.indexOf("data", 12);
  if (offset < 0) return false;
  let nonNuls = 0;
  for (let i = offset + 8; i + 1 < wav.length; i += 2)
    if (Math.abs(wav.readInt16LE(i)) > 32 && ++nonNuls >= 1600) return true;
  return false;
}

export async function analyserVideo(octets: Buffer, voir: (image: Buffer) => Promise<string>, ecouter: (wav: Buffer) => Promise<string>) {
  const film = await lireVideo(octets);
  if (!film) throw invalide();
  const visuel = await voir(film.planche);
  let son = "Vidéo muette.";
  if (film.voix && sonAudible(film.voix)) {
    const texte = await ecouter(film.voix).catch(() => "");
    son = texte ? "Parole" + (film.duree > 180 ? " (3 premières minutes)" : "") + " : " + texte : "Transcription indisponible.";
  }
  return "Vidéo de " + film.duree.toFixed(1) + " s. " + visuel + "\n" + son;
}
