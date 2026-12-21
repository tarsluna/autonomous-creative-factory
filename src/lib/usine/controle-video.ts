import type { Faits } from "./contexte";
import type { Template } from "./templates";
import type { Concept, Controle, Message, Paire } from "./types";

const mots = (s: string) => s.split(/\s+/).filter((m) => /[\p{L}\d]/u.test(m)).length;
const liste = (c: Concept, k: string): string[] => {
  const champ = c.textes[k];
  return Array.isArray(champ) ? champ.filter((x): x is string => typeof x === "string") : typeof champ === "string" ? [champ] : [];
};
const contientMot = (texte: string, mot: string) => texte.split(/[^\p{L}\d’'-]+/u).includes(mot) && Boolean(mot);
const aplat = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]+/gu, " ").trim();
const JOURS = ["lun", "mar", "mer", "jeu", "ven", "sam"];

/** Règles vérifiables avant de payer les plans. La synchronisation réelle reste à vérifier au visionnage. */
export function controlesVideo(t: Template, c: Concept, faits: Faits): Controle[] {
  if (t.media !== "video" || t.famille === "vsl") return [];
  const sortie: Controle[] = [];
  const dire = (regle: string, ok: boolean, detail?: string, bloquant = true) => {
    sortie.push({ regle, skill: t.id, ok, ...(detail && !ok ? { detail } : {}), ...(bloquant ? { bloquant } : {}) });
  };
  const dits = t.recette?.dits?.(c) ?? liste(c, "paroles");
  const voix = dits.join(" "), nombre = mots(voix);
  const forts = liste(c, "mots_forts");
  if (forts.length) dire("Chaque mot fort est prononcé à l’identique, hors prix", forts.every((m) => !/[€$£]/.test(m) && contientMot(voix, m)));
  const broll = t.recette?.broll?.requetes(c);
  if (broll) dire("Un plan de banque par phrase, dans le même ordre", broll.length === dits.length, `${broll.length} plans pour ${dits.length} phrases`);
  if (["micro-trottoir", "podcast-extrait", "objet-qui-parle"].includes(t.id)) {
    const marque = aplat(faits.marque);
    dire("Le personnage inventé ne cite ni la marque ni un résultat chiffré", !/\d/.test(voix) && (!marque || !` ${aplat(voix)} `.includes(` ${marque} `)));
  }
  if (t.je) {
    const carte = ["titre", "offre", "appel"].flatMap((k) => liste(c, k)).join(" ");
    dire("Le « je » reste dans les répliques du personnage", !/(?:^|\s)(?:je\b|j[’'])/i.test(carte));
  }
  if (t.scenes.length) {
    const ecrits = Object.values(c.scenes).some((s) => /\b(?:add|insert|display|overlay|write|print)\s+(?:the |a )?(?:text|logo|subtitle|caption|slogan)\b/i.test(s));
    dire("Les scènes ne demandent aucun texte ajouté dans l’image", !ecrits);
  }
  switch (t.id) {
    case "ugc-porte-parole":
      dire("Le selfie tient en 30 mots avec une accroche de 13 mots au plus", nombre <= 30 && mots(dits[0] ?? "") <= 13, `${nombre} mots dits`);
      break;
    case "film-face":
      dire("La réplique tient en 20 mots", nombre <= 20, `${nombre} mots dits`);
      break;
    case "micro-trottoir":
      dire("Question, réponse et relance tiennent en 12, 18 et 9 mots", dits.every((s, i) => mots(s) <= [12, 18, 9][i]!));
      break;
    case "podcast-extrait":
      dire("L’hôte tient en 13 mots et l’invité en 30", mots(dits[0] ?? "") <= 13 && mots(dits.slice(1).join(" ")) <= 30);
      break;
    case "objet-qui-parle":
      dire("Les deux répliques de l’objet tiennent en 24 mots", nombre <= 24, `${nombre} mots dits`);
      break;
    case "montage-voix-off":
    case "broll-voix-off":
      dire("La voix tient en 55 mots, de 6 à 14 par phrase", nombre <= 55 && dits.every((s) => mots(s) >= 6 && mots(s) <= 14), dits.map(mots).join(" / "));
      if (t.id === "montage-voix-off") {
        const ecart = [1, 2, 3, 4, 5].find((i) => Boolean(c.scenes[`plan${i}`]?.trim()) !== (i <= dits.length));
        dire("Les plans suivent les phrases sans trou ni plan surnuméraire", !ecart, `plan${ecart}`);
      }
      break;
    case "pov-metier":
      dire("Le bandeau commence par POV suivi de deux-points", /^POV\s*:/.test(liste(c, "pov")[0] ?? ""));
      break;
    case "asmr-matiere":
      dire("Le registre vaut real ou glass", /^(real|glass)$/.test(c.scenes.registre ?? ""));
      break;
    case "mascotte-2d":
      dire("Le style de la mascotte vaut flat ou anime", /^(flat|anime)$/.test(c.scenes.style ?? ""));
      break;
    case "kinetic-typo": {
      const phrases = liste(c, "phrases"), mot = String(c.textes.mot_fort ?? "");
      dire("Le mot fort figure dans la réponse après la troisième ligne", contientMot(phrases.slice(3).join(" "), mot));
      dire("Le rythme reste lisible à cinq mots par ligne au plus", phrases.every((s) => mots(s) <= 5));
      break;
    }
    case "tableau-blanc":
      dire("Chaque dessin a une légende courte avec un titre de 18 signes au plus", ((c.textes.etapes ?? []) as Paire[]).every((p) => p.titre.length <= 18 && mots(p.titre) <= 2 && Boolean(p.texte.trim())));
      break;
    case "clip-chante":
      dire("Le style musical tient en moins de 25 mots sans demande d’imitation", mots(c.scenes.style_musical ?? "") < 25 && !/\b(?:in the style of|sounds? like|style of|la mani[eè]re de)\b/i.test(c.scenes.style_musical ?? ""));
      break;
    case "ecran-partage":
      dire("Les deux moitiés apportent une différence à chaque ligne", liste(c, "gauche").every((s, i) => s.toLowerCase() !== liste(c, "droite")[i]?.toLowerCase()));
      break;
    case "motion-conversation": {
      const messages = (c.textes.messages ?? []) as Message[];
      dire("Le visiteur ouvre et l’établissement répond", messages[0]?.de === "eux" && messages.some((m) => m.de === "nous"));
      break;
    }
    case "motion-notifications":
      dire("L’heure est lisible sur une horloge de 24 heures", /^([01]\d|2[0-3]):[0-5]\d$/.test(String(c.textes.heure ?? "")));
      break;
    case "motion-agenda": {
      // Le moteur possède quatre cases par jour. Une entrée non reconnue finit dans une colonne arbitraire.
      const jours = liste(c, "entrees").map((ligne) => JOURS.indexOf(ligne.slice(0, 3).toLowerCase()));
      dire("L’agenda suit les jours de Lun à Sam, quatre créneaux au plus par jour",
        jours.every((j, i) => j >= 0 && (!i || j >= jours[i - 1]!) && jours[i - 4] !== j));
      break;
    }
    case "motion-chiffre": {
      // Le compteur arrondit à l’entier. Un nombre décimal y perdrait sa virgule.
      const valeur = String(c.textes.chiffre ?? "").replace(/\s/g, "");
      // Un extrait exact suffit : « avis Google » pour « avis Google, 4,9/5 en moyenne ». Rien de reformulé, rien d'ajouté.
      const extrait = (montre: string, source: string | null | undefined) => { const m = aplat(montre), d = aplat(source ?? ""); return m.length > 1 && ` ${d} `.includes(` ${m} `); };
      const unite = [faits.unite, faits.periode].filter(Boolean).join(" ");
      dire("Le compteur reprend un nombre entier des faits, avec son unité mot pour mot", /^\d+$/.test(valeur)
        && valeur === faits.chiffre?.replace(/\s/g, "") && Boolean(faits.unite) && extrait(liste(c, "unite").join(" "), unite));
      dire("Le compteur affiche la garantie des faits mot pour mot, entière ou en extrait", Boolean(faits.garantie) && extrait(String(c.textes.garantie), faits.garantie));
      break;
    }
  }
  return sortie;
}
