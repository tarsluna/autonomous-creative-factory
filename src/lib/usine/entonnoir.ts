/**
 * L'entonnoir : où chaque template sert (TOFU, MOFU, BOFU), et ceux qu'on a retirés du choix courant.
 * Rien n'est effacé : un template archivé se retrouve par « Archivés » et les créations qui l'utilisent restent lisibles.
 */
export type Etape = "tofu" | "mofu" | "bofu";
export const ETAPES: { id: Etape; nom: string; phrase: string }[] = [
  { id: "tofu", nom: "TOFU", phrase: "Arrêter le pouce. Il ne te connaît pas : une scène, une question, une histoire." },
  { id: "mofu", nom: "MOFU", phrase: "Faire comprendre. Il a le problème : le mécanisme, la comparaison, l’objection." },
  { id: "bofu", nom: "BOFU", phrase: "Faire passer à l’action. Il hésite : l’offre, le prix, la preuve, le risque retiré." },
];
export const estEtape = (v: unknown): v is Etape => v === "tofu" || v === "mofu" || v === "bofu";

const liste = (s: string) => s.trim().split(/\s+/);
const RANGS: Record<Etape, string[]> = {
  tofu: liste(`avis-recherche post-it snap buee excuses attente presse definition dessin-humour biscuit petite-annonce questions
    personnage-3d kit note nature-morte micro-trottoir podcast-extrait pov-metier asmr-matiere produit-geant pate-a-modeler kinetic-typo magazine`),
  mofu: liste(`lettre conseils idee-recue coupe notice guide annotee reponse-ia conversation colonnes fondateur lequel
    cartel couverture plus-cher chevalet ugc-porte-parole tableau-blanc motion-conversation hier`),
  bofu: liste(`alerte prix avis-client formules ticket invitation liste plan motion-chiffre motion-notifications`),
};
const PAR_ID = new Map<string, Etape>(Object.entries(RANGS).flatMap(([e, ids]) => ids.map((id) => [id, e as Etape] as const)));
/** L'étape d'un template : la sienne s'il la porte, sinon celle du tri. */
export const etapeDe = (t: { id: string; etape?: Etape }): Etape => t.etape ?? PAR_ID.get(t.id) ?? "mofu";

/** Retirés du choix courant, avec la raison. */
const DOUBLE = "Fait double emploi avec un template plus fort.";
const FAUX = "Imite une interface ou une alerte de téléphone : risque de refus Meta, et déjà vu partout.";
export const ARCHIVES: Record<string, string> = { magazine: "Couverture de magazine : déjà vu, aucune gagnante récente.", "motion-notifications": FAUX,
};
export const archive = (id: string): string | null => ARCHIVES[id] ?? null;
