import { randomUUID } from "node:crypto";
import { getObject, putObject } from "@/lib/storage";
import { cleMoteur } from "../cles";
import { telecharger } from "./commun";
import { refusExpliciteEleven } from "./eleven";
import { demandeKie, deposer, tacheKie } from "./kie";
import type { Entendu, Pas } from "./voix";

/**
 * La musique : Eleven Music (ElevenLabs) quand sa clé est reliée, sinon Suno par Kie. Une chanson avec ses paroles, ou un instrumental
 * à glisser sous une voix. Le style se décrit par un genre, un tempo, une voix et des instruments : jamais un nom d'artiste, de chanson
 * ou de marque (le template l'écrit ainsi).
 */
export const MODELE_MUSIQUE = "ai-music-api/generate";
export const MODELE_PAROLES = "ai-music-api/timeStamped-lyrics";
export const MODELE_ELEVEN = "music_v2_5";
/** `id` : l'identifiant Suno du morceau (paroles calées) ; null chez ElevenLabs, dont les mots se retrouvent par l'écoute. */
export type Morceau = { octets: Buffer; url: string; id: string | null; tache: string; duree: number | null; cout: number | null; moteur: "ElevenLabs" | "Suno" };

/** Les styles d'Eleven Music : de courts morceaux du style écrit par le template, sept au plus, en anglais comme il le demande. */
export const stylesEleven = (style: string): string[] =>
  style.split(/[.,;\n]+/).map((x) => x.trim()).filter((x) => x && x.length <= 80 && !/lyrics|paroles|sung|chant/i.test(x)).slice(0, 7);

/**
 * Le plan d'une chanson pour Eleven Music v2.5 : un morceau par bloc de paroles (« [Chorus] » en tête de bloc), une durée au prorata
 * de ses lignes, entre 3 et 120 s, la somme faisant la durée voulue. Trop court pour plusieurs blocs : un seul.
 */
export function planEleven(paroles: string, style: string, ms: number): { chunks: { text: string; duration_ms: number; positive_styles: string[] }[] } {
  const blocs: { tete: string; lignes: string[] }[] = [];
  for (const l of paroles.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)) {
    if (/^\[[^\]]+\]$/.test(l)) blocs.push({ tete: l, lignes: [] });
    else { if (!blocs.length) blocs.push({ tete: "", lignes: [] }); blocs[blocs.length - 1]!.lignes.push(l.slice(0, 200)); }
  }
  let utiles = blocs.filter((b) => b.lignes.length);
  if (!utiles.length) utiles = [{ tete: "", lignes: [] }];
  if (ms / utiles.length < 3000) utiles = [{ tete: utiles[0]!.tete, lignes: utiles.flatMap((b) => b.lignes) }];
  const total = utiles.reduce((s, b) => s + Math.max(1, b.lignes.length), 0), styles = stylesEleven(style);
  let reste = ms;
  const chunks = utiles.map((b, i) => {
    const d = i === utiles.length - 1 ? reste : Math.max(3000, Math.min(120_000, Math.round((ms * Math.max(1, b.lignes.length)) / total)));
    reste -= d;
    return { text: [b.tete, ...b.lignes.slice(0, 30)].filter(Boolean).join("\n"), duration_ms: Math.max(3000, Math.min(120_000, d)), positive_styles: styles };
  });
  return { chunks };
}

/** ElevenLabs rend directement un MP3, sans tâche à interroger. Noter la commande avant
 * l'appel, puis conserver le son avant le dépôt temporaire et le montage. En cas de coupure
 * sans MP3 récupérable, une relance automatique ne doit pas racheter la prise. */
export async function audioEleven(pas: Pas, produire: () => Promise<Buffer>) {
  const tache = pas.tache ?? "elevenlabs:" + randomUUID();
  if (!/^elevenlabs:[a-f0-9-]{36}$/.test(tache)) throw new Error("Identifiant de prise ElevenLabs invalide.");
  const chemin = `equipe/usine/prises/${tache.slice("elevenlabs:".length)}.mp3`;
  const verifier = () => Object.assign(new Error("Vérifier la prise ElevenLabs déjà commandée. Archive indisponible."), { controleFilm:true });
  let octets: Buffer;
  if (pas.tache) {
    octets = await getObject(chemin).catch(() => { throw verifier(); });
    if (octets.length < 1000) throw verifier();
  } else {
    await pas.suivre(tache,"ElevenLabs");
    octets = await produire();
    await putObject(chemin,octets,"audio/mpeg").catch(() => { throw verifier(); });
  }
  return { octets, tache, url: await deposer(octets,"mp3","audio/mpeg") };
}

async function composerEleven(cle: string, m: { style: string; paroles?: string; duree: number }): Promise<Buffer> {
  const ms = Math.max(3000, Math.min(300_000, Math.round(m.duree * 1000)));
  const corps = m.paroles
    ? { model_id: MODELE_ELEVEN, composition_plan: planEleven(m.paroles, m.style, ms) }
    : { model_id: MODELE_ELEVEN, prompt: m.style.slice(0, 2000), music_length_ms: ms, force_instrumental: true };
  const r = await fetch("https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128", {
    method: "POST", headers: { "xi-api-key": cle, "content-type": "application/json" }, body: JSON.stringify(corps), signal: AbortSignal.timeout(6 * 60_000),
  });
  if (!r.ok) {
    const texte = (await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
    // Seul un refus explicite permet de retirer la commande du carnet.
    const commandeRefusee = refusExpliciteEleven(r.status);
    throw Object.assign(new Error(`ElevenLabs a refusé la musique (${r.status}) : ${texte}`), { definitif: commandeRefusee, commandeRefusee, repriseEleven: r.status === 429 });
  }
  const octets = Buffer.from(await r.arrayBuffer());
  if (octets.length < 1000) throw Object.assign(new Error("ElevenLabs : musique rendue vide."), { controleFilm: true });
  return octets;
}

/** Cherche, où qu'il soit rangé dans la réponse, le premier objet qui porte une de ces clés. */
function trouver(o: unknown, cles: string[], vu = 0): Record<string, unknown> | null {
  if (!o || typeof o !== "object" || vu > 6) return null;
  if (!Array.isArray(o) && cles.some((k) => typeof (o as Record<string, unknown>)[k] === "string" && (o as Record<string, unknown>)[k])) return o as Record<string, unknown>;
  for (const v of Array.isArray(o) ? o : Object.values(o)) { const r = trouver(v, cles, vu + 1); if (r) return r; }
  return null;
}
function liste(o: unknown, cles: string[], vu = 0): unknown[] | null {
  if (!o || typeof o !== "object" || vu > 6) return null;
  if (!Array.isArray(o)) for (const k of cles) if (Array.isArray((o as Record<string, unknown>)[k])) return (o as Record<string, unknown>)[k] as unknown[];
  for (const v of Array.isArray(o) ? o : Object.values(o)) { const r = liste(v, cles, vu + 1); if (r) return r; }
  return null;
}

export async function composer(m: { titre: string; style: string; paroles?: string; duree: number }, pas: Pas, cleDirecte?: string | null): Promise<Morceau> {
  // Motion choisit le fournisseur avant la réservation. Une clé retirée entre-temps ne doit pas basculer la dépense sur Kie.
  const eleven = pas.tache ? null : cleDirecte === undefined ? await cleMoteur("ELEVENLABS_API_KEY") : cleDirecte;
  if (eleven || pas.tache?.startsWith("elevenlabs:")) {
    const prise = await audioEleven(pas, () => composerEleven(eleven!,m));
    return { ...prise, id:null, duree:null, cout:null, moteur:"ElevenLabs" };
  }
  if (m.paroles) throw new Error("Clé ElevenLabs requise pour le chant.");
  const r = await tacheKie(MODELE_MUSIQUE, {
    custom_mode: true, instrumental: !m.paroles, model: "V6", title: m.titre.slice(0, 80) || "Sans titre", style: m.style.slice(0, 1000),
    ...(m.paroles ? { lyrics: m.paroles.slice(0, 5000) } : {}), duration: Math.max(10, Math.min(360, Math.round(m.duree))),
  }, pas, 20 * 60_000);
  const piste = trouver([r.reponse, r.resultat], ["audio_url", "audioUrl"]);
  const url = String(piste?.audio_url ?? piste?.audioUrl ?? (Array.isArray(r.resultat.resultUrls) ? r.resultat.resultUrls[0] : "") ?? "");
  if (!/^https:\/\//.test(url)) throw new Error("Kie : musique rendue sans fichier.");
  const duree = Number(piste?.duration);
  return { octets: await telecharger(url), url, id: typeof piste?.id === "string" ? piste.id : null, tache: r.tache, duree: Number.isFinite(duree) && duree > 0 ? duree : null, cout: r.cout, moteur: "Suno" };
}

/** Les mots chantés et leurs instants, rendus par Suno pour un morceau qu'il vient de faire. Les balises (« [Chorus] ») sont retirées, les syllabes recollées. */
export async function parolesCalees(tache: string, id: string, pas: Pas): Promise<{ mots: Entendu[]; cout: number | null }> {
  const r = await demandeKie(MODELE_PAROLES, { task_id: tache, audio_id: id }, pas, 10 * 60_000);
  return { mots: recoller(liste([r.reponse, r.resultat], ["alignedWords", "aligned_words"]) ?? []), cout: r.cout };
}
/** Suno rend parfois un mot en plusieurs morceaux : on les recolle jusqu'au blanc suivant. */
export function recoller(brut: unknown[]): Entendu[] {
  const sortie: Entendu[] = [];
  let enCours: Entendu | null = null;
  for (const x of brut) {
    const o = (x ?? {}) as Record<string, unknown>;
    const texte = String(o.word ?? "").replace(/\[[^\]]*\]/g, " "), a = Number(o.startS ?? o.start_s ?? o.start), b = Number(o.endS ?? o.end_s ?? o.end);
    if (!Number.isFinite(a)) continue;
    const morceaux = texte.split(/(\s+)/);
    for (const m of morceaux) {
      if (!m) continue;
      if (/^\s+$/.test(m)) { if (enCours) { sortie.push(enCours); enCours = null; } continue; }
      if (enCours) { enCours.m += m; enCours.b = Number.isFinite(b) ? b : enCours.b; } else enCours = { m, a, b: Number.isFinite(b) && b >= a ? b : a + 0.3 };
    }
  }
  if (enCours) sortie.push(enCours);
  return sortie.filter((w) => !/[[\]]/.test(w.m));
}
