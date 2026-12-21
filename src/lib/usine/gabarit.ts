import type { Faits } from "./contexte";
import type { Template } from "./templates";
import { repliVideo } from "./templates-video";
import type { Concept, Textes } from "./types";

/** Les mots de repli des templates natifs : garder les éléments illustratifs distincts des engagements de l’offre. */
const NATIFS: Record<string, (f: Faits, resultat: string) => Textes> = {
  "avis-recherche": (f) => ({ lieu: "DANS VOTRE VILLE", titre: ["On cherche", "des projets"], criteres: [f.cible.slice(0, 32), "De la place dans l’agenda", "Aime les projets soignés"], gain: "Parlons des projets que vous visez." }),
  fondateur: (f) => ({ phrase: ["Parlons d’abord", "des projets", "que vous recherchez."], signature: f.marque.slice(0, 36) }),
  lettre: (f) => ({ adresse: f.cible.length < 26 ? f.cible + "," : "Bonjour,", corps: ["Un devis à préparer.", "Une demande à rappeler.", "Quand montrer votre travail ?", "Parlons de votre prochaine campagne."], signature: f.marque.slice(0, 24) }),
  alerte: () => ({ bandeau: "À LIRE AVANT DE SIGNER", titre: ["Vérifiez", "votre devis"], signes: ["Qui crée les annonces ?", "Qui répond aux demandes ?", "Qui mesure les résultats ?"], pied: "Posez ces questions avant de signer." }),
  conseils: () => ({ titre: ["Avant de demander un devis"], conseils: ["Photographiez le lieu le matin", "Notez ce qui vous gêne", "Précisez le résultat attendu"] }),
  snap: () => ({ barre: "lundi matin et déjà le café froid" }),
  "post-it": () => ({ mot: ["Rappeler", "tout le monde", "(un jour)"], reponse: "On fixe un créneau ?" }),
  prix: () => ({ question: ["Combien coûte", "vraiment", "un bon client ?"], reponse: "Comparons budget et ventes obtenues." }),
  excuses: (f) => ({ titre: ["Toutes nos", "excuses."], corps: ["À ceux qui comptaient", "sur votre lundi matin", "pour vous trouver libre."], chute: "Nous allons recommencer.", signature: f.marque.slice(0, 30) }),
  attente: () => ({ titre: ["Votre lundi,", "vu de face."], gauche: ["Les devis", "sans réponse"], droite: ["Les clients", "prêts"] }),
  presse: (f, resultat) => ({ rubrique: "ENTREPRISES", titre: ["Les professionnels préparent", "leur prochaine campagne"], chapo: `Objectif de campagne · ${resultat}`, mention: `Publicité ${f.marque}`.slice(0, 34) }),
  "avis-client": () => ({}),
  // La deuxième vague (templates-natifs-2.ts).
  guide: () => ({ question: ["Quel projet", "souhaitez-vous attirer ?"], titre: ["Carnet", "de projets"], sous_titre: "Exemple de préparation" }),
  lequel: () => ({ question: "Lequel est le vôtre ?", etiquettes: ["L’atelier", "Le showroom", "Le chantier", "Le bureau"] }),
  formules: () => ({ titre: "Un projet, trois façons", noms: ["Préparation", "Réalisation", "Suivi"], contenus: ["Quel périmètre ?", "Quels délais ?", "Quel interlocuteur ?"], prix: ["Quels frais ?", "Quel budget ?", "Quel tarif ?"] }),
  "plus-cher": (f) => ({ aveu: ["Où va", "le budget ?"], sinon: ["Qui prépare votre campagne ?", "Qui répond aux demandes ?", "Qui relit les résultats ?"], conclusion: "Comparons à prestation égale.", signature: f.marque.toUpperCase().slice(0, 30) }),
  coupe: () => ({ titre: ["Ce qu’il y a sous", "un agenda plein"], reperes: ["Une cible choisie", "Des demandes vérifiées", "Une prise de contact"], chute: "Le travail qu’on ne voit pas." }),
  "idee-recue": (f) => ({ idee_recue: ["Les bons clients", "viennent", "tout seuls."], correction: ["Il faut aller", "les chercher."], signature: f.marque.slice(0, 30) }),
  questions: () => ({ questions: ["Par où commencer ?", "Qui appeler ?", "Est-ce le bon moment ?"], reponse: "Parlons-en ensemble." }),
  "personnage-3d": () => ({ titre: ["Votre prochain", "rendez-vous"], panneau: ["Libre", "lundi ?"] }),
  ticket: (f) => ({ entete: f.marque.toUpperCase().slice(0, 24), lignes: [{ titre: "Secteur", texte: "Où ?" }, { titre: "Public", texte: "Pour qui ?" }, { titre: "Projet", texte: "Quel besoin ?" }, { titre: "Calendrier", texte: "Quand ?" }], total: "Un projet à préciser", pied: "Parlons-en ensemble" }),
  notice: () => ({ titre: "Votre agenda, mode d’emploi", etapes: ["Précisez votre zone", "Décrivez le projet", "Préparons la campagne"] }),
  cartel: (f) => ({ oeuvre: "Le prochain rendez-vous", matiere: "Papier, encre et crayon", texte: ["Le premier trait de crayon", "avant le prochain projet."], provenance: f.marque }),
  invitation: (f) => ({ hote: `${f.marque} a le plaisir de vous convier`.slice(0, 40), objet: ["à votre étude", "de secteur"], details: ["Autour de vos projets"], reponse: "Sur rendez-vous" }),
  chevalet: () => ({ haut: "Aujourd’hui", phrase: ["Agenda plein.", "Patron", "content."], bas: "Demandez comment" }),
  buee: () => ({ mot: ["On en", "parle ?"], legende: "À propos de vos prochains clients." }),
  "dessin-humour": () => ({ legende: "Et ça, ce sont les clients qui vont rappeler un jour." }),
  definition: () => ({ mot: "Prospection", nature: "n. f.", definition: ["Ce que le patron faisait le soir,", "avant de déléguer."], exemple: "Depuis le printemps, il n’en fait plus." }),
  kit: () => ({ titre: ["Le kit du patron", "qui prospecte seul"], legendes: ["Le carnet plein", "Le café froid", "Le téléphone muet", "Le dimanche au bureau", "L’agenda vide"] }),
  biscuit: () => ({ prediction: ["Vous choisirez", "votre prochain projet."], chute: "Par où commencer ?" }),
  liste: () => ({ titre: "Cette saison", faits: ["Refaire le site", "Former l’équipe", "Commander le stock"], manque: "Trouver les clients", note: "on s’en occupe" }),
  "petite-annonce": (f) => ({ rubrique: "CHERCHE", annonce: [`${f.cible} sérieux`.slice(0, 30), "pour préparer une campagne.", "Agenda libre souhaité."], contact: `Écrire à ${f.marque}`.slice(0, 28) }),
};

/** Les vues sont liées par le lieu ou l’objet. Une scène copiée dans chaque case laisserait les flèches et les légendes sans objet. */
const VUES: Record<string, Record<string, string>> = {
  attente: { gauche: "a stack of curled papers with their backs facing the viewer on a wooden desk", droite: "a single closed folder beside a chair on the same wooden desk" },
  presse: { table: "a scratched oak counter near a bright window with an enamel cup at its edge", photo: "an adult professional sitting at a workbench reviewing a project, documentary black and white print" },
  lequel: { photo1: "a small workshop with a well used bench", photo2: "a showroom with samples on a table", photo3: "an outdoor building site seen from a distance", photo4: "an office with a tidy desk and two chairs" },
  "personnage-3d": { personnage: "an original smiling adult craftsperson with rounded glasses, a blue apron and a pencil behind one ear", decor: "a warm workshop with a pale workbench and an open window" },
  notice: { etape1: "a hand tracing a circle on an unlabelled map", etape2: "a simple figure pointing at a project sketch", etape3: "the same figure arranging pictures on a blank campaign board" },
  conversation: { photo1: "an empty display window with an oak sill and a blue door on the left", photo2: "the same oak sill and blue door framing a single neatly arranged professional display" },
  "reponse-ia": { photo1: "a bare showroom facing the street, one window on the left", photo2: "the same room and window with a single product on a pale plinth", photo3: "the same room and window with a demonstration table under warm spotlights" },
  hier: { principale: "an oak desk with one neat project folder under a brass lamp against a white wall", photo: "the same oak desk and brass lamp against the same white wall, covered in loose papers" },
  kit: { objets: "a closed notebook, a cup of cold coffee, a silent desk telephone, a desk lamp and an open blank diary" },
  buee: { principale: "a cold fogged window with beads of condensation, a quiet street and a parked bicycle softly visible beyond it" },
  snap: { principale: "a half empty cup of cold coffee at the edge of a crowded desk, a closed notebook and a telephone nearby" },
};

/** Couper à une espace, sans tronquer l’unité ni supprimer la période pour faire tenir une promesse. */
function deuxLignes(texte: string, max: number): string[] {
  const pos = texte.lastIndexOf(" ", max);
  return texte.length <= max || pos <= 0 ? [texte] : [texte.slice(0, pos), texte.slice(pos + 1)];
}

/** Le repli sans modèle de texte : des textes simples tirés des faits seulement. Sert quand aucun rédacteur ne répond, et aux essais. */
export function gabarit(t: Template, f: Faits): Concept {
  const cible = f.cible.toUpperCase();
  const chiffre = f.chiffre && f.unite && f.periode ? f.chiffre : null;
  const resultat = chiffre ? `${chiffre} ${f.unite}` : "Parlons de votre projet";
  const objectif = chiffre ? `${resultat} ${f.periode}` : resultat;
  const offre = chiffre && objectif.length > 46 ? [resultat, f.periode!]
    : chiffre && f.garantie ? [objectif, f.garantie] : [objectif];
  const objets = f.objets.slice(0, 5).join(", ") || "the everyday tools of the trade";
  const lieu = `the real workplace of this trade (${f.cible}), tidy, sunlit`;
  const textes: Textes = {
    etiquette: cible, offre, titre: ["Votre prochaine", "campagne locale"],
    chiffre: chiffre ?? "", unite: deuxLignes([f.unite, f.periode].filter(Boolean).join(" "), 28), garantie: f.garantie ?? "",
    jour: "Mardi", entrees: ["9 h 30 · Accueil", "11 h · Projet", "14 h 30 · Visite", "17 h · Rappel"],
    heure: "23:12", date: "Mardi 8 décembre", notifs: [{ titre: "Nouvelle demande", texte: "Un projet, ce trimestre" }, { titre: "Rendez-vous confirmé", texte: "Jeudi à 10 h" }, { titre: "Nouvelle demande", texte: "Un devis à préparer" }],
    demande: "Bonjour, nous avons précisé le budget et le lieu de notre projet. Pouvons-nous en parler la semaine prochaine ?", contact: f.marque,
    messages: [{ de: "eux", texte: "Comment montrer notre travail ?" }, { de: "nous", texte: "Commençons par votre vitrine." }, { de: "eux", texte: "Même avec si peu de place ?" }, { de: "nous", texte: "Montrons un seul projet." }],
    question: "Que montrer dans notre nouvelle vitrine ?", reponse: "Voici deux pistes.", aveu: "Seul un professionnel sur place peut vérifier le passage.", chute: "D’accord. On les appelle.",
    haut: ["Mardi, 10 h.", "Le magasin est vide ?"], oui: "OUI", non: "ENCORE", bas: "Répondez, on vous montre.", notes: ["à revoir", "la lumière est là", "on garde"], bande: "Ce qu’on voit en entrant chez vous.",
    gauche: ["À préparer", "Le secteur", "Le projet", "La date"], droite: ["À préciser", "Quelle zone ?", "Quel besoin ?", "Quel délai ?"], magazine: f.marque.slice(0, 16), surtitre: "NUMÉRO SPÉCIAL", coins: ["La pièce qu’on attend", "Ce qu’on ne dit pas"],
    manque: ["Mardi, 10 h.", "Personne."], appel: "Parlons de votre secteur", paroles: "Votre agenda peut se remplir de vrais projets, sans y passer vos soirées. On vous montre comment.",
  };
  const choisis: Textes = {};
  for (const c of t.champs) {
    const v = textes[c.cle];
    if (v === undefined) continue;
    if (c.type === "texte") choisis[c.cle] = Array.isArray(v) ? String((v as unknown[])[0]) : v;
    else choisis[c.cle] = (Array.isArray(v) ? (v as string[]) : [String(v)]).slice(0, c.max ?? 8) as string[];
    if (c.type === "lignes" && c.min) { const l = choisis[c.cle] as string[]; while (l.length < c.min) l.push(l[l.length - 1] ?? ""); }
  }
  if (t.id === "atelier") choisis.titre = ["Vous créez,", "nous préparons", "votre campagne."];
  if (t.id === "panneau") { choisis.titre = "AVIS DE PROJET"; choisis.lignes = ["Bénéficiaire : Vous", `Métier : ${f.cible}`.slice(0, 42), "Objet : Votre campagne", "Début : Sur une page blanche"]; }
  if (t.id === "note") { choisis.titre = "À faire ce mois-ci"; choisis.lignes = ["Trouver de vrais projets", "Préciser le secteur", objectif.length <= 40 ? objectif : "Préparer la campagne"]; }
  if (t.id === "engagement") {
    choisis.titre = "Notre engagement";
    choisis.lignes = [chiffre ? resultat : "", f.periode ?? "", f.garantie ?? ""].filter(Boolean);
    choisis.pied = f.marque.toUpperCase();
  }
  if (t.id === "agenda") choisis.titre = ["Une journée type", "Exemple de planning"];
  if (t.id === "colonnes") choisis.offre = [objectif.length <= 48 ? objectif : "Étudions votre campagne"];
  if (t.id === "hier") choisis.titre = ["Hier, des feuilles.", "Aujourd’hui, un dossier."];
  if (t.id === "telephone") choisis.titre = ["Vous voyez une pièce.", "Nous voyons un showroom."];
  if (t.id === "matiere") choisis.titre = ["Un détail du métier.", "Tout votre soin."];
  if (t.id === "magazine") choisis.titre = "Et si c’était chez vous ?";
  Object.assign(choisis, NATIFS[t.id]?.(f, objectif) ?? {});
  if (t.id === "plan") choisis.titre = "Un plan, c’est une vie à l’échelle.";
  // Les templates vidéo ont leurs propres textes et scènes de repli.
  const video = repliVideo(t.id, f);
  if (video) Object.assign(choisis, video.textes);
  const scenes = Object.fromEntries(t.scenes.map(({ cle }) => [cle, video?.scenes[cle] ?? VUES[t.id]?.[cle] ?? `${lieu}, with ${objets}`]));
  const proposition = f.garantieComplete || f.promesse || [objectif, chiffre && f.garantie].filter(Boolean).join(". ");
  const action = t.id === "prix" ? "Comparons le budget de campagne et le nombre de nouveaux clients." : "Parlons de vos priorités.";
  return {
    titre: t.nom, accent: f.accent, textes: choisis, scenes,
    annonce: t.famille === "vsl" ? { texte: "", titre: "", description: "" } : {
      texte: `${proposition.trim().replace(/\.+$/, "")}. ${action}`,
      titre: objectif.length <= 40 ? objectif : "Votre prochain projet", description: "Demander un échange",
    },
  };
}
