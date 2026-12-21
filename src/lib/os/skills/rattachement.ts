import motifs from "@/content/os/skills/motifs-secrets.json";

/** Les motifs de ce qui ressemble à un secret (clé d'API, jeton, mot de passe) : un skill ne montre jamais leur valeur. */
const MOTIFS = (motifs.motifs as { nom: string; re: string }[]).map((m) => ({ nom: m.nom, re: new RegExp(m.re, "im") }));

/** Le texte avec chaque morceau qui ressemble à un secret remplacé par « [masqué] ». */
export function masquer(texte: string): string {
  let t = texte;
  for (const m of MOTIFS) t = t.replace(new RegExp(m.re.source, "gim"), "[masqué]");
  return t;
}
