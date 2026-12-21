import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

/** Les programmes du poste dont l'usine se sert (Codex, Claude Code, ffmpeg). Cherchés une fois, jamais installés d'ici. */
const DOSSIERS = () => [...(process.env.PATH ?? "").split(":"), `${process.env.HOME ?? ""}/.local/bin`, "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"].filter(Boolean);
const trouves = new Map<string, string | null>();
export function programme(nom: "codex" | "claude" | "ffmpeg" | "ffprobe" | "whisper-cli"): string | null {
  if (!trouves.has(nom)) trouves.set(nom, DOSSIERS().map((d) => path.join(d, nom)).find((p) => existsSync(p)) ?? null);
  return trouves.get(nom) ?? null;
}

export function lancer(cmd: string, args: string[], o: { cwd?: string; entree?: string; ms: number; env?: NodeJS.ProcessEnv }): Promise<{ code: number; sortie: string; erreur: string }> {
  return new Promise((res) => {
    const p = spawn(cmd, args, { cwd: o.cwd, env: o.env ?? process.env, stdio: ["pipe", "pipe", "pipe"] });
    let sortie = "", erreur = "", fini = false;
    const terminer = (code: number) => { if (!fini) { fini = true; clearTimeout(limite); res({ code, sortie, erreur }); } };
    const limite = setTimeout(() => { p.kill("SIGKILL"); erreur += "\n[délai dépassé]"; terminer(124); }, o.ms);
    p.stdout.on("data", (d) => { if (sortie.length < 4_000_000) sortie += d; });
    p.stderr.on("data", (d) => { if (erreur.length < 200_000) erreur += d; });
    p.on("error", (e) => { erreur += e.message; terminer(127); });
    p.on("close", (c) => terminer(c ?? 1));
    p.stdin.on("error", () => {});
    p.stdin.end(o.entree ?? "");
  });
}
/** Un environnement réduit pour un programme tiers : jamais les secrets du serveur. */
export const envSobre = (): NodeJS.ProcessEnv => Object.fromEntries(["PATH", "HOME", "TMPDIR", "USER", "LANG", "SHELL"].flatMap((k) => (process.env[k] ? [[k, process.env[k]!]] : []))) as NodeJS.ProcessEnv;
