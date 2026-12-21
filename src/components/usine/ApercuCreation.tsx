"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Crosshair, Monitor, Smartphone } from "lucide-react";
import { cx } from "@/components/os/ui";
import type { Creation } from "@/lib/usine/types";
import type { SelectionEditeur, VersionEditeur } from "@/lib/usine/edition-types";
import { minutes, ratio } from "./commun";
import { ZoneImage } from "./ZoneImage";

type Selection = { actif: boolean; selection: SelectionEditeur | null; choisir: (s: SelectionEditeur | null) => void };
type Props = Selection & { creation: Creation; version: VersionEditeur };
type Rendu = Selection & { titre: string; source: string; version: VersionEditeur };

export const fichierLocal = (s?: string | null) => s && /^\/api\/admin\/os\/usine\/fichier\/[a-z0-9_-]+(?:\?[^#\s]*)?$/i.test(s) ? s : undefined;
const instant = (t: number) => `${minutes(Math.round(t * 100) / 100)},${String(Math.round(t * 100) % 100).padStart(2, "0")}`;
const element = (cle: string) => cle.split(".").map(x => /^\d+$/.test(x) ? String(Number(x) + 1) : x.replaceAll("_", " ")).join(" ");

export function nomSelection(s: SelectionEditeur) {
  switch (s.type) {
    case "masque": return "Zone de l’image";
    case "instant": return "Instant " + instant(s.temps);
    case "scene": return `Scène ${s.indice + 1}${s.element ? " · " + element(s.element) : ""}`;
    case "champ": return "Page · " + element(s.cle);
  }
}

export function ApercuCreation({ creation, version, ...choix }: Props) {
  const source = fichierLocal(version.url);
  const titre = `${creation.titre}, version ${version.numero}`;
  if (!source) return <p className="ed-vide">Pas de fichier pour cette version.</p>;
  if (creation.media === "landing") return <ApercuPage source={source} titre={titre} version={version} {...choix}/>;
  if (creation.media === "video") return <ApercuFilm source={source} titre={titre} version={version} rapport={ratio(creation)} {...choix}/>;
  return <ZoneImage source={source} titre={titre} rapport={ratio(creation)} actif={choix.actif}
    masque={choix.selection?.type === "masque" ? choix.selection : null} choisir={choix.choisir} />;
}

/** Garder l’horloge du lecteur. Seule la sonde serveur connaît la cadence.
 * La borne de fin d’un plan est exclue, même si la piste audio est plus longue. */
export function instantSelection(temps: number, duree: number, fin?: number) {
  const borne = Math.min(duree || Infinity, fin ?? Infinity);
  return Math.max(0, Math.min(temps, borne - .000001));
}

function ApercuFilm({ source, titre, version, actif, selection, choisir, rapport }: Rendu & { rapport: number }) {
  const film = useRef<HTMLVideoElement>(null);
  const [temps, situer] = useState(0);
  const [dimensions, mesurer] = useState(rapport);
  const scenes = version.scenes ?? [];
  const choisie = selection?.type === "scene" ? selection : null;
  const scene = choisie && scenes[choisie.indice];
  function viser(indice: number) {
    if (!film.current) return;
    film.current.pause();
    // Laisse apparaître les mots après la transition, sans sortir du plan choisi.
    const { debut, fin } = scenes[indice];
    film.current.currentTime = debut + Math.min(1, (fin - debut) / 3);
    choisir({ type: "scene", indice });
  }
  return <>
    <div className="us-planche">
      <video src={source} ref={film} controls playsInline preload="metadata" aria-label={titre} poster={source + (source.includes("?") ? "&" : "?") + "v=vignette"}
        style={{ width: `min(100cqw, ${100 * dimensions}cqh)`, height: "auto", aspectRatio: String(dimensions) }}
        onLoadedMetadata={e => { if (e.currentTarget.videoHeight) mesurer(e.currentTarget.videoWidth / e.currentTarget.videoHeight); }}
        onTimeUpdate={e => situer(e.currentTarget.currentTime)} />
    </div>
    {actif && <div className="us-montage">
      {!!scenes.length && <div className="us-scenes" role="group" aria-label="Scènes de la vidéo">
        {scenes.map((s, i) => <button type="button" key={i} style={{ flexGrow: s.fin - s.debut }}
          title={`${s.nom} · ${instant(s.debut)} à ${instant(s.fin)}`} aria-label={`Scène ${i + 1}, ${s.nom}`}
          aria-pressed={choisie?.indice === i} onClick={() => viser(i)}>
          <span>{i + 1} · {s.nom}</span><small>{minutes(s.debut)} à {minutes(s.fin)}</small>
        </button>)}
      </div>}
      <div className="us-outils-zone">
        <button type="button" className="ed-btn" aria-pressed={selection?.type === "instant"} onClick={() => {
          const v = film.current!;
          v.pause();
          choisir({ type: "instant", temps: instantSelection(v.currentTime, v.duration, scenes.at(-1)?.fin) });
        }}><Crosshair size={16} aria-hidden="true" />Cibler {instant(temps)}</button>
        {choisie && !!scene?.elements.length && <select aria-label="Élément de la scène" value={choisie.element ?? ""} onChange={e => choisir({ ...choisie, element: e.target.value || undefined })}>
          <option value="">Toute la scène {choisie.indice + 1}</option>
          {scene.elements.map(cle => <option key={cle} value={cle}>{element(cle)}</option>)}
        </select>}
        {selection && <button className="ed-btn" type="button" onClick={() => choisir(null)}>Tout le film</button>}
      </div>
    </div>}
  </>;
}

const APPAREILS = { tel: { nom: "Téléphone", icone: Smartphone, l: 390, h: 844 }, bureau: { nom: "Ordinateur", icone: Monitor, l: 1280, h: 800 } } as const;
type Appareil = keyof typeof APPAREILS;

/** Le gabarit privé se voit à sa vraie largeur. Aucun droit de script, de navigation parente ou d'envoi. */
function ApercuPage({ source, titre, version, actif, selection, choisir }: Rendu) {
  const [appareil, setAppareil] = useState<Appareil>("tel");
  const boite = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ l: 0, h: 0 });
  useLayoutEffect(() => {
    const b = boite.current!;
    const mesurer = () => setPlace({ l: b.clientWidth, h: b.clientHeight });
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(b);
    return () => o.disconnect();
  }, []);
  const a = APPAREILS[appareil], echelle = Math.min(1, place.l / a.l, place.h / a.h);
  return (
    <div className="us-apercu">
      <div className="us-apercu-choix" role="group" aria-label="Taille de l’aperçu">
        {(Object.keys(APPAREILS) as Appareil[]).map((k) => {
          const I = APPAREILS[k].icone;
          return <button key={k} type="button" aria-label={APPAREILS[k].nom} className={cx("os-chip", appareil === k && "is-on")} aria-pressed={appareil === k} onClick={() => setAppareil(k)}><I aria-hidden="true" /><span>{APPAREILS[k].nom}</span></button>;
        })}
      </div>
      <div className="us-apercu-place" ref={boite}>
        {echelle > 0 && <div className="us-apercu-cadre" style={{ width: Math.floor(a.l * echelle), height: Math.floor(a.h * echelle) }}>
          <iframe src={source} title={`Aperçu de la page ${titre}`} sandbox="" referrerPolicy="no-referrer" style={{ width: a.l, height: a.h, transform: `scale(${echelle})` }} />
        </div>}
      </div>
      {actif && !!version.champs?.length && <div className="us-outils-zone">
        <select value={selection?.type === "champ" ? selection.cle : ""} aria-label="Passage à retoucher" onChange={e => choisir(e.target.value ? { type: "champ", cle: e.target.value } : null)}>
          <option value="">Choisir un passage de la page</option>
          {version.champs.map(c => <option key={c.cle} value={c.cle}>{element(c.cle)} · {c.texte.slice(0, 100)}</option>)}
        </select>
      </div>}
      <p className="us-doux">Aperçu privé · Les envois sont bloqués</p>
    </div>
  );
}
