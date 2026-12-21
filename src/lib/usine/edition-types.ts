import type { RefContexte } from "./types";

/** Contrat public. La composition privée, le stockage et les entrées du moteur restent sur le serveur. */
export type Masque = {
  type: "masque";
  rectangles: { x: number; y: number; l: number; h: number }[];
  traits: { rayon: number; points: [number, number][] }[];
};
export type SelectionEditeur = Masque | { type: "scene"; indice: number; element?: string }
  | { type: "instant"; temps: number } | { type: "champ"; cle: string };

export type VersionEditeur = {
  numero: number;
  date: string;
  titre: string;
  url: string | null;
  telecharger?: string;
  scenes?: { debut: number; fin: number; nom: string; elements: string[] }[];
  champs?: { cle: string; texte: string }[];
};
export type EtatEditeur = {
  contexte: RefContexte;
  modifiable: boolean;
  actuelle: number;
  versions: VersionEditeur[];
  messages: { role: "user" | "assistant"; texte: string; version?: number; nbPieces?: number; selection?: SelectionEditeur }[];
  enCours?: boolean;
  erreur?: string;
};
