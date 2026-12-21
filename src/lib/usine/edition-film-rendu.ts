import { OsErreur } from "@/lib/os/http";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { envSobre, lancer, programme } from "./commandes";
import type { OperationFilm, SelectionFilm } from "./edition-film";

type Incrustation = Extract<OperationFilm, { type: "legende" | "style" }>;
type Partie = { source?: Buffer; effets: Incrustation[] };
type Rendu = Partie & { transitions?: (Partie & { images:number })[] };
const nombre = (x: number) => String(+x.toFixed(7));
const FILTRES = { gris: "hue=s=0", chaud: "colorbalance=rs=.08:bs=-.08", clair: "eq=brightness=.08", sombre: "eq=brightness=-.08" };

/** Les chaînes passées à ffmpeg sont construites ici. Jamais de texte ni de filtre libre dans les arguments. */
async function legende(op: Extract<OperationFilm, { type: "legende" }>, l: number, h: number) {
  const mots = op.texte.split(/\s+/), lignes: string[] = [];
  for (const mot of mots) {
    if (!lignes.length || lignes.at(-1)!.length + mot.length > 23) lignes.push(mot);
    else lignes[lignes.length - 1] += " " + mot;
  }
  const taille = Math.round(Math.min(l * .062, l * .81 / Math.max(...lignes.map(x => x.length)) / .68, h * .22 / lignes.length));
  const haut = 1.3 * taille * lignes.length + taille, y = op.position === "haut" ? .13 * h : op.position === "centre" ? (h-haut)/2 : .82 * h - haut;
  const escape = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const svg = `<svg width="${l}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect x="${.075*l}" y="${y}" width="${.85*l}" height="${haut}" rx="${.32*taille}" fill="#101117" opacity=".82"/>
    <g font-family="sans-serif" font-weight="bold" font-size="${taille}" text-anchor="middle" fill="${op.couleur}">
    ${lignes.map((t,i) => `<text x="${l/2}" y="${y + (i+1)*1.3*taille}">${escape(t)}</text>`).join("")}</g></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function sonder(cwd: string, fichier: string, cles = false) {
  const lire = async (...options: string[]) => {
    const p = await lancer(programme("ffprobe") ?? "ffprobe", ["-v", "error", "-protocol_whitelist", "file", "-f", "mov",
      ...options, fichier], { cwd, ms: 60_000, env: envSobre() });
    if (p.code) throw new OsErreur(422, "Film illisible. Vérifie le fichier vidéo.");
    return p.sortie;
  };
  const meta = JSON.parse(await lire("-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,time_base,nb_frames", "-of", "json"));
  const v = meta.streams.find((s: {codec_type:string}) => s.codec_type === "video");
  const [num, den] = String(v?.r_frame_rate).split("/").map(Number);
  const fps = num / den, images = Number(v?.nb_frames);
  if (!v || !Number.isInteger(images) || !(fps >= 10 && fps <= 60) || images > 72_000 || v.width * v.height > 8_400_000)
    throw new OsErreur(422, "La durée ou le format de ce film ne permet pas de le monter ici.");
  // La lecture des pistes conserve la présence du son. Pour les repères, demander uniquement
  // les temps vidéo : les trames audio d'une longue VSL dépasseraient la limite de sortie.
  const reperes: number[] = [];
  if (cles) {
    const temps = await lire("-select_streams", "v:0", "-skip_frame", "nokey", "-show_entries",
      "frame=best_effort_timestamp_time:frame_side_data=", "-of", "default=nw=1:nk=1");
    for (const t of temps.split("\n")) {
      if (t.trim() && Number.isFinite(+t)) reperes.push(Math.round(+t * fps));
    }
    if (!reperes.length) throw new OsErreur(422, "Le film ne contient aucun repère de montage lisible.");
  }
  return { fps, images, reperes, son: meta.streams.some((s: {codec_type:string}) => s.codec_type === "audio"),
    codec: v.codec_name, base: v.time_base.split("/")[1], l: v.width, h: v.height };
}

function pisteSon(op: OperationFilm, debut: number, fin: number, duree: number, nouvelle: number) {
  if (op.type === "volume") return ["-map", "1:a:0", "-af", `volume=${op.volume}:enable='between(t,${nombre(debut)},${nombre(fin)})'`];
  if (!["couper", "vitesse", "dupliquer"].includes(op.type)) return ["-map", "1:a:0", "-c:a", "copy"];
  const pistes: string[] = [];
  const ajouter = (a: number, b: number, filtre = "") => {
    if (b - a > .001) pistes.push(`[1:a:0]atrim=${nombre(a)}:${nombre(b)},asetpts=PTS-STARTPTS${filtre}[a${pistes.length}]`);
  };
  ajouter(0, debut);
  if (op.type === "dupliquer") ajouter(debut, fin);
  if (op.type !== "couper") ajouter(debut, fin, op.type === "vitesse" ? `,atempo=${op.vitesse},apad,atrim=duration=${nombre(nouvelle)}` : "");
  ajouter(fin, duree);
  return ["-filter_complex", `${pistes.join(";")};${pistes.map((_, i) => `[a${i}]`).join("")}concat=n=${pistes.length}:a=1:v=0[son]`, "-map", "[son]"];
}

/** Un GOP est un groupe d'images dont la première est autonome. Seuls les groupes à cheval sur
 * la zone modifiée passent à l'encodeur. Les autres paquets vidéo et le son inchangé sont copiés.
 * Les temps de début/fin sont arrondis une seule fois à la cadence réelle du fichier. */
export async function monterExtrait(mp4: Buffer, cible: SelectionFilm, op: OperationFilm, rendre: (debut:number, fin:number, fps:number) => Promise<Rendu>) {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "usine-extrait-"));
  const ff = async (...args: string[]) => {
    const r = await lancer(programme("ffmpeg") ?? "ffmpeg", ["-v", "error", "-nostdin", "-y", ...args], { cwd, ms: 180_000, env: envSobre() });
    if (r.code) throw new OsErreur(422, "Le montage de l’extrait a échoué. Le film précédent reste disponible.");
  };
  const fichier = (nom: string) => path.join(cwd, nom);
  try {
    await writeFile(fichier("film.mp4"), mp4);
    const { fps, images, reperes, son, codec, base, l, h } = await sonder(cwd, "film.mp4", op.type !== "volume");
    const a = Math.round(cible.debut * fps), b = Math.min(images, Math.round(cible.fin * fps));
    if (a < 0 || b <= a || a >= images) throw new OsErreur(422, "Choisis un extrait dans le film.");
    const longueur = b - a;
    const nouvelle = op.type === "couper" ? 0 : op.type === "dupliquer" ? 2 * longueur : op.type === "vitesse" ? Math.round(longueur / op.vitesse) : longueur;
    if (images - longueur + nouvelle < 2 || (op.type === "vitesse" && (nouvelle < 2 || nouvelle === longueur)))
      throw new OsErreur(422, "Choisis un extrait plus long ou une autre vitesse.");
    const liste: string[] = [];
    let nombreRendu = 0;
    const ajouter = (nom: string, n: number) => liste.push(`file '${nom}'\nduration ${nombre(n / fps)}\n`);
    if (op.type === "volume") {
      if (!son) throw new OsErreur(422, "Ce film est muet.");
    } else {
      if (codec !== "h264") throw new OsErreur(422, "La retouche d’image demande une vidéo H.264.");
      const { source, effets, transitions = [] } = await rendre(a / fps, b / fps, fps);
      // L'élément du plan sortant peut rester visible après b. Ces images du plan
      // entrant ont leur propre source et leurs propres effets. La coupe reste en b.
      const finRendu = b + transitions.reduce((s,t) => s + t.images, 0);
      const gauche = reperes.filter(t => t <= a).at(-1) ?? 0;
      const droite = reperes.find(t => t >= finRendu) ?? images;
      const coupes = [gauche, droite].filter(t => t > 0 && t < images);
      if (coupes.length) await ff("-i", "film.mp4", "-map", "0:v:0", "-c", "copy", "-f", "segment", "-segment_times",
        coupes.map(t => nombre(t / fps)).join(","), "-segment_time_delta", nombre(.45 / fps), "-reset_timestamps", "1", "-segment_format", "mp4", "bloc%d.mp4");
      if (gauche) ajouter("bloc0.mp4", gauche);
      const bloc = !coupes.length ? "film.mp4" : gauche ? "bloc1.mp4" : "bloc0.mp4";
      if (op.type === "dupliquer" && gauche === a && droite === b) {
        ajouter(bloc, longueur);
        ajouter(bloc, longueur);
      } else if (nouvelle || gauche !== a || droite !== b) {
        const entrees = [bloc], g: string[] = [], parties: string[] = [];
        const coupe = (x: number, y: number) => `[0:v]trim=start_frame=${x-gauche}:end_frame=${y-gauche},setpts=PTS-STARTPTS`;
        const poser = (expression: string) => {
          const label = `[p${parties.length}]`;
          g.push(`${expression},setsar=1,format=yuv420p${label}`); parties.push(label);
        };
        if (a > gauche) poser(coupe(gauche, a));
        const inserer = async ({source, effets}: Partie, taille: number) => {
          let milieu = coupe(a, b);
          if (source) {
            const n = entrees.length, nom = `source${n}.mp4`;
            await writeFile(fichier(nom), source); entrees.push(nom);
            milieu = `[${n}:v]scale=${l}:${h},fps=${nombre(fps)},tpad=stop_mode=clone:stop=2,trim=end_frame=${taille},setpts=PTS-STARTPTS`;
          }
          if (op.type === "vitesse") milieu += `,setpts=PTS*${nouvelle}/${longueur},fps=${nombre(fps)},tpad=stop_mode=clone:stop=3,trim=end_frame=${nouvelle}`;
          for (const effet of effets) {
            if (effet.type === "style") { milieu += `,${FILTRES[effet.style]}`; continue; }
            const n = entrees.length, nom = `texte${n}.png`;
            await writeFile(fichier(nom), await legende(effet, l, h)); entrees.push(nom);
            g.push(`${milieu}[v${n}]`); milieu = `[v${n}][${n}:v]overlay=0:0`;
          }
          poser(milieu);
        };
        if (nouvelle) {
          await inserer({source,effets},longueur);
          for (const t of transitions) await inserer(t,t.images);
          if (op.type === "dupliquer") poser(coupe(a, b));
        }
        if (finRendu < droite) poser(coupe(finRendu, droite));
        g.push(`${parties.join("")}concat=n=${parties.length}:a=0:v=1[video]`);
        nombreRendu = droite - gauche - longueur + nouvelle;
        await ff(...entrees.flatMap(f => ["-i", f]), "-filter_complex", g.join(";"), "-map", "[video]", "-an", "-r", nombre(fps),
          "-c:v", "libx264", "-g", String(Math.round(fps)), "-pix_fmt", "yuv420p", "-preset", "fast", "-crf", "16", "-video_track_timescale", base, "extrait.mp4");
        ajouter("extrait.mp4", nombreRendu);
      }
      if (droite < images) ajouter(`bloc${coupes.length}.mp4`, images - droite);
    }
    await writeFile(fichier("parties.txt"), liste.join(""));
    const piste = son ? pisteSon(op, a / fps, b / fps, images / fps, nouvelle / fps) : [];
    await ff(...(liste.length ? ["-f", "concat", "-safe", "1", "-i", "parties.txt"] : ["-i", "film.mp4"]),
      "-i", "film.mp4", "-map", "0:v:0", "-c:v", "copy", ...piste, ...(son && !piste.includes("copy") ? ["-c:a", "aac", "-b:a", "192k"] : []),
      "-map_metadata", "-1", "-movflags", "+faststart", "version.mp4");
    const sortie = await sonder(cwd, "version.mp4");
    if (sortie.images !== images - longueur + nouvelle || sortie.son !== son || Math.abs(sortie.fps - fps) > .05)
      throw new OsErreur(422, "Le montage a décalé le film. La version précédente est conservée.");
    return { octets: await readFile(fichier("version.mp4")), debut: a / fps, fin: b / fps, fps, nouvelle, imagesEncodees: nombreRendu };
  } finally { await rm(cwd, { force: true, recursive: true }); }
}
