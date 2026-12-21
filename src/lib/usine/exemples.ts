import { promises as fs } from "node:fs";
import path from "node:path";

/** Les exemples des templates, livrés avec le code (`content/usine/exemples/<template>.webp`, et `.mp4` pour une vidéo) :
 * l'écran « Templates » est plein dès le premier jour, sans un seul lot en base. Aucun n'est la pub nommée d'un client. */
const DOSSIER = () => path.resolve(process.cwd(), "content", "usine", "exemples");
let noms: Set<string> | null = null;
export async function exemplesLivres(): Promise<Set<string>> {
  noms ??= new Set(await fs.readdir(DOSSIER()).catch(() => []));
  return noms;
}
/** Un exemple, par son nom de fichier ; le nom doit être dans le dossier, donc jamais un chemin venu de l'adresse. */
export async function lireExemple(nom: string): Promise<Buffer | null> {
  return (await exemplesLivres()).has(nom) ? fs.readFile(path.join(DOSSIER(), nom)) : null;
}
