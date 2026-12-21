import { OsErreur } from "@/lib/os/http";
import { getObject } from "@/lib/storage";
import { textePublic } from "./edition-droits";
import { monterExtrait } from "./edition-film-rendu";
import { cleFilm, debutsTypo, rendrePlan, type SourceFilm } from "./edition-film-source";
import { templateParId } from "./templates";
import type { Concept, Format } from "./types";

export type SelectionFilm = { debut: number; fin: number; element?: string };
export type OperationFilm =
  | { type: "texte"; element: string; texte: string }
  | { type: "accent"; couleur: string }
  | { type: "legende"; texte: string; couleur: string; position: "haut" | "centre" | "bas" }
  | { type: "style"; style: "gris" | "chaud" | "clair" | "sombre" }
  | { type: "volume"; volume: number }
  | { type: "vitesse"; vitesse: number }
  | { type: "couper" | "dupliquer" };
export type PlanFilm = {
  nom: string; debut: number; fin: number; depart: number; vitesse: number;
  champs: Record<string, string>; accent?: string; effets: OperationFilm[];
  rendu?: "motion" | "carte" | "habillage"; replique?: number;
  sortant?: { champs: Record<string,string>; replique?: number };
};
export type EntreeFilm = {
  id: string; format: Format; template: string; concept: Concept; duree: number; marque: string; /** La marque enregistrée : son logo et sa carte de fin. */ contexte_ref?: string | null; composition?: CompositionFilm | null;
  client?: boolean;
};
export type CompositionFilm = Omit<EntreeFilm, "composition"> & {
  source: SourceFilm; plans: PlanFilm[];
  mesures?: { largeur: number; hauteur: number; octets: number };
};
export const OUTILS_FILM = `Une seule operation par demande, appliquée uniquement entre debut et fin (secondes).
Pour remplacer du texte existant, utilise {"type":"texte","element":"titre.0","texte":"…"} avec la clé exacte de champs du plan ciblé. Si la sélection fixe element, conserve-la. Pour l'accent du plan Motion ou VSL, {"type":"accent","couleur":"#abcdef"}.
Pour ajouter des mots sur une vidéo, {"type":"legende","texte":"…","couleur":"#ffffff","position":"bas"} (haut, centre ou bas). Autres choix : {"type":"style","style":"gris"} (gris, chaud, clair ou sombre), {"type":"volume","volume":0.5} (0 à 2), {"type":"vitesse","vitesse":1.2} (0.5 à 2), {"type":"couper"} pour supprimer cet extrait, {"type":"dupliquer"} pour le répéter.
Si le plan n'a pas de champs, ses mots sont déjà dans les pixels. N'invente pas de calque et ne propose pas une légende pour un remplacement sans accord. N'écris jamais de code ni de chemin de fichier.`;

function validerOperation(valeur: unknown, selection: SelectionFilm, c: CompositionFilm): OperationFilm {
  const x = valeur as OperationFilm;
  const invalide = () => { throw new OsErreur(422, "Impossible d’appliquer cette demande à la sélection."); };
  const couleur = (s: string) => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s) ? s : invalide();
  const texte = (s: string) => {
    if (typeof s !== "string" || !s.trim() || s.length > 150 || s !== textePublic(s) || /[<>\u0000-\u001f]|https?:\/\//i.test(s)) return invalide();
    return s.trim();
  };
  if (selection.element && x?.type !== "texte") return invalide();
  switch (x?.type) {
    case "texte": {
      const element = x.element ?? selection.element;
      if (typeof element !== "string" || (selection.element && element !== selection.element)) return invalide();
      return { type: x.type, element, texte: texte(x.texte) };
    }
    case "accent": return { type: x.type, couleur: couleur(x.couleur) };
    case "legende": {
      const position = x.position ?? "bas";
      if (!["haut","centre","bas"].includes(position)) return invalide();
      return { type: x.type, texte: texte(x.texte), couleur: couleur(x.couleur ?? "#ffffff"), position };
    }
    case "style": if (["gris","chaud","clair","sombre"].includes(x.style)) return { type: x.type, style: x.style }; break;
    case "volume": if (Number.isFinite(x.volume) && x.volume >= 0 && x.volume <= 2 && x.volume !== 1) return { type: x.type, volume: x.volume }; break;
    case "vitesse": if (Number.isFinite(x.vitesse) && x.vitesse >= .5 && x.vitesse <= 2 && x.vitesse !== 1) return { type: x.type, vitesse: x.vitesse }; break;
    case "couper": case "dupliquer": return { type: x.type };
  }
  return invalide();
}

function champs(objet: unknown, cles: string[]) {
  const valeurs: Record<string, string> = {};
  const lire = (v: unknown, cle: string) => {
    if (typeof v === "string") valeurs[cle] = v;
    else if (Array.isArray(v)) v.forEach((s, i) => lire(s, cle + "." + i));
    else if (v && typeof v === "object") for (const [k,s] of Object.entries(v)) {
      if (["titre","texte","nom","detail","tete","points","m"].includes(k)) lire(s, cle + "." + k);
    }
  };
  for (const k of cles) lire((objet as Record<string, unknown>)?.[k], k);
  return valeurs;
}
const CARTE = ["etiquette", "titre", "offre", "appel"];
const image = (t: number) => Math.round(t * 25) / 25;
const premiereImage = (t: number) => Math.ceil(t * 25 - 1e-7) / 25;

/** Les scènes utilisent l'horloge des moteurs. Les intervalles d'un ancien MP4 sans
 * conducteur sont des repères de montage, jamais présentés comme des calques récupérés. */
export function decouperFilm(e: EntreeFilm, source: SourceFilm): CompositionFilm {
  const { composition: _, ...entree } = e;
  const plans: PlanFilm[] = [];
  const ajouter = (debut: number, nom: string, extra: Partial<PlanFilm> = {}) => {
    const avant = plans.at(-1);
    if (debut >= e.duree || (avant && debut <= avant.debut)) return;
    if (avant) avant.fin = debut;
    plans.push({ nom, debut, fin: e.duree, depart: debut, vitesse: 1, effets: [], champs: {}, ...extra });
  };
  const t = e.concept?.textes ?? {};
  if (source.type === "mp4" && source.pistes?.length) {
    const scenes = source.pistes.filter(x => x.genre === "scene" || x.genre === "video");
    if (scenes.length && scenes[0].debut > 0) ajouter(0, "Ouverture");
    for (const piste of scenes) ajouter(image(piste.debut), "Scène " + (plans.length + 1));
  } else if (source.type === "motion") {
    const { genre, duree } = source;
    const plan = (debut: number, nom: string, cles: string[]) => ajouter(image(debut), nom, { rendu: "motion", champs: champs(t, cles) });
    const carte = (debut: number) => plan(debut, "Carte de fin", CARTE);
    switch (genre) {
      case "chiffre": plan(0, "Ouverture", ["manque"]); plan(2.6, "Compteur", ["etiquette","chiffre","unite","garantie","appel"]); break;
      case "notifications": plan(0, "Notifications", ["heure","date","notifs"]); carte(6); break;
      case "agenda": plan(0, "Agenda", ["entrees","etiquette"]); carte(5.6); break;
      case "conversation": plan(0, "Conversation", ["messages","contact"]); carte(9); break;
      case "photo": plan(0, "Ouverture", ["etiquette","titre"]); plan(6, "Carte de fin", ["offre","appel","etiquette"]); break;
      case "tableau": plan(0, "Tableau", ["question","etapes"]); carte(duree-3); break;
      case "typo": {
        const phrases = Array.isArray(t.phrases) ? t.phrases : [t.phrases];
        const debuts = debutsTypo(e.concept, duree);
        phrases.forEach((s,i) => {
          ajouter(premiereImage(debuts[i]), "Phrase " + (i+1), { rendu: "motion", champs: { [Array.isArray(t.phrases) ? "phrases."+i : "phrases"]: String(s) } });
        });
        carte(duree-3); break;
      }
      default: carte(0);
    }
  } else if (source.type === "recette") {
    const debutCarte = image(source.duree);
    const groupes = source.plus?.groupes ?? [];
    const couche = source.habillage;
    if (couche === "soustitres" && groupes.length) {
      groupes.forEach((g, i) => {
        const mots = Object.fromEntries(g.mots.map((m,j) => [`groupes.${i}.mots.${j}.m`, m.m]));
        // scenes-video affiche le groupe à t >= g.a, jamais sur l’image qui précède.
        ajouter(i ? premiereImage(g.a) : 0, "Sous-titre " + (i+1), { rendu: "habillage", champs: mots });
      });
      if (source.plus?.fin) ajouter(premiereImage(source.plus.fin), "Appel", { rendu: "habillage", champs: champs(t, ["appel"]) });
    } else if (couche) {
      const cles = couche === "bandeau" ? ["pov"] : couche === "partage" ? ["gauche","droite"] : ["legendes"];
      ajouter(0, "Habillage", { rendu: "habillage", champs: champs(t, cles) });
    } else {
      ajouter(0,"Film");
      source.coupes.forEach((a,i) => { if (a < debutCarte) ajouter(image(a), "Plan " + (i+1)); });
    }
    if (source.carte) ajouter(debutCarte, "Carte de fin", { rendu: "carte", depart: 0, champs: champs(t, CARTE) });
  }
  if (!plans.length) for (let debut = 0; debut < e.duree; debut += 5) ajouter(debut, "Extrait " + (plans.length + 1));
  return { ...entree, source, plans };
}

export function limiteMontage(duree: number | null) {
  if (!duree || !Number.isFinite(duree) || duree < 0) return "Lecture seule. La durée du film manque.";
  if (duree > 1200) return "Lecture seule. Le montage est limité aux films de 20 minutes maximum.";
}

export async function compositionFilm(e: EntreeFilm): Promise<CompositionFilm> {
  const refus = limiteMontage(e.duree);
  if (refus) throw new OsErreur(422, refus);
  if (e.composition) return e.composition;
  const source = await getObject(cleFilm(e.id, "source.json")).catch(err => {
    if (err?.code === "ENOENT" || err?.name === "NoSuchKey" || err?.$metadata?.httpStatusCode === 404) return null;
    throw err;
  });
  if (source) return decouperFilm(e, JSON.parse(source.toString()));
  const m = templateParId(e.template)?.motion;
  if (m && !m.fond && m.genre !== "carton" && Object.keys(e.concept?.textes ?? {}).length && Math.abs(e.duree - m.duree) < .05)
    return decouperFilm(e, {type:"motion", genre:m.genre, duree:m.duree, logo:true, fichiers:[]});
  return decouperFilm(e, {type:"mp4", fichiers:[]});
}

export function timelineFilm(c: CompositionFilm) {
  return c.plans.map(({debut, fin, nom, champs}) => ({debut, fin, nom, elements:Object.keys(champs)}));
}

/** Édition non destructive. Les deux côtés du plan coupé gardent leur point d'entrée
 * dans la source. Une accélération ne modifie que sa vitesse et sa durée sur le montage. */
function extraire(plans: PlanFilm[], a: number, b: number, fps?: number) {
  // Les anciens brouillons peuvent garder une coupe entre deux images. Dès que
  // ffprobe donne la cadence, aligner la coupe et la sélection sur la même grille.
  const caler = (t: number) => fps ? Math.round(t * fps) / fps : t;
  return plans.flatMap(p => {
    const gauche = caler(p.debut), droite = caler(p.fin);
    const debut = Math.max(caler(a), gauche), fin = Math.min(caler(b), droite);
    if (fin - debut < .00001) return [];
    const vitesse = p.vitesse * ((p.fin - p.debut) / (droite - gauche));
    return [{ ...structuredClone(p), debut, fin, vitesse, depart:p.depart + (debut-gauche)*vitesse }];
  });
}
function changerPlan(p: PlanFilm, op: OperationFilm) {
  if (op.type === "texte") {
    if (!p.rendu || !Object.hasOwn(p.champs, op.element)) throw new OsErreur(422, "Ce texte n’est pas éditable dans cet extrait.");
    if (op.element.startsWith("groupes.") && /\s/.test(op.texte)) throw new OsErreur(422, "Modifie un seul mot du sous-titre.");
    if (p.champs[op.element] === op.texte) throw new OsErreur(422, "Ce texte est déjà affiché.");
    p.champs[op.element] = op.texte;
  } else if (op.type === "accent") {
    if (!p.rendu) throw new OsErreur(422, "La couleur d’origine de ce plan n’est pas disponible.");
    if (p.accent === op.couleur) throw new OsErreur(422, "Cette couleur est déjà appliquée.");
    p.accent = op.couleur;
  } else if (op.type !== "vitesse" && op.type !== "dupliquer" && op.type !== "couper") p.effets.push(op);
  return p;
}

/** Fin de visibilité du texte dans l'horloge de la source, selon scenes-video.ts
 * Une coupe franche n'a aucune image commune. */
function finTransition(c: CompositionFilm, p: PlanFilm, suivant: PlanFilm) {
  const s = c.source;
  // Dans scenes.ts, les notifications s’effacent de 5,7 à 6,6 s et la carte commence à 6 s.
  if (s.type === "motion" && s.genre === "notifications" && p.depart < 6 && suivant.depart >= 6) return 6.6;
  if (s.type === "motion" && s.genre === "typo") {
    const debuts = debutsTypo(c.concept,s.duree);
    const pivot = debuts.length >= 5 ? 3 : Math.max(1, Math.ceil(debuts.length / 2));
    const i = debuts.findIndex((_,j) => Object.hasOwn(suivant.champs,"phrases."+j));
    if (i > 0 && i !== pivot && Object.hasOwn(p.champs,"phrases."+(i-1))) return debuts[i] + .2;
  }
}

export async function modifierFilm(mp4: Buffer, c: CompositionFilm, cible: SelectionFilm, valeur: unknown) {
  if (!Number.isFinite(cible?.debut) || !Number.isFinite(cible?.fin) || cible.debut < 0 || cible.fin > c.duree + .02 || cible.fin <= cible.debut)
    throw new OsErreur(422, "Sélectionne un extrait du film.");
  const op = validerOperation(valeur, cible, c);
  if (op.type === "texte" || op.type === "accent") {
    const plans = extraire(c.plans, cible.debut, cible.fin);
    if (plans.length !== 1) throw new OsErreur(422, "Sélectionne un seul plan pour cette retouche.");
    changerPlan(plans[0], op);
  }
  if (cible.fin - cible.debut > 60 && op.type !== "volume") throw new OsErreur(422, "Sélectionne un extrait d’une minute au maximum.");
  let suite: PlanFilm[] | undefined;
  const r = await monterExtrait(mp4, cible, op, async (debut, fin, fps) => {
    if (op.type === "texte" || op.type === "accent") {
      const plans = extraire(c.plans, debut, fin, fps);
      if (plans.length !== 1) throw new OsErreur(422, "Sélectionne un seul plan pour cette retouche.");
      const p = changerPlan(plans[0], op);
      const rendre = async (plan: PlanFilm) => ({
        source:await rendrePlan(c,plan), effets:plan.effets.filter(x => x.type === "style" || x.type === "legende"),
      });
      const transitions = [];
      if (op.type === "texte") {
        suite = extraire(c.plans,fin,c.duree,fps);
        for (const suivant of suite) {
          const finSource = finTransition(c,p,suivant);
          if (!finSource || finSource <= suivant.depart) break;
          const longueur = Math.round((suivant.fin - suivant.debut) * fps);
          const images = Math.min(longueur, Math.ceil((finSource - suivant.depart) * fps / suivant.vitesse - 1e-7));
          if (images < 1) break;
          // Conserver ces champs pour les prochaines retouches du plan entrant.
          suivant.sortant = {champs:p.champs, replique:p.replique};
          transitions.push({images, ...await rendre({...suivant,fin:suivant.debut + images / fps})});
          if (images < longueur) break;
        }
      }
      return {...await rendre(p),transitions};
    }
    return { effets:op.type === "style" || op.type === "legende" ? [op] : [] };
  });
  const milieu = extraire(c.plans, r.debut, r.fin, r.fps).map(p => changerPlan(p, op));
  const modifies = op.type === "couper" ? [] : op.type === "dupliquer" ? [...milieu, ...structuredClone(milieu)] : milieu;
  // Arrondir les frontières cumulées, jamais les durées indépendamment. Deux plans
  // de 32,5 images occupent 33 puis 32 images et conservent leurs entrées source.
  const index = (temps: number) => Math.round(temps * r.fps);
  let images = 0;
  const plans: PlanFilm[] = [];
  const avant = extraire(c.plans, 0, r.debut, r.fps);
  const apres = suite ?? extraire(c.plans, r.fin, c.duree, r.fps);
  for (const p of [...avant, ...modifies, ...apres]) {
    const vitesse = op.type === "vitesse" && modifies.includes(p);
    const longueur = index(p.fin) - index(p.debut);
    const fin = vitesse
      ? index(r.debut) + Math.round((index(p.fin) - index(r.debut)) * r.nouvelle / (index(r.fin) - index(r.debut)))
      : images + longueur;
    if (fin <= images) continue;
    if (vitesse) p.vitesse *= longueur / (fin - images);
    p.debut = images / r.fps;
    p.fin = fin / r.fps;
    images = fin;
    plans.push(p);
  }
  const duree = images / r.fps;
  if (limiteMontage(duree)) throw new OsErreur(422, "Le montage dépasserait 20 minutes.");
  return { octets:r.octets, composition:{ ...c, plans, duree }, imagesEncodees:r.imagesEncodees };
}
