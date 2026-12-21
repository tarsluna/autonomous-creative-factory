import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { envSobre, lancer, programme } from "../commandes";
import type { Format } from "../types";
import type { DemandeImage, Rendu } from "./commun";

/**
 * Codex : l'outil d'image de Codex (GPT Image, forfait ChatGPT, aucune clé, aucun crédit). Sur un poste, la méthode : une image
 * par processus, dans un dossier à elle, 1024 x 1536, recadrée ensuite.
 */
export const MODELE = "GPT Image (Codex)";
const DIMENSIONS: Record<Format, string> = { "4:5": "Portrait size 1024x1536", "9:16": "Portrait size 1024x1536", "1:1": "Square size 1024x1024", "16:9": "Landscape size 1536x1024" };
const MARGES: Record<Format, string> = {
  "4:5": " COMPOSITION: portrait canvas that will be cropped to 4:5 by removing the top 8% and the bottom 8%: keep every text and every face between 12% and 88% of the canvas height.",
  "9:16": " COMPOSITION: portrait canvas that will be cropped to 9:16 by removing the left 8% and the right 8%: keep every text and every face between 14% and 86% of the canvas width.",
  "1:1": "",
  "16:9": " COMPOSITION: landscape canvas that will be cropped to 16:9 by removing the top 8% and the bottom 8%: keep every text and every face between 12% and 88% of the canvas height.",
};
/** Le forfait épuisé ferme ce moteur jusqu'à l'heure dite par Codex (une heure si elle ne se lit pas) : inutile d'y envoyer la suite. */
const G = globalThis as unknown as { __usineCodexRetour?: number };
export const retour = (): Date | null => (G.__usineCodexRetour && G.__usineCodexRetour > Date.now() ? new Date(G.__usineCodexRetour) : null);
const heureDe = (d: Date) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
export const raisonEpuise = () => { const r = retour(); return r ? `Forfait ChatGPT épuisé jusqu’à ${heureDe(r)}.` : null; };
function noterEpuise(texte: string) {
  const m = /try again at (?:[A-Z][a-z]{2} \d+[a-z]*,? (?:\d{4},? )?)?(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(texte);
  const d = new Date(Date.now() + 3600_000);
  if (m) { d.setTime(Date.now()); d.setHours((Number(m[1]) % 12) + (/pm/i.test(m[3]!) ? 12 : 0), Number(m[2]), 0, 0); if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1); }
  G.__usineCodexRetour = d.getTime();
}

export async function image(d: DemandeImage): Promise<Rendu> {
  const codex = programme("codex");
  if (!codex) throw new Error("Codex n’est pas installé sur ce poste.");
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "usine-codex-"));
  try {
    await fs.writeFile(path.join(dir, "prompt.txt"), d.prompt + MARGES[d.format], "utf8");
    const refs = d.references ?? [];
    await Promise.all(refs.map((r, i) => fs.writeFile(path.join(dir, `ref-${i + 1}.jpg`), r.octets)));
    // La méthode (brain-60) : regarder les références, dessiner d'une pièce, zoomer sur chaque mot, recommencer une fois si un mot est faux.
    const voir = refs.length ? `First open these local files with view_image, in order: ${refs.map((r, i) => `./ref-${i + 1}.jpg (${r.role})`).join("; ")}. Give them to image_gen as reference images. Never reproduce any wording, brand, logo or person seen in a reference unless its role says so. ` : "";
    const tache = `You are a senior art director. ${voir}Use ONLY your built-in image_gen tool (never an API, a CLI, SVG, HTML or a text overlay: every letter is drawn by image_gen) to make exactly one raster image for the prompt in the file ./prompt.txt: read it, then pass it to the tool word for word, without shortening it. ${DIMENSIONS[d.format]}, highest quality. Look at the result with view_image and check every word against the prompt${refs.length ? ", and the product against its reference" : ""}. If a word is wrong, missing or added, if the product label is deformed, or if a hand or a face looks wrong, generate once more and keep the better one. Then copy the chosen file to ./out.png with a shell command. Reply with one line: IMAGE_PATH: <absolute path of the chosen original image>`;
    const debut = Date.now();
    const r = await lancer(codex, ["exec", "--skip-git-repo-check", "-s", "workspace-write", "-c", `model_reasoning_effort="${process.env.USINE_CODEX_EFFORT ?? "medium"}"`, "-C", dir, "--output-last-message", path.join(dir, "last.txt"), tache], { cwd: dir, ms: 15 * 60_000, env: envSobre() });
    let octets = await fs.readFile(path.join(dir, "out.png")).catch(() => null);
    if (!octets) {
      // Codex n'a pas copié le fichier : on prend le chemin qu'il donne, seulement s'il vient d'être écrit dans son dossier d'images.
      const dit = (await fs.readFile(path.join(dir, "last.txt"), "utf8").catch(() => "")).match(/IMAGE_PATH:\s*(\S.*)/)?.[1]?.trim();
      const permis = dit ? path.resolve(dit) : "";
      if (permis.startsWith(path.join(os.homedir(), ".codex") + path.sep)) {
        const s = await fs.stat(permis).catch(() => null);
        if (s && s.mtimeMs > debut) octets = await fs.readFile(permis);
      }
    }
    if (!octets) {
      const dit = r.sortie + r.erreur;
      if (/hit your usage limit|usage limit reached/i.test(dit)) { noterEpuise(dit); throw new Error(raisonEpuise() ?? "Forfait ChatGPT épuisé."); }
      throw new Error("Codex n’a pas rendu d’image.");
    }
    return { octets, mime: "image/png", modele: MODELE, cout: 0 };
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
