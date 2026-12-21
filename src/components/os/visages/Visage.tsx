"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { inscrireVisage } from "./anime";
import { CADRE, dessinVisage, type EtatVisage } from "./dessin";
import "./visages.css";

export type { EtatVisage } from "./dessin";

// Le SVG d'un visage ne dépend que de la graine et de l'état : on le garde pour ne pas le recomposer à chaque rendu d'une liste.
const memoire = new Map<string, { svg: string; fond: number }>();
function dessin(graine: string, etat: EtatVisage) {
  const cle = `${graine}\u0000${etat}`;
  let d = memoire.get(cle);
  if (!d) {
    const { traits, svg } = dessinVisage(graine, etat);
    d = { svg, fond: traits.fond };
    if (memoire.size > 400) memoire.clear();
    memoire.set(cle, d);
  }
  return d;
}

// useLayoutEffect ne fait rien au rendu serveur (et React le signale) : on ne l'utilise que dans le navigateur.
const useEffetAvantPeinture = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Le visage d'un agent (DiceBear « Adventurer », Lisa Wischofsky, CC BY 4.0), dans une tuile de couleur sourde.
 * Toujours le même pour une graine donnée, identique au rendu serveur et dans le navigateur, sans appel réseau.
 * Au repos : un clignement rare. Avec un `etat` : l'expression et le mouvement de cet état. Mouvement réduit : image fixe.
 * Décoratif (`aria-hidden`) : le nom de l'agent est toujours écrit à côté.
 */
export function Visage({ graine, etat, className }: { graine: string; etat?: EtatVisage | null; className?: string }) {
  const e: EtatVisage = etat ?? "repos";
  const { svg, fond } = dessin(graine, e);
  const ref = useRef<HTMLSpanElement>(null);
  const precedent = useRef(e);

  useEffect(() => {
    const el = ref.current;
    return el ? inscrireVisage(el) : undefined;
  }, []);

  // Quand l'état change sous nos yeux, les nouveaux yeux s'ouvrent comme après un clignement (le changement ne se voit pas).
  useEffetAvantPeinture(() => {
    const el = ref.current;
    if (!el || precedent.current === e) return;
    precedent.current = e;
    delete el.dataset.cligne;
    el.dataset.entree = "";
  }, [e]);

  return (
    <span ref={ref} className={className ? `lvv ${className}` : "lvv"} data-fond={fond} data-etat={e === "repos" ? undefined : e} aria-hidden="true">
      <svg className="lvv-svg" viewBox={CADRE} fill="none" focusable="false" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
      {e === "dort" && (
        <span className="lvv-z" aria-hidden="true">
          <svg viewBox="0 0 10 10" fill="none" focusable="false" aria-hidden="true"><path d="M2.5 2.5h5l-5 5h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      )}
    </span>
  );
}
