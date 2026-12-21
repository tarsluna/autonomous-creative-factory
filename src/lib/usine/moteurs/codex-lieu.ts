/** Codex dessine sur ce poste, avec le programme `codex` installé ici et le forfait ChatGPT de la personne. `USINE_CODEX=non` le coupe. */
export function lieuCodex(): "poste" | null {
  return process.env.USINE_CODEX?.trim() === "non" ? null : "poste";
}

/** Codex fermé pour l'instant (forfait épuisé) : la file passe la création au moteur prêt suivant sans compter d'échec. */
export class CodexFerme extends Error {}
