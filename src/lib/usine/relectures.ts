import { sql } from "@/lib/db/pg";
import { agentsOuverts } from "@local/session";
import { masquePublicitaire } from "@/lib/ads-prompt-context";
import type { Contexte } from "./contexte";
import type { Template } from "./templates";

export type Relecture = { origine: "favori" | "review" | "original"; repere: string; texte: string };
const court = (s: string) => masquePublicitaire(s).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 360);

/**
 * Appelé après la vérification du droit sur le client dans chargerContexte.
 * Le lot d'origine doit correspondre aussi (la galerie permet de déplacer une création).
 * Le texte de Review est réservé à la direction et au même client, sans prospect ni assistant privé.
 */
export async function relire(ctx: Contexte, templates: Template[], direction: boolean): Promise<Relecture[]> {
  const ids = [...new Set(templates.map(t => t.id))];
  if (!ids.length || (ctx.genre === "client" ? !ctx.clientId || ctx.clientId !== ctx.ref : !!ctx.clientId)) return [];
  const favoris = await sql<{ template: string; titre: string; accroche: string | null }>(
    `SELECT DISTINCT ON (c.template) c.template, c.titre, c.concept->'annonce'->>'titre' AS accroche
       FROM usine_creations c JOIN usine_lots l ON l.id=c.lot_id
      WHERE c.contexte_genre=$1 AND c.contexte_ref=$2 AND c.client_id IS NOT DISTINCT FROM $3::uuid
        AND l.contexte_genre=$1 AND l.contexte_ref=$2 AND l.client_id IS NOT DISTINCT FROM $3::uuid
        AND c.template=ANY($4::text[]) AND c.favori AND c.archive_le IS NULL AND c.statut='prete'
      ORDER BY c.template, c.cree_le DESC LIMIT 5`, [ctx.genre, ctx.ref, ctx.clientId, ids]);
  const reperes: Relecture[] = favoris.map(f => ({ origine: "favori", repere: f.template, texte: court([f.titre, f.accroche].filter(Boolean).join(" / ")) }));
  if (!direction || !ctx.clientId) return reperes;
  const agents = agentsOuverts({ agentId: "", acteur: null, direction: true, clients: null }).map(a => a.id);
  const types = [...new Set(templates.flatMap(t => t.media === "landing" ? ["site", "formulaire"] : t.media === "image" ? ["image", "galerie"] : ["video"]))];
  const lignes = await sql<{ type: string; feedback: string; refaire: unknown }>(
    `SELECT preview->>'type' AS type, feedback, context->'verdicts'->'refaire' AS refaire
       FROM os_reviews WHERE client_id=$1 AND lead_id IS NULL AND agent_id=ANY($2::text[])
        AND source_kind IS DISTINCT FROM 'action' AND preview->>'type'=ANY($3::text[])
        AND (status='rejected' OR (status='approved' AND context->'verdicts'->'refaire' IS NOT NULL))
        AND (nullif(trim(feedback),'') IS NOT NULL OR jsonb_typeof(context->'verdicts'->'refaire')='array')
      ORDER BY decided_at DESC NULLS LAST LIMIT 5`, [ctx.clientId, agents, types]);
  for (const l of lignes) {
    const mots = Array.isArray(l.refaire) ? l.refaire.flatMap(r => typeof r?.mot === "string" ? [r.mot] : []).slice(0, 3) : [];
    const texte = court([l.feedback, ...mots].filter(Boolean).join(" / "));
    if (texte && !reperes.some(x => x.texte === texte)) reperes.push({ origine: "review", repere: l.type, texte });
  }
  return reperes;
}
