import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** La clé qui signe les adresses des fichiers locaux : tirée au hasard à la première ouverture, gardée dans `donnees/`, jamais dans le dépôt. */
const FICHIER = () => join(process.cwd(), "donnees", "secret.local");
let garde: string | null = null;
export function sessionSecret(): string {
  if (garde) return garde;
  const dit = process.env.SESSION_SECRET;
  if (dit && dit.length >= 32) return (garde = dit);
  try { const lu = readFileSync(FICHIER(), "utf8").trim(); if (lu.length >= 32) return (garde = lu); } catch { /* première ouverture */ }
  const neuf = randomBytes(32).toString("base64url");
  mkdirSync(dirname(FICHIER()), { recursive: true });
  writeFileSync(FICHIER(), neuf, { mode: 0o600 });
  return (garde = neuf);
}
