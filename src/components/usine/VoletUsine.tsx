"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, Drama as Masques, Heart, Images, LayoutGrid, Plus, Store } from "lucide-react";
import { lireEtatUsine } from "./etat";
import { useVisible } from "@/components/os/docs/donnees";
import type { ContexteChoix, EtatUsine } from "@/lib/usine/types";

/**
 * L'espace « Usine créative » de la barre : la galerie, les templates, les dramas, les favoris, puis les marques. L'adresse
 * porte le choix (`?vue=`, `?favoris=1`, `?genre=&ref=`) : l'écran (`Usine`, ou `Marques` pour `?vue=marque`) la lit. Rien n'est demandé au serveur tant que l'espace n'est pas à l'écran.
 */
export function VoletUsine() {
  const racine = useRef<HTMLElement>(null);
  const visible = useVisible(racine);
  return <nav ref={racine} aria-label="Usine créative" className="os-nav-scroll us-volet"><Suspense fallback={null}><Corps visible={visible} /></Suspense></nav>;
}

const ACCUEIL = [
  { nom: "Galerie", suite: "", icone: Images },
  { nom: "Templates", suite: "?vue=templates", icone: LayoutGrid },
  { nom: "Dramas", suite: "?vue=dramas", icone: Masques },
  { nom: "Favoris", suite: "?favoris=1", icone: Heart },
  { nom: "Marques", suite: "?vue=marque", icone: Store },
] as const;

function Corps({ visible }: { visible: boolean }) {
  const chemin = usePathname(), params = useSearchParams();
  const ici = chemin === "/admin/usine";
  const genre = ici ? params.get("genre") : null, ref = ici ? params.get("ref") : null;
  const VUES: Record<string, string> = { templates: "Templates", dramas: "Dramas", marque: "Marques" };
  const courant = !ici ? null : VUES[params.get("vue") ?? ""] ?? (genre && ref ? null : params.get("favoris") === "1" ? "Favoris" : "Galerie");

  const [etat, setEtat] = useState<EtatUsine | null>(null);
  const lire = useCallback(() => { lireEtatUsine().then(setEtat).catch(() => {}); }, []);
  const lu = useRef(false);
  useEffect(() => { if (visible && !lu.current) { lu.current = true; lire(); } }, [visible, lire]);
  // Une marque créée, renommée ou supprimée dans « Marques » : la liste se relit.
  useEffect(() => { const f = () => { lireEtatUsine().then(setEtat).catch(() => {}); }; window.addEventListener("usine:marques", f); return () => window.removeEventListener("usine:marques", f); }, []);

  const marques = useMemo(() => etat?.clients ?? [], [etat]);
  const ligne = (c: ContexteChoix) => (
    <Link key={`${c.genre}:${c.ref}`} href={`/admin/usine?${new URLSearchParams({ genre: c.genre, ref: c.ref })}`} aria-current={courant !== "Templates" && genre === c.genre && ref === c.ref ? "page" : undefined} className="os-nav-item">
      <span className="min-w-0 flex-1 truncate">{c.nom}</span>
    </Link>
  );
  return (
    <>
      {ACCUEIL.map((e) => (
        <Link key={e.nom} href={`/admin/usine${e.suite}`} aria-current={courant === e.nom ? "page" : undefined} className="os-nav-item is-prime">
          <e.icone aria-hidden="true" /><span className="min-w-0 flex-1 truncate">{e.nom}</span>
        </Link>
      ))}
      {etat && <Groupe cle="marques" nom="Mes marques">{marques.map(ligne)}<Link href="/admin/usine?vue=marque" className="os-nav-item us-volet-ajout"><Plus aria-hidden="true" /><span className="min-w-0 flex-1 truncate">Nouvelle marque</span></Link></Groupe>}
    </>
  );
}

/** Les groupes repliés, gardés par le navigateur : on les retrouve comme on les a laissés. */
const CLE_REPLIES = "lv-usine-replies";
const lireReplies = (): string[] => { try { const v: unknown = JSON.parse(window.localStorage.getItem(CLE_REPLIES) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; } };

/** Un groupe de la barre (Clients, Niches) : son titre l'ouvre et le ferme. */
function Groupe({ cle, nom, children }: { cle: string; nom: string; children: ReactNode }) {
  const [ouvert, setOuvert] = useState(() => !lireReplies().includes(cle));
  const id = `us-groupe-${cle}`;
  const basculer = () => {
    const suite = !ouvert;
    setOuvert(suite);
    const autres = lireReplies().filter((c) => c !== cle);
    try { window.localStorage.setItem(CLE_REPLIES, JSON.stringify(suite ? autres : [...autres, cle])); } catch { /* navigation privée : l'état ne dure que cette visite */ }
  };
  return (
    <>
      <button type="button" className="os-nav-cap os-nav-group os-nav-repli" aria-expanded={ouvert} aria-controls={id} onClick={basculer}>{nom}<ChevronDown className="os-chevron" aria-hidden="true" /></button>
      <div id={id} hidden={!ouvert}>{children}</div>
    </>
  );
}
