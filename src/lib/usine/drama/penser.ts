import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { envSobre, lancer, programme } from "../commandes";
import { cleMoteur } from "../cles";

/**
 * Les agents qui écrivent, relisent et regardent : Claude Code sur ce poste, avec le forfait de la personne, sinon Claude par VidLab,
 * sinon Claude par Kie.
 * `fort` (Opus) écrit et met en scène ; `vif` (Sonnet) contrôle et trie. La réponse suit un schéma, donc jamais un texte à deviner.
 */
export type Schema = Record<string, unknown>;
const MODELES = { fort: () => process.env.USINE_MODELE_FORT?.trim() || "claude-opus-5-5", vif: () => process.env.USINE_MODELE_VIF?.trim() || "claude-sonnet-5-5" };
export type Pensee = { systeme: string; message: string; schema: Schema; images?: { nom: string; octets: Buffer }[]; modele?: "fort" | "vif"; effort?: "low" | "medium" | "high"; ms?: number };

const DOSSIER = () => path.resolve(process.cwd(), "content", "usine", "skills");
/** Un skill, relu à chaque appel : le corriger dans le fichier suffit. */
export async function skill(...noms: string[]): Promise<string> {
  const textes = await Promise.all(noms.map((n) => fs.readFile(path.join(DOSSIER(), `${n}.md`), "utf8").catch(() => "")));
  return textes.filter((t) => t.trim()).join("\n\n---\n\n");
}

export async function penser<T>(p: Pensee): Promise<T> {
  const modele = MODELES[p.modele ?? "fort"](), claude = programme("claude");
  let raison = "";
  if (claude) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-pense-"));
    try {
      await fs.writeFile(path.join(dir, "systeme.md"), p.systeme, { mode: 0o600 });
      for (const i of p.images ?? []) await fs.writeFile(path.join(dir, i.nom), i.octets);
      const vue = p.images?.length ? `Ouvre d'abord avec Read, dans l'ordre : ${p.images.map((i) => `./${i.nom}`).join(", ")}.\n\n` : "";
      const r = await lancer(claude, ["-p", "--model", modele, "--effort", p.effort ?? "medium", "--setting-sources", "", "--strict-mcp-config", "--tools", p.images?.length ? "Read" : "", ...(p.images?.length ? ["--allowedTools", "Read(./*)"] : []),
        "--no-session-persistence", "--output-format", "json", "--json-schema", JSON.stringify(p.schema), "--system-prompt-file", path.join(dir, "systeme.md")], { cwd: dir, entree: vue + p.message, ms: p.ms ?? 10 * 60_000, env: envSobre() });
      const j = JSON.parse(r.sortie || "{}") as { result?: string; structured_output?: T; is_error?: boolean };
      if (r.code === 0 && !j.is_error) {
        if (j.structured_output && typeof j.structured_output === "object") return j.structured_output;
        if (j.result) return JSON.parse(j.result.replace(/^```(?:json)?|```$/g, "")) as T;
      }
      raison = (j.result ?? r.erreur ?? "").slice(0, 200) || `code ${r.code}`;
    } catch (e) { raison = e instanceof Error ? e.message : String(e); }
    finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
    console.warn("[drama] Claude Code n’a pas répondu :", raison);
  }
  if (await cleMoteur("VIDLAB_API_KEY")) {
    try { return await parVidlab<T>(p); }
    catch (e) { raison = e instanceof Error ? e.message : String(e); console.warn("[drama] VidLab n’a pas répondu :", raison); }
  }
  return parKie<T>(p, modele, raison);
}

/** Claude par VidLab : la forme JSON est donnée en sortie structurée, et répétée dans le message (certains modèles l'ignorent). */
async function parVidlab<T>(p: Pensee): Promise<T> {
  const { ecrire } = await import("../moteurs/vidlab");
  const r = await ecrire({ systeme: p.systeme, message: `${p.message}\n\nRéponds uniquement par un objet JSON qui suit ce schéma :\n${JSON.stringify(p.schema)}`,
    images: p.images, schema: p.schema, ms: p.ms, ...(p.modele === "vif" ? { modele: process.env.USINE_VIDLAB_TEXTE_VIF?.trim() || "claude-sonnet-5.5" } : {}) });
  const a = r.texte.indexOf("{"), b = r.texte.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("Le modèle de texte de VidLab n’a pas rendu d’objet JSON.");
  return JSON.parse(r.texte.slice(a, b + 1)) as T;
}

async function parKie<T>(p: Pensee, modele: string, raison: string): Promise<T> {
  const cle = await cleMoteur("KIE_API_KEY");
  if (!cle) throw new Error(`Aucun agent disponible. ${raison}`.trim());
  const contenu = [...(p.images ?? []).map((i) => ({ type: "image", source: { type: "base64", media_type: /\.png$/.test(i.nom) ? "image/png" : "image/jpeg", data: i.octets.toString("base64") } })), { type: "text", text: `${p.message}\n\nRéponds par un seul objet JSON conforme à ce schéma, sans texte autour :\n${JSON.stringify(p.schema)}` }];
  const r = await fetch("https://api.kie.ai/claude/v1/messages", { method: "POST", headers: { authorization: `Bearer ${cle}`, "content-type": "application/json" }, signal: AbortSignal.timeout(p.ms ?? 8 * 60_000),
    body: JSON.stringify({ model: modele, max_tokens: 24_000, system: p.systeme, messages: [{ role: "user", content: contenu }] }) });
  const j = (await r.json().catch(() => ({}))) as { content?: { type: string; text?: string }[]; error?: { message?: string } };
  const t = (j.content ?? []).map((b) => b.text ?? "").join("");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (!r.ok || a < 0 || b <= a) throw new Error(`L’agent n’a pas répondu. ${j.error?.message ?? raison}`.trim().slice(0, 240));
  return JSON.parse(t.slice(a, b + 1)) as T;
}

// ───────── Écrire un schéma en une ligne ─────────
export const txt = (d: string, max?: number): Schema => ({ type: "string", description: d, ...(max ? { maxLength: max } : {}) });
export const ent = (d: string, min?: number, max?: number): Schema => ({ type: "integer", description: d, ...(min !== undefined ? { minimum: min } : {}), ...(max !== undefined ? { maximum: max } : {}) });
export const num = (d: string): Schema => ({ type: "number", description: d });
export const oui = (d: string): Schema => ({ type: "boolean", description: d });
export const choix = (d: string, valeurs: readonly string[]): Schema => ({ type: "string", enum: [...valeurs], description: d });
export const tab = (items: Schema, d = "", min?: number, max?: number): Schema => ({ type: "array", items, ...(d ? { description: d } : {}), ...(min !== undefined ? { minItems: min } : {}), ...(max !== undefined ? { maxItems: max } : {}) });
export const obj = (props: Record<string, Schema>, facultatifs: string[] = []): Schema => ({ type: "object", properties: props, required: Object.keys(props).filter((k) => !facultatifs.includes(k)), additionalProperties: false });
