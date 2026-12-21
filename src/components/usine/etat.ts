"use client";
import { api } from "@/components/os/ui";
import type { EtatUsine } from "@/lib/usine/types";

/**
 * L'état de l'usine (contextes, templates, moteurs), lu une seule fois pour la page et pour le volet de la barre latérale.
 * Avant, chacun le demandait à l'ouverture : deux fois 54 Ko. Deux demandes en même temps partagent le même appel, et la réponse
 * sert 20 secondes. `frais` : après un changement (une création prête, un réglage), on relit pour de bon.
 */
const GARDE_MS = 20_000;
let garde: { le: number; etat: EtatUsine } | null = null;
let enVol: Promise<EtatUsine> | null = null;

export function lireEtatUsine(frais = false): Promise<EtatUsine> {
  if (!frais && garde && Date.now() - garde.le < GARDE_MS) return Promise.resolve(garde.etat);
  if (!frais && enVol) return enVol;
  const appel = api<EtatUsine>("/usine").then((etat) => { garde = { le: Date.now(), etat }; return etat; }).finally(() => { if (enVol === appel) enVol = null; });
  enVol = appel;
  return appel;
}
