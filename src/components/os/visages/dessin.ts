import { BASE, BOUCHES, BOUCLES, CHEVEUX, LUNETTES, SOURCILS, TRAITS, YEUX } from "./adventurer";

/**
 * Le visage d'un agent, tiré de sa graine (son nom en général) : toujours le même pour un agent, différent d'un agent à l'autre.
 * Dessin DiceBear « Adventurer » (Lisa Wischofsky, CC BY 4.0), composé ici sans DiceBear ni réseau : une fonction pure,
 * donc le même SVG côté serveur et côté navigateur (pas d'écart d'hydratation).
 */

/** Ce que fait l'agent. Sans état (ou `repos`) : le visage est calme et cligne de temps en temps. */
export type EtatVisage = "repos" | "reflechit" | "ecrit" | "travaille" | "attend" | "fait" | "erreur" | "dort";
export const ETATS_VISAGE: readonly EtatVisage[] = ["repos", "reflechit", "ecrit", "travaille", "attend", "fait", "erreur", "dort"];

/** Les yeux et la bouche que prend le visage dans chaque état (variantes du dessin). `null` : il garde les siens. */
export const EXPRESSIONS: Record<EtatVisage, { yeux: string | null; bouche: string | null }> = {
  repos: { yeux: null, bouche: null },
  reflechit: { yeux: "10", bouche: "10" },
  ecrit: { yeux: "15", bouche: "02" },
  travaille: { yeux: "17", bouche: "09" },
  attend: { yeux: "24", bouche: "02" },
  fait: { yeux: "19", bouche: "27" },
  erreur: { yeux: "16", bouche: "04" },
  dort: { yeux: "20", bouche: "03" },
};

// L'état d'un agent tel que les écrans le connaissent (écran Agents : en_cours, en_pause, bloque…), traduit pour son visage.
const DEPUIS_ECRANS: Record<string, EtatVisage> = { en_cours: "travaille", en_pause: "dort", bloque: "erreur" };
/** Un état venu d'un écran (ou déjà un état de visage) : l'état du visage, ou `undefined` pour le repos. */
export function etatVisageDe(etat: string | null | undefined): EtatVisage | undefined {
  if (!etat || etat === "repos") return undefined;
  if ((ETATS_VISAGE as readonly string[]).includes(etat)) return etat as EtatVisage;
  return DEPUIS_ECRANS[etat];
}

// Les choix laissés au hasard (déterministe) : de quoi faire des centaines de visages, sans couleur criarde.
const PEAUX = ["f2d3b1", "ecad80", "9e5622", "763900"];
const TEINTES_CHEVEUX = ["ac6511", "cb6820", "ab2a18", "e5d7a3", "b9a05f", "796a45", "6a4e35", "562306", "0e0e0e", "afafaf"];
const YEUX_REPOS = ["01", "02", "03", "24", "25", "26"];
const BOUCHES_REPOS = ["01", "02", "20", "21"];
const SOURCILS_TOUS = Object.keys(SOURCILS);
const COUPES = Object.keys(CHEVEUX);
// Avec ces coupes, les cheveux couvrent les oreilles : pas de boucles d'oreilles (règle du dessin d'origine).
const SANS_BOUCLES = new Set(["long01", "long05", "long22", "long24"]);
/** Nombre de fonds de tuile (couleurs dans visages.css, `data-fond`). */
export const NB_FONDS = 6;

function hacher(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function alea(graine: string) {
  let a = hacher(graine) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Traits = {
  peau: string; teinte: string; coupe: string; yeux: string; sourcils: string; bouche: string;
  lunettes: string | null; trait: string | null; boucles: string | null; fond: number;
};

/** La graine telle qu'on la compare : sans espaces autour, sans majuscules (« Responsable Ads » = « responsable ads »). */
export const normaliserGraine = (graine: string | null | undefined) => (graine ?? "").trim().toLowerCase() || "agent";

/** Les traits d'un visage : tirés une fois pour toutes de la graine. */
export function traitsDe(graine: string): Traits {
  const r = alea(normaliserGraine(graine));
  const un = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
  const peau = un(PEAUX), teinte = un(TEINTES_CHEVEUX), coupe = un(COUPES);
  const yeux = un(YEUX_REPOS), sourcils = un(SOURCILS_TOUS), bouche = un(BOUCHES_REPOS);
  const lunettes = r() < 0.14 ? un(Object.keys(LUNETTES)) : null;
  const t = r() < 0.16 ? un(Object.keys(TRAITS)) : null;
  // La moustache va mal avec une coupe longue (le dessin d'origine la réserve aux visages d'homme) : des taches de rousseur à la place.
  const trait = t === "mustache" && coupe.startsWith("long") ? "freckles" : t;
  const boucles = !SANS_BOUCLES.has(coupe) && r() < 0.14 ? un(Object.keys(BOUCLES)) : null;
  const fond = Math.floor(r() * NB_FONDS);
  return { peau, teinte, coupe, yeux, sourcils, bouche, lunettes, trait, boucles, fond };
}

/** Les yeux fermés (traits) du dessin : l'image « fermé » d'un clignement. */
const YEUX_FERMES = "20";

/** Le cadre du dessin : le visage remplit la tuile (le dessin d'origine laisse beaucoup de marge). */
export const CADRE = "128 108 520 520";
const ENV = '<g transform="translate(-161 -83)">';

/**
 * Le contenu SVG du visage (sans la balise `<svg>`), avec des groupes nommés pour l'animation :
 * `lvv-tete` (la tête), `lvv-paupieres` > `lvv-yeux` (le clignement, puis le regard), `lvv-ferme` (les yeux fermés,
 * cachés hors clignement), `lvv-levres` > `lvv-bouche`.
 * Dans un état, les yeux et la bouche de l'état remplacent les siens (voir EXPRESSIONS).
 */
export function dessinVisage(graine: string, etat: EtatVisage = "repos"): { traits: Traits; svg: string } {
  const t = traitsDe(graine);
  const ex = EXPRESSIONS[etat] ?? EXPRESSIONS.repos;
  const couleurs = (s: string) => s.split("§P").join(`#${t.peau}`).split("§C").join(`#${t.teinte}`);
  const yeux = YEUX[ex.yeux ?? t.yeux] ?? YEUX[t.yeux]!;
  const bouche = BOUCHES[ex.bouche ?? t.bouche] ?? BOUCHES[t.bouche]!;
  // Les yeux fermés que montre l'image du milieu d'un clignement (pas d'image fermée quand les yeux le sont déjà).
  const cligne = etat !== "fait" && etat !== "dort";
  const svg =
    `<g class="lvv-tete">${couleurs(BASE)}` +
    `${ENV}<g class="lvv-paupieres"><g class="lvv-yeux">${yeux}</g></g>${cligne ? `<g class="lvv-ferme">${YEUX[YEUX_FERMES]}</g>` : ""}</g>` +
    `${ENV}${SOURCILS[t.sourcils]}</g>` +
    `${ENV}<g class="lvv-levres"><g class="lvv-bouche">${bouche}</g></g></g>` +
    (t.trait ? `${ENV}${TRAITS[t.trait]}</g>` : "") +
    (t.lunettes ? `${ENV}${LUNETTES[t.lunettes]}</g>` : "") +
    `${ENV}${couleurs(CHEVEUX[t.coupe]!)}</g>` +
    (t.boucles ? `${ENV}${BOUCLES[t.boucles]}</g>` : "") +
    `</g>`;
  return { traits: t, svg };
}
