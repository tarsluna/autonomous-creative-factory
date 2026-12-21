"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cx } from "@/components/os/ui";
import { dureeScene, grouperMots, visibles, type Drama, type Scene } from "@/lib/usine/drama/types";

export const fichierDe = (id: string, nom: string) => `/api/admin/os/usine/dramas/${id}/f/${nom}`;
export const minutage = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export type PoigneeLecteur = { aller: (scene: string) => void };

/**
 * Le film, avant même d'être monté : chaque scène joue son plan tourné, sinon son image avec ses répliques écrites. On voit donc le film
 * entier dès le scénario. Sous l'image, la bande : un bloc par scène, qu'on choisit, qu'on déplace et qu'on taille par les bords.
 */
export const Lecteur = forwardRef<PoigneeLecteur, { id: string; doc: Drama; choisie: string | null; choisir: (id: string) => void; tailler: (id: string, coupe: { debut: number; fin: number | null }) => void; ordonner: (ids: string[]) => void }>(function Lecteur({ id, doc, choisie, choisir, tailler, ordonner }, poignee) {
  const scenes = visibles(doc), [essai, setEssai] = useState<{ id: string; debut: number; fin: number } | null>(null);
  const longueur = useCallback((s: Scene) => (essai?.id === s.id ? essai.fin - essai.debut : dureeScene(s)), [essai]);
  const { debuts, total } = useMemo(() => { let x = 0; const debuts = scenes.map((s) => { const a = x; x += longueur(s); return a; }); return { debuts, total: x }; }, [scenes, longueur]);
  const [t, setT] = useState(0), [joue, setJoue] = useState(false);
  const videos = useRef(new Map<string, HTMLVideoElement>()), horloge = useRef(0), bande = useRef<HTMLDivElement>(null);
  const rang = Math.max(0, debuts.findLastIndex((d) => t >= d - 0.001)), s = scenes[rang], dans = t - (debuts[rang] ?? 0);
  const cadre = doc.reglages.format.replace(":", " / ");

  const aller = useCallback((x: number) => {
    const y = Math.max(0, Math.min(Math.max(0, total - 0.05), x)), r = Math.max(0, debuts.findLastIndex((d) => y >= d - 0.001)), q = scenes[r];
    setT(y);
    const v = q && videos.current.get(q.id); if (v && q) { const k = q.coupe.debut + (y - debuts[r]!); if (Math.abs(v.currentTime - k) > 0.12) v.currentTime = k; }
  }, [total, debuts, scenes]);
  useImperativeHandle(poignee, () => ({ aller: (sc) => { const i = scenes.findIndex((q) => q.id === sc); if (i >= 0) aller(debuts[i]! + 0.01); } }), [scenes, debuts, aller]);

  // La lecture : le plan donne l'heure quand il y en a un, l'horloge sinon.
  useEffect(() => {
    for (const [k, v] of videos.current) if (k !== s?.id || !joue) v.pause();
    if (!joue || !s) return;
    const v = videos.current.get(s.id);
    if (v && s.plan.fichier) { const k = s.coupe.debut + dans; if (Math.abs(v.currentTime - k) > 0.25) v.currentTime = k; v.volume = Math.min(1, s.volume); void v.play().catch(() => {}); }
    let id = 0; horloge.current = performance.now();
    const pas = (m: number) => {
      const dt = (m - horloge.current) / 1000; horloge.current = m;
      setT((x) => {
        const base = debuts[rang] ?? 0, n = v && s.plan.fichier && !v.paused ? base + (v.currentTime - s.coupe.debut) : x + dt;
        if (n >= total - 0.02) { setJoue(false); return 0; }
        return n >= base + longueur(s) - 0.01 ? base + longueur(s) + 0.001 : Math.max(x - 0.05, n);
      });
      id = requestAnimationFrame(pas);
    };
    id = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joue, s?.id, total]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable], .os-pop, .os-drawer")) return;
      if (e.code === "Space") { e.preventDefault(); setJoue((x) => !x); }
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const i = rang + (e.key === "ArrowRight" ? 1 : -1); if (scenes[i]) { aller(debuts[i]! + 0.01); choisir(scenes[i]!.id); } }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [rang, scenes, debuts, aller, choisir]);

  const parole = useMemo(() => {
    if (!s) return "";
    if (s.mots?.length && s.plan.fichier) { const x = s.coupe.debut + dans, i = s.mots.findLastIndex((m) => m.t <= x); if (i < 0 || x > s.mots[i]!.fin + 0.5) return ""; const g = doc.reglages.sousTitres === "mots" ? grouperMots(s.mots) : grouperMots(s.mots, 7, 34); return g.find((y) => y.includes(s.mots![i]!))?.map((m) => m.m).join(" ") ?? ""; }
    if (s.plan.fichier) return "";
    const n = s.repliques.length; return n ? s.repliques[Math.min(n - 1, Math.floor((dans / longueur(s)) * n))]!.texte : "";
  }, [s, dans, longueur]);

  const bord = (e: React.PointerEvent, q: Scene, cote: "debut" | "fin") => {
    e.preventDefault(); e.stopPropagation();
    const large = bande.current!.getBoundingClientRect().width, x0 = e.clientX, pleine = q.plan.duree ?? q.duree, a = { debut: q.coupe.debut, fin: q.coupe.fin ?? pleine }; let der = { ...a };
    const bouge = (m: PointerEvent) => { const d = ((m.clientX - x0) / large) * total; der = cote === "debut" ? { debut: Math.max(0, Math.min(a.fin - 0.3, a.debut + d)), fin: a.fin } : { debut: a.debut, fin: Math.min(pleine, Math.max(a.debut + 0.3, a.fin + d)) }; setEssai({ id: q.id, ...der }); const v = videos.current.get(q.id); if (v) v.currentTime = cote === "debut" ? der.debut : Math.max(0, der.fin - 0.04); };
    const fini = () => { window.removeEventListener("pointermove", bouge); window.removeEventListener("pointerup", fini); setEssai(null); if (der.debut !== a.debut || der.fin !== a.fin) tailler(q.id, { debut: der.debut, fin: der.fin >= pleine - 0.05 ? null : der.fin }); };
    window.addEventListener("pointermove", bouge); window.addEventListener("pointerup", fini);
  };
  const [tire, setTire] = useState<string | null>(null);
  const deposer = (sur: string) => { if (!tire || tire === sur) return setTire(null); const ids = doc.scenes.map((x) => x.id).filter((x) => x !== tire); ids.splice(ids.indexOf(sur) + (doc.scenes.findIndex((x) => x.id === tire) < doc.scenes.findIndex((x) => x.id === sur) ? 1 : 0), 0, tire); setTire(null); ordonner(ids); };

  return (
    <div className="dr-film">
      <div className="dr-ecran" style={{ aspectRatio: cadre }} onClick={() => setJoue(!joue)}>
        {scenes.map((q, i) => q.plan.fichier && Math.abs(i - rang) <= 2 ? <video key={`${q.id}${q.plan.fichier}`} ref={(v) => { if (v) videos.current.set(q.id, v); else videos.current.delete(q.id); }} src={fichierDe(id, q.plan.fichier)} preload="auto" playsInline hidden={i !== rang} onLoadedMetadata={(e) => { if (!joue || i !== rang) e.currentTarget.currentTime = q.coupe.debut + (i === rang ? dans : 0); }} /> : null)}
        {s && !s.plan.fichier && (s.image.fichier ? <img key={s.image.fichier} src={fichierDe(id, s.image.fichier)} alt="" className={cx(joue && "is-vivante")} /> : <p className="dr-noir"><b>{s.titre}</b>{s.action}</p>)}
        {!s && <p className="dr-noir">{doc.etapeDite || "Le film apparaîtra ici."}</p>}
        {s?.ecran && dans < 4.5 && <span className="dr-titre-ecran">{s.ecran}</span>}
        {parole && (s?.plan.fichier || s?.image.fichier) && doc.reglages.sousTitres !== "aucun" && <span className="dr-parole">{parole}</span>}
        {scenes.length > 0 && <button type="button" className={cx("dr-jouer", joue && "is-joue")} aria-label={joue ? "Pause" : "Lecture"}>{joue ? <Pause fill="currentColor" aria-hidden="true" /> : <Play fill="currentColor" aria-hidden="true" />}</button>}
      </div>
      {scenes.length > 0 && <div className="dr-bande-boite">
        <div className="dr-bande" ref={bande} onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); aller(((e.clientX - r.left) / r.width) * total); }}>
          {scenes.map((q, i) => {
            const v = q.image.fichier, sel = choisie === q.id;
            return <div key={q.id} role="button" tabIndex={-1} draggable={!essai} onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setTire(q.id); }} onDragOver={(e) => { if (tire) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); deposer(q.id); }} onDragEnd={() => setTire(null)} onClick={() => choisir(q.id)} title={`${i + 1}. ${q.titre}`}
              className={cx("dr-bloc", sel && "is-on", q.plan.statut === "pret" && "is-tourne", (q.plan.perime || q.image.perime) && "is-perime", tire === q.id && "is-tire")} style={{ width: `${(longueur(q) / total) * 100}%`, backgroundImage: v ? `url(${fichierDe(id, v)})` : undefined }}>
              {sel && q.plan.fichier && <><i className="dr-bord" onPointerDown={(e) => bord(e, q, "debut")} /><i className="dr-bord is-fin" onPointerDown={(e) => bord(e, q, "fin")} /></>}
            </div>;
          })}
          <span className="dr-tete" style={{ left: `${total ? (t / total) * 100 : 0}%` }} />
        </div>
        <div className="dr-temps"><span>{minutage(t)}</span><span>{minutage(total)}</span></div>
      </div>}
    </div>
  );
});
