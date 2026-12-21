import { identiteDe, pageCarte } from "../carte-marque";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { sql } from "@/lib/db/pg";
import { putObject } from "@/lib/storage";
import { lancer, programme } from "../commandes";
import { photographier } from "../moteurs/motion";
import { taille } from "../types";
import { vueA } from "./ecoute";
import { cleDe, prendre, ranger } from "./fichiers";
import { lierCreation, type Ligne } from "./magasin";
import { grouperMots, dureeScene, visibles, type Drama, type MotEntendu, type Rendu, type Scene } from "./types";

/**
 * Le montage, sur place, sans crédit. Chaque plan est taillé, remis au même cadre, au même niveau et au même grain ; puis le film est
 * assemblé d'une passe avec ses sous-titres (libass), sa musique qui s'efface sous les voix et sa carte de fin. Le film fini est mesuré
 * avant d'être rangé dans la galerie.
 */
const IPS = 30, CARTE = 2.4;
const n3 = (x: number) => Number(x.toFixed(3)).toString();
const ffmpeg = async (args: string[], ms = 10 * 60_000) => {
  const r = await lancer(programme("ffmpeg")!, ["-y", "-hide_banner", "-loglevel", "error", ...args], { ms });
  if (r.code !== 0) throw new Error(`Montage : ${r.erreur.slice(-260)}`);
  return r;
};

// ───────── Les sous-titres ─────────
const t2 = (s: number) => { const c = Math.max(0, Math.round(s * 100)); return `${Math.floor(c / 360000)}:${String(Math.floor(c / 6000) % 60).padStart(2, "0")}:${String(Math.floor(c / 100) % 60).padStart(2, "0")}.${String(c % 100).padStart(2, "0")}`; };
const net = (s: string) => s.replace(/[{}\\]/g, "").replace(/\n/g, " ");
export function sousTitres(d: Drama, l: number, h: number, fin: number): string {
  const k = h / 1920, lignes: string[] = [];
  // Mesuré sur 35 gagnantes : sous-titres petits, centrés vers 65 % de la hauteur, 2 à 7 mots par écran.
  const y = Math.round(h * (h > l * 1.6 ? 0.655 : 0.78)), milieu = Math.round(l / 2);
  let t0 = 0;
  for (const s of visibles(d)) {
    const a = s.coupe.debut, D = dureeScene(s), mots = (s.mots ?? []).filter((m) => m.fin > a && m.t < a + D).map((m) => ({ m: m.m, t: Math.max(0, m.t - a) + t0, fin: Math.min(D, m.fin - a) + t0 }));
    if (d.reglages.sousTitres !== "aucun") {
      const groupes = grouperMots(mots, d.reglages.sousTitres === "mots" ? 4 : 7, d.reglages.sousTitres === "mots" ? 20 : 34);
      groupes.forEach((g, i) => {
        const suivant = groupes[i + 1]?.[0]?.t ?? Infinity, bout = Math.min(g.at(-1)!.fin + 0.28, suivant, t0 + D);
        if (d.reglages.sousTitres === "sobre") { lignes.push(`Dialogue: 1,${t2(g[0]!.t)},${t2(bout)},Sobre,,0,0,0,,{\\pos(${milieu},${y})}${net(g.map((x) => x.m).join(" "))}`); return; }
        g.forEach((x, j) => {
          const debut = x.t, stop = g[j + 1]?.t ?? bout;
          lignes.push(`Dialogue: 1,${t2(debut)},${t2(Math.max(stop, debut + 0.04))},Mots,,0,0,0,,{\\pos(${milieu},${y})}${g.map((z, q) => (q === j ? `{\\c&H33E3FF&}${net(z.m)}{\\c&HFFFFFF&}` : net(z.m))).join(" ")}`);
        });
      });
    }
    if (s.ecran.trim()) lignes.push(`Dialogue: 2,${t2(t0 + 0.05)},${t2(t0 + Math.min(D, 4.5))},Ecran,,0,0,0,,{\\pos(${milieu},${Math.round(h * 0.17)})\\fad(80,120)}${net(s.ecran)}`);
    t0 += D;
  }
  if (d.reglages.mention) lignes.push(`Dialogue: 2,${t2(0)},${t2(Math.min(fin, 5))},Mention,,0,0,0,,{\\pos(${milieu},${Math.round(h * 0.955)})\\fad(0,300)}${d.reglages.langue === "en" ? "Dramatization made with AI. Fictional characters." : "Fiction créée avec l’IA. Personnages imaginaires."}`);
  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${l}
PlayResY: ${h}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Mots,Inter Tight SemiBold,${Math.round(64 * k)},&H00FFFFFF,&H00FFFFFF,&H00101010,&H64000000,-1,0,0,0,100,100,-0.5,0,1,${n3(4.4 * k)},${n3(1.5 * k)},5,${Math.round(l * 0.08)},${Math.round(l * 0.08)},0,1
Style: Sobre,Inter Tight SemiBold,${Math.round(62 * k)},&H00FFFFFF,&H00FFFFFF,&H00101010,&H64000000,0,0,0,0,100,100,0,0,1,${n3(4.4 * k)},${n3(1.5 * k)},5,${Math.round(l * 0.1)},${Math.round(l * 0.1)},0,1
Style: Mention,Inter Tight SemiBold,${Math.round(29 * k)},&H30FFFFFF,&H00FFFFFF,&H80000000,&H64000000,0,0,0,0,100,100,0,0,1,${n3(2 * k)},0,5,40,40,0,1
Style: Ecran,Inter Tight SemiBold,${Math.round(60 * k)},&H00111111,&H00FFFFFF,&H00FFFFFF,&H00FFFFFF,-1,0,0,0,100,100,-0.5,0,3,${n3(16 * k)},0,5,${Math.round(l * 0.08)},${Math.round(l * 0.08)},0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${lignes.filter((x) => x).join("\n")}
Comment: 0,${t2(0)},${t2(fin)},Sobre,,0,0,0,,fin
`;
}

// ───────── La carte de fin ─────────
export async function carteDeFin(d: Drama, ref: string, l: number, h: number): Promise<Buffer> {
  const m = await identiteDe(ref) ?? { nom: d.carte.titre, fond: "#0b0b0d", encre: "#f5f5f7", accent: "#2f6bff", logo: null, produit: null, mention: "" };
  return photographier(await pageCarte(d.carte, m, l, h, true), l, h);
}

// ───────── Le film ─────────
/** Un plan au gabarit : même cadre, même cadence, même niveau de voix, bords du son adoucis. */
async function segment(dir: string, id: string, s: Scene, i: number, l: number, h: number): Promise<string> {
  const src = path.join(dir, `src-${i}.mp4`), sortie = path.join(dir, `seg-${i}.mkv`), D = dureeScene(s);
  // Le plan agrandi, s'il vient bien de cette prise.
  await fs.writeFile(src, await prendre(id, s.hd?.statut === "pret" && s.hd.consigne === s.plan.fichier ? s.hd.fichier! : s.plan.fichier!));
  const son = (await lancer(programme("ffprobe")!, ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", src], { ms: 20_000 })).sortie.trim() !== "";
  const voix = s.voix?.statut === "pret" && s.voix.fichier ? path.join(dir, `voix-${i}.mp3`) : null;
  if (voix) await fs.writeFile(voix, await prendre(id, s.voix.fichier!));
  const a = voix ? `[1:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-2:LRA=7,apad=whole_dur=${n3(D)},atrim=0:${n3(D)}[vo];${son ? `[0:a]atrim=${n3(s.coupe.debut)}:${n3(s.coupe.debut + D)},asetpts=PTS-STARTPTS,loudnorm=I=-32:TP=-9:LRA=9,aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${n3(D)},atrim=0:${n3(D)}` : `anullsrc=r=48000:cl=stereo:d=${n3(D)}`}[amb];[vo][amb]amix=inputs=2:normalize=0:dropout_transition=0[a]` : son && s.volume > 0 ? `[0:a]atrim=${n3(s.coupe.debut)}:${n3(s.coupe.debut + D)},asetpts=PTS-STARTPTS,highpass=f=70,${s.repliques.length ? "loudnorm=I=-16:TP=-2:LRA=9" : "loudnorm=I=-26:TP=-6:LRA=9"},volume=${n3(s.volume)},aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.03,afade=t=out:st=${n3(Math.max(0, D - 0.06))}:d=0.06,apad=whole_dur=${n3(D)},atrim=0:${n3(D)}[a]` : `anullsrc=r=48000:cl=stereo:d=${n3(D)}[a]`;
  await ffmpeg(["-i", src, ...(voix ? ["-i", voix] : []), "-filter_complex", `[0:v]trim=${n3(s.coupe.debut)}:${n3(s.coupe.debut + D)},setpts=PTS-STARTPTS,fps=${IPS},scale=${l}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${l}:${h},setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=0.2,trim=duration=${n3(D)}[v];${a}`,
    "-map", "[v]", "-map", "[a]", "-t", n3(D), "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-c:a", "pcm_s16le", sortie]);
  return sortie;
}
export async function monterFilm(ligne: Ligne): Promise<{ fichier: string; affiche: string; duree: number; creation: string; controles: Rendu["controles"] }> {
  const d = ligne.doc, id = ligne.id, scenes = visibles(d);
  if (!scenes.length || scenes.some((s) => !s.plan.fichier)) throw new Error("Il manque un plan.");
  const { l, h } = taille(d.reglages.format), dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-montage-"));
  try {
    const segs: string[] = [];
    for (const [i, s] of scenes.entries()) segs.push(await segment(dir, id, s, i, l, h));
    const film = scenes.reduce((n, s) => n + dureeScene(s), 0), total = film + CARTE;
    await fs.writeFile(path.join(dir, "carte.png"), await carteDeFin(d, ligne.contexte_ref, l, h));
    await fs.writeFile(path.join(dir, "st.ass"), sousTitres(d, l, h, film));
    await fs.mkdir(path.join(dir, "polices")); for (const f of await fs.readdir("content/usine/polices")) await fs.copyFile(path.join("content/usine/polices", f), path.join(dir, "polices", f));
    const musique = d.reglages.musique && d.musique.fichier ? path.join(dir, "musique.mp3") : null;
    if (musique) await fs.writeFile(musique, await prendre(id, d.musique.fichier!));
    const n = segs.length, g: string[] = [];
    g.push(`${segs.map((_, i) => `[${i}:v][${i}:a]`).join("")}concat=n=${n}:v=1:a=1[fv][fa]`);
    // Un grain léger et une couleur un peu moins vive : des plans faits séparément se tiennent, et la peau redevient une peau.
    g.push(`[fv]eq=contrast=1.02:saturation=0.94,noise=alls=4:allf=t,ass=${path.join(dir, "st.ass").replace(/([:\\'])/g, "\\$1")}:fontsdir=${path.join(dir, "polices").replace(/([:\\'])/g, "\\$1")},format=yuv420p[film]`);
    g.push(`[${n}:v]scale=${l * 2}:${h * 2},zoompan=z='1+0.018*on/${Math.round(CARTE * IPS)}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${Math.round(CARTE * IPS)}:s=${l}x${h}:fps=${IPS},trim=duration=${CARTE},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[carte]`);
    g.push(`[film][carte]concat=n=2:v=1:a=0[v]`);
    if (musique) {
      g.push(`[fa]apad=whole_dur=${n3(total)},asplit=2[voix][cle]`);
      g.push(`[${n + 1}:a]aloop=loop=-1:size=2e9,atrim=0:${n3(total)},asetpts=PTS-STARTPTS,loudnorm=I=-25:TP=-6:LRA=9,volume=${n3(d.musique.volume)},aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.6,afade=t=out:st=${n3(total - 1.4)}:d=1.4[m0]`);
      g.push(`[m0][cle]sidechaincompress=threshold=0.03:ratio=6:attack=25:release=420[m1]`, `[voix][m1]amix=inputs=2:normalize=0:dropout_transition=0,alimiter=limit=0.84:level=0[mix]`);
    } else g.push(`[fa]apad=whole_dur=${n3(total)},alimiter=limit=0.84:level=0[mix]`);
    g.push(`[mix]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]`);
    const sortie = path.join(dir, "film.mp4");
    await ffmpeg([...segs.flatMap((s) => ["-i", s]), "-loop", "1", "-t", "1", "-i", path.join(dir, "carte.png"), ...(musique ? ["-i", musique] : []), "-filter_complex", g.join(";"), "-map", "[v]", "-map", "[a]", "-t", n3(total), "-r", String(IPS),
      "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", sortie], 30 * 60_000);
    const octets = await fs.readFile(sortie), controles = await controlerFilm(sortie, total, d, scenes);
    const accroche = scenes[0]!, affiche = await vueA(octets, Math.min(1.2, dureeScene(accroche) / 2), 1080);
    const fichier = await ranger(id, "film", "mp4", octets), vignette = await ranger(id, "affiche", "jpg", affiche);
    return { fichier, affiche: vignette, duree: Number(total.toFixed(1)), controles, creation: await versGalerie(ligne, octets, affiche, total, l, h) };
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/** Les mesures du film fini : rien de ce qui se voit ou s'entend mal ne part sans être signalé. */
async function controlerFilm(f: string, attendu: number, d: Drama, scenes: Scene[]): Promise<Rendu["controles"]> {
  const r = await lancer(programme("ffmpeg")!, ["-hide_banner", "-i", f, "-vf", "blackdetect=d=0.25:pix_th=0.06", "-af", "ebur128=framelog=quiet,silencedetect=n=-50dB:d=2.2", "-f", "null", "-"], { ms: 5 * 60_000 });
  const t = r.erreur, duree = /Duration: (\d+):(\d+):([\d.]+)/.exec(t), s = duree ? Number(duree[1]) * 3600 + Number(duree[2]) * 60 + Number(duree[3]) : 0;
  const lufs = Number([...t.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)?.[1] ?? NaN);
  const sansTexte = scenes.filter((x) => x.repliques.length && !x.mots).length, douteux = scenes.filter((x) => x.plan.avis && !x.plan.avis.garder).length;
  return [
    { regle: "La durée est celle du montage", ok: Math.abs(s - attendu) < 0.4, detail: `${s.toFixed(1)} s` },
    { regle: "Le son est au niveau des réseaux (-14 LUFS)", ok: Number.isFinite(lufs) && lufs > -17 && lufs < -12, detail: `${lufs} LUFS` },
    { regle: "Aucune image noire", ok: !/black_start/.test(t) },
    { regle: "Aucun blanc de plus de deux secondes", ok: !/silence_start/.test(t) },
    { regle: "Chaque réplique a ses sous-titres", ok: sansTexte === 0 || d.reglages.sousTitres === "aucun", detail: sansTexte ? `${sansTexte} scène(s) sans` : undefined },
    { regle: "Aucun plan signalé par le contrôleur", ok: douteux === 0, detail: douteux ? `${douteux} plan(s) à revoir` : undefined },
  ];
}

/** Le film prend sa place dans la galerie, avec les autres créations. Un nouveau montage remplace le précédent du même drama. */
async function versGalerie(l: Ligne, film: Buffer, affiche: Buffer, duree: number, largeur: number, hauteur: number): Promise<string> {
  const id = l.creation_id ?? randomUUID(), d = l.doc, nom = `film-${Date.now().toString(36)}`;
  const f = await putObject(`equipe/usine/${id}/${nom}.mp4`, film, "video/mp4");
  const v = await putObject(`equipe/usine/${id}/${nom}.webp`, await sharp(affiche).resize({ width: 720 }).webp({ quality: 84 }).toBuffer(), "image/webp");
  const concept = { titre: d.titre, textes: { logline: d.logline, repliques: d.scenes.flatMap((s) => s.repliques.map((r) => r.texte)) }, scenes: {}, accent: "#111111", annonce: d.annonce };
  await sql(`INSERT INTO usine_creations(id,rang,media,template,contexte_genre,contexte_ref,contexte_nom,client_id,titre,concept,prompt,format,moteur,modele,statut,origine,fichier_cle,vignette_cle,mime,octets,largeur,hauteur,duree,cout,cree_par,fini_le)
    VALUES($1,0,'video','drama',$2,$3,$4,$5,$6,$7,$8,$9,'kie',$10,'prete','usine',$11,$12,'video/mp4',$13,$14,$15,$16,$17,(SELECT id FROM profiles WHERE role='admin' LIMIT 1),now())
    ON CONFLICT (id) DO UPDATE SET titre=excluded.titre, concept=excluded.concept, fichier_cle=excluded.fichier_cle, vignette_cle=excluded.vignette_cle, octets=excluded.octets, duree=excluded.duree, cout=excluded.cout, archive_le=NULL, maj_le=now(), fini_le=now()`,
    [id, l.contexte_genre, l.contexte_ref, l.contexte_nom, l.contexte_genre === "client" ? l.contexte_ref : null, d.titre, JSON.stringify(concept), d.logline, d.reglages.format, `Drama, ${d.reglages.plans}`, f.key, v.key, film.length, largeur, hauteur, duree.toFixed(2), Math.round(d.depense)]);
  await lierCreation(l.id, id);
  return id;
}
export { cleDe };
