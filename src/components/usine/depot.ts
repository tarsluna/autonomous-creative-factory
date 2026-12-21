import { PIECES_MAX, refusFichier } from "@/lib/usine/pieces-commun";

export type Reference = File | string;

export function lienValide(texte: string) {
  if (!/^https?:\/\//i.test(texte) || /\s/.test(texte)) return false;
  try {
    const url = new URL(texte);
    return !url.password && !url.username;
  } catch { return false; }
}

/** Le presse-papiers peut exposer une capture uniquement dans items. Ne jamais interpréter le HTML collé. */
export function lireDepot(depot: Pick<DataTransfer, "files" | "items" | "getData">): Reference[] {
  const fichiers = Array.from(depot.files);
  if (!fichiers.length) {
    for (const item of Array.from(depot.items)) {
      const fichier = item.kind === "file" && item.getAsFile();
      if (fichier) fichiers.push(fichier);
    }
  }
  if (fichiers.length) return fichiers;
  const uri = depot.getData("text/uri-list");
  const liens = uri ? uri.split(/\r?\n/).map(x => x.trim()).filter(x => x && !x.startsWith("#")) : depot.getData("text/plain").trim().split(/\s+/);
  return liens.every(lienValide) ? [...new Set(liens)] : [];
}

export function refusDepot(pieces: Reference[], nombre: number): string | null {
  if (pieces.length + nombre > PIECES_MAX) return `Tu peux joindre jusqu’à ${PIECES_MAX} références par demande.`;
  for (const p of pieces) {
    const erreur = typeof p === "string" ? (lienValide(p) ? null : "Indique un lien complet, avec https:// ou http://.") : refusFichier(p);
    if (erreur) return erreur;
  }
  return null;
}
