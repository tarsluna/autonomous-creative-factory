"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { cx } from "@/components/os/ui";
import type { ContexteChoix, EtatUsine, RefContexte } from "@/lib/usine/types";
import { memeContexte } from "./commun";

const plat = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Pour quelle marque. Sert à la création et au filtre de la galerie (`tout`). Une marque se crée dans « Marques ». */
export function ChoixContexte({ etat, valeur, choisir, tout }: { etat: EtatUsine; valeur: RefContexte | null; choisir: (c: ContexteChoix | null) => void; tout?: boolean }) {
  const [q, setQ] = useState("");
  const liste = useMemo(() => (q.trim() ? etat.clients.filter((c) => plat(`${c.nom} ${c.detail}`).includes(plat(q.trim()))) : etat.clients), [q, etat]);
  return (
    <div className="us-choix">
      {etat.clients.length > 6 && <label className="us-recherche"><Search aria-hidden="true" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Une marque…" aria-label="Chercher une marque" /></label>}
      <div className="us-choix-liste" role="listbox" aria-label="Marque">
        {tout && !q.trim() && <Ligne nom="Toutes les marques" detail="" pris={!valeur} sur={() => choisir(null)} />}
        {liste.map((c) => <Ligne key={`${c.genre}:${c.ref}`} nom={c.nom} detail={c.detail} pris={memeContexte(c, valeur)} sur={() => choisir(c)} />)}
        {!etat.clients.length && <p className="us-doux us-choix-vide">Aucune marque pour l’instant. <a href="/admin/usine?vue=marque">Crée la première</a> : son offre, sa cible, son style et ses documents.</p>}
        {etat.clients.length > 0 && !liste.length && <p className="us-doux us-choix-vide">Rien ne correspond.</p>}
      </div>
      <a className="us-doux us-choix-pied" href="/admin/usine?vue=marque">Nouvelle marque</a>
    </div>
  );
}
function Ligne({ nom, detail, pris, sur }: { nom: string; detail: string; pris: boolean; sur: () => void }) {
  return (
    <button type="button" role="option" aria-selected={pris} className={cx("us-ligne", pris && "is-on")} onClick={sur}>
      <span className="us-ligne-nom">{nom}</span>{detail && <span className="us-ligne-detail">{detail}</span>}{pris && <Check aria-hidden="true" />}
    </button>
  );
}
