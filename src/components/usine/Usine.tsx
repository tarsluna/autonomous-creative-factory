"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { CheckCheck, ChevronDown, Drama as Masques, Heart, Images, LayoutGrid, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Bouton, Bulle, Onglets, Vide, api, cx } from "@/components/os/ui";
import { mediaDe, nombreDuMode, type Creation, type EtatUsine, type LotCree, type Mode, type PageGalerie, type RefContexte } from "@/lib/usine/types";
import { ChoixContexte } from "./ChoixContexte";
import { Compositeur } from "./Compositeur";
import { usePieces } from "./PiecesJointes";
import { Galerie } from "./Galerie";
import { BarreSelection } from "./Selection";
import { Templates } from "./Templates";
import { Dramas } from "./drama/Dramas";
import { EditeurDrama } from "./drama/EditeurDrama";
import type { DramaVue } from "@/lib/usine/drama/types";
import { EditeurCreation } from "./EditeurCreation";
import { REGLAGES, enCours, formatDe, garderReglages, lireReglages, memeContexte, modeleActif, nombreDe, pluriel, tirables, tirer, trouverContexte, type Reglages } from "./commun";
import { lireEtatUsine } from "./etat";

type Filtres = { media: Mode | null; contexte: RefContexte | null; favoris: boolean };
const FILTRES: Filtres = { media: null, contexte: null, favoris: false };
const adresse = (f: Filtres, suite: string | null) => {
  const p = new URLSearchParams();
  if (f.media) p.set("mode", f.media);
  if (f.contexte) { p.set("genre", f.contexte.genre); p.set("ref", f.contexte.ref); }
  if (f.favoris) p.set("favoris", "1");
  if (suite) p.set("suite", suite);
  return `/usine/galerie?${p}`;
};
const dire = (e: unknown) => toast.error(e instanceof Error ? e.message : "Une erreur est survenue.");

export function Usine() {
  const params = useSearchParams(), chemin = usePathname();
  const v0 = params.get("vue"), vue = v0 === "templates" || v0 === "dramas" ? v0 : "galerie";
  const drama = params.get("drama");
  const ouverte = params.get("creation");
  const aller = useCallback((change: Record<string, string | null>) => {
    const p = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(change)) if (v) p.set(k, v); else p.delete(k);
    window.history.replaceState(null, "", `${chemin}${p.size ? `?${p}` : ""}`);
  }, [chemin]);

  const [etat, setEtat] = useState<EtatUsine | null>(null);
  const [reglages, setReglages] = useState<Reglages>(REGLAGES);
  const pieces = usePieces();
  const dernierDossier = useRef<RefContexte | null>(null);
  useEffect(() => {
    if (dernierDossier.current && !memeContexte(dernierDossier.current, reglages.contexte)) pieces.vider();
    dernierDossier.current = reglages.contexte;
  }, [reglages.contexte]);
  // Le client ou la niche et les favoris sont dans l'adresse : l'espace « Usine créative » de la barre y mène (VoletUsine). Le reste est à l'écran.
  const [media, setMedia] = useState<Mode | null>(null);
  const genre = params.get("genre"), ref = params.get("ref"), favoris = params.get("favoris") === "1";
  const contexte = useMemo<RefContexte | null>(() => (ref && (genre === "niche" || genre === "client" || genre === "offre") ? { genre, ref } : null), [genre, ref]);
  const filtres = useMemo<Filtres>(() => ({ media, contexte, favoris }), [media, contexte, favoris]);
  const setFiltres = useCallback((f: Filtres) => {
    setMedia(f.media);
    aller({ genre: f.contexte?.genre ?? null, ref: f.contexte?.ref ?? null, favoris: f.favoris ? "1" : null });
  }, [aller]);
  const [creations, setCreations] = useState<Creation[]>([]);
  const [suite, setSuite] = useState<string | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [zoom, setZoom] = useState(300);
  const [occupe, setOccupe] = useState(false);

  // L'état se partage avec le volet de la barre latérale : une lecture à l'ouverture, une relecture franche après un changement.
  const relireEtat = useCallback((frais = true) => { lireEtatUsine(frais).then(setEtat).catch(dire); }, []);
  useEffect(() => { setReglages(lireReglages()); const z = Number(localStorage.getItem("usine:zoom")); if (z >= 150 && z <= 560) setZoom(z); relireEtat(false); }, [relireEtat]);
  const changer = useCallback((c: Partial<Reglages>) => setReglages(r => {
    // Le filtre de la galerie, le sélecteur et la reprise depuis une fiche suivent la même règle.
    // Une VSL choisie explicitement dans la nouvelle fiche reste prioritaire.
    const nouveau = c.contexte !== undefined && !memeContexte(r.contexte,c.contexte);
    // Un modèle choisi avant le premier dossier ne désigne encore aucun film d'un client.
    const garderModele = !r.contexte && r.vsl?.startsWith("nouvelle:");
    const n = { ...r, ...(nouveau && r.contexte ? { documents: [], consigne: "" } : {}),
      ...(nouveau && !garderModele ? { vsl: null, vslNom: "" } : {}),
      // Un drama se regarde plein écran sur téléphone : en entrant dans le mode, le cadre passe en vertical (on peut le rechanger).
      ...(c.mode === "drama" && r.mode !== "drama" && c.format === undefined ? { format: "9:16" as const } : {}), ...c };
    garderReglages(n);
    return n;
  }), []);

  useEffect(() => { if (vue === "dramas") changer({ mode: "drama" }); }, [vue, changer]);
  // Ouvrir un client ou une niche le choisit aussi pour le prochain lot.
  useEffect(() => { if (contexte) changer({ contexte }); }, [contexte, changer]);

  // La galerie : une page à la fois ; la demande la plus récente gagne.
  const demande = useRef(0), charge = useRef(false);
  const premiere = useCallback(async (f: Filtres) => {
    const n = ++demande.current;
    try { const p = await api<PageGalerie>(adresse(f, null)); if (n !== demande.current) return; setCreations(p.creations); setSuite(p.suite); setTotal(p.total); }
    catch (e) { if (n === demande.current) { dire(e); setTotal(0); } }
  }, []);
  useEffect(() => { void premiere(filtres); }, [filtres, premiere]);
  const charger = useCallback(async () => {
    if (!suite || charge.current) return;
    charge.current = true;
    const n = demande.current;
    try { const p = await api<PageGalerie>(adresse(filtres, suite)); if (n !== demande.current) return; setCreations((l) => { const vus = new Set(l.map((c) => c.id)); return [...l, ...p.creations.filter((c) => !vus.has(c.id))]; }); setSuite(p.suite); }
    catch (e) { dire(e); setSuite(null); }
    finally { charge.current = false; }
  }, [suite, filtres]);

  const [choix, setChoix] = useState<ReadonlyMap<string, Creation> | null>(null);
  const poserChoix = useCallback((cs: Creation[]) => {
    const parId = new Map(cs.map(c => [c.id, c]));
    // Une lecture démarrée avant la fin d'une retouche ne doit pas rétablir l'ancienne version.
    const mettreAJour = (c: Creation) => {
      const n = parId.get(c.id);
      return n && n.version >= c.version ? n : c;
    };
    setCreations(l => l.map(mettreAJour));
    setChoix(x => x && new Map([...x].map(([k, c]) => [k, mettreAJour(c)])));
  }, []);

  // Une retouche laisse l’original prêt. La suivre dans le mur et la sélection, même après fermeture de l’éditeur.
  const vivantes = useMemo(() => {
    const suivies = [...creations, ...(choix?.values() ?? [])].filter(c => enCours(c) || c.retouche);
    return [...new Set(suivies.map(c => c.id))].join(",");
  }, [creations, choix]);
  useEffect(() => {
    if (!vivantes) return;
    let actif = true, enVol = false;
    const suivre = async () => {
      if (document.hidden || enVol) return;
      enVol = true;
      const ids = vivantes.split(",");
      try {
        for (let i=0; actif && i<ids.length; i+=200) {
          const d = await api<{ creations: Creation[] }>("/usine/suivi", { body: { ids: ids.slice(i,i+200) } });
          if (!actif) return;
          poserChoix(d.creations);
          if (d.creations.some(c => c.statut === "prete" && !c.retouche)) relireEtat();
        }
      } catch { /* reprise au prochain passage */ }
      finally { enVol = false; }
    };
    const i = setInterval(suivre, 2500);
    document.addEventListener("visibilitychange", suivre);
    return () => { actif = false; clearInterval(i); document.removeEventListener("visibilitychange", suivre); };
  }, [vivantes, relireEtat, poserChoix]);

  // Une autre fenêtre ou le service de reprise peut avoir réparé un lot pendant l’absence.
  const echecs = useMemo(() => creations.filter(c => c.statut === "echec").slice(0, 100).map(c => c.id).join(","), [creations]);
  useEffect(() => {
    if (!echecs) return;
    const relire = () => {
      if (document.hidden) return;
      api<{ creations: Creation[] }>("/usine/suivi", { body: { ids: echecs.split(",") } }).then(d => {
        const relancees = new Map(d.creations.filter(c => c.statut !== "echec").map(c => [c.id, c]));
        if (relancees.size) setCreations(l => l.map(c => c.statut === "echec" ? relancees.get(c.id) ?? c : c));
      }).catch(() => {});
    };
    window.addEventListener("focus", relire);
    return () => window.removeEventListener("focus", relire);
  }, [echecs]);

  const montrer = useCallback(async (ids: string[]) => {
    const d = await api<{ creations: Creation[] }>("/usine/suivi", { body: { ids } });
    const ordre = new Map(ids.map((x, i) => [x, i]));
    const neuves = d.creations.sort((a, b) => ordre.get(a.id)! - ordre.get(b.id)!);
    setCreations((l) => [...neuves, ...l.filter((c) => !ordre.has(c.id))]);
    setTotal((t) => (t ?? 0) + neuves.length);
    document.querySelector(".us-mur")?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const barre = useRef<HTMLDivElement>(null);
  const lancer = useCallback(async () => {
    if (!etat || occupe) return;
    if (!reglages.contexte || !trouverContexte(etat, reglages.contexte)) { toast("Choisis d’abord une marque."); barre.current?.querySelector<HTMLButtonElement>(".us-puce")?.click(); return; }
    setOccupe(true);
    // Le mode Drama n'entre pas dans la file des lots : il s'écrit, puis s'ouvre dans son éditeur.
    if (reglages.mode === "drama") {
      try { const d = await api<DramaVue>("/usine/dramas", { body: { idee: reglages.consigne, contexte: reglages.contexte, modele: reglages.templates[0] ?? null, format: reglages.format, documents: reglages.documents, ...(reglages.etape ? { etape: reglages.etape } : {}), ...reglages.drama } }); changer({ consigne: "", templates: [] }); aller({ vue: "dramas", drama: d.id, creation: null }); }
      catch (e) { dire(e); } finally { setOccupe(false); }
      return;
    }
    try {
      const tires = reglages.templates.length || !reglages.etape ? reglages.templates : tirer(tirables(etat, reglages), nombreDe(reglages));
      const pub = reglages.mode === "image" || reglages.mode === "video", m = pub ? reglages.moteurs[mediaDe(reglages.mode)] : null;
      const references = await pieces.envoyer();
      const d = await api<LotCree>("/usine/lots", { body: { mode: reglages.mode, media: mediaDe(reglages.mode), contexte: reglages.contexte, nombre: nombreDe(reglages), format: formatDe(reglages), moteur: m && etat.moteurs.some((x) => x.id === m && x.pret) ? m : null, modele: modeleActif(etat, reglages)?.id ?? null, templates: tires, consigne: reglages.consigne, documents: reglages.documents, pieces: references, vsl: reglages.mode === "landing" ? reglages.vsl : null } });
      pieces.vider();
      changer({ consigne: "" });
      aller({ vue: null, creation: null });
      // Le lot paraît là où l'on est s'il y a sa place (la galerie de ce client, par exemple) ; sinon on montre tout.
      const place = !filtres.favoris && (!filtres.media || filtres.media === reglages.mode) && (!filtres.contexte || memeContexte(filtres.contexte, reglages.contexte));
      if (place) await montrer(d.creations); else { setFiltres(FILTRES); await premiere(FILTRES); }
    } catch (e) { dire(e); }
    finally { setOccupe(false); }
  }, [etat, occupe, reglages, filtres, aller, montrer, premiere, changer, setFiltres, pieces]);

  const geste = useCallback(async (c: Creation, g: "favori" | "variations" | "refaire" | "archiver") => {
    const agir = (b: Record<string, unknown>) => api<{ creation?: Creation; lot?: LotCree }>(`/usine/creations/${c.id}`, { body: b });
    const poser = (n: Creation) => setCreations((l) => l.map((x) => (x.id === n.id ? n : x)));
    try {
      if (g === "favori") { poser({ ...c, favori: !c.favori }); const d = await agir({ action: "favori", valeur: !c.favori }); if (d.creation) poser(d.creation); }
      else if (g === "archiver") {
        await agir({ action: "archiver", valeur: true });
        setCreations((l) => l.filter((x) => x.id !== c.id)); setTotal((t) => Math.max(0, (t ?? 1) - 1)); aller({ creation: null });
        toast("Retirée de la galerie.", { action: { label: "Annuler", onClick: () => { agir({ action: "archiver", valeur: false }).then(() => premiere(filtres)).catch(dire); } } });
      } else {
        const d = await agir({ action: g, nombre: nombreDuMode(c.mode) });
        if (d.lot) { aller({ vue: null, creation: null }); await montrer(d.lot.creations); toast.success(`${pluriel(d.lot.creations.length, "variation lancée", "variations lancées")}.`); }
        else if (d.creation) { if (d.creation.id === c.id) { poser(d.creation); if (g === "refaire" && d.creation.statut === "ecriture") await premiere(filtres); } else { aller({ creation: null }); await montrer([d.creation.id]); } }
      }
    } catch (e) { dire(e); if (g === "favori") poser(c); }
  }, [aller, montrer, premiere, filtres]);

  // ───────── La sélection : plusieurs créatives, gardées même quand on change de filtre ─────────
  const repere = useRef<string | null>(null);
  const liste = useRef(creations); liste.current = creations;
  const prenable = (c: Creation) => c.statut === "prete" && Boolean(c.url);
  const cocher = useCallback((c: Creation, plage: boolean) => {
    if (!prenable(c)) return;
    const l = liste.current, a = plage && repere.current ? l.findIndex((x) => x.id === repere.current) : -1, b = l.findIndex((x) => x.id === c.id);
    setChoix((x) => {
      const n = new Map(x ?? []);
      if (a >= 0 && b >= 0) for (const k of l.slice(Math.min(a, b), Math.max(a, b) + 1).filter(prenable)) n.set(k.id, k);
      else if (!n.delete(c.id)) n.set(c.id, c);
      return n;
    });
    repere.current = c.id;
  }, []);
  const finir = useCallback(() => { setChoix(null); repere.current = null; }, []);
  const choisies = useMemo(() => [...(choix?.values() ?? [])], [choix]);
  const retirer = useCallback(async () => {
    const ids = choisies.map((c) => c.id), dits = pluriel(ids.length, "créative retirée", "créatives retirées");
    try {
      await api("/usine/selection", { body: { ids, action: "archiver", valeur: true } });
      setCreations((l) => l.filter((c) => !ids.includes(c.id))); setTotal((t) => Math.max(0, (t ?? 0) - ids.length)); finir();
      toast(`${dits} de la galerie.`, { action: { label: "Annuler", onClick: () => { api("/usine/selection", { body: { ids, action: "archiver", valeur: false } }).then(() => premiere(filtres)).catch(dire); } } });
    } catch (e) { dire(e); }
  }, [choisies, finir, premiere, filtres]);
  // Les raccourcis : S commence, Cmd A prend tout ce qui est affiché, Échap sort.
  useEffect(() => {
    if (vue !== "galerie" || ouverte) return;
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable], .os-modal, .os-pop")) return;
      const cmd = e.metaKey || e.ctrlKey;
      if (e.key === "Escape" && choix) finir();
      else if (e.key.toLowerCase() === "s" && !cmd && !e.altKey) setChoix((x) => x ?? new Map());
      else if (e.key.toLowerCase() === "a" && cmd && choix) setChoix((x) => new Map([...(x ?? []), ...liste.current.filter(prenable).map((c) => [c.id, c] as const)]));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [vue, ouverte, choix, finir]);

  const hasard = useCallback(() => { if (etat) changer({ templates: tirer(tirables(etat, reglages), nombreDe(reglages)) }); }, [etat, reglages, changer]);
  const basculer = useCallback((id: string) => changer({ templates: reglages.mode === "drama" ? (reglages.templates[0] === id ? [] : [id]) : reglages.templates.includes(id) ? reglages.templates.filter((x) => x !== id) : [...reglages.templates, id].slice(0, 10) }), [reglages.templates, reglages.mode, changer]);
  const actualiser = useCallback((id: string) => {
    api<{ creations: Creation[] }>("/usine/suivi", { body: { ids: [id] } }).then(d => poserChoix(d.creations)).catch(dire);
  }, [poserChoix]);
  const fermerVue = useCallback(() => aller({ creation: null }), [aller]);
  const ouvrir = useCallback((id: string) => aller({ creation: id }), [aller]);
  const parId = useMemo(() => new Map((etat?.templates ?? []).map((t) => [t.id, t])), [etat]);

  // La barre flotte au-dessus du mur : on réserve sa hauteur sous la dernière ligne.
  const [bas, setBas] = useState(190);
  useEffect(() => { const b = barre.current; if (!b) return; const o = new ResizeObserver(() => setBas(b.offsetHeight + 40)); o.observe(b); return () => o.disconnect(); }, [etat?.modifiable, choix === null, vue]);

  const filtre = filtres.media || filtres.contexte || filtres.favoris;
  const ouvrirDrama = useCallback((id: string) => aller({ vue: "dramas", drama: id, creation: null }), [aller]), fermerDrama = useCallback(() => aller({ drama: null }), [aller]);
  if (drama && etat) return <div className="os-page us-page"><EditeurDrama id={drama} etat={etat} fermer={fermerDrama} voirCreation={(id) => { void premiere(filtres); aller({ vue: null, drama: null, creation: id }); }} /></div>;
  return (
    <div className="os-page us-page">
      <header className="us-tete">
        <Onglets valeur={vue} onChange={(v) => aller({ vue: v === "galerie" ? null : v })} onglets={[{ id: "galerie", nom: "Galerie", icone: Images }, { id: "templates", nom: "Templates", icone: LayoutGrid }, { id: "dramas", nom: "Dramas", icone: Masques }]} />
        {vue === "galerie" && (
          <div className="us-filtres">
            {([[null, "Tout"], ["image", "Images"], ["video", "Vidéos"], ["drama", "Dramas"]] as const).map(([m, nom]) => <button key={nom} type="button" className={cx("os-chip", filtres.media === m && "is-on")} aria-pressed={filtres.media === m} onClick={() => setFiltres({ ...filtres, media: m })}>{nom}</button>)}
            <button type="button" className={cx("os-chip", filtres.favoris && "is-on")} aria-pressed={filtres.favoris} onClick={() => setFiltres({ ...filtres, favoris: !filtres.favoris })}><Heart aria-hidden="true" />Favoris</button>
            {etat && <Bulle declencheur={({ ouvert, basculer: b }) => <button type="button" className={cx("os-chip", filtres.contexte && "is-on")} aria-expanded={ouvert} onClick={b}>{trouverContexte(etat, filtres.contexte)?.nom ?? "Marque"}<ChevronDown aria-hidden="true" /></button>}>
              {(fermer) => <ChoixContexte etat={etat} tout valeur={filtres.contexte} choisir={(c) => { setFiltres({ ...filtres, contexte: c ? { genre: c.genre, ref: c.ref } : null }); fermer(); }} />}
            </Bulle>}
          </div>
        )}
        <div className="us-tete-fin">
          {vue === "galerie" && (
            <input type="range" className="us-zoom" min={150} max={560} step={10} value={zoom} aria-label="Taille des images" onChange={(e) => { const z = Number(e.target.value); setZoom(z); localStorage.setItem("usine:zoom", String(z)); }} />
          )}
          {vue === "galerie" && <Bouton taille="sm" aria-pressed={Boolean(choix)} title="Sélectionner (S)" onClick={() => (choix ? finir() : setChoix(new Map()))}><CheckCheck aria-hidden="true" />{choix ? "Terminer" : "Sélectionner"}</Bouton>}
        </div>
      </header>
      {vue === "galerie" ? (
        <Galerie modifiable={!!etat?.modifiable} creations={creations} templates={parId} cible={zoom} suite={Boolean(suite)} charger={charger} ouvrir={ouvrir} geste={geste} bas={bas} choix={choix} cocher={cocher}
          vide={total === null ? <p className="us-suite"><LoaderCircle aria-hidden="true" className="us-tourne" /></p> : <Vide icone={Images} titre={filtre ? "Rien avec ces filtres" : "La galerie est vide"} action={filtre ? <Bouton onClick={() => { setFiltres(FILTRES); }}>Tout montrer</Bouton> : undefined}>{filtre || !etat?.modifiable ? undefined : "Choisis une marque en bas, puis Générer."}</Vide>} />
      ) : vue === "dramas" ? <Dramas ouvrir={ouvrirDrama} bas={bas} nouveau={() => { changer({ mode: "drama", templates: [] }); barre.current?.querySelector("textarea")?.focus(); }} />
        : etat ? <Templates etat={etat} reglages={reglages} changer={changer} basculer={basculer} hasard={hasard} vider={() => changer({ templates: [] })} bas={bas} /> : <p className="us-suite"><LoaderCircle aria-hidden="true" className="us-tourne" /></p>}
      {etat && choix && vue === "galerie" ? <div className="us-ancre" ref={barre}><BarreSelection etat={etat} choisies={choisies} poser={poserChoix} retirer={retirer} fermer={finir} /></div>
        : etat && (etat.modifiable || vue === "templates") && <div className="us-ancre" ref={barre}><Compositeur pieces={pieces} etat={etat} reglages={reglages} changer={changer} hasard={hasard} voirTemplates={() => aller({ vue: "templates" })} lancer={lancer} occupe={occupe} /></div>}
      {ouverte && etat && <EditeurCreation id={ouverte} actualiser={actualiser} liste={creations} etat={etat} fermer={fermerVue} aller={ouvrir} geste={geste} reprendre={(c) => {
        changer({ mode: c.mode, templates: [c.template], contexte: { genre: c.contexte.genre, ref: c.contexte.ref } });
        aller({ creation: null });
      }} />}
    </div>
  );
}
