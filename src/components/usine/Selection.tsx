"use client";

import { Archive, Download, FolderInput, Heart, X } from "lucide-react";
import { toast } from "sonner";
import { Bouton, Bulle, api, cx } from "@/components/os/ui";
import type { Creation, EtatUsine } from "@/lib/usine/types";
import { ChoixContexte } from "./ChoixContexte";
import { pluriel } from "./commun";

/** La barre de la sélection : elle prend la place de la barre de composition tant qu'on choisit des créatives. */
export function BarreSelection({ etat, choisies, poser, retirer, fermer }: {
  etat: EtatUsine; choisies: Creation[]; poser: (cs: Creation[]) => void; retirer: () => void; fermer: () => void;
}) {
  const n = choisies.length, aime = n > 0 && choisies.every((c) => c.favori);
  const faire = async (b: Record<string, unknown>, dit: string) => {
    try { poser((await api<{ creations: Creation[] }>("/usine/selection", { body: { ids: choisies.map((c) => c.id), ...b } })).creations); toast.success(dit); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Une erreur est survenue."); }
  };
  const telecharger = () => choisies.filter((c) => c.url).forEach((c, i) => setTimeout(() => { const a = document.createElement("a"); a.href = `${c.url!}&telecharger=1`; a.download = ""; a.click(); }, i * 400));
  return (
    <div className="us-barre us-selection" role="toolbar" aria-label="Sélection">
      <Bouton fantome icone aria-label="Terminer la sélection" title="Terminer (Échap)" onClick={fermer}><X aria-hidden="true" /></Bouton>
      <span className="us-eventail-vues" aria-hidden="true">{choisies.slice(-4).map((c) => <span key={c.id} className="us-mini">{c.vignette && <img src={c.vignette} alt="" />}</span>)}</span>
      <b className="us-selection-nom" aria-live="polite">{n ? pluriel(n, "sélectionnée", "sélectionnées") : <span className="us-doux">Clique sur les créatives. Maj pour une suite, Cmd A pour tout.</span>}</b>
      <div className="us-selection-gestes">
        {etat.modifiable && <Bulle cote="haut" aligne="fin" declencheur={({ ouvert, basculer }) => <Bouton fantome icone disabled={!n} aria-expanded={ouvert} aria-label="Ranger dans une marque" title="Ranger dans une marque" onClick={basculer}><FolderInput aria-hidden="true" /></Bouton>}>
          {(clore) => <ChoixContexte etat={etat} valeur={null} choisir={(c) => { clore(); if (c) void faire({ action: "ranger", genre: c.genre, ref: c.ref }, `${pluriel(n, "créative rangée", "créatives rangées")} : ${c.nom}.`); }} />}
        </Bulle>}
        {etat.modifiable && <Bouton fantome icone disabled={!n} aria-label={aime ? "Retirer des favoris" : "Mettre en favori"} title="Favoris" className={cx(aime && "us-aime")} onClick={() => faire({ action: "favori", valeur: !aime }, aime ? "Retirées des favoris." : "Mises en favori.")}><Heart aria-hidden="true" /></Bouton>}
        {etat.modifiable && <Bouton fantome icone disabled={!n} aria-label="Retirer de la galerie" title="Retirer de la galerie" onClick={retirer}><Archive aria-hidden="true" /></Bouton>}
        <Bouton plein disabled={!n} onClick={telecharger}><Download aria-hidden="true" />Télécharger</Bouton>
      </div>
    </div>
  );
}
