import type {ReferenceLue} from "./pieces-commun";
import type {Relecture} from "./relectures";
import type {RefContexte} from "./types";
export type Faits = {
  marque: string; cible: string; langue: "fr" | "en"; accent: string;
  chiffre: string | null; unite: string | null; periode: string | null; garantie: string | null; garantieComplete: string | null; promesse: string | null;
  metier?: string; offre?: string; zone?: string;
  prixPublic?: string | null; accordAvis?: boolean;
  resultat: string | null; douleurs: string[]; objections: string[]; objets: string[]; avatar: string[]; reglementation: string[];
};
export type Contexte = RefContexte & { nom: string; clientId: string | null; relectures?: Relecture[]; /** La pub gagnante que ce lot refait : son identifiant et son démontage. */ gagnante?: { id: string; analyse?: unknown }; references?: ReferenceLue[]; inspirations?: string; faits: Faits; texte: string; sources: { cle: string; titre: string; caracteres: number }[] };

export * from "@local/context"
