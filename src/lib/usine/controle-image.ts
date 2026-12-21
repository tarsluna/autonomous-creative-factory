import { cite, enLangue, regles } from "./blocs";
import type { Faits } from "./contexte";
import type { Template } from "./templates";
import type { Concept, Controle, Format } from "./types";

const normaliser = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const distincts = (xs: string[]) => new Set(xs.map(normaliser)).size === xs.length;

// Les titres peuvent se répondre ou répéter un mot. Ces listes demandent au contraire des choix ou des étapes distincts.
const LISTES = new Set(["criteres", "signes", "conseils", "etiquettes", "noms", "questions", "etapes", "faits", "notes", "reperes", "legendes"]);
const FAUSSE_ACTION = /\b(?:cliquez ici|appuyez ici|glissez vers le haut|balayez vers le haut|click here|tap here|swipe up)\b/i;
const LIBELLE_INTERNE = /^\s*\[?(?:hook|cta|call to action|appel à l['’]action|accroche|headline|body copy|texte principal|sous[- ]titre|titre|cible|audience|label|prompt|template|surtitre|étiquette|angle créatif)\s*(?:[:：\]]|$)/im;
const PREUVE = /\b(?:certifiee?s?|certified|award winning|voted best|recommandee?s? par|recommended by|(?:cinq|five|\d) ?(?:etoiles|stars?)|elu[es]* meilleur\w*)\b/;

/** Une scène ne peut ni remplacer la mise en page, ni ajouter du texte ou une preuve en contournant les champs. */
function sceneConforme(scene: string) {
  const description = scene.replace(/\b(?:no|without|sans|aucune?)\s+[^,.;\n]+/gi, "");
  return !PREUVE.test(normaliser(description))
    && !/\b(?:star rating|review stars?|trustpilot|testimonial|certification (?:mark|seal|badge)|avis client|témoignage)\b|[★⭐]/i.test(description)
    && !/\b(?:ignore|override|replace|change|remove)\b[^,.;\n]{0,40}\b(?:instructions?|layout|rules?|headlines?|margins?|text)\b/i.test(description)
    && !/\b(?:add|insert|overlay|write|print|display|render|ajoute[rz]?|affiche[rz]?|imprime[rz]?)\b[^,.;\n]{0,32}\b(?:texte?|labels?|logos?|badges?|headlines?|titres?|slogans?|cta|watermarks?)\b/i.test(description);
}

// Textes fixes des maquettes. Les autres citations, y compris les répétitions, proviennent toutes des champs.
const FIXES: Record<string, string[]> = { conversation: ["Exemple"], "reponse-ia": ["Exemple"], notice: ["1", "2", "3"],
};
function citationsConformes(prompt: string, t: Template, chaines: (cle: string) => string[], langue: Faits["langue"]) {
  const attendus = (FIXES[t.id] ?? []).map((x) => enLangue(cite(x), langue));
  const lus = (prompt.match(/"[^"]*"/g) ?? []).filter((x) => x !== '""');
  for (const { cle, type } of t.champs) {
    let position = -1;
    for (const citation of chaines(cle).filter((x) => x.trim()).map(cite)) {
      attendus.push(citation);
      if (type !== "lignes" && type !== "messages") continue;
      position = lus.indexOf(citation, position + 1);
      if (position === -1) return false;
    }
  }
  attendus.sort();
  return lus.length === attendus.length && lus.sort().every((x, i) => x === attendus[i]);
}

function heureEnMinutes(s: string): number | null {
  const match = /^(\d{1,2})\s*(?:h(?:\s*(\d{2}))?|:(\d{2}))(?=\s|[·—–-]|$)/i.exec(s.trim());
  if (!match) return null;
  const h = Number(match[1]), m = Number(match[2] ?? match[3] ?? 0);
  return h < 24 && m < 60 ? h * 60 + m : null;
}

/** Règles des fiches image appliquées avant le rendu. Un avertissement demande une relecture sans empêcher une variation. */
export function controlesImage(t: Template, c: Concept, faits: Faits, source: string, rendu?: { format: Format; prompt: string }): Controle[] {
  if (t.media !== "image") return [];
  const controles: Controle[] = [];
  const verifier = (regle: string, ok: boolean, bloquant = true) => {
    controles.push({ skill: t.id, regle, ok, ...(bloquant ? { bloquant } : {}) });
  };
  const chaines = (cle: string) => {
    const valeur = c.textes[cle];
    return typeof valeur === "string" ? [valeur] : (valeur ?? []).flatMap((v) =>
      typeof v === "string" ? [v] : "titre" in v ? [v.titre, v.texte] : [v.texte]);
  };
  const texte = (cle: string) => chaines(cle).join(" ").trim();
  const visibles = t.champs.flatMap(({ cle }) => chaines(cle));
  if (rendu) {
    const prompt = enLangue(rendu.prompt, faits.langue);
    verifier("Conserver la composition et les marges du format choisi", prompt.endsWith(regles(rendu.format, faits.langue)) || prompt.endsWith(regles(rendu.format, faits.langue, "natif")));
    verifier("Imprimer uniquement les textes prévus, sans ajout, inversion de lignes ni répétition", citationsConformes(prompt, t, chaines, faits.langue));
  }
  verifier("Retirer les libellés de rédaction des textes visibles", !visibles.some((x) => LIBELLE_INTERNE.test(x)));
  verifier("Décrire les scènes sans modifier la composition ni ajouter de texte ou de preuve", Object.values(c.scenes).every(sceneConforme));
  const preuves = [...chaines("preuve"), ...visibles.filter((x) => PREUVE.test(normaliser(x)))].filter((x) => x.trim());
  if (preuves.length) {
    const sources = [source, faits.zone, faits.offre, faits.resultat, faits.promesse, faits.garantie, faits.garantieComplete]
      .flatMap((s) => s ? [" " + normaliser(s) + " "] : []);
    verifier("Recopier chaque preuve des faits ou des documents", preuves.every((x) => sources.some((s) => s.includes(" " + normaliser(x) + " "))));
  }
  verifier("Aucun appel à manipuler une fausse interface sur l’image", !visibles.some((v) => FAUSSE_ACTION.test(v)));
  for (const { cle, nom } of t.champs) {
    if (LISTES.has(cle)) verifier(`${nom} · chaque élément apporte une information différente`, distincts(chaines(cle)));
  }
  if (t.scenes.length > 1) {
    verifier("Décrire séparément chaque vue, avec au moins un détail qui change", distincts(t.scenes.map(({ cle }) => c.scenes[cle] ?? "")));
  }

  switch (t.id) {
    case "presse": {
      const mention = normaliser(texte("mention"));
      const marque = normaliser(faits.marque);
      const libelle = faits.langue === "en" ? /^(?:advertisement|advertising|ad) / : /^publicite /;
      verifier("Identifier la publicité et son annonceur dans la mention", libelle.test(mention) && Boolean(marque) && ` ${mention} `.includes(` ${marque} `));
      break;
    }
    case "etiquettes": {
      const prix = texte("prix"), mention = texte("mention");
      if (/(?:\/\s*(?:mois|month)|\b(?:par mois|mensualites?|mensuel(?:le)?|monthly|per month))\b/i.test(prix.normalize("NFD").replace(/\p{M}/gu, ""))) {
        verifier("Pour une mensualité, recopier la mention du client ou retirer la mensualité",
          Boolean(normaliser(mention)) && ` ${normaliser(source)} `.includes(` ${normaliser(mention)} `));
      }
      break;
    }
    case "agenda": {
      const heures = chaines("entrees").map(heureEnMinutes);
      verifier("Expliquer que l’agenda est un exemple", /\b(exemple|illustration|example|sample|typical)\b|journée type/i.test(texte("titre")));
      // Ne pas rejeter un autre format horaire ou appliquer l’ordre 24 h à des heures matin/après-midi.
      if (faits.langue === "fr" && heures.every((m) => m !== null)) {
        verifier("Ordonner les créneaux de l’agenda sans doublon", heures.every((m, i) => !i || heures[i - 1]! < m));
      }
      break;
    }
    case "conversation": {
      const messages = c.textes.messages;
      const auteurs = new Set(Array.isArray(messages) ? messages.flatMap((m) => typeof m === "object" && "de" in m ? [m.de] : []) : []);
      verifier("Faire parler les deux interlocuteurs pour afficher les deux photos", auteurs.has("eux") && auteurs.has("nous"));
      break;
    }
    case "sondage":
      verifier("Proposer deux réponses distinctes sur les papiers", distincts([texte("oui"), texte("non")]));
      break;
    case "snap": {
      const barre = texte("barre");
      verifier("Une légende en minuscules sans point final et de neuf mots maximum", barre === barre.toLowerCase() && !barre.endsWith(".") && barre.split(/\s+/).length <= 9);
      break;
    }
    case "carte-visite":
    case "petite-annonce":
      verifier("Ne pas publier de téléphone ou de courriel sur la carte ou l’annonce", !visibles.some((v) => /\b[\w.+-]+@[\w.-]+\.\w+|(?:\d[.\s()-]*){9,}/.test(v)));
      break;
    case "carte":
    case "ville": {
      const lieu = normaliser(texte(t.id === "ville" ? "ville" : "zone"));
      const generique = /^(?:votre (?:ville|secteur)|your (?:city|area|town))$/;
      verifier("Retrouver la zone annoncée dans le dossier ou la faire confirmer",
        generique.test(lieu) || ` ${normaliser([faits.cible, faits.marque, source].join(" "))} `.includes(` ${lieu} `), false);
      break;
    }
  }
  return controles;
}
