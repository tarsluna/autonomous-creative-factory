import { readFile } from "node:fs/promises";
import path from "node:path";
import { partBroll, planBroll, type PlanBroll } from "./broll";
import type { MotCale } from "./voix";

// Les dessins sont produits par tools/usine-inserts.cjs et embarqués avec le serveur.
// Les mots de la prise ne deviennent jamais un chemin de fichier ou un texte dessiné.
const motifs = {
  appel: /\b(?:appell?e(?:s|z|nt|r)?|appels?|rappell?e(?:s|z|nt|r)?|rappels?|telephone[rs]?|phone|call(?:s|ing|ed)?|ringing)\b/,
  agenda: /\b(?:agenda|calendrier|calendar|samedis?|saturdays?|appointments?|rdv|rendez vous|reservations?|bookings?|creneaux?|planning)\b/,
  message: /\b(?:messages?|sms|whatsapp|courriels?|e ?mails?|inbox|texting|enquir(?:y|ies)|demandes?|notifications?|relances?)\b/,
  devis: /\b(?:devis|proposals?|estimations?|quotes?|estimates?|factures?|invoices?)\b/,
  boutique: /\b(?:boutiques?|magasins?|vitrines?|showrooms?|storefronts?|shopfronts?|shops?|stores?)\b/,
} as const;
type Motif = keyof typeof motifs;
export type Insert = PlanBroll & { motif: Motif };
export function insertsDe(mots: MotCale[], duree: number, part: number): Insert[] {
  if (part <= 0 || part >= 1 || !mots.length) return [];
  const vus = new Set<Motif>();
  const inserts: Insert[] = [];
  for (const p of planBroll(mots, duree, part)) {
    if (p.fin - p.debut > 3.4) continue;
    const voix = mots.filter(w => w.fin >= p.debut - .16 && w.t < p.fin).map(w => w.m).join(" ")
      .toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[-‑’']/g, " ");
    const nom = (Object.keys(motifs) as Motif[]).filter(n => !vus.has(n) && motifs[n].test(voix))
      .sort((a,b) => voix.search(motifs[a]) - voix.search(motifs[b]))[0];
    if (!nom) continue;
    vus.add(nom);
    inserts.push({ ...p, motif: nom });
  }
  return inserts;
}
export async function illustrerParole(mots: MotCale[], duree: number, part: number) {
  const plans = await Promise.all(insertsDe(mots, duree, part).map(async p => ({
    ...p, depart: 0, octets: await readFile(path.join(process.cwd(), "content/usine/inserts", p.motif + ".mp4")),
  })));
  return plans.length ? { plans, part: partBroll(plans, duree), auteurs: [] as string[], dessins: true as const } : null;
}
