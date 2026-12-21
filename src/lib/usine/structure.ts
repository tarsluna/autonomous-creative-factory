import type { Template } from "./templates";
import type { Controle } from "./types";

export const REGLE_STRUCTURE = "Le JSON suit le schéma exact de la création";
const objet = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const texte = (v: unknown, max: number) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;
const cles = (o: Record<string, unknown>, noms: string[]) => Object.keys(o).every(k => noms.includes(k));

/** Avant toute coercition ou coupe de lireTextes. Les diagnostics ne recopient jamais les données du modèle. */
export function verifierStructure(t: Template, brut: Record<string, unknown>): Controle {
  const erreurs = new Set<string>();
  if (!Number.isInteger(brut.rang)) erreurs.add("rang entier requis");
  if (!cles(brut, ["rang", "titre", "textes", "scenes", "annonce"])) erreurs.add("clé racine inconnue");
  if (!texte(brut.titre, 80)) erreurs.add("titre absent ou trop long");
  const champs = objet(brut.textes) ? brut.textes : {};
  if (!objet(brut.textes) || !cles(champs, t.champs.map(x => x.cle))) erreurs.add("clés de textes");
  for (const c of t.champs) {
    const v = champs[c.cle], max = c.signes ?? 600;
    if (c.facultatif && (v === undefined || v === "" || (Array.isArray(v) && !v.length))) continue;
    if (c.type === "texte") {
      if (!texte(v, max)) erreurs.add(`${c.cle} (texte, ${max} signes max)`);
      continue;
    }
    if (!Array.isArray(v) || v.length < (c.min ?? 1) || v.length > (c.max ?? 8)) {
      erreurs.add(`${c.cle} (${c.min ?? 1} à ${c.max ?? 8} éléments)`);
      continue;
    }
    const conforme = v.every(x => {
      if (c.type === "lignes") return texte(x, max);
      if (!objet(x) || !texte(x.texte, max)) return false;
      return c.type === "messages" ? cles(x, ["de", "texte"]) && (x.de === "nous" || x.de === "eux")
        : cles(x, ["titre", "texte"]) && texte(x.titre, Math.min(120, max));
    });
    if (!conforme) erreurs.add(`${c.cle} (type ${c.type}, éléments non vides, ${max} signes max)`);
  }
  const scenes = objet(brut.scenes) ? brut.scenes : {};
  if (!objet(brut.scenes) || !cles(scenes, t.scenes.map(s => s.cle))) erreurs.add("clés de scenes");
  for (const s of t.scenes) {
    const vide = t.id === "montage-voix-off" && /^plan[1-5]$/.test(s.cle) && Array.isArray(champs.voix) && Number(s.cle.slice(4)) > champs.voix.length;
    if (!vide && !texte(scenes[s.cle], 900)) erreurs.add(`scenes.${s.cle}`);
  }
  const a = brut.annonce;
  if (!objet(a) || !cles(a, ["texte", "titre", "description"]) || (t.media === "landing" || t.famille === "vsl"
    ? a.texte !== "" || a.titre !== "" || a.description !== ""
    : !texte(a.texte, 1200) || !texte(a.titre, 40) || !texte(a.description, 30))) erreurs.add("annonce");
  return { regle: REGLE_STRUCTURE, skill: t.id, ok: !erreurs.size, bloquant: true, ...(erreurs.size ? { detail: [...erreurs].join(", ") } : {}) };
}

/** Les erreurs bloquantes priment sur les avertissements. La note départage deux essais de même gravité. */
export function score(controles: Controle[]): number {
  const poids = (c: Controle) => c.bloquant ? 3 : 1;
  const total = controles.reduce((n, c) => n + poids(c), 0);
  return total ? Math.round(100 * controles.reduce((n, c) => n + (c.ok ? poids(c) : 0), 0) / total) : 0;
}
