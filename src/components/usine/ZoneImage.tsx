"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Brush, Scan, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import type { Masque } from "@/lib/usine/edition-types";
import { relatif, tracer, VIDE, type Dessin, type Point } from "./zone-image";

type Props = {
  source: string;
  titre: string;
  rapport: number;
  actif: boolean;
  masque: Masque | null;
  choisir: (m: Masque | null) => void;
};

export function ZoneImage({ source, titre, rapport, actif, masque, choisir }: Props) {
  const [dimensions, mesurer] = useState(rapport);
  const [outil, selectionner] = useState<Dessin["outil"]>("rectangle");
  const [taille, regler] = useState(8);
  const [curseur, placer] = useState<Point | null>(null);
  const [dessin, dessiner] = useState<Dessin | null>(null);
  const ordre = useRef<Dessin["outil"][]>([]);
  const w = 1000, h = w / dimensions, rayon = taille / 200;
  const base = masque ?? VIDE;
  const rendu = dessin ? tracer(base, dessin) : base;
  const reste = 3000 - base.traits.reduce((n, t) => n + t.points.length, 0);
  const point = (e: PointerEvent<SVGSVGElement>) => relatif(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());

  function commencer(e: PointerEvent<SVGSVGElement>) {
    if (!actif || e.button !== 0 || !e.isPrimary) return;
    if (outil === "rectangle" ? base.rectangles.length >= 20 : base.traits.length >= 100 || !reste) {
      toast.error("La sélection est trop détaillée. Efface une zone avant de continuer.");
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dessiner({ outil, points: [point(e)], rayon });
  }
  function avecPoint(e: PointerEvent<SVGSVGElement>, d: Dessin): Dessin {
    const p = point(e), dernier = d.points[d.points.length - 1];
    if (d.outil === "rectangle") return { ...d, points: [d.points[0], p] };
    if (d.points.length >= reste || Math.hypot(p[0] - dernier[0], p[1] - dernier[1]) < 0.001) return d;
    return { ...d, points: [...d.points, p] };
  }
  function terminer(e: PointerEvent<SVGSVGElement>) {
    if (!actif || !dessin || !e.isPrimary) return;
    const suivant = tracer(base, avecPoint(e, dessin));
    dessiner(null);
    if (suivant === base) return;
    if (!masque) ordre.current = [];
    ordre.current.push(dessin.outil);
    choisir(suivant);
  }
  function annuler() {
    const precedent = ordre.current.pop() ?? (base.traits.length ? "pinceau" : "rectangle");
    const sans = precedent === "rectangle" ? { ...base, rectangles: base.rectangles.slice(0, -1) } : { ...base, traits: base.traits.slice(0, -1) };
    choisir(sans.rectangles.length + sans.traits.length ? sans : null);
  }
  function clavier(e: KeyboardEvent<SVGSVGElement>) {
    if (!actif || !e.key.startsWith("Arrow")) return;
    e.preventDefault();
    e.stopPropagation();
    const dx = e.key === "ArrowRight" ? .02 : e.key === "ArrowLeft" ? -.02 : 0;
    const dy = e.key === "ArrowDown" ? .02 : e.key === "ArrowUp" ? -.02 : 0;
    const r = base.rectangles.at(-1) ?? { x: .35, y: .35, l: .3, h: .3 };
    if (!base.rectangles.length) ordre.current.push("rectangle");
    const rect = e.shiftKey
      ? { ...r, l: Math.max(.02, Math.min(1 - r.x, r.l + dx)), h: Math.max(.02, Math.min(1 - r.y, r.h + dy)) }
      : { ...r, x: Math.max(0, Math.min(1 - r.l, r.x + dx)), y: Math.max(0, Math.min(1 - r.h, r.y + dy)) };
    choisir({ ...base, rectangles: [...base.rectangles.slice(0, -1), rect] });
  }
  return <>
    <div className="us-planche">
      <div className="us-toile" style={{ width: `min(100cqw, ${100 * dimensions}cqh)`, aspectRatio: String(dimensions) }}>
        <img src={source} alt={titre} draggable={false} onLoad={e => mesurer(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} />
        {(actif || masque) && <svg viewBox={`0 0 ${w} ${h}`} tabIndex={actif ? 0 : -1}
          aria-label="Zone à modifier. Trace sur l’image ou déplace le rectangle avec les flèches. Maj et flèches pour sa taille."
          onPointerDown={commencer} onPointerUp={terminer} onPointerCancel={() => dessiner(null)}
          onPointerMove={e => {
            if (!actif || !e.isPrimary) return;
            if (outil === "pinceau") placer(point(e));
            if (dessin) dessiner(avecPoint(e, dessin));
          }} onPointerLeave={() => placer(null)} onKeyDown={clavier}>
          <g opacity={.38} fill="currentColor">
            {rendu.traits.map((t, i) => t.points.length === 1
              ? <circle key={i} cx={t.points[0][0]*w} cy={t.points[0][1]*h} r={t.rayon*Math.min(w,h)} />
              : <polyline key={i} points={t.points.map(([x, y]) => `${x*w},${y*h}`).join(" ")} fill="none" stroke="currentColor" strokeWidth={2*t.rayon*Math.min(w,h)} strokeLinecap="round" strokeLinejoin="round" />)}
          </g>
          {rendu.rectangles.map(({ x, y, l, h: hauteur }, i) => <g key={i}>
            <rect x={x*w} y={y*h} width={l*w} height={hauteur*h} fill="currentColor" fillOpacity={.15} stroke="var(--lv-bg)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            <rect x={x*w} y={y*h} width={l*w} height={hauteur*h} fill="none" stroke="currentColor" strokeDasharray="5 4" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </g>)}
          {actif && outil === "pinceau" && curseur && <circle cx={curseur[0]*w} cy={curseur[1]*h} r={rayon*Math.min(w,h)} fill="var(--lv-bg)" fillOpacity={.2} stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke"/>}
        </svg>}
      </div>
    </div>
    {actif && <div className="us-outils-zone" role="group" aria-label="Sélectionner une zone">
      <button type="button" className="ed-btn" aria-pressed={outil === "rectangle"} onClick={() => selectionner("rectangle")}><Scan size={16} aria-hidden="true" />Rectangle</button>
      <button type="button" className="ed-btn" aria-pressed={outil === "pinceau"} onClick={() => selectionner("pinceau")}><Brush size={16} aria-hidden="true" />Pinceau</button>
      {outil === "pinceau" && <input type="range" min={1} max={30} value={taille} onChange={e => regler(Number(e.target.value))} aria-label="Taille du pinceau" />}
      <button type="button" className="ed-icone" aria-label="Annuler le dernier tracé" title="Annuler le dernier tracé" disabled={!masque} onClick={annuler}><Undo2 size={17} aria-hidden="true" /></button>
      <button type="button" className="ed-icone" aria-label="Effacer la sélection" title="Effacer la sélection" disabled={!masque} onClick={() => choisir(null)}><X size={17} aria-hidden="true" /></button>
    </div>}
  </>;
}
