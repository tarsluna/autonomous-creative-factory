import { BANS, BORD, ED, FOOT, GRASSE, INK, IVOIRE, L, PHOTO, S, SANS, SERIF, T, cite, lignes, nb, regles } from "./blocs";
import { NATIFS } from "./templates-natifs";
import { NATIFS_2 } from "./templates-natifs-2";
import { BROLL, requetesBroll, VIDEOS_PLUS, type Recette, type Temps } from "./templates-video";
import { archive } from "./entonnoir";
import type { Champ, Concept, Controle, Etape, Famille, Format, Inspiration, Media, Message, MoteurId, Paire } from "./types";

/**
 * Les templates de l'usine. Un template = une idée de créative éprouvée : les textes qu'il attend (`champs`), les scènes que le
 * rédacteur décrit en anglais (`scenes`), ce qu'il faut respecter (`guide`, tiré du skill), et la consigne finale (`prompt`), écrite
 * ici et jamais par le modèle de texte : les blocs fixes des skills y sont donc toujours entiers, mot pour mot.
 * Sources : les 10 modèles de créatives, la direction « éditorial », les formats du skill annonce-meta.
 */
export type Template = {
  id: string; nom: string; media: Media; famille: Famille; idee: string; guide: string;
  /** Sa place dans l'entonnoir ; absent, celle du tri (entonnoir.ts). */
  etape?: Etape;
  /** Le produit se voit : ses vraies photos (écran « Marques ») partent en référence (local/produit.ts). */
  produit?: boolean;
  /** Son exemple part aussi en référence, pour la composition seule : le même cadre, les mêmes proportions, nos mots. */
  calque?: boolean;
  /** Les pubs gagnantes dont il reprend la forme. */
  inspirations?: Inspiration[];
  /** Mots au plus sur l'image : 25, ou 45 pour un écran, une note, un agenda, un certificat (skill creatives-statiques). */
  mots: number;
  formats: Format[]; moteurs: MoteurId[]; skills: string[];
  champs: Champ[]; scenes: { cle: string; aide: string }[];
  /** `temps` : la durée réelle du film, ou ses coupes, quand elle n'est pas celle du template (voix off, exemple court). */
  prompt: (c: Concept, f: Format, temps?: Temps) => string;
  /** Vidéo : la scène animée par le moteur Motion, son fond éventuel (une image sans texte ; `format` quand elle n'a pas celui du film) et sa durée en secondes. */
  motion?: { genre: "chiffre" | "photo" | "notifications" | "conversation" | "agenda" | "carton" | "typo" | "tableau"; fond?: (c: Concept, f: Format) => string; format?: Format; duree: number };
  duree?: number;
  /** Vidéo : le film garde le son du modèle (voix, ambiance, bruitages). */
  son?: boolean;
  /** Un personnage inventé y dit « je » (un passant, un objet) : la règle « jamais je » ne vaut pas pour ses répliques. */
  je?: boolean;
  /** Vidéo en plusieurs étapes (image de départ, voix, musique, habillage) : jouée par moteurs/recette.ts. */
  recette?: Recette;
  /** Les crédits Kie attendus quand ils ne se calculent pas (un film d'agent, une landing et son image) : lus par le devis. */
  cout?: number;
  /** Parle d'abord à un professionnel (demandes, rendez-vous, chiffre d'activité) : à choisir à la main pour une marque grand public. */
  pro?: boolean;
  /** Parle au grand public (un prix, une promotion). */
  grandPublic?: boolean;
  /** Demande une vraie matière (une photo, un avis) : seulement choisi à la main, jamais tiré au sort. */
  surChoix?: boolean;
  /** Part de la vraie photo d'une personne (visage.ts) : le modèle la garde, il ne l'invente jamais. */
  visage?: boolean;
  /** Sans texte recopié d'un document (champs `source`), la création s'arrête avec ce message. */
  source?: string;
  /** `personne` : c'est quelqu'un qui parle, « je » est permis. */
  voix?: "personne";
  /** Lu par un prospect avant son rendez-vous : la règle « avant la réservation » peut s'y appliquer (controle.ts). */
  avantRdv?: boolean;
  /** Les contrôles propres au template (controle.ts les ajoute) : un défaut bloquant arrête la création avant toute dépense (file.ts). */
  garde?: (c: Concept) => Controle[];
};

const STATIQUES = ["creatives-statiques", "direction-artistique-gpt-image", "controle-qualite", "annonce-meta"];
const MOTION = ["videos-courtes", "controle-qualite", "annonce-meta"];
const IMG: MoteurId[] = ["codex", "vidlab", "kie", "fal"];
const TOUS: Format[] = ["4:5", "9:16", "1:1"];

// Garder les indications de position compatibles avec les zones réservées au format story dans regles().
const zoneImage = (f: Format, fil: string, story: string) => f === "9:16" ? story : fil;
const a = (c: Concept, k: string) => { const v = c.textes[k]; return Array.isArray(v) ? v.length > 0 : Boolean(v); };
const label = (c: Concept) => `a small label in ${SANS}, colour ${c.accent}: ${T(c, "etiquette")}`;
/** Le pied éditorial : un filet, l'offre en italique sur deux lignes, une petite ligne de capitales. */
const pied = (c: Concept, couleur = INK) => `(a) a hairline rule 12% of the canvas width, colour ${couleur}; (b) under it, in the same serif, italic, medium-large and perfectly legible on a phone, colour ${couleur}, on ${nb(c, "offre")} line(s): ${L(c, "offre")}${a(c, "pied") ? `; (c) under it, a small line in ${SANS}, colour ${couleur}: ${T(c, "pied")}` : ""}`;

const C = {
  etiquette: { cle: "etiquette", nom: "Étiquette", type: "texte", aide: "La cible en capitales, 1 à 4 mots : le métier à qui la publicité parle.", signes: 34 },
  offre: { cle: "offre", nom: "Offre", type: "lignes", min: 1, max: 2, aide: "Deux lignes : le résultat chiffré des faits, puis la garantie courte des faits. Mot pour mot, rien d’inventé. Sans chiffre dans les faits : la promesse du client, sans chiffre." , signes: 46 },
  pied: { cle: "pied", nom: "Pied", type: "texte", aide: "Une petite ligne en capitales : le délai ou ce qui reste au client. Seulement si les faits le disent.", signes: 44, facultatif: true },
} as const satisfies Record<string, Champ>;

const IMAGES: Omit<Template, "skills">[] = [
  {
    id: "couverture", nom: "Le résultat en grand", famille: "photo", media: "image", mots: 25, formats: TOUS, moteurs: IMG,
    idee: "Le résultat que la cible désire, en photo pleine page, avec une seule phrase dessus.",
    guide: "Le titre dit ce que la cible vit une fois le résultat obtenu. La scène montre exactement ce résultat, en plein jour, à l’endroit où la cible travaille ou vit. Jamais une photo de banque d’images.",
    champs: [C.etiquette, { cle: "titre", nom: "Titre", type: "lignes", min: 2, max: 3, signes: 26, aide: "Deux ou trois lignes courtes : le résultat désiré, concret." }, C.offre, C.pied],
    scenes: [{ cle: "principale", aide: "La scène du résultat désiré : qui, où, quel geste, quelle lumière. Personnes crédibles dans la moitié basse, haut calme et clair." }],
    prompt: (c, f) => `${ED} ${PHOTO} SCENE, full bleed: ${S(c, "principale")}. The people and objects occupy the middle and lower part of the canvas; the upper 33% is a calm, bright, empty area (wall, sky or soft light) that holds the headline; the area around ${zoneImage(f, "76% to 88%", "64% to 78%")} of the height stays calm and light so the bottom text is perfectly legible. ${BORD} TEXT, centred: (1) at ${zoneImage(f, "14%", "17%")} of the canvas height, ${label(c)}. (2) Under it, a large headline in ${SERIF}, colour ${INK}, on ${nb(c, "titre")} lines: ${L(c, "titre")}. (3) Between ${zoneImage(f, "74% and 88%", "64% and 78%")} of the canvas height: ${pied(c)}. Text never covers a face. ${BANS} ${regles(f)}`,
  },
  {
    id: "nature-morte", nom: "La table du métier", famille: "editorial", media: "image", mots: 25, formats: TOUS, moteurs: IMG,
    idee: "Les objets de son métier vus de dessus : il reconnaît sa table de travail en une demi-seconde.",
    guide: "Choisir quatre à six objets vrais du métier (voir « objets » dans les faits). Le titre nomme ce que l’offre est pour lui.",
    champs: [C.etiquette, { cle: "titre", nom: "Titre", type: "lignes", min: 2, max: 2, signes: 26, aide: "Deux lignes : ce que l’offre est pour la cible." }, C.offre, C.pied],
    scenes: [{ cle: "principale", aide: "La surface (bois, marbre, lin…) et quatre à six objets vrais du métier, disposés avec soin." }],
    prompt: (c, f) => `${ED} Photorealistic top-down still-life photograph, bright soft daylight, high-key, crisp, luxurious materials, editorial styling. ${S(c, "principale")}. The objects are arranged only in the band between 38% and ${zoneImage(f, "72%", "62%")} of the canvas height and along the side edges; the surface is completely empty above 36% and between ${zoneImage(f, "74% and 90%", "64% and 80%")} of the height. ${BORD} TEXT, printed directly on the empty surface, centred: (1) at ${zoneImage(f, "14%", "17%")} of the canvas height, ${label(c)}. (2) Under it, a large headline in ${SERIF}, colour ${INK}, on two lines: ${L(c, "titre")}. (3) Between ${zoneImage(f, "75% and 88%", "64% and 78%")} of the canvas height: ${pied(c)}. No object covers any text. ${BANS} ${regles(f)}`,
  },
  {
    id: "conversation", nom: "La conversation", famille: "natif", media: "image", mots: 45, formats: ["9:16", "4:5"], moteurs: IMG,
    idee: "Un échange de messages plein écran. On croit lire son propre téléphone.",
    guide: "Quatre à six bulles très courtes qui racontent une petite histoire : une demande, une réponse, un retournement, une chute. Ne jamais prétendre que l’échange est réel, pas de nom de personne. Le dernier message donne envie de faire pareil.",
    champs: [{ cle: "contact", nom: "En-tête", type: "texte", signes: 24, aide: "Le nom en haut : le nom du client, ou le métier (« Votre atelier »)." }, { cle: "messages", nom: "Messages", type: "messages", min: 4, max: 6, signes: 70, aide: "« eux » = la personne qui écrit, « nous » = la marque qui répond." }],
    scenes: [{ cle: "photo1", aide: "La photo envoyée par la personne : son problème, prise au téléphone, banale." }, { cle: "photo2", aide: "La photo de la réponse : le même lieu ou le même objet, réussi." }],
    prompt: (c, f) => { const m = (c.textes.messages as Message[]) ?? []; const i1 = m.findIndex((x) => x.de === "eux"), i2 = m.findIndex((x) => x.de === "nous"); return `Editorial illustration of a conversation, light background, no app interface or status bar. ${BORD} Legible header "Exemple", then the contact name ${T(c, "contact")}. The conversation, from top to bottom, with blue bubbles on the right for the customer and light grey bubbles on the left for the reply, natural bubble tails, system font, perfectly legible: ${m.map((x, i) => `${x.de === "eux" ? "blue bubble on the right" : "grey bubble on the left"}: ${cite(x.texte)}${i === i1 ? ` followed by a rounded photo bubble on the right showing ${S(c, "photo1")} (amateur phone snapshot, flat light)` : i === i2 ? ` followed by a rounded photo bubble on the left showing ${S(c, "photo2")} (same place or object, now beautiful, warm daylight, photorealistic)` : ""}`).join("; ")}. The two photos contain no text. No input field or send button. ${regles(f)}`; },
  },
  {
    id: "reponse-ia", nom: "La question à l’assistant", famille: "natif", media: "image", mots: 45, formats: ["9:16", "4:5"], moteurs: IMG,
    idee: "Quelqu’un demande à un assistant, qui montre deux pistes et renvoie vers un vrai professionnel.",
    guide: "La question est celle que le client pose vraiment. La réponse de l’assistant montre deux pistes en images, puis avoue qu’il faut un professionnel. La dernière phrase est la décision du client. Aucun nom d’application.",
    champs: [{ cle: "question", nom: "Question", type: "texte", signes: 90, aide: "La question tapée, naturelle." }, { cle: "reponse", nom: "Réponse", type: "texte", signes: 30, aide: "Par exemple « Voici deux pistes. »" }, { cle: "aveu", nom: "Aveu", type: "texte", signes: 90, aide: "L’assistant dit ce qu’il ne peut pas faire et qui peut le faire." }, { cle: "chute", nom: "Chute", type: "texte", signes: 40, aide: "La dernière phrase de la personne." }],
    scenes: [{ cle: "photo1", aide: "La photo envoyée : l’état actuel, banal." }, { cle: "photo2", aide: "Première piste, claire." }, { cle: "photo3", aide: "Deuxième piste, plus sombre ou plus audacieuse." }],
    prompt: (c, f) => `Editorial illustration of a chat with an assistant, no app interface, no brand or app name anywhere. ${BORD} Pure black background. Clear white heading: "Exemple". From top to bottom: on the right, a rounded photo showing ${S(c, "photo1")}; under it, a dark grey bubble on the right: ${T(c, "question")}; on the left, plain white text with no bubble: ${T(c, "reponse")}; under it, two square rounded photos side by side, first ${S(c, "photo2")}, second ${S(c, "photo3")}; under them, plain white text: ${T(c, "aveu")}; then a dark grey bubble on the right: ${T(c, "chute")}. No input field or action button. The photos contain no text and are photorealistic. System font, perfectly legible. ${regles(f)}`,
  },
  {
    id: "note", nom: "La note de téléphone", famille: "natif", media: "image", mots: 45, formats: ["4:5", "9:16"], moteurs: IMG,
    idee: "Une note tapée à la va-vite, en très gros. Ça ne ressemble pas à une publicité, donc on la lit.",
    guide: "Un titre et trois à cinq lignes très courtes, comme la cible se les écrirait. L’offre complète en fin de note. Aucune faute volontaire, jamais « je ».",
    champs: [{ cle: "titre", nom: "Titre", type: "texte", signes: 30, aide: "La première ligne de la note, en gras." }, { cle: "lignes", nom: "Lignes", type: "lignes", min: 3, max: 5, signes: 40, aide: "Les lignes de la note, courtes." }],
    scenes: [],
    prompt: (c, f) => `Full-frame digital note, simple typography, no app interface, status bar, cursor or brand name. ${BORD} White page. Very large characters, system font, left-aligned on a 7% margin: the bold title ${T(c, "titre")}, then the lines of the note, one per line, regular weight, generous line spacing, the last line highlighted with a soft yellow marker background: ${L(c, "lignes")}. The rest of the page is empty white. ${regles(f)}`,
  },
  {
    id: "annotee", nom: "La photo annotée", famille: "photo", media: "image", mots: 25, formats: TOUS, moteurs: IMG,
    idee: "L’œil du professionnel, au feutre rouge sur une photo banale. On veut savoir ce qu’il voit d’autre.",
    guide: "Trois annotations courtes, de vrai professionnel, dont une drôle. La phrase du bas est écrite sur une bande de papier scotchée.",
    champs: [{ cle: "notes", nom: "Annotations", type: "lignes", min: 3, max: 4, signes: 26, aide: "Trois ou quatre annotations au feutre, très courtes." }, { cle: "bande", nom: "Bande", type: "texte", signes: 40, aide: "La phrase sur la bande de papier, en bas." }],
    scenes: [{ cle: "principale", aide: "La photo banale du lieu ou de l’objet à transformer, avec les éléments que les annotations désignent." }],
    prompt: (c, f) => { const n = (c.textes.notes as string[]) ?? []; return `Photorealistic snapshot of ${S(c, "principale")}, natural daylight, ordinary and true, full bleed. ${BORD} Drawn on top with a red felt-tip marker by a professional: a large cross over the element to remove, one rough circle, and thin arrows pointing to the right places, with these handwritten notes, neat, perfectly legible, slightly tilted, one near each element: ${n.map(cite).join(" ; ")}. At ${zoneImage(f, "90%", "74%")} of the canvas height, a strip of torn white paper held by two pieces of tape, spanning 80% of the width, with the same red handwriting: ${T(c, "bande")}. ${regles(f)}`; },
  },
  {
    id: "plan", nom: "Le plan annoté", famille: "objet", media: "image", mots: 30, formats: ["4:5", "1:1"], moteurs: IMG,
    idee: "Un plan dessiné à la main, annoté de moments de vie. Chacun y cherche sa place.",
    guide: "Trois ou quatre annotations qui racontent une vie (pas des cotes). La phrase du bas donne le sens.",
    champs: [{ cle: "notes", nom: "Annotations", type: "lignes", min: 3, max: 4, signes: 28, aide: "Des moments de vie, pas des mesures." }, { cle: "titre", nom: "Phrase", type: "texte", signes: 44, aide: "La phrase sous le plan." }],
    scenes: [{ cle: "principale", aide: "Ce que montre le plan : maison, showroom, jardin, boutique, cabine… ses zones." }],
    prompt: (c, f) => { const n = (c.textes.notes as string[]) ?? []; return `Photorealistic top-down photograph of one sheet of warm cream tracing paper on a light wooden table, soft daylight with a faint window shadow. ${BORD} On the sheet, a beautiful hand-drawn ink plan seen from above, fine black lines, delicate furniture and plants: ${S(c, "principale")}. Around it, thin hand-drawn leader lines lead to handwritten notes in black ink, elegant, perfectly legible: ${n.map(cite).join(" ; ")}. At 90% of the sheet height, centred, one sentence in a light geometric sans-serif, colour ${INK}: ${T(c, "titre")}. No other text, no measurements, no numbers. ${regles(f)}`; },
  },
  {
    id: "hier", nom: "Hier et aujourd’hui", famille: "comparaison", media: "image", mots: 16, formats: TOUS, moteurs: IMG,
    idee: "Une vieille photo tenue devant le lieu d’aujourd’hui. L’avant et l’après en une seule image.",
    guide: "Deux phrases courtes en opposition. Jamais de corps humain ni de promesse garantie. La photo tenue montre le même lieu, au même cadrage.",
    champs: [{ cle: "titre", nom: "Titre", type: "lignes", min: 2, max: 2, signes: 28, aide: "Deux phrases en opposition." }],
    scenes: [{ cle: "principale", aide: "Le lieu aujourd’hui : réussi, lumineux." }, { cle: "photo", aide: "Le même lieu hier, sur le vieux tirage." }],
    prompt: (c, f) => `${PHOTO} SCENE, full bleed: ${S(c, "principale")}. In the centre, a hand coming from below holds an old slightly faded paper photograph with rounded white edges, showing ${S(c, "photo")}, taken from exactly the same angle, so its lines align with the real place behind it. ${BORD} A soft natural dark gradient at the very bottom. TEXT: at ${zoneImage(f, "87%", "72%")} of the canvas height, left-aligned on a 7% margin, white, clean modern geometric sans-serif, medium weight, on two lines: ${L(c, "titre")}. No other text. ${regles(f)}`,
  },
  {
    id: "colonnes", nom: "Les deux colonnes", famille: "comparaison", media: "image", mots: 34, formats: TOUS, moteurs: IMG,
    idee: "À gauche, ce qu’on lui vend d’habitude, en gris. À droite, ce qu’il aurait, en couleur.",
    guide: "Un titre, puis trois lignes par colonne, qui se répondent une à une. Jamais de concurrent nommé. La colonne de droite ne dit que des faits.",
    champs: [C.etiquette, { cle: "gauche", nom: "Colonne grise", type: "lignes", min: 4, max: 4, signes: 24, aide: "Un titre, puis trois lignes." }, { cle: "droite", nom: "Colonne en couleur", type: "lignes", min: 4, max: 4, signes: 24, aide: "Un titre, puis trois lignes qui répondent." }, { cle: "offre", nom: "Offre", type: "lignes", min: 1, max: 1, signes: 48, aide: "Une ligne : la promesse des faits." }],
    scenes: [],
    prompt: (c, f) => { const g = (c.textes.gauche as string[]) ?? [], d = (c.textes.droite as string[]) ?? []; return `${ED} Flat graphic design, no photograph, no illustration, no icon. ${BORD} Background: warm ivory (${IVOIRE}), plain. (1) At ${zoneImage(f, "11%", "17%")} of the canvas height, centred, ${label(c)}. (2) From ${zoneImage(f, "20% to 76%", "24% to 66%")} of the canvas height, two columns of exactly the same size, separated by one hairline vertical rule, natural letter proportions, never condensed and never squeezed. Left column, all in warm grey #A29B8F: a title in ${SERIF}: ${cite(g[0])}, then three lines, regular, generous spacing: ${g.slice(1).map(cite).join(" ; ")}. Right column: a title in the same serif, italic, colour ${c.accent}: ${cite(d[0])}, then three lines, colour ${INK}: ${d.slice(1).map(cite).join(" ; ")}. Each line of the right column sits exactly opposite the same line of the left column. (3) At ${zoneImage(f, "84%", "74%")} of the canvas height, centred, in ${SERIF}, italic, colour ${INK}: ${L(c, "offre")}. ${BANS} ${regles(f)}`; },
  },
  {
    id: "magazine", nom: "La couverture de magazine", famille: "editorial", media: "image", mots: 25, formats: ["4:5", "9:16"], moteurs: IMG,
    idee: "Sa réalisation en couverture. Il imagine la sienne à la place.",
    guide: "Le nom du magazine est celui du client, ou un mot simple du métier, jamais un vrai magazine. Le titre est une question ou un désir. Deux petites accroches en bas, gauche et droite.",
    champs: [{ cle: "magazine", nom: "Titre du magazine", type: "texte", signes: 16, aide: "Le nom du client ou un mot du métier." }, { cle: "surtitre", nom: "Surtitre", type: "texte", signes: 26, aide: "En capitales, par exemple « NUMÉRO SPÉCIAL LYON »." }, { cle: "titre", nom: "Titre", type: "texte", signes: 34, aide: "Le grand titre de couverture." }, { cle: "coins", nom: "Accroches", type: "lignes", min: 2, max: 2, signes: 30, aide: "Deux petites accroches." }],
    scenes: [{ cle: "principale", aide: "La photo de couverture : la plus belle réalisation, plein cadre, lumière du jour." }],
    prompt: (c, f) => { const k = (c.textes.coins as string[]) ?? []; return `${PHOTO} A high-end interior or lifestyle magazine cover, full bleed photograph: ${S(c, "principale")}. ${BORD} The top 22% of the photo is calm and bright. TEXT: at ${zoneImage(f, "12%", "18%")} of the canvas height, centred, huge masthead in ${SERIF}, colour ${INK}: ${T(c, "magazine")}. In the lower part, centred, small wide-spaced capitals in the same serif, white: ${T(c, "surtitre")}; under it, a very large cover line in ${SERIF}, white: ${T(c, "titre")}; under it, at ${zoneImage(f, "89%", "76%")} of the canvas height, two legible white serif lines, one left-aligned, one right-aligned: ${cite(k[0])} and ${cite(k[1])}. A soft natural shadow at the bottom of the photo keeps the white text legible. No barcode, no price, no date, no other text. ${regles(f)}`; },
  },
];

// Chaque format charge sa fiche métier en plus des règles de lot et des références partagées.
const IMAGES_AVEC_SKILLS: Template[] = IMAGES.map((t) => ({ ...t, skills: [t.id, ...STATIQUES] }));

// ───────── Vidéo ─────────
const ACCORD = "No subtitles, no on-screen text, no letters, no logos, no watermark. No 3D render look, no CGI.";
const filmer = (c: Concept, f: Format, plan: string, fin: string) => `${plan} ${f === "9:16" ? "Vertical 9:16 framing" : f === "1:1" ? "Square framing" : "Portrait 4:5 framing"}, photorealistic, bright natural daylight, refined warm grade, shot on a full-frame cinema camera, shallow but natural depth of field, real skin, real materials. ${fin} LOCKS: one single continuous shot, the same people, clothes and place from the first to the last frame; every action named here is really performed, in full. Strictly exclude: ${ACCORD}`;
const MO: MoteurId[] = ["motion"];
const FI: MoteurId[] = ["kie", "fal"];
const V: Champ[] = [C.etiquette, { cle: "titre", nom: "Titre", type: "lignes", min: 2, max: 3, signes: 24, aide: "Deux ou trois lignes courtes, dites au rythme de l’image." }, C.offre, { cle: "appel", nom: "Appel", type: "texte", signes: 34, aide: "L’action, en une phrase : « Voir si votre zone est libre »." }];
/** Le conducteur lisible d'une vidéo Motion (ce que l'écran montre et ce que l'agent relit). */
const conducteur = (nom: string, pas: string[]) => `Motion « ${nom} », rendu sur place (texte exact, aucun modèle d’image sur les mots).\n${pas.filter(Boolean).map((x, i) => `${i + 1}. ${x}`).join("\n")}`;

const VIDEOS: Template[] = [
  {
    id: "motion-chiffre", pro: true, nom: "Le chiffre qui monte", famille: "motion", media: "video", mots: 25, formats: TOUS, moteurs: MO, skills: MOTION, duree: 9,
    idee: "Le compteur monte jusqu’à la promesse, puis le monde passe du gris à la couleur du métier.",
    guide: "Une seule coupe franche, sur le chiffre atteint. La première phrase est le manque, dit sans le nommer ; ensuite le résultat.",
    champs: [C.etiquette, { cle: "manque", nom: "Le manque", type: "lignes", min: 1, max: 2, signes: 26, aide: "La situation d’aujourd’hui, montrée par sa conséquence (« Mardi, 10 h. » / « Personne. »)." }, { cle: "chiffre", nom: "Chiffre", type: "texte", signes: 8, aide: "Le chiffre des faits." }, { cle: "unite", nom: "Unité", type: "lignes", min: 1, max: 2, signes: 28, aide: "L’unité, puis la période." }, { cle: "garantie", nom: "Garantie", type: "texte", signes: 44, aide: "La garantie courte des faits." }, { cle: "appel", nom: "Appel", type: "texte", signes: 34, aide: "L’action, en une phrase." }],
    scenes: [], motion: { genre: "chiffre", duree: 9 },
    prompt: (c) => conducteur("Le chiffre qui monte", [`0 à 2,6 s, monde gris : ${L(c, "manque")}`, `2,6 s, coupe franche vers la couleur ${c.accent}`, `2,6 à 6,4 s, le compteur monte à ${T(c, "chiffre")}, puis ${L(c, "unite")}`, `6,4 à 9 s : ${T(c, "garantie")}, puis ${T(c, "appel")}`]),
  },
  {
    id: "motion-notifications", pro: true, nom: "23 h 12, ça sonne", famille: "motion", media: "video", mots: 45, formats: ["9:16", "4:5"], moteurs: MO, skills: MOTION, duree: 10,
    idee: "Un téléphone posé dans le noir. Les demandes tombent une à une.",
    guide: "Trois notifications du métier, sobres. « Exemple » reste à l’image. La chute dit qui a répondu.",
    champs: [{ cle: "heure", nom: "Heure", type: "texte", signes: 5, aide: "23:12" }, { cle: "date", nom: "Date", type: "texte", signes: 20, aide: "Par exemple « Mardi 8 décembre »." }, { cle: "notifs", nom: "Notifications", type: "notifs", min: 3, max: 3, signes: 46, aide: "Trois notifications : titre court, détail." }, { cle: "titre", nom: "Titre", type: "lignes", min: 2, max: 3, signes: 24, aide: "La chute." }, C.offre, { cle: "appel", nom: "Appel", type: "texte", signes: 34, aide: "L’action." }],
    scenes: [{ cle: "principale", aide: "Le fond d’écran : le lieu du métier à l’heure bleue, calme." }],
    motion: { genre: "notifications", duree: 10, fond: (c) => `Photorealistic photograph, full bleed, smartphone wallpaper: ${S(c, "principale")}, at blue hour, soft, elegant, quiet, darker in the lower half. Absolutely no text, no letter, no number, no logo, no phone, no interface anywhere. ${BORD}` },
    prompt: (c) => conducteur("23 h 12, ça sonne", [`Fond : ${S(c, "principale")}`, `0 à 6 s : ${T(c, "heure")}, les trois notifications arrivent : ${((c.textes.notifs as Paire[]) ?? []).map((n) => `${cite(n.titre)} / ${cite(n.texte)}`).join(" ; ")}`, `6 à 10 s : ${L(c, "titre")}, puis ${L(c, "offre")} et ${T(c, "appel")}`]),
  },
  {
    id: "motion-conversation", nom: "La conversation qui s’écrit", famille: "motion", media: "video", mots: 50, formats: ["9:16", "4:5"], moteurs: MO, skills: MOTION, duree: 13,
    idee: "Les bulles arrivent, les trois points hésitent, la réponse tombe.",
    guide: "Cinq messages, une petite histoire, une chute. Ne jamais prétendre que l’échange est réel.",
    champs: [{ cle: "contact", nom: "En-tête", type: "texte", signes: 24, aide: "Le nom en haut : l’établissement (« Votre boutique »), jamais une vraie personne." }, { cle: "messages", nom: "Messages", type: "messages", min: 4, max: 5, signes: 64, aide: "« eux » écrit, « nous » répond." }, { cle: "titre", nom: "Chute", type: "lignes", min: 2, max: 2, signes: 26, aide: "Deux lignes, sur la carte finale." }, C.offre, { cle: "appel", nom: "Appel", type: "texte", signes: 34, aide: "L’action." }],
    scenes: [], motion: { genre: "conversation", duree: 13 },
    prompt: (c) => conducteur("La conversation qui s’écrit", [`0 à 9 s, les messages : ${((c.textes.messages as Message[]) ?? []).map((m) => `${m.de} ${cite(m.texte)}`).join(" ; ")}`, `9 à 13 s : ${L(c, "titre")}, ${L(c, "offre")}, ${T(c, "appel")}`]),
  },
];

const VIDEOS_AVEC_SKILLS: Template[] = VIDEOS.map((t) => ({ ...t, skills: [t.id, ...t.skills] }));
export const TEMPLATES: Template[] = [...NATIFS, ...NATIFS_2, ...IMAGES_AVEC_SKILLS, ...VIDEOS_PLUS, ...VIDEOS_AVEC_SKILLS];
const PAR_ID = new Map(TEMPLATES.map((t) => [t.id, t]));
export const templateParId = (id: string | null | undefined): Template | undefined => (id ? PAR_ID.get(id) : undefined);
/** Le nom d'un template ; une création importée peut en porter un qui n'existe plus ici. */
export const nomTemplate = (id: string) => PAR_ID.get(id)?.nom ?? "Créative importée";

/** Ceux qu'on peut tirer au sort : pas un qui demande une vraie matière (une photo, une vidéo), ni un retiré du choix courant. */
export const tirable = (t: Pick<Template, "id" | "pro" | "grandPublic" | "surChoix">, _genre?: string | null) => !t.surChoix && !archive(t.id);

/** Les templates qu'un moteur sait produire dans ce format. Le moteur Motion rend seulement ses scènes ; l'agent ne se tire jamais au sort. */
export function templatesPour(media: Media, moteur: MoteurId | null, format?: Format): Template[] {
  return TEMPLATES.filter((t) => t.media === media && (!format || t.formats.includes(format))
    && (moteur ? t.moteurs.includes(moteur) || (media === "video" && moteur !== "agent" && moteur !== "motion" && t.moteurs.includes("motion")) : !t.moteurs.includes("agent")));
}

/**
 * Le tirage au sort : N templates pour N créatives, en suivant la règle de diversité du skill (N ≤ 4 : familles toutes différentes
 * si possible ; 5 à 8 : au moins 4 familles ; 9 et plus : au moins 6 familles, un même template deux fois au plus). On distribue les
 * familles à tour de rôle, dans un ordre mélangé.
 */
export function tirer(liste: Template[], n: number, hasard: () => number = Math.random): Template[] {
  const melanger = <X,>(xs: X[]) => { const r = [...xs]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [r[i], r[j]] = [r[j]!, r[i]!]; } return r; };
  if (!liste.length) return [];
  const sortie: Template[] = [];
  while (sortie.length < n) {
    const parFamille = new Map<string, Template[]>();
    for (const t of melanger(liste)) parFamille.set(t.famille, [...(parFamille.get(t.famille) ?? []), t]);
    let groupes = melanger([...parFamille.values()]);
    while (groupes.length && sortie.length < n) {
      for (const g of groupes) { const t = g.shift(); if (t && sortie.length < n) sortie.push(t); }
      groupes = groupes.filter((g) => g.length);
    }
  }
  return sortie;
}
/** Choisis à la main : ils se répètent à tour de rôle jusqu'au nombre demandé (des variations d'un même template). */
export const repartir = (choisis: Template[], n: number): Template[] => Array.from({ length: n }, (_, i) => choisis[i % choisis.length]!);
