import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { lancer, programme } from "../commandes";
import { caler, type MotCale } from "./voix";

export type Langue = "fr" | "en";
export const VOIX_HUGO = "DbbNuBL7lf62XwY7arQb";
const timbres = {
  fr: [VOIX_HUGO, "NEjemlRxgWmL5ZGJetsB"], // Hugo, Claire
  en: ["JBFqnCBsd6RMkjVDRZzb", "EXAVITQu4vr4xnSDxMaL"], // George, Sarah
};
export function timbre(id: string, langue: Langue, rang: number, personne = ""): string {
  const paire = timbres[langue];
  if (id.startsWith("drama-")) return paire[(rang + (id === "drama-table" ? 0 : 1)) % 2]!;
  if (id === "micro-trottoir" || id === "podcast-extrait") {
    const femme = /\b(woman|female|lady|femme)\b/i.test(personne);
    return paire[(rang === 0) === femme ? 0 : 1]!;
  }
  return paire[/\b(woman|female|lady|femme)\b/i.test(personne) ? 1 : 0]!;
}

/**
 * Les mots d'une prise et leurs instants, d'après l'alignement lettre à lettre d'ElevenLabs. Les balises de jeu (« [complice] ») ne
 * sont pas des mots. Rend `[mot, début, fin]` par mot dit, dans l'ordre.
 */
export function motsAlignes(a: { characters?: string[]; character_start_times_seconds?: number[]; character_end_times_seconds?: number[] } | null | undefined): [string, number, number][] {
  const lettres = a?.characters ?? [], debuts = a?.character_start_times_seconds ?? [], fins = a?.character_end_times_seconds ?? [];
  if (!lettres.length || debuts.length !== lettres.length || fins.length !== lettres.length) return [];
  const sortie: [string, number, number][] = [];
  let mot = "", debut = 0, fin = 0, balise = false;
  const poser = () => { if (/[\p{L}\d]/u.test(mot)) sortie.push([mot, Math.round(debut * 1000) / 1000, Math.round(fin * 1000) / 1000]); mot = ""; };
  lettres.forEach((l, i) => {
    if (l === "[") { poser(); balise = true; return; }
    if (balise) { if (l === "]") balise = false; return; }
    if (/\s/.test(l)) { poser(); return; }
    if (!mot) debut = debuts[i] ?? 0;
    mot += l; fin = fins[i] ?? fin;
  });
  poser();
  return sortie;
}


export type MemoireVoix = {
  lire: (cle: string) => Promise<Buffer | null>;
  ecrire: (cle: string, valeur: Buffer) => Promise<void>;
};
type Prise = { octets: Buffer; mots: [string,number,number][] };
const refus = (message: string) => Object.assign(new Error(message), { controleFilm: true, carnet: true });
/** Un timeout (408) ne confirme pas que la commande n'a pas été traitée. */
export const refusExpliciteEleven = (statut: number) => statut >= 400 && statut < 500 && statut !== 408;

/** Une seule requête avec les repères. Une reprise ne réachète pas les répliques déjà rangées pour cette création. */
export async function priseEleven(cle: string, texte: string, langue: Langue, voix: string, memoire?: MemoireVoix,
  options: { modele?: string; stabilite?: number; similarite?: number } = {}): Promise<Prise> {
  if (!cle) throw refus("Clé ElevenLabs manquante. Aucun doublage de remplacement.");
  if (!texte.trim() || texte.length > 4000) throw refus("Vérifier la longueur de la réplique ElevenLabs.");
  const corps = JSON.stringify({ text: texte, model_id: options.modele ?? "eleven_v4", language_code: langue,
    voice_settings: { stability: Math.min(1, Math.max(0, options.stabilite ?? .5)), similarity_boost: Math.min(1, Math.max(0, options.similarite ?? .8)) } });
  const nom = createHash("sha256").update(voix).update(corps).digest("hex") + ".json";
  const ancienne = await memoire?.lire(nom);
  type Archive = { audio_base64?: string; alignment?: Parameters<typeof motsAlignes>[0]; etat?: "envoi" | "refus" };
  const verifier = () => refus("Vérifier la prise ElevenLabs déjà commandée. Archive de doublage indisponible.");
  let brute: Archive = {};
  if (ancienne) {
    try { brute = JSON.parse(ancienne.toString("utf8")); } catch { throw verifier(); }
    if (!brute || brute.etat === "envoi") throw verifier();
  }
  const commander = !ancienne || brute.etat === "refus";
  if (commander) {
    // Réserver avant de payer. Seul un refus explicite permet un nouvel envoi.
    await memoire?.ecrire(nom,Buffer.from('{"etat":"envoi"}'));
    const r = await fetch("https://api.elevenlabs.io/v1/text-to-speech/" + encodeURIComponent(voix) + "/with-timestamps?output_format=mp3_44100_128", {
      method: "POST", headers: { "xi-api-key": cle, "content-type": "application/json" }, signal: AbortSignal.timeout(180000), body: corps,
    }).catch(() => { throw refus("Réponse ElevenLabs interrompue. Vérifier la prise avant de relancer."); });
    if (!r.ok) {
      const commandeRefusee = refusExpliciteEleven(r.status);
      if (commandeRefusee) await memoire?.ecrire(nom,Buffer.from('{"etat":"refus"}'));
      throw Object.assign(refus("ElevenLabs a refusé la voix (" + r.status + "). Vérifier le forfait et le timbre."), { commandeRefusee, repriseEleven: r.status === 429 });
    }
    brute = await r.json().catch(() => { throw refus("Réponse de voix ElevenLabs illisible."); });
  }
  const octets = Buffer.from(brute?.audio_base64 ?? "", "base64");
  if (octets.length < 1000) throw refus("La voix ElevenLabs est vide.");
  const mots = motsAlignes(brute.alignment);
  if (!mots.length || mots.some(([,a,b]) => !Number.isFinite(a+b) || b < a || a < 0))
    throw refus("ElevenLabs n’a pas rendu les repères de la voix. Contrôler la prise.");
  if (commander) await memoire?.ecrire(nom, Buffer.from(JSON.stringify({ audio_base64: brute.audio_base64, alignment: brute.alignment })))
    .catch(() => { throw verifier(); });
  return { octets, mots };
}

export function plages(dits: string[], guide: MotCale[], duree: number) {
  const lignes = dits.map((texte, phrase) => {
    const mots = guide.filter(m => m.phrase === phrase);
    const a = mots[0]?.t, b = mots.at(-1)?.fin;
    if (a == null || b == null || !Number.isFinite(a+b) || b <= a || a < 0 || b > duree+.15) throw refus("La voix témoin ne permet pas de caler la réplique " + (phrase+1) + ".");
    return { texte, a, b: Math.min(duree,b) };
  });
  return lignes.map(({ texte, a, b }, i) => {
    const suite = lignes[i+1]?.a ?? duree;
    if (suite < b-.12 || suite <= a+.12) throw refus("Vérifier le chevauchement des voix de la prise.");
    return { texte, a, b: Math.min(suite,b), limite: Math.min(suite,b+.34) };
  });
}

/** La voix de tournage ne donne que les plages de jeu. Le mix final contient exclusivement les prises ElevenLabs. */
export async function doubler(lignes: ReturnType<typeof plages>, duree: number, lire: (texte: string, i: number) => Promise<Prise>) {
  if (!lignes.length) throw refus("Aucune réplique à doubler.");
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),"usine-parole-"));
  const ff = async (args: string[]) => {
    const r = await lancer(programme("ffmpeg") ?? "ffmpeg", ["-v","error","-y",...args], {cwd:dir,ms:60000});
    if (r.code !== 0) throw refus("Montage de la voix ElevenLabs impossible. Contrôler les prises.");
  };
  try {
    const cales: MotCale[] = [], sources: string[] = [], graph: string[] = [];
    for (const [i, p] of lignes.entries()) {
      const prise = await lire(p.texte, i);
      const ms = caler([p.texte],prise.mots.map(([m,a,b])=>({m,a,b})));
      if (!ms) throw refus("Repères ElevenLabs absents pour la réplique " + (i+1) + ".");
      const nom = i + ".mp3";
      await fs.writeFile(path.join(dir,nom),prise.octets);
      await ff(["-i",nom,"-ac","1","-ar","24000","-f","s16le","son.raw"]);
      const pcm = await fs.readFile(path.join(dir,"son.raw"));
      const n = Math.floor(pcm.length/2);
      let a=0, b=n;
      while(a<b && Math.abs(pcm.readInt16LE(2*a))<160) a++;
      while(b>a && Math.abs(pcm.readInt16LE(2*(b-1)))<160) b--;
      if (b-a<2400) throw refus("Réplique ElevenLabs silencieuse.");
      const debut = Math.max(0,a/24000-.025), fin = Math.min(n/24000,b/24000+.045), longueur = fin-debut;
      const vitesse = Math.max(.94, Math.min(1.12,longueur/(p.b-p.a)), longueur/(p.limite-p.a));
      if (!Number.isFinite(vitesse) || vitesse>1.3) throw refus("Réplique " + (i+1) + " trop longue pour les lèvres. Raccourcir la phrase ou reprendre le plan.");
      const position = (t: number) => p.a + Math.max(0, Math.min(longueur,t-debut))/vitesse;
      for (const m of ms) cales.push({ ...m, phrase:i, t:position(m.t), fin:position(m.fin) });
      sources.push("-i",nom);
      graph.push("["+i+":a]atrim=start="+debut+":end="+fin+",asetpts=PTS-STARTPTS,aresample=48000,atempo="+vitesse+",adelay="+Math.round(1000*p.a)+":all=1[v"+i+"]");
    }
    graph.push(lignes.map((_,i)=>"[v"+i+"]").join("")+"amix=inputs="+lignes.length+":normalize=0,apad,atrim=0:"+duree+"[out]");
    await ff([...sources,"-filter_complex",graph.join(";"),"-map","[out]","-b:a","192k","voix.mp3"]);
    return { octets: await fs.readFile(path.join(dir,"voix.mp3")), cales };
  } finally { await fs.rm(dir,{recursive:true,force:true}); }
}
