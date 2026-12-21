import { promises as fs } from "node:fs";
import path from "node:path";
import { OsErreur } from "@/lib/os/http";
import { etapeDe } from "./entonnoir";
import { chargerSkills } from "./skills";
import { templateParId } from "./templates";
import type { Concept, Format, Textes } from "./types";

/** Tout ce qui permet de refaire un template à l'identique : son prompt système, les champs qu'il attend et la consigne d'image assemblée. */
const DOSSIER = () => path.resolve(process.cwd(), "content", "usine", "skills", "templates");
export async function ficheTemplate(id: string) {
  if (id.startsWith("dr-")) return ficheDrama(id);
  const t = templateParId(id);
  if (!t) throw new OsErreur(404, "Template inconnu.");
  const textes: Textes = {};
  for (const c of t.champs) { const n = Math.max(1, c.min ?? 1); textes[c.cle] = c.type === "texte" ? `{${c.cle}}` : c.type === "lignes" ? Array.from({ length: n }, (_, i) => `{${c.cle} ${i + 1}}`) : c.type === "messages" ? Array.from({ length: n }, (_, i) => ({ de: i % 2 ? "nous" as const : "eux" as const, texte: `{${c.cle} ${i + 1}}` })) : Array.from({ length: n }, (_, i) => ({ titre: `{${c.cle} ${i + 1}}`, texte: "{détail}" })); }
  const concept: Concept = { titre: t.nom, textes, scenes: Object.fromEntries(t.scenes.map((s) => [s.cle, `{${s.cle}}`])), accent: "{accent}", annonce: { texte: "", titre: "", description: "" } };
  let consigne = ""; try { consigne = t.prompt(concept, (t.formats[0] ?? "4:5") as Format); } catch { consigne = "Consigne assemblée à la génération."; }
  const systeme = await fs.readFile(path.join(DOSSIER(), `${id}.md`), "utf8").catch(() => "");
  const { lus } = await chargerSkills(t.skills.filter((s) => s !== id));
  return { id, nom: t.nom, idee: t.idee, guide: t.guide, etape: etapeDe(t), systeme, modifiable: Boolean(systeme), consigne, champs: t.champs.map((c) => ({ cle: c.cle, nom: c.nom, aide: c.aide, signes: c.signes ?? null })), scenes: t.scenes, inspirations: t.inspirations ?? [], skills: lus.map((s) => ({ nom: s.nom, titre: s.titre, contenu: s.contenu })) };
}
/** Un modèle de drama : sa structure, puis les prompts des agents qui l'écrivent et le tournent. */
async function ficheDrama(id: string) {
  const { modelesDrama } = await import("./drama"), { skill } = await import("./drama/penser"), m = (await modelesDrama()).find((x) => x.id === id);
  if (!m) throw new OsErreur(404, "Modèle inconnu.");
  const { id: _i, nom, etape, inspirations, ...reste } = m, lignes = (v: unknown, n = 0): string => Array.isArray(v) ? v.map((x) => `${"  ".repeat(n)}- ${typeof x === "object" && x ? Object.entries(x).map(([k, y]) => `${k} : ${typeof y === "object" ? JSON.stringify(y) : y}`).join(" · ") : x}`).join("\n") : typeof v === "object" && v ? Object.entries(v).map(([k, x]) => `${"  ".repeat(n)}- ${k} : ${typeof x === "object" ? `\n${lignes(x, n + 1)}` : x}`).join("\n") : String(v);
  const systeme = Object.entries(reste).map(([k, v]) => `## ${k.replaceAll("_", " ")}\n${lignes(v)}`).join("\n\n");
  const roles = [["drama/scenariste", "Le scénariste"], ["drama/dialogues", "Les dialogues qui sonnent vrai"], ["drama/critique", "Le relecteur"], ["drama/realisateur", "Le réalisateur"], ["drama/controle-images", "Le contrôleur d’images"], ["drama/monteur", "Le monteur"]] as const;
  return { id, nom, idee: String(m.idee ?? m.ressort ?? ""), guide: "", etape, systeme, modifiable: false, consigne: "", champs: [], scenes: [], inspirations: inspirations ?? [], skills: await Promise.all(roles.map(async ([n, titre]) => ({ nom: n, titre, contenu: await skill(n) }))) };
}
/** Corriger le prompt système d'un template : la version d'avant reste à côté, datée. */
export async function ecrireSysteme(id: string, texte: string) {
  if (!templateParId(id) || !/^[a-z0-9-]+$/.test(id)) throw new OsErreur(404, "Template inconnu.");
  const propre = texte.trim(); if (propre.length < 80 || propre.length > 30_000) throw new OsErreur(400, "Le prompt doit faire entre 80 et 30 000 signes.");
  const f = path.join(DOSSIER(), `${id}.md`), avant = await fs.readFile(f, "utf8").catch(() => null);
  if (avant) { const d = path.join(process.cwd(), "donnees", "prompts-avant"); await fs.mkdir(d, { recursive: true }); await fs.writeFile(path.join(d, `${id}-${Date.now()}.md`), avant); }
  await fs.writeFile(f, propre + "\n");
  return ficheTemplate(id);
}
