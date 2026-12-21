import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { sql } from "@/lib/db/pg";
import { masquer } from "@/lib/os/skills/rattachement";
import { nomTemplate, templateParId } from "./templates";
import type { SkillLu } from "./types";

/**
 * Les skills de l'usine, lus EN ENTIER à chaque lot. Aucun résumé, aucune copie dans le code : le rédacteur reçoit le texte exact du
 * skill, et chaque création garde la liste de ce qui a été lu (nom, version, empreinte sha256). Deux sources :
 *  - `depot` : les fichiers de `content/usine/skills` (les corriger suffit, ils sont relus à chaque lot) ;
 *  - `bibliotheque` : un skill posé dans la table `os_skills` de la base locale, pour qui veut les gérer à part.
 */
type Ref = { titre: string; source: "bibliotheque"; nom: string; fichier?: string } | { titre: string; source: "depot"; fichier: string };
export const SKILLS_USINE: Record<string, Ref[]> = {
  "templates-socle": [{ titre: "Les créatives qui ne ressemblent pas à une pub", source: "depot", fichier: "templates/templates-socle.md" }],
  "copy-direct": [{ titre: "Le copywriting de l’usine", source: "depot", fichier: "copy-direct.md" }],
  "creatives-statiques": [{ titre: "Le brief des variations", source: "depot", fichier: "creatives-statiques.md" }],
  "direction-artistique-gpt-image": [{ titre: "La consigne d’image", source: "depot", fichier: "direction-artistique-gpt-image.md" }],
  "controle-qualite": [{ titre: "Le contrôle qualité", source: "depot", fichier: "controle-qualite.md" }],
  "annonce-meta": [{ titre: "Le texte d’annonce Meta", source: "depot", fichier: "annonce-meta.md" }],
  "videos-courtes": [{ titre: "Les vidéos courtes", source: "depot", fichier: "videos-courtes.md" }],
};
/** Le skill d'un template : son fichier dans `templates/`, sans ligne à ajouter ici. */
const refsDe = (id: string): Ref[] => SKILLS_USINE[id] ?? (/^[a-z0-9-]+$/.test(id) && templateParId(id) ? [{ titre: `Le template « ${nomTemplate(id)} »`, source: "depot", fichier: `templates/${id}.md` }] : []);
export const nomSkill = (id: string) => refsDe(id)[0]?.titre ?? id;

const DOSSIER = () => path.resolve(process.cwd(), "content", "usine", "skills");
const empreinte = (t: string) => createHash("sha256").update(t).digest("hex").slice(0, 16);
export type SkillTexte = SkillLu & { contenu: string };

async function lireUn(id: string, r: Ref): Promise<SkillTexte | null> {
  if (r.source === "depot") {
    const contenu = await fs.readFile(path.join(DOSSIER(), r.fichier), "utf8").catch(() => "");
    return contenu.trim() ? { nom: id, titre: r.titre, source: "depot", version: null, empreinte: empreinte(contenu), caracteres: contenu.length, contenu } : null;
  }
  const [l] = await sql<{ contenu: string; version: number; fichiers: { chemin: string; contenu: string | null }[] | null }>(
    "SELECT contenu, version, fichiers FROM os_skills WHERE nom=$1 AND actif", [r.nom]).catch(() => []);
  const brut = r.fichier ? l?.fichiers?.find((f) => f.chemin === r.fichier)?.contenu : l?.contenu;
  if (!brut?.trim()) return null;
  const contenu = masquer(brut);
  return { nom: r.fichier ? `${id}/${r.fichier}` : id, titre: r.titre, source: "bibliotheque", version: l?.version ?? null, empreinte: empreinte(brut), caracteres: brut.length, contenu };
}

/** Charge les skills demandés. `manquants` : ceux qu'on n'a pas pu lire ; le lot le dit au lieu de faire semblant. */
export async function chargerSkills(ids: string[]): Promise<{ lus: SkillTexte[]; manquants: string[] }> {
  const lus: SkillTexte[] = [], manquants: string[] = [];
  for (const id of [...new Set(ids)]) {
    const textes = await Promise.all(refsDe(id).map((r) => lireUn(id, r)));
    const bons = textes.filter((t): t is SkillTexte => t !== null);
    lus.push(...bons);
    if (!bons.length || bons.length < textes.length) manquants.push(id);
  }
  return { lus, manquants };
}
export const sansContenu = ({ contenu: _c, ...s }: SkillTexte): SkillLu => s;
