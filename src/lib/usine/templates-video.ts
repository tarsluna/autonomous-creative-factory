import { PRIX_GROK_SECONDE } from "./templates-drama";
import { cite, lignes } from "./blocs";
import type { Faits } from "./contexte";
import type { Template } from "./templates";
import type { Champ, Concept, Format, MoteurId, Textes } from "./types";

/**
 * Les templates vidéo : face caméra, film, dessin animé, chanson, motion. Même contrat que templates.ts : le rédacteur écrit
 * les textes et les scènes, la consigne finale est écrite ici, jamais par lui. Un skill par template, dans
 * content/usine/skills/templates/<id>.md. Ce qui dépasse « un film puis la carte » (image de départ, voix, musique, habillage) est
 * décrit par `recette` et joué par moteurs/recette.ts. Ce fichier ne dépend que des blocs (pur) : l'écran peut le lire.
 */
/** La durée réelle du film en secondes, ou ses coupes (le début de chaque plan, puis la fin). */
export type Temps = number | number[];
export type GenreHabillage = "bandeau" | "legendes" | "soustitres" | "partage";
export type Recette = {
  /** Microfiction verticale avec dialogue témoin et appel posé sur le dernier geste. */
  grok?: boolean;
  /** Une image faite avant le film : sa première image (`depart`) ou la planche de son personnage (`reference`). */
  image?: { usage: "depart" | "reference"; prompt: (c: Concept, f: Format) => string; format?: (f: Format) => Format };
  /** Le cadre du film quand il n'est pas celui du format (les moitiés d'un écran partagé sont en paysage). */
  cadre?: (f: Format) => string;
  /** Un second film, tourné depuis la même image de départ. */
  second?: (c: Concept, f: Format, temps?: Temps) => string;
  /** La voix off (ElevenLabs par Kie), phrase par phrase : le film prend sa durée et ses coupes. */
  voix?: (c: Concept) => string[];
  /** La musique (Eleven Music pour le chant, Suno possible pour un instrumental) : une chanson si elle a des paroles, sinon un instrumental sous la voix. */
  musique?: { style: (c: Concept) => string; paroles?: (c: Concept) => string };
  /** Ce que le moteur Motion pose sur le film (vrai texte, jamais généré). */
  habillage?: GenreHabillage;
  /** Les phrases dites ou chantées, dans l'ordre : elles deviennent les sous-titres, calés sur ce qu'on entend. */
  dits?: (c: Concept) => string[];
  sous?: "ugc" | "sobre" | "karaoke";
  /**
   * Le b-roll de la banque vidéo (moteurs/broll.ts), une recherche en anglais par phrase dite (scène `broll`). `part` : la part du
   * film qu'il couvre au moins. 0,5 pour un face caméra. Le visage tient l’accroche et la fin.
   * Sans plan pertinent, le film conserve le visage ou des inserts animés. 1 couvre tout le film en plans de banque.
   */
  broll?: { part: number; requetes: (c: Concept) => string[] };
};
/** Un film tout en plans de banque : rien n'est filmé chez Kie, recherche automatique sans clé. */
export const toutBroll = (t: Pick<Template, "recette">) => (t.recette?.broll?.part ?? 0) >= 1;
/** Crédits Kie attendus : image 18, film 28 par seconde en 480p (aucun pour un film tout en b-roll), chanson ou instrumental 12, voix et écoute quelques crédits. Pexels est gratuit. */
export function coutRecette(t: Template): number {
  const r = t.recette ?? {};
  if (r.grok) return PRIX_GROK_SECONDE * (t.duree ?? 10) + 3;
  return (r.image ? 18 : 0) + (toutBroll(t) ? 0 : 28 * (t.duree ?? 5) * (r.second ? 2 : 1)) + (r.musique ? 12 : 0) + (r.voix ? 6 : 0) + (r.dits ? 2 : 0);
}

const T = (c: Concept, k: string) => cite(c.textes[k] ?? "");
const S = (c: Concept, k: string) => (c.scenes[k] ?? "").replace(/"/g, "").trim();
const tab = (c: Concept, k: string): string[] => { const v = c.textes[k]; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && Boolean(x.trim())) : typeof v === "string" && v.trim() ? [v] : []; };
const CADRE: Record<Format, string> = { "9:16": "vertical 9:16", "4:5": "portrait 3:4", "1:1": "square 1:1", "16:9": "landscape 16:9" };
const sec = (x: number) => String(Math.round(x * 10) / 10);
/** Les coupes d'un film : celles qu'on donne, sinon la durée découpée selon des parts fixes. */
const total = (temps: Temps | undefined, defaut: number) => (Array.isArray(temps) ? temps[temps.length - 1] ?? defaut : temps ?? defaut);
const coupes = (temps: Temps | undefined, defaut: number, parts: number[]): number[] => (Array.isArray(temps) && temps.length === parts.length ? temps : parts.map((p) => total(temps, defaut) * p));
/** Les mots qui appellent une personne qui parle face à l'objectif : ce n'est pas du b-roll (recherches Pexels, titres des vidéos, contrôles). */
export const VISAGE_QUI_PARLE = /^(talk|talks|talking|speak|speaks|speaking|speaker|speech|interview|interviews|interviewing|vlog|vlogs|vlogger|vlogging|selfie|portrait|portraits|face|faces|facial|headshot|podcast|presenter|presenting|influencer|webcam|lecture|explaining|conversation|chatting|microphone|singing)$/;
/** Les recherches b-roll d'un concept, en anglais : une par phrase dite, séparées par « | » dans la scène `broll`. */
export const requetesBroll = (c: Concept): string[] => S(c, "broll").split(/\s*\|\s*|\n+/).map((x) => x.trim()).filter(Boolean);
/** La scène des recherches b-roll, nommée phrase par phrase pour le rédacteur. */
export const BROLL = (phrases: string): { cle: string; aide: string } => ({ cle: "broll", aide: `Écris une recherche vidéo en anglais par phrase (${phrases}), dans l’ordre, séparées par « | ». 2 à 6 mots. Reprends l’objet nommé et le geste qui le transforme, un seul lieu et une lumière cohérente. Alterne détail puis plan plus large. Exemple « hands sanding oak worktop | oak kitchen worktop installation ». Aucune personne qui parle, aucun portrait ou logo. Un geste illustre le métier, sans simuler un résultat client.` });
const PRISE = "Start mid-gesture. First spoken word within 0.25 s, no intro. Keep eyes in the upper third, mouth above mid-frame, action in the middle two thirds, lower third clear for post. Speak only the quoted dialogue, no overlapping voices, with a brief breath between thoughts. Land the last syllable before a short natural hold. No music, title or graphics in the source.";

const conducteur = (nom: string, pas: string[]) => `Motion « ${nom} », rendu sur place (texte exact, aucun modèle d’image sur les mots).\n${pas.filter(Boolean).map((x, i) => `${i + 1}. ${x}`).join("\n")}`;

const TOUS: Format[] = ["4:5", "9:16", "1:1"];
const VERT: Format[] = ["9:16", "4:5"];
const FILM: MoteurId[] = ["vidlab", "kie", "fal"];
const KIE: MoteurId[] = ["kie"];
const sk = (id: string) => [id, "videos-courtes", "controle-qualite", "annonce-meta"];
const ETIQUETTE: Champ = { cle: "etiquette", nom: "Étiquette", type: "texte", aide: "La cible en capitales, 1 à 4 mots : le métier à qui la publicité parle.", signes: 34 };
const OFFRE: Champ = { cle: "offre", nom: "Offre", type: "lignes", min: 1, max: 2, signes: 46, aide: "Carte finale. Deux lignes : le résultat chiffré des faits, puis la garantie courte des faits. Mot pour mot, rien d’inventé. Sans chiffre dans les faits : la promesse, sans chiffre." };
const APPEL: Champ = { cle: "appel", nom: "Appel", type: "texte", signes: 34, aide: "L’action, en une phrase : « Voir si votre zone est libre »." };
/** La carte de fin, commune : un titre, l'offre, l'appel. */
const fin = (aide: string, max = 2): Champ[] => [{ cle: "titre", nom: "Titre de la carte", type: "lignes", min: 2, max, signes: 26, aide }, OFFRE, APPEL];
const FORTS: Champ = { cle: "mots_forts", nom: "Mots forts", type: "lignes", min: 1, max: 3, signes: 14, facultatif: true, aide: "Un à trois mots dits dans le film, écrits à l’identique : ils passent en or dans les sous-titres. Jamais un prix." };

export const VIDEOS_PLUS: Template[] = [
  // ───────── Face caméra (personnes inventées, voix finales ElevenLabs) ─────────
  {
    id: "ugc-porte-parole", nom: "Le conseil en selfie", famille: "ugc", media: "video", mots: 60, formats: VERT, moteurs: FILM, skills: sk("ugc-porte-parole"), duree: 12, son: true,
    idee: "Une personne inventée interpelle la cible en selfie. Un geste montre la différence, la personne revient pour dire l’appel.",
    guide: "Une seule prise de douze secondes. La personne parle POUR la marque et vouvoie : jamais une cliente, jamais un avis, jamais « je » qui raconte un achat. Dès les trois premières secondes, nommer l’objet ou l’heure qui fait reconnaître la scène. Un geste vérifiable explique la différence. Trente mots au plus en tout. Une seule action, dite et reprise sur la carte.",
    champs: [ETIQUETTE, { cle: "accroche", nom: "Accroche", type: "texte", signes: 80, aide: "La première phrase dite : une situation observée (« Samedi, neuf heures. Qui ouvre déjà sa boutique ? »). 13 mots au plus." },
      { cle: "paroles", nom: "Paroles", type: "lignes", min: 2, max: 2, signes: 90, aide: "Ligne 1 : la différence, ce que fait la marque. Ligne 2 : l’appel dit (« Cliquez en dessous, on regarde si votre zone est libre. »). 9 mots par ligne." }, FORTS, ...fin("Carte finale : la promesse.", 3)],
    scenes: [{ cle: "personne", aide: "La personne (âge en chiffres, 23 à 35 ans, allure, vêtements simples), le lieu (rue française, voiture à l’arrêt, atelier), la lumière du jour. Peau réelle, sourire franc." }, BROLL("l’accroche, la ligne 1, la ligne 2")],
    recette: { habillage: "soustitres", sous: "ugc", dits: (c) => [...tab(c, "accroche"), ...tab(c, "paroles")], broll: { part: 0.5, requetes: requetesBroll } },
    prompt: (c, f) => `Selfie video filmed with the front camera of a smartphone held at arm's length, ${CADRE[f]} framing, UGC style, natural handheld tremor, small framing corrections, mild wide-angle distortion, never stabilized, photorealistic, natural daylight, real skin texture with visible pores, flyaway hairs, no retouching, no beauty filter. ${S(c, "personne")}. One continuous take. ${PRISE} The person looks straight into the lens and says in natural, lively, conversational French, like talking to a friend: ${T(c, "accroche")} short breath ${tab(c, "paroles").map(cite).join(" short pause ")} Natural lip sync on every syllable, lively expressions, small head movements, one hand gesture. Real room tone, no music. LOCKS: same person, same clothes, same place from the first to the last frame. Strictly exclude: subtitles, on-screen text, readable signs, logos, watermark, celebrity likeness, 3D render look.`,
  },
  {
    id: "micro-trottoir", nom: "Le micro-trottoir", famille: "ugc", media: "video", mots: 50, formats: VERT, moteurs: FILM, skills: sk("micro-trottoir"), duree: 12, son: true, je: true,
    idee: "Une question dans la rue, un passant inventé répond par son comportement d’acheteur. La carte retourne la question à la cible.",
    guide: "Une fiction : le passant ne parle jamais de la marque, il dit ce que font les acheteurs. Il peut dire « je ». Aucun avis, aucun chiffre, aucune marque dans sa bouche. La question nomme le geste de l’acheteur dès le premier souffle. La réponse montre le geste, puis la relance en donne la conséquence. Viser 26 à 29 mots au total.",
    champs: [ETIQUETTE, { cle: "question", nom: "Question", type: "texte", signes: 70, aide: "Une question qu’on poserait vraiment à un inconnu. 12 mots au plus." }, { cle: "reponse", nom: "Réponse", type: "texte", signes: 120, aide: "Ce que répond le passant : son comportement d’acheteur, en mots de tous les jours. 18 mots au plus." },
      { cle: "relance", nom: "Relance", type: "texte", signes: 60, aide: "Une phrase de plus, la plus honnête. 9 mots au plus." }, ...fin("Carte finale : la question retournée vers la cible.")],
    scenes: [{ cle: "passant", aide: "Le passant : âge, allure, vêtements de saison, ce qu’il porte (sac de courses, casque de vélo). Un adulte ordinaire." }, { cle: "rue", aide: "Une rue commerçante française ordinaire, un marché, une sortie de gare. Lumière du jour. Aucune enseigne lisible, aucun monument." }, BROLL("la question, la réponse, la relance")],
    recette: { habillage: "soustitres", sous: "ugc", dits: (c) => [...tab(c, "question"), ...tab(c, "reponse"), ...tab(c, "relance")], broll: { part: 0.5, requetes: requetesBroll } },
    prompt: (c, f, d) => { const k = coupes(d, 12, [0, 0.75, 1]); return `Street interview shot on a smartphone, ${CADRE[f]} framing, UGC style, handheld by the interviewer at chest height with slight camera shake and one small reframe, photorealistic, overcast daylight, real skin, no beauty filter. ${PRISE} Location: ${S(c, "rue")}. Subject: ${S(c, "passant")}, framed chest-up, slightly off-centre. A right hand holding a foam-covered reporter microphone enters from the lower left edge of the frame, five fingers; the interviewer is never seen. Shot 1 (${sec(k[0]!)}-${sec(k[1]!)} s): an off-screen voice asks in natural conversational French: ${T(c, "question")} The subject thinks for half a second, then answers in natural, relaxed French, looking at the interviewer just beside the lens: ${T(c, "reponse")} Shot 2 (${sec(k[1]!)}-${sec(k[2]!)} s, hard cut, tighter framing on the face): the subject adds with a small honest smile: ${T(c, "relance")} Natural lip sync, natural micro-expressions, real street ambience, passers-by out of focus in the background. LOCKS: same person, same clothes, same street in both shots. Strictly exclude: subtitles, on-screen text, readable signs, logos, watermark, channel branding on the microphone, celebrity likeness, 3D render look.`; },
  },
  {
    id: "podcast-extrait", nom: "L’extrait de podcast", famille: "ugc", media: "video", mots: 50, formats: VERT, moteurs: FILM, skills: sk("podcast-extrait"), duree: 14, son: true,
    idee: "Deux personnes inventées, deux micros : une question naïve, une réponse à contre-pied sur le métier.",
    guide: "Une fiction : l’émission n’existe pas, personne n’y joue un expert réel. L’invité parle de façon générale (« l’un », « l’autre », « on ») : ni titre, ni étude citée, ni témoignage, ni « je » qui raconte un résultat. Ouvre sur une question de métier qui tient en trois secondes. L’invité répond par un contre-pied, puis en montre la raison par un geste. Viser 30 à 33 mots au total.",
    champs: [ETIQUETTE, { cle: "question", nom: "Question", type: "texte", signes: 80, aide: "La question de l’hôte, naïve et directe. 13 mots au plus." }, { cle: "reponse", nom: "Réponse", type: "lignes", min: 2, max: 2, signes: 110, aide: "Ligne 1 : le contre-pied. Ligne 2 : la raison, concrète. 30 mots en tout." }, ...fin("Carte finale : la phrase à retenir.")],
    scenes: [{ cle: "invite", aide: "L’invité : âge, allure, vêtements, attitude. Quelqu’un du métier ou d’à côté, crédible." }, { cle: "hote", aide: "L’hôte : âge, allure. Différent de l’invité au premier coup d’œil." }, { cle: "studio", aide: "Le studio : couleurs, matières, lumière. Aucun logo, aucun nom d’émission, aucune enseigne lumineuse à texte." }, BROLL("la question, la réponse ligne 1, la réponse ligne 2")],
    recette: { habillage: "soustitres", sous: "ugc", dits: (c) => [...tab(c, "question"), ...tab(c, "reponse")], broll: { part: 0.5, requetes: requetesBroll } },
    prompt: (c, f, d) => { const k = coupes(d, 14, [0, 0.25, 0.86, 1]), r = tab(c, "reponse"); return `Video podcast clip, ${CADRE[f]} framing, photorealistic, warm soft studio lighting, shallow depth of field. ${PRISE} Set: ${S(c, "studio")}, two broadcast microphones on boom arms, two armchairs facing each other. Host: ${S(c, "hote")}. Guest: ${S(c, "invite")}. Shot 1 (${sec(k[0]!)}-${sec(k[1]!)} s, wide profile two-shot): the host leans in and asks in natural conversational French: ${T(c, "question")} Shot 2 (${sec(k[1]!)}-${sec(k[2]!)} s, hard cut, close-up on the guest, microphone in the foreground): the guest answers calmly in natural French, with a slight knowing smile: ${r.map(cite).join(" short pause ")} Shot 3 (${sec(k[2]!)}-${sec(k[3]!)} s, back to the wide shot): the host nods and gives a short laugh. Natural lip sync, natural hand gestures, quiet room tone, no music. LOCKS: same two people, same clothes, same set in every shot; the host's lips do not move while the guest speaks. Strictly exclude: subtitles, on-screen text, show logo, neon sign with letters, brand on microphones or headphones, watermark, celebrity likeness, 3D render look.`; },
  },
  // ───────── Film (un plan généré, son du film) ─────────
  {
    id: "pov-metier", nom: "Dans vos yeux", famille: "film", media: "video", mots: 30, formats: VERT, moteurs: FILM, skills: sk("pov-metier"), duree: 10, son: true,
    idee: "Caméra subjective : on voit par les yeux du patron la journée qui se passe bien. Un bandeau « POV : … », aucun visage.",
    guide: "Le bandeau commence par « POV : », au vouvoiement, et montre le résultat désiré, jamais la galère. Trois temps dans le plan : un geste d’ouverture, quelque chose arrive, on accueille. Des mains, aucun visage, aucun écran lisible.",
    champs: [ETIQUETTE, { cle: "pov", nom: "Bandeau", type: "lignes", min: 1, max: 2, signes: 30, aide: "Le bandeau posé sur le film. Commence par « POV : ». Un moment, un fait. Sans chiffre : « samedi matin », pas une heure." }, ...fin("Carte finale : ce qui rend cette journée possible.")],
    scenes: [{ cle: "plan", aide: "Les trois temps, dans l’ordre : ce que font les mains, ce qui entre dans le champ. Le lieu, les matières, la lumière. Mains d’adulte (manches, montre). Aucun texte lisible." }],
    recette: { habillage: "bandeau" },
    prompt: (c, f) => `First-person point-of-view shot, ${CADRE[f]} framing, as if filmed by a camera at eye level: we only see the forearms and hands of the person, never their face or a reflection; the camera itself is never visible. Photorealistic, bright natural daylight, natural handheld head movement, wide lens like the human field of view, no slow-motion, no cinematic grading. The first frame is already mid-gesture. One single continuous shot in three beats: ${S(c, "plan")}. The hands perform each action in full, with five fingers and natural skin. Ambient sound only: footsteps, door, objects, room tone. Nobody speaks: no voice, no words, no music. LOCKS: same hands, same sleeves, same place from the first to the last frame. Strictly exclude: subtitles, on-screen text, readable screens or signs, logos, watermark, mirror reflections of the camera, 3D render look.`,
  },
  {
    id: "asmr-matiere", nom: "Le geste qui apaise", famille: "film", media: "video", mots: 25, formats: TOUS, moteurs: FILM, skills: sk("asmr-matiere"), duree: 8, son: true, recette: {},
    idee: "Très gros plan, un geste lent du métier, son seul bruit. Puis la carte dit pourquoi on nous l’a montré.",
    guide: "Le geste montré EST le métier de la cible, jamais un objet hors sujet. Un seul geste, déjà commencé à la première image, fini avant la carte. Aucun texte pendant le film : le titre de la carte relie le geste à l’offre.",
    champs: [ETIQUETTE, ...fin("Carte finale : le lien entre le geste et l’offre (« Votre métier, / c’est ce geste. »).", 3)],
    scenes: [{ cle: "plan", aide: "La matière, l’outil, le geste du début à la fin, la lumière, le son attendu. Un seul geste ; dire ce qui marque la fin." }, { cle: "registre", aide: "Un seul mot : « real » (photoréaliste, par défaut) ou « glass » (l’objet du métier en verre coloré, tranché net)." }],
    prompt: (c, f) => (/^\W*(glass|verre)/i.test(S(c, "registre"))
      ? `Extreme macro close-up, ${CADRE[f]} framing, hyper-detailed studio shot on a clean pale surface, soft top light: ${S(c, "plan")}, made entirely of translucent coloured glass with fine internal reflections. A sharp steel knife slices it slowly and cleanly in one motion; the cut face is solid glass and the slice falls with a clear ring. One single continuous shot. SOUND: crisp glass-cutting ASMR, a clean ring when the slice lands; no music, no voice. Strictly exclude: text, logos, watermark, hands with deformed fingers, shattering, blood, food.`
      : `Extreme macro close-up, ${CADRE[f]} framing, photorealistic, one single continuous shot, the action has already started on the first frame and the tool already touches the material: ${S(c, "plan")}. Slow, careful, steady, perfectly smooth motion, the camera glides at the same speed as the gesture, very shallow depth of field, soft raking daylight revealing texture, real materials, real skin on the fingertips. The gesture is completed in full before the last frame. SOUND: only the crisp, close, detailed sound of this exact material and tool, recorded very near, with a small satisfying final click or chime; absolutely no music, no voice, no ambience. Strictly exclude: subtitles, on-screen text, logos, watermark, fast cuts, camera shake, 3D render look.`),
  },
  {
    id: "produit-geant", nom: "L’objet géant en ville", famille: "film", media: "video", mots: 25, formats: VERT, moteurs: FILM, skills: sk("produit-geant"), duree: 8, son: true, recette: {},
    idee: "L’objet du métier, immense, posé dans une rue française, filmé comme au téléphone par un passant.",
    guide: "On sait que c’est faux et on regarde quand même. L’objet est l’emblème du métier ; la chute de la carte relie sa taille à l’offre (être remarqué). Ne jamais écrire ni laisser entendre que la scène a eu lieu. Aucun monument, aucune enseigne, aucun danger.",
    champs: [ETIQUETTE, ...fin("Carte finale : la chute, qui relie la taille de l’objet à l’offre (« Il existe plus simple / pour qu’on vous remarque. »).", 3)],
    scenes: [{ cle: "plan", aide: "L’objet (lequel, matière, couleur), sa hauteur en mètres à côté d’un adulte de 1,75 m, où il est posé dans une rue française ordinaire, ce qu’il fait, comment réagissent les passants." }],
    prompt: (c, f) => `Smartphone footage filmed by a passer-by on a pavement, ${CADRE[f]} framing, handheld with natural small shakes, photorealistic, daylight, slight lens distortion of a phone camera. An ordinary French city street or square with stone buildings and plane trees, no landmark. ${S(c, "plan")}. The camera starts at street level with the giant object already partly in frame, then tilts up to reveal it in full; the object has real weight, casts a correct shadow on the buildings and reflects the sky; its scale stays consistent with people, cars and windows. Overcast or open-shade light, a clear contact shadow on the ground, a lamppost or a passer-by partly in front of its base, its colours slightly muted by the air. In the last two seconds passers-by stop, look up and one raises a phone. One single continuous shot. Ambient city sound, a deep creak from the object, a few distant gasps and laughs. Nobody speaks: no words, no music. Strictly exclude: subtitles, on-screen text, readable shop signs, logos, brand names, watermark, famous monuments, damage to buildings, panic, injured people.`,
  },
  // ───────── Motion (aucun modèle sur les mots) ─────────
  {
    id: "kinetic-typo", nom: "Les mots qui frappent", famille: "motion", media: "video", mots: 45, formats: TOUS, moteurs: ["motion"], skills: sk("kinetic-typo"), duree: 12,
    idee: "Quatre à six phrases mot à mot, une bascule de couleur, un mot en italique. Le texte seul, le format le mieux prouvé.",
    guide: "Trois lignes de problème, puis deux ou trois de réponse : une idée par ligne, cinq mots au plus, et chaque ligne fait avancer. Ni capitales, ni jargon. Le mot fort est écrit à l’identique dans une des lignes de réponse.",
    champs: [ETIQUETTE, { cle: "phrases", nom: "Phrases", type: "lignes", min: 4, max: 6, signes: 30, aide: "Trois lignes de problème, puis deux ou trois de réponse. Une idée par ligne." }, { cle: "mot_fort", nom: "Mot fort", type: "texte", signes: 16, aide: "Un mot présent dans une des phrases de réponse, écrit à l’identique : il passe en italique." }, ...fin("Carte finale.")],
    scenes: [], motion: { genre: "typo", duree: 12 },
    prompt: (c) => conducteur("Les mots qui frappent", [`Monde gris, mot à mot : ${tab(c, "phrases").slice(0, 3).map(cite).join(" / ")}`, `Coupe franche vers la couleur ${c.accent} : ${tab(c, "phrases").slice(3).map(cite).join(" / ")} (en italique : ${T(c, "mot_fort")})`, `Carte : ${lignes(c.textes.titre ?? "")}, ${lignes(c.textes.offre ?? "")}, ${T(c, "appel")}`]),
  },
  {
    id: "tableau-blanc", nom: "Le dessin qui explique", famille: "motion", media: "video", mots: 60, formats: TOUS, moteurs: ["motion"], skills: sk("tableau-blanc"), duree: 21,
    idee: "Une question, trois dessins au feutre qui se tracent, deux flèches. Le mécanisme de l’offre en vingt secondes.",
    guide: "Une vraie question (« Comment… », « Pourquoi… »), puis trois étapes exactement : un titre d’un ou deux mots (verbe ou nom) et ce que la cible reçoit, jamais l’outil. Aucun jargon, aucune promesse dans un titre d’étape.",
    champs: [ETIQUETTE, { cle: "question", nom: "Question", type: "texte", signes: 44, aide: "La question que se pose la cible. Commence par « Comment » ou « Pourquoi »." }, { cle: "etapes", nom: "Étapes", type: "paires", min: 3, max: 3, signes: 44, aide: "Trois étapes : un titre de 18 signes au plus (verbe à l’infinitif ou nom), et un texte qui dit ce qui se passe, vu de la cible." }, ...fin("Carte finale.")],
    scenes: [1, 2, 3].map((i) => ({ cle: `dessin${i}`, aide: `Le dessin au trait de l’étape ${i}, 8 à 15 mots : un objet simple du métier (vitrine, téléphone, poignée de main, agenda, porte). Jamais de texte, jamais de visage détaillé.` })),
    // Une seule image carrée pour les trois dessins : un par quart, la scène les découpe.
    motion: { genre: "tableau", duree: 21, format: "1:1", fond: (c) => `Three separate simple hand-drawn line illustrations made with a black felt-tip marker on a pure white background, laid out on a 2 by 2 grid of four equal square quadrants. Top-left quadrant: ${S(c, "dessin1")}. Top-right quadrant: ${S(c, "dessin2")}. Bottom-left quadrant: ${S(c, "dessin3")}. The bottom-right quadrant stays completely empty and white. Each drawing is centred in its own quadrant, fills about 70% of it and never touches or crosses its edges, with clear empty white space between the drawings. Loose, confident, slightly imperfect strokes of the same even thickness in the three drawings, like quick sketches on a whiteboard. Flat, no shading, no colour, no grey, no texture, no frame, no grid line, no dividing line. Absolutely no text, no letters, no numbers, no logo.` },
    prompt: (c) => conducteur("Le dessin qui explique", [`La question s’écrit : ${T(c, "question")}`, ...((c.textes.etapes ?? []) as { titre: string; texte: string }[]).map((e, i) => `Dessin ${i + 1} (${S(c, `dessin${i + 1}`)}) : ${cite(e?.titre)} / ${cite(e?.texte)}`), `Carte : ${lignes(c.textes.titre ?? "")}, ${lignes(c.textes.offre ?? "")}, ${T(c, "appel")}`]),
  },
  // ───────── Dessin animé ─────────
  {
    id: "pate-a-modeler", nom: "Le métier en pâte à modeler", famille: "cartoon", media: "video", mots: 25, formats: TOUS, moteurs: FILM, skills: sk("pate-a-modeler"), duree: 10, son: true, recette: {},
    idee: "La boutique miniature en pâte à modeler se remplit image par image. Fait main, tendre, à part dans le fil.",
    guide: "Un décor miniature du métier, vide au départ, qui se remplit : compter les éléments (« three small clay customers »). Aucun texte ni chiffre modelé, aucun personnage triste. Le titre de la carte dit simplement ce que le film vient de montrer.",
    champs: [ETIQUETTE, ...fin("Carte finale : ce que le film vient de montrer, dit simplement (« Une boutique qui se remplit, / ça se prépare. »).", 3)],
    scenes: [{ cle: "plan", aide: "Le décor miniature (quelle boutique, quelles couleurs de pâte), ce qui arrive et dans quel ordre, l’état final. Compter les éléments. Commencer par le verbe du personnage." }],
    prompt: (c, f) => `Stop-motion claymation, shot on a real miniature set on a tabletop, fixed camera, ${CADRE[f]} framing, soft warm studio light with gentle shadows, shallow macro depth of field. Everything is hand-sculpted plasticine with visible fingerprint impressions and sculpting-tool marks, matte clay with subtle micro-bumps, slightly asymmetric features and slightly uneven edges; simple round characters with dot eyes. Animated on twos at 12 frames per second with tiny imperfections between frames. One single continuous shot: ${S(c, "plan")}. Elements arrive one by one in small jerky moves and settle with a slight squash; by the end the set is full and lively, and the shopkeeper figure raises both arms. Sound: soft clay squelches, one gentle pop for each arrival, a small bell at the end; no music, no voice. Strictly exclude: subtitles, on-screen text, letters, numbers, logos, watermark, smooth CGI motion, glossy 3D render, photoreal humans, human hands, rulers, pencils, human-scale reference objects, oversized eyes with multiple highlights, resemblance to any existing clay character.`,
  },
];

/**
 * Le repli sans rédacteur : des textes sobres tirés des faits seulement, posés par gabarit.ts quand aucun modèle de texte ne répond.
 * Aucun chiffre ici : l'offre de la carte vient des faits, par le gabarit commun.
 */
export function repliVideo(id: string, f: Faits): { textes: Textes; scenes: Record<string, string> } | null {
  const lieu = `the real workplace of this trade (${f.cible}), tidy, sunlit`, objet = f.objets[0] ?? "the everyday tool of this trade";
  if (id === "motion-chiffre") {
    // Garder l’unité et la période ensemble. Les unités longues de certaines niches dépassent à elles seules la première ligne.
    const libelle = [f.unite, f.periode].filter(Boolean).join(" ");
    const coupe = libelle.lastIndexOf(" ", 28);
    const unite = libelle.length > 28 && coupe > 0 ? [libelle.slice(0, coupe), libelle.slice(coupe + 1)] : [libelle];
    return {
      textes: { manque: ["La porte est ouverte.", "Personne."], chiffre: f.chiffre ?? "", unite, garantie: f.garantie ?? "" },
      scenes: {},
    };
  }
  if (id === "motion-agenda") {
    return {
      textes: {
        entrees: ["Lun · Premier échange", "Mar · Visite", "Mer · Étude du projet", "Jeu · Chiffrage", "Ven · Présentation", "Ven · Rappel"],
        titre: ["Une semaine type,", "projet après projet."],
      },
      scenes: {},
    };
  }
  const R: Record<string, { textes: Textes; scenes: Record<string, string> }> = {
    "ugc-porte-parole": { textes: { accroche: "Samedi matin. Votre boutique ouvre dans une heure.", paroles: ["Vos clients, eux, regardent déjà sur leur téléphone.", "Parlons de votre secteur."], appel: "Parlons de votre secteur", titre: ["Avant même", "l’ouverture."] }, scenes: { personne: `a 30-year-old French woman in a plain sweater, standing on an ordinary French street in daylight, near ${lieu}`, broll: "closed shop window morning | hands scrolling smartphone daylight | hands opening shop door" } },
    "micro-trottoir": { textes: { question: "Deux boutiques dans la même rue. Vous choisissez comment ?", reponse: "Je regarde les photos sur mon téléphone.", relance: "Puis je vais voir sur place.", titre: ["Et vous, que voit-on", "avant d’entrer ?"] }, scenes: { passant: "a 40-year-old French man in a casual jacket carrying a shopping bag", rue: "an ordinary French shopping street in daylight, no readable sign", broll: "two storefronts shopping street | hand scrolling photos smartphone | hand opening shop door" } },
    "podcast-extrait": { textes: { question: "Deux boutiques voisines. Pourquoi entrer dans celle-ci ?", reponse: ["Le choix se fait parfois avant de sortir.", "Un client regarde les photos sur son téléphone, puis pousse la porte."], titre: ["Le choix commence", "avant la vitrine."] }, scenes: { invite: "a 45-year-old French craftsman in a navy overshirt, calm and precise", hote: "a 30-year-old French woman in a cream sweater, curious", studio: "a warm studio with oak panels, a green plant and soft lamps", broll: "two shop windows street | hands scrolling smartphone sofa | hand opening shop door" } },
    "pov-metier": { textes: { pov: ["POV : samedi matin.", "Ils ont déjà rendez-vous."], titre: ["Vos samedis,", "remplis d’avance."] }, scenes: { plan: `the hands unlock the glass door of ${lieu}; then two customers walk in smiling; then one hand reaches out to greet them` } },
    "asmr-matiere": { textes: { titre: ["Votre métier,", "c’est ce geste."] }, scenes: { plan: `a hand slowly wipes ${objet} with a soft cloth until the surface shines, in ${lieu}`, registre: "real" } },
    "produit-geant": { textes: { titre: ["Il existe plus simple", "pour qu’on vous remarque."] }, scenes: { plan: `a giant version of ${objet}, twelve metres tall next to a 1.75 m adult, stands on a French square and slowly turns; passers-by stop and look up` } },
    "kinetic-typo": { textes: { phrases: ["Une belle vitrine.", "Des passants s’arrêtent.", "Aucun n’entre.", "Et s’ils avaient rendez-vous ?", "Avant de passer la porte."], mot_fort: "rendez-vous", titre: ["Des rendez-vous,", "avant la vitrine."] }, scenes: {} },
    "tableau-blanc": { textes: { question: "Comment remplir un agenda sans vitrine ?", etapes: [{ titre: "Montrer", texte: "Votre travail, devant ceux qui cherchent" }, { titre: "Trier", texte: "Seules les vraies demandes arrivent" }, { titre: "Recevoir", texte: "Le rendez-vous est déjà pris" }], titre: ["Un agenda rempli,", "étape par étape."] }, scenes: { dessin1: "a shop window with one object displayed", dessin2: "a smartphone with a small bell above it", dessin3: "two hands shaking above an open diary" } },
    "pate-a-modeler": { textes: { titre: ["Un atelier animé,", "ça se prépare."] }, scenes: { plan: `a small clay shopkeeper lifts the clay shutter of a miniature shop of this trade (${f.cible}); three small clay customers arrive one by one; six coloured clay dots land on the clay diary` } },
  };
  return R[id] ?? null;
}
