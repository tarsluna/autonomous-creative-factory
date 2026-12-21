"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, CircleAlert, Copy, Download, Heart, LoaderCircle, PanelTop, Play, RotateCcw } from "lucide-react";
import { PhotoVisage } from "./Compositeur";
import { cx } from "@/components/os/ui";
import { nombreDuMode, type Creation, type TemplateVue } from "@/lib/usine/types";
import { ETATS, enCours, minutes, pluriel, ratio } from "./commun";

const ECART = 6;
type Case = { c: Creation; x: number; y: number; w: number; h: number };

/** Le mur : des rangs justifiés de bord à bord, sans trou. Chaque case a sa place calculée : rien ne saute quand une créa arrive. */
function disposer(liste: Creation[], largeur: number, cible: number): { cases: Case[]; hauteur: number } {
  const cases: Case[] = [];
  let y = 0, rang: Creation[] = [];
  const poser = (dernier: boolean) => {
    if (!rang.length) return;
    const plein = (largeur - ECART * (rang.length - 1)) / rang.reduce((s, c) => s + ratio(c), 0);
    const h = dernier ? Math.min(plein, cible) : plein;
    let x = 0;
    for (const c of rang) { const w = ratio(c) * h; cases.push({ c, x, y, w, h }); x += w + ECART; }
    y += h + ECART; rang = [];
  };
  for (const c of liste) {
    rang.push(c);
    if (rang.reduce((s, x) => s + ratio(x), 0) * cible + ECART * (rang.length - 1) >= largeur) poser(false);
  }
  poser(true);
  return { cases, hauteur: y };
}

export type GesteTuile = "favori" | "variations" | "refaire";
export function Galerie({ modifiable, creations, templates, cible, suite, charger, ouvrir, geste, vide, bas, choix, cocher }: {
  modifiable: boolean; creations: Creation[]; templates: Map<string, TemplateVue>; cible: number; suite: boolean; charger: () => void; ouvrir: (id: string) => void; geste: (c: Creation, g: GesteTuile) => void; vide: ReactNode; bas: number;
  /** La sélection en cours (absente : on ne choisit pas). Cocher une première créative la commence. */
  choix: ReadonlyMap<string, Creation> | null; cocher: (c: Creation, plage: boolean) => void;
}) {
  const boite = useRef<HTMLDivElement>(null);
  const [largeur, setLargeur] = useState(0);
  const [vue, setVue] = useState({ haut: 0, h: 900 });
  useLayoutEffect(() => {
    const b = boite.current!;
    const mesurer = () => { setLargeur(Math.floor(b.clientWidth - parseFloat(getComputedStyle(b).paddingLeft) * 2)); setVue((v) => ({ ...v, h: b.clientHeight })); };
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(b);
    return () => o.disconnect();
  }, []);
  const plan = useMemo(() => disposer(creations, Math.max(280, largeur), largeur < 640 ? Math.min(cible, 220) : cible), [creations, largeur, cible]);
  const image = useRef(0);
  const defiler = useCallback(() => {
    cancelAnimationFrame(image.current);
    image.current = requestAnimationFrame(() => { const b = boite.current; if (b) setVue({ haut: b.scrollTop, h: b.clientHeight }); });
  }, []);
  useEffect(() => { if (suite && largeur && vue.haut + vue.h > plan.hauteur - 1400) charger(); }, [suite, vue, plan.hauteur, charger, largeur]);
  const min = vue.haut - 700, max = vue.haut + vue.h + 800;
  return (
    <div className={cx("us-mur", choix && "is-choix")} ref={boite} onScroll={defiler} style={{ paddingBottom: bas }}>
      {!creations.length && !suite ? vide : (
        <div className="us-mur-fond" style={{ height: plan.hauteur }}>
          {largeur > 0 && plan.cases.filter((k) => k.y + k.h > min && k.y < max).map((k) => <Tuile modifiable={modifiable} key={k.c.id} c={k.c} x={k.x} y={k.y} w={k.w} h={k.h} template={templates.get(k.c.template)} ouvrir={ouvrir} geste={geste} mode={Boolean(choix)} choisie={choix?.has(k.c.id) ?? false} cocher={cocher} />)}
        </div>
      )}
      {suite && creations.length > 0 && <p className="us-suite"><LoaderCircle aria-hidden="true" className="us-tourne" />La suite arrive</p>}
    </div>
  );
}

/** Les vignettes déjà chargées s'affichent tout de suite ; les autres attendent un instant, pour qu'un défilement rapide ne demande pas tout ce qu'il survole. */
const CHARGEES = new Set<string>();
const ATTENTE = 140;

const Tuile = memo(function Tuile({ modifiable, c, x, y, w, h, template, ouvrir, geste, mode, choisie, cocher }: { modifiable: boolean; c: Creation; x: number; y: number; w: number; h: number; template?: TemplateVue; ouvrir: (id: string) => void; geste: (c: Creation, g: GesteTuile) => void; mode: boolean; choisie: boolean; cocher: (c: Creation, plage: boolean) => void }) {
  const [survol, setSurvol] = useState(false);
  const [vu, setVu] = useState(false);
  const [pret, setPret] = useState(() => Boolean(c.vignette && CHARGEES.has(c.vignette)));
  useEffect(() => { if (pret) return; const i = setTimeout(() => setPret(true), ATTENTE); return () => clearTimeout(i); }, [pret]);
  const charge = () => { CHARGEES.add(c.vignette!); setVu(true); };
  // Une case qui sort de l'écran avant d'être chargée annule sa demande : sinon le bas du mur attend tout ce qu'on a survolé.
  const img = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => { const n = img.current; if (n?.complete && n.naturalWidth) charge(); return () => { if (n && !n.complete) n.src = ""; }; }, [pret]); // eslint-disable-line react-hooks/exhaustive-deps
  const place = { transform: `translate(${x}px, ${y}px)`, width: w, height: h };
  if (enCours(c)) return <div className="us-tuile is-cours" style={place}><EnCours c={c} template={template} large={w > 150} /></div>;
  if (c.statut === "indisponible") return (
    <div className="us-tuile is-brief" style={place}>
      <button type="button" className="us-tuile-ouvrir" aria-label={`Ouvrir les détails de ${c.titre}`} onClick={() => ouvrir(c.id)} />
      <b>Page hors ligne</b><p>{c.erreur}</p>
    </div>
  );
  if (c.statut === "echec" && c.template === "fondateur" && /photo du visage absente/i.test(c.erreur ?? "")) return (
    <div className="us-tuile is-brief" style={place}>
      <b>{c.templateNom}</b><p>Une photo du fondateur est nécessaire pour ce visuel.</p>
      {modifiable && <PhotoVisage genre={c.contexte.genre} id={c.contexte.ref} reprendre={() => geste(c, "refaire")} />}
    </div>
  );
  if (c.statut === "echec") return (
    <div className="us-tuile is-echec" style={place}>
      <CircleAlert aria-hidden="true" /><b>{c.templateNom}</b><p>{c.erreur || "La génération a échoué."}</p>
      {modifiable && <button type="button" className="us-pilule" onClick={() => geste(c, "refaire")}><RotateCcw aria-hidden="true" />Relancer</button>}
    </div>
  );
  // Le conducteur d'un template d'agent : pas de fichier, une page de texte à ouvrir.
  if (!c.vignette) return (
    <div className="us-tuile is-brief" style={place}>
      <button type="button" className="us-tuile-ouvrir" aria-label={`Ouvrir le conducteur ${c.titre}`} onClick={() => ouvrir(c.id)} /><b>{c.titre}</b><p>Conducteur seul, sans film.</p>
    </div>
  );
  const variations = pluriel(nombreDuMode(c.mode), "variation", "variations") + " de l’original";
  return (
    <div className={cx("us-tuile", vu && "is-vue", choisie && "is-choisie")} style={place} onMouseEnter={() => setSurvol(true)} onMouseLeave={() => setSurvol(false)}>
      {pret && <img src={c.vignette} alt={`${c.titre}, ${c.contexte.nom}`} loading="lazy" decoding="async" draggable={false} onLoad={charge} ref={img} />}
      {c.media === "video" && survol && c.url && <video src={c.url} muted loop playsInline autoPlay preload="none" />}
      <button type="button" className="us-tuile-ouvrir" aria-label={`${mode ? "Choisir" : "Ouvrir"} ${c.titre}, ${c.contexte.nom}`} aria-pressed={mode ? choisie : undefined} onClick={(e) => { if (mode || e.shiftKey || e.metaKey) cocher(c, e.shiftKey); else ouvrir(c.id); }} />
      <button type="button" className={cx("us-tuile-case", choisie && "is-on")} aria-label={choisie ? "Retirer de la sélection" : "Sélectionner"} aria-pressed={choisie} title="Sélectionner" onClick={(e) => cocher(c, e.shiftKey)}><Check aria-hidden="true" /></button>
      {c.media === "video" && <span className="us-tuile-duree"><Play aria-hidden="true" />{c.duree ? minutes(c.duree) : "Vidéo"}</span>}
      {c.media === "landing" && <span className="us-tuile-duree is-page"><PanelTop aria-hidden="true" />{w > 150 ? "Landing" : ""}{c.page?.contacts ? `${w > 150 ? " · " : ""}${w > 190 ? pluriel(c.page.contacts, "contact", "contacts") : c.page.contacts}` : ""}</span>}
      <div className="us-tuile-voile">
        <b>{c.contexte.nom}</b>
        {w > 170 && <span>{c.pub ? `${c.pub.statut === "en_ligne" ? "En ligne" : "Envoyée"} : ${c.pub.campagne}` : c.origine === "import" ? c.titre : c.templateNom}</span>}
        {c.version > 1 && <span>Brouillon · v{c.version}</span>}
        {modifiable && w > 150 && c.media !== "landing" && c.version > 1 && <small>{variations}</small>}
      </div>
      <div className="us-tuile-gestes">
        {modifiable && <button type="button" aria-label={c.favori ? "Retirer des favoris" : "Mettre en favori"} aria-pressed={c.favori} title="Favori" onClick={() => geste(c, "favori")}><Heart aria-hidden="true" /></button>}
        {modifiable && w > 150 && c.media !== "landing" && <button type="button" aria-label={`Faire ${variations}`} title={variations} onClick={() => geste(c, "variations")}><Copy aria-hidden="true" /></button>}
        {w > 150 && c.url && <a href={`${c.url}&telecharger=1`} aria-label={c.media === "landing" ? "Télécharger la page (HTML)" : "Télécharger"} title={c.media === "landing" ? "Télécharger la page (HTML)" : "Télécharger"}><Download aria-hidden="true" /></a>}
      </div>
    </div>
  );
});

/** Une création qui se fabrique : l'exemple de son template en fond, flou, et où elle en est. */
export function EnCours({ c, template, large }: { c: Creation; template?: TemplateVue; large: boolean }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (c.statut !== "generation" || !c.debut) return;
    const d = new Date(c.debut).getTime(), f = () => setT(Math.max(0, (Date.now() - d) / 1000));
    f();
    const i = setInterval(f, 1000);
    return () => clearInterval(i);
  }, [c.statut, c.debut]);
  // Où en est la fabrication, quand le serveur le dit (`etape`) : une ligne sous l'état.
  const etape = (c as Creation & { etape?: string | null }).etape;
  return (
    <>
      {template?.exemple && <img src={template.exemple} alt="" aria-hidden="true" className="us-cours-fond" />}
      <span className="us-cours-onde" aria-hidden="true" />
      <div className="us-cours-mots">{large && <b>{c.templateNom}</b>}<span>{c.moteur === "agent" && c.statut === "generation" ? "L’agent monte le film" : c.media === "landing" && c.statut === "generation" ? "La page se monte" : ETATS[c.statut]}{c.statut === "generation" && t > 2 ? ` ${minutes(t)}` : ""}</span>{large && etape && <small>{etape}</small>}</div>
    </>
  );
}
