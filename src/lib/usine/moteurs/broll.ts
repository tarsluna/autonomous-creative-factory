import type { Format } from "../types";
import { chercherPexels, ENV_PEXELS, pertinenceBroll, requeteBroll, telechargerBroll, type Clip, type Orientation } from "./pexels";
import type { MotCale } from "./voix";
import { chercherCommons, telechargerCommons } from "./commons";
import { cleMoteur } from "../cles";

/**
 * Le b-roll d'une recette : où l'image quitte le visage pour un plan de banque, et quels plans Pexels y poser. Les coupes tombent un
 * rien avant un mot, au début d'une phrase ou après une ponctuation, grâce aux mots déjà calés sur la voix. La voix ne s'arrête
 * jamais : seule l'image change, et les sous-titres restent par-dessus.
 *  - `part` 0,5 (face caméra) : le visage tient l'accroche, revient à la relance si elle tient entre deux gestes, puis pour la fin ; le
 *    b-roll couvre au moins la moitié du film (hors carte).
 *  - `part` 1 (100 % b-roll) : un plan par phrase, du premier au dernier instant.
 */
export type PlanBroll = { debut: number; fin: number; phrase: number };
export type PlanPose = PlanBroll & { octets: Buffer; depart: number; clip: Clip };
export type Broll = { plans: PlanPose[]; part: number; auteurs: string[] };

const r3 = (x: number) => Math.round(x * 1000) / 1000;
/** Un plan dure 4,5 s au plus, 1 s au moins. */
const COURT = 1;
type Coupure = { t: number; fort: boolean; debutPhrase: boolean };

/** Les instants où l'on peut couper : un rien avant chaque mot sauf le premier. `fort` : un début de phrase ou un mot après une ponctuation. */
export function coupures(mots: MotCale[]): Coupure[] {
  return mots.slice(1).map((w, i) => {
    const avant = mots[i]!, debutPhrase = w.phrase !== avant.phrase;
    return { t: Math.max(0, w.t - 0.08), fort: debutPhrase || /[.,;:?!…]$/.test(avant.m), debutPhrase };
  });
}
/** La part du film couverte par le b-roll. */
export const partBroll = (plans: PlanBroll[], duree: number) => (duree > 0 ? plans.reduce((s, p) => s + p.fin - p.debut, 0) / duree : 0);

/** Les plages de b-roll d'un film de `duree` secondes, chacune avec la phrase dite à son début (pour choisir sa recherche). */
export function planBroll(mots: MotCale[], duree: number, part: number): PlanBroll[] {
  const D = duree, cs = coupures(mots).filter((c) => c.t > 0.3 && c.t < D - 0.3);
  const phraseA = (t: number) => { let p = mots[0]?.phrase ?? 0; for (const w of mots) if (w.t - 0.08 <= t + 1e-6) p = w.phrase; return p; };
  let A = 0, Z = D;
  if (part < 1) {
    // Le visage pour l'accroche : un souffle ou une inflexion dans les trois premières secondes.
    const dansA = (c: Coupure) => c.t >= 1.15 && c.t <= Math.min(2.8, D * 0.3);
    A = (cs.find((c) => c.fort && dansA(c)) ?? cs.find(dansA))?.t ?? D * 0.2;
    // Le visage pour la fin : toute la dernière phrase (l'appel) si elle commence dans les 4,5 dernières secondes et laisse la place
    // au b-roll ; sinon depuis la dernière ponctuation entre 1,5 et 3,5 s avant la fin.
    const dansZ = (c: Coupure, recul: number) => c.t <= D - Math.min(1.5, Math.max(1, D * 0.15)) && c.t >= Math.max(A + COURT, D - recul);
    const envers = [...cs].reverse();
    Z = (envers.find((c) => c.debutPhrase && dansZ(c, 4.5) && c.t - 1 >= part * D) ?? envers.find((c) => c.debutPhrase && dansZ(c, 3.5))
      ?? envers.find((c) => c.fort && dansZ(c, 3.5)) ?? envers.find((c) => dansZ(c, 3.5)))?.t ?? D * 0.8;
    // Au moins `part` du film : le visage cède un mot à la fois, au début puis à la fin, sans descendre sous 1 s de chaque côté.
    const avant = cs.filter((c) => c.t >= 1 && c.t < A).map((c) => c.t).reverse(), apres = cs.filter((c) => c.t > Z && c.t <= D - 1).map((c) => c.t);
    for (let tour = 0; Z - A < part * D && (avant.length || apres.length); tour++) {
      if ((tour % 2 === 0 && avant.length) || !apres.length) A = avant.shift()!; else Z = apres.shift()!;
    }
    if (Z - A < part * D) { const marge = (D * (1 - part)) / 2; A = Math.min(A, marge); Z = Math.max(Z, D - marge); }
  }
  // Garder le début d'une réponse à l'image quand il reste assez de temps pour deux vrais plans.
  // Une respiration se donne au visage sur une ponctuation, jamais au prix de l'appel ou du quota.
  let retour: { a: number; b: number } | undefined;
  if (part < 1 && Z - A >= D * part + 0.9) {
    const milieu = (A + Z) / 2;
    const reprises = cs.filter((c) => c.fort && c.t >= A + COURT && c.t <= Z - COURT - 0.9)
      .sort((a, b) => Number(b.debutPhrase) - Number(a.debutPhrase) || Math.abs(a.t - milieu) - Math.abs(b.t - milieu));
    for (const { t: a } of reprises) {
      const suite = cs.filter((c) => c.t >= a + 0.9 && c.t <= Math.min(a + 1.6, Z - COURT) && Z - A - (c.t - a) >= D * part + 0.04);
      const b = (suite.find((c) => c.fort) ?? suite[0])?.t;
      if (b) { retour = { a, b }; break; }
    }
  }
  // Un plan par phrase : on coupe au début de chaque phrase qui tombe dans la plage, si les deux morceaux durent au moins 1 s.
  const plages = retour ? [[A, retour.a], [retour.b, Z]] as const : [[A, Z]] as const;
  // Un plan trop long se fend sur la coupure la plus proche de son milieu, une ponctuation d'abord.
  const fendre = (a: number, b: number): number[] => {
    if (b - a <= (part < 1 ? 3.2 : 4.5)) return [a];
    const m = (a + b) / 2, dedans = cs.filter((c) => c.t > a + COURT && c.t < b - COURT);
    const choix = dedans.sort((x, y) => Math.abs(x.t - m) - (x.fort ? 0.8 : 0) - (Math.abs(y.t - m) - (y.fort ? 0.8 : 0)))[0]?.t ?? m;
    return [...fendre(a, choix), ...fendre(choix, b)];
  };
  const plans: PlanBroll[] = [];
  for (const [debut, fin] of plages) {
    const bornes = [debut];
    for (const c of cs) if (c.debutPhrase && c.t >= bornes[bornes.length - 1]! + COURT && c.t <= fin - COURT) bornes.push(c.t);
    bornes.push(fin);
    for (let i = 0; i < bornes.length - 1; i++) {
      const pieces = [...fendre(bornes[i]!, bornes[i + 1]!), bornes[i + 1]!];
      for (let k = 0; k < pieces.length - 1; k++) plans.push({ debut: r3(pieces[k]!), fin: r3(pieces[k + 1]!), phrase: phraseA(pieces[k]!) });
    }
  }
  return plans.filter((p) => p.fin - p.debut > 0.04);
}

export const orientationDe = (f: Format): Orientation => (f === "1:1" ? "square" : f === "16:9" ? "landscape" : "portrait");

/** Une banque complémentaire par phrase, y compris si un fichier expire après la recherche. */
export async function poserBroll(o: { mots: MotCale[]; duree: number; part: number; requetes: string[]; format: Format; cle?: string | null }): Promise<Broll> {
  const cle = o.cle === undefined ? await cleMoteur(ENV_PEXELS).catch(() => null) : o.cle;
  const requetes = o.requetes.map(requeteBroll);
  if (!requetes.some(Boolean)) throw Object.assign(new Error("Les recherches b-roll ne sont pas écrites."), { definitif: true });
  const orientation = orientationDe(o.format);
  const caches = new Map<string, Clip[]>(), fichiers = new Map<number, Buffer>();
  const finPrise = new Map<number, number>(), refuses = new Set<number>();
  const poses: PlanPose[] = [];
  let poids = 0;
  for (const p of planBroll(o.mots, o.duree, o.part)) {
    const q = requetes[p.phrase];
    const longueur = p.fin - p.debut;
    let pose: PlanPose | null = null;
    // Un refus Pexels ne coupe jamais la recherche sur la banque indépendante.
    if (q) for (const source of (cle ? ["pexels", "commons"] : ["commons"])) {
      const k = source + ":" + q;
      if (!caches.has(k)) {
        const clips = source === "pexels" ?
          (await chercherPexels({ requete: q, orientation, nombre: 8, cle }).catch(() => []))
            .filter(c => pertinenceBroll(c) >= 0).sort((a,b) => pertinenceBroll(b) - pertinenceBroll(a)) :
          await chercherCommons(q, orientation, longueur + 0.58);
        caches.set(k, clips);
      }
      const candidats = caches.get(k)!.filter(c => !refuses.has(c.id) && c.duree >= (finPrise.get(c.id) ?? 0.5) + longueur + 0.08)
        .sort((a,b) => Number(finPrise.has(a.id)) - Number(finPrise.has(b.id)));
      for (const clip of candidats.slice(0, 3)) {
        let octets = fichiers.get(clip.id);
        if (!octets) {
          const lu = await (clip.source ? telechargerCommons(clip) : telechargerBroll(clip)).catch(() => null);
          if (!lu || poids + lu.length > 200 * 1024 * 1024) { refuses.add(clip.id); continue; }
          fichiers.set(clip.id, lu);
          poids += lu.length;
          octets = lu;
        }
        const depart = finPrise.get(clip.id) ?? 0.5;
        finPrise.set(clip.id, r3(depart + longueur + 0.5));
        pose = { ...p, clip, octets, depart };
        break;
      }
      if (pose) break;
    }
    if (pose) poses.push(pose);
    else if (o.part >= 1 && !cle) throw Object.assign(new Error("Cette vidéo a besoin de plans d’illustration : relie Pexels (clé gratuite) dans Connexions, puis relance."), { definitif: true });
    else if (o.part >= 1) throw Object.assign(new Error("Aucun plan vérifié pour la phrase " + (p.phrase + 1) + " (" + (q || "recherche absente") + "). Précisez le geste ou l’objet à filmer."), { controleFilm: true });
  }
  if (!poses.length) throw new Error("Aucun plan suffisamment proche des phrases.");
  return { plans: poses, part: partBroll(poses, o.duree), auteurs: [...new Set(poses.map(p => p.clip.auteur).filter(Boolean))] };
}
