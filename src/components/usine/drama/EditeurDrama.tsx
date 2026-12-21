"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUp, Check, ChevronDown, Download, Eye, EyeOff, Film, ImagePlus, LoaderCircle, MoreHorizontal, Package, Pause, RefreshCw, RotateCcw, SlidersHorizontal, Sparkles, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Bouton, Bulle, Interrupteur, Tiroir, api, cx } from "@/components/os/ui";
import { NARRATEUR, ROLES, decorDe, dureeFilm, dureeScene, enTravail, suiteDe, visibles, type Drama, type DramaVue, type Replique, type Scene, type SousTitres, type Visuel } from "@/lib/usine/drama/types";
import type { EtatUsine } from "@/lib/usine/types";
import { ChoixPlans } from "../ChoixMoteurs";
import { planDe, pluriel } from "../commun";
import { Lecteur, fichierDe, minutage, type PoigneeLecteur } from "./Lecteur";

const dire = (e: unknown) => toast.error(e instanceof Error ? e.message : "Une erreur est survenue.");
type Agir = (b: Record<string, unknown>) => Promise<DramaVue | null>;

/**
 * L'éditeur d'un drama. Le film à gauche, l'histoire à droite, une phrase en bas pour tout changer, et un seul bouton principal qui dit la
 * suite : dessiner, tourner, monter, télécharger. Corriger une réplique ou un plan ne refait que ce plan.
 */
export function EditeurDrama({ id, etat, fermer, voirCreation }: { id: string; etat: EtatUsine; fermer: () => void; voirCreation: (id: string) => void }) {
  const [v, setV] = useState<DramaVue | null>(null), [choisie, setChoisie] = useState<string | null>(null), [envoi, setEnvoi] = useState(false), [casting, setCasting] = useState<{ genre: "perso" | "lieu"; id: string } | null>(null), [film, setFilm] = useState(false);
  const version = useRef(0), lecteur = useRef<PoigneeLecteur>(null), liste = useRef<HTMLDivElement>(null);
  const poser = useCallback((d: DramaVue) => { if (d.version >= version.current) { version.current = d.version; setV(d); } }, []);
  useEffect(() => { version.current = 0; setV(null); api<DramaVue>(`/usine/dramas/${id}`).then(poser).catch((e) => { dire(e); fermer(); }); }, [id, poser, fermer]);
  const vivant = v ? enTravail(v.doc) : false;
  // Un film fini et à jour s'ouvre tout de suite ; il apparaît aussi de lui-même quand le montage se termine.
  const fini = v?.doc.rendu.statut === "pret" && !v.doc.rendu.perime ? v.doc.rendu.fichier : null;
  useEffect(() => { if (fini) setFilm(true); }, [fini]);
  useEffect(() => {
    if (!v) return; let actif = true;
    const lire = () => { if (!document.hidden) api<DramaVue | { inchange: true }>(`/usine/dramas/${id}?v=${version.current}`).then((d) => { if (actif && !("inchange" in d)) poser(d); }).catch(() => {}); };
    const i = setInterval(lire, vivant ? 1600 : 12_000); return () => { actif = false; clearInterval(i); };
  }, [id, vivant, Boolean(v), poser]);
  const agir = useCallback<Agir>(async (b) => { try { const d = await api<DramaVue>(`/usine/dramas/${id}`, { body: b }); if (d.doc) poser(d); return d; } catch (e) { dire(e); return null; } }, [id, poser]);
  const principal = async (b: Record<string, unknown>) => { setEnvoi(true); setFilm(false); await agir(b); setEnvoi(false); };
  const importer = async (cible: string, f: File | undefined) => { if (!f) return; const t = toast.loading("Envoi…"); try { const r = await fetch(`/api/admin/os/usine/dramas/${id}?cible=${encodeURIComponent(cible)}`, { method: "POST", headers: { "content-type": f.type || "video/mp4" }, body: f }), d = await r.json(); if (!r.ok) throw new Error(d.error); poser(d); toast.dismiss(t); } catch (e) { toast.dismiss(t); dire(e); } };
  const choisir = useCallback((s: string) => { setChoisie(s); setFilm(false); liste.current?.querySelector(`[data-scene="${s}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, []);
  if (!v) return <div className="dr-page"><p className="us-suite"><LoaderCircle aria-hidden="true" className="us-tourne" /></p></div>;
  const d = v.doc, suite = suiteDe(d), monte = d.rendu.statut === "pret" && d.rendu.fichier;
  return (
    <div className="dr-page">
      <header className="dr-entete">
        <button type="button" className="os-nav-search" aria-label="Retour aux dramas" onClick={fermer}><ArrowLeft aria-hidden="true" /></button>
        <Texte classe="dr-titre" valeur={d.titre || (d.phase ? "Nouveau drama" : "Sans titre")} garder={(t) => void agir({ action: "titre", titre: t })} nom="Titre" />
        <span className="dr-sous">{v.contexte.nom}{d.origine ? ` · remake de ${d.origine.annonceur}` : v.modele ? ` · ${v.modele}` : ""}{d.scenes.length ? ` · ${minutage(dureeFilm(d))}` : ""}</span>
        <div className="dr-droite">
          <Reglages v={v} etat={etat} agir={agir} />
          <BoutonPrincipal v={v} envoi={envoi} lancer={principal} />
        </div>
      </header>
      {d.erreur && <p className="dr-erreur" role="alert">{d.erreur}<button type="button" onClick={() => void agir(d.scenes.length ? { action: "mettre-en-scene" } : { action: "reecrire" })}>Relancer</button></p>}
      <div className="dr-corps">
        <section className="dr-gauche" aria-label="Le film">
          {monte && <div className="us-bascule dr-choix-film" role="radiogroup" aria-label="Ce qu’on regarde"><button type="button" role="radio" aria-checked={!film} onClick={() => setFilm(false)}>Montage</button><button type="button" role="radio" aria-checked={film} onClick={() => setFilm(true)}>Film fini{d.rendu.perime ? " (avant tes changements)" : ""}</button></div>}
          {film && monte ? <div className="dr-film"><video className="dr-fini" style={{ aspectRatio: d.reglages.format.replace(":", " / ") }} src={fichierDe(id, d.rendu.fichier!)} poster={d.rendu.affiche ? fichierDe(id, d.rendu.affiche) : undefined} controls playsInline autoPlay /><Controles d={d} agir={agir} voir={() => d.rendu.creation && voirCreation(d.rendu.creation)} /></div>
            : <Lecteur ref={lecteur} id={id} doc={d} choisie={choisie} choisir={choisir} tailler={(s, coupe) => void agir({ action: "scene", id: s, champs: { coupe } })} ordonner={(ids) => void agir({ action: "ordre", ids })} />}
        </section>
        <section className="dr-histoire" ref={liste} aria-label="L’histoire">
          {!d.scenes.length ? <Ecriture d={d} /> : <>
            <div className="dr-pitch"><p>{d.logline}</p>{d.note !== null && <Bulle aligne="fin" declencheur={({ ouvert, basculer }) => <button type="button" className="os-chip" aria-expanded={ouvert} onClick={basculer} title="La note du relecteur">{d.note}/100</button>}>{(fermerBulle) => <div className="dr-critique"><b>{d.critique.length ? "Ce que le relecteur changerait encore" : "Le relecteur n’a rien à redire"}</b>{d.critique.length > 0 && <Bouton plein taille="sm" disabled={Boolean(d.phase)} onClick={() => { void agir({ action: "corriger" }); fermerBulle(); }}>Appliquer ses corrections</Bouton>}{d.critique.slice(0, 8).map((c) => <p key={c}>{c}</p>)}</div>}</Bulle>}</div>
            <div className="dr-casting">
              {d.persos.map((p) => <Vignette key={p.id} id={id} v={p.visuel} nom={p.nom} sur={() => setCasting({ genre: "perso", id: p.id })} rond />)}
              {d.lieux.map((l) => <Vignette key={l.id} id={id} v={l.visuel} nom={l.nom} sur={() => setCasting({ genre: "lieu", id: l.id })} />)}
            </div>
            {d.accroches.length > 0 && <Accroches d={d} agir={agir} />}
            <ol className="dr-scenes">{d.scenes.map((s, i) => <CarteScene key={s.id} id={id} d={d} s={s} rang={i + 1} ouverte={choisie === s.id} ouvrir={() => { setChoisie(s.id); setFilm(false); lecteur.current?.aller(s.id); }} agir={agir} importer={importer} />)}</ol>
            <CarteFin d={d} agir={agir} />
            <label className="dr-ajout"><Upload aria-hidden="true" />Ajouter un plan à toi<input type="file" accept="video/mp4,video/quicktime" onChange={(e) => { void importer("nouveau", e.target.files?.[0]); e.target.value = ""; }} /></label>
          </>}
        </section>
      </div>
      {d.scenes.length > 0 && <Demande d={d} choisie={choisie} lacher={() => setChoisie(null)} agir={agir} />}
      {casting && <FicheCasting id={id} d={d} quoi={casting} fermer={() => setCasting(null)} agir={agir} importer={importer} />}
    </div>
  );
}

// ───────── Le bouton principal ─────────
function BoutonPrincipal({ v, envoi, lancer }: { v: DramaVue; envoi: boolean; lancer: (b: Record<string, unknown>) => void }) {
  const d = v.doc, suite = suiteDe(d), s = visibles(d), actif = (x: Visuel) => x.statut === "file" || x.statut === "cours";
  const images = [...decorDe(d), ...s.map((x) => x.image)], plans = s.map((x) => x.plan), enImages = images.some(actif), enPlans = plans.some(actif), enHd = s.some((x) => x.hd && actif(x.hd)), enCoupes = d.calage === "file" || d.calage === "cours", enMontage = enCoupes || ["file", "cours"].includes(d.rendu.statut) || ["file", "cours"].includes(d.musique.statut);
  const compte = (l: Visuel[]) => `${l.filter((x) => x.statut === "pret" && !x.perime).length}/${l.length}`, credits = (n: number) => (n ? `${n.toLocaleString("fr-FR")} crédits` : "0 crédit"), reste = v.devis.images + v.devis.plans + v.devis.finition;
  const occupe = d.phase ? d.etapeDite : enImages ? `Dessin ${compte(images)}` : enPlans ? `Tournage ${compte(plans)}` : enHd ? `1080p ${s.filter((x) => x.hd?.statut === "pret").length}/${s.length}` : enMontage ? (d.etapeDite || (d.musique.statut === "pret" || !d.reglages.musique ? "Montage" : "Musique")) : null;
  if (occupe) return <span className="dr-occupe"><LoaderCircle aria-hidden="true" className="us-tourne" />{occupe}{(enImages || enPlans) && <button type="button" onClick={() => lancer({ action: "arreter" })} aria-label="Arrêter ce qui n’est pas parti" title="Arrêter ce qui n’est pas encore parti"><Pause aria-hidden="true" /></button>}</span>;
  if (suite === "ecrire") return <Bouton plein disabled={envoi} onClick={() => lancer({ action: "reecrire" })}>Écrire l’histoire</Bouton>;
  const action = { images: ["Dessiner les images", { action: "images" }, v.devis.images], plans: ["Tourner les scènes", { action: "plans" }, v.devis.plans], monter: ["Monter le film", { action: "monter" }, v.devis.finition], pret: ["Télécharger", null, 0] }[suite] as [string, Record<string, unknown> | null, number];
  if (suite === "pret") return <a className="os-btn is-solid" href={`${fichierDe(v.id, d.rendu.fichier!)}?telecharger=1`} download={`${(d.titre || "drama").replace(/[\\/:*?"<>|]/g, "")}.mp4`}><Download aria-hidden="true" />Télécharger</a>;
  return <>
    {suite !== "monter" && <button type="button" className="dr-enchainer" disabled={envoi} title={`Images, tournage, musique et montage d’affilée. Au plus ${credits(reste)}.`} onClick={() => { if (reste < 400 || window.confirm(`Tout enchaîner jusqu’au film fini, pour ${credits(reste)} au plus ?`)) lancer({ action: "auto", plafond: reste }); }}>Tout enchaîner</button>}
    <Bouton plein disabled={envoi} onClick={() => lancer(action[1]!)}>{envoi && <LoaderCircle aria-hidden="true" className="us-tourne" />}{action[0]}<i>{credits(action[2])}</i></Bouton>
  </>;
}
function Reglages({ v, etat, agir }: { v: DramaVue; etat: EtatUsine; agir: Agir }) {
  const r = v.doc.reglages, poser = (reglages: Record<string, unknown>) => void agir({ action: "reglages", reglages });
  return <Bulle aligne="fin" declencheur={({ ouvert, basculer }) => <button type="button" className="os-chip" aria-expanded={ouvert} onClick={basculer}><SlidersHorizontal aria-hidden="true" />{planDe(etat, r.plans)?.nom ?? "Réglages"}, {r.qualite === "final" ? "1080p" : "standard"}<ChevronDown aria-hidden="true" /></button>}>
    {() => <div className="dr-reglages"><ChoixPlans etat={etat} d={r} poser={poser} />
      <p className="us-menu-titre">Sous-titres</p><div className="us-bascule">{([["mots", "Mot à mot"], ["sobre", "Sobres"], ["aucun", "Aucun"]] as [SousTitres, string][]).map(([id, nom]) => <button key={id} type="button" role="radio" aria-checked={r.sousTitres === id} onClick={() => poser({ sousTitres: id })}>{nom}</button>)}</div>
      <label className="dr-ligne"><span>Musique sous les voix</span><Interrupteur actif={r.musique} label="Musique sous les voix" onChange={(musique) => poser({ musique })} /></label>
      <label className="dr-ligne"><span>Mention « fiction » au début</span><Interrupteur actif={r.mention} label="Mention fiction" onChange={(mention) => poser({ mention })} /></label>
      {v.doc.depense > 0 && <p className="us-menu-titre">{Math.round(v.doc.depense)} crédits dépensés sur ce film</p>}
    </div>}
  </Bulle>;
}

// ───────── L'histoire ─────────
function Ecriture({ d }: { d: Drama }) { return <div className="dr-ecriture">{d.idee && <blockquote>{d.idee}</blockquote>}<p><LoaderCircle aria-hidden="true" className="us-tourne" />{d.etapeDite || "J’écris l’histoire"}</p><small>Compte trois à six minutes : un scénariste écrit, un relecteur note et fait reprendre les passages faibles, un réalisateur prépare chaque plan. Tu peux fermer, ça continue.</small></div>; }
/** Un texte qu'on corrige là où il est. Il part quand on en sort. */
function Texte({ valeur, garder, nom, classe, long, vide }: { valeur: string; garder: (t: string) => void; nom: string; classe?: string; long?: boolean; vide?: string }) {
  const [t, setT] = useState(valeur), zone = useRef<HTMLTextAreaElement>(null), dedans = useRef(false);
  useEffect(() => { if (!dedans.current) setT(valeur); }, [valeur]);
  useEffect(() => { const z = zone.current; if (z) { z.style.height = "0"; z.style.height = `${z.scrollHeight}px`; } }, [t]);
  return <textarea ref={zone} rows={1} className={cx("dr-texte", classe)} value={t} placeholder={vide} aria-label={nom} spellCheck={false} onFocus={() => { dedans.current = true; }} onChange={(e) => setT(long ? e.target.value : e.target.value.replace(/\n/g, " "))} onBlur={() => { dedans.current = false; if (t.trim() !== valeur.trim()) garder(t.trim()); }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur(); } if (e.key === "Escape") { setT(valeur); dedans.current = false; requestAnimationFrame(() => zone.current?.blur()); } e.stopPropagation(); }} />;
}
const Etat = ({ v }: { v: Visuel }) => v.statut === "file" || v.statut === "cours" ? <span className="dr-etat is-cours"><LoaderCircle aria-hidden="true" className="us-tourne" /></span> : v.statut === "echec" ? <span className="dr-etat is-rate" title={v.erreur ?? ""}><X aria-hidden="true" /></span> : v.perime && v.fichier ? <span className="dr-etat is-vieux" title="La scène a changé depuis"><RefreshCw aria-hidden="true" /></span> : v.avis && !v.avis.garder ? <span className="dr-etat is-doute" title={v.avis.note}>!</span> : null;
function Vignette({ id, v, nom, sur, rond }: { id: string; v: Visuel; nom: string; sur: () => void; rond?: boolean }) { return <button type="button" className={cx("dr-vignette", rond && "is-rond")} onClick={sur} title={v.erreur ?? nom}><span>{v.fichier && <img src={fichierDe(id, v.fichier)} alt="" />}<Etat v={v} /></span>{nom}</button>; }
function Accroches({ d, agir }: { d: Drama; agir: Agir }) {
  return <details className="dr-accroches"><summary>Trois autres accroches</summary>{d.accroches.map((a) => <button key={a.id} type="button" disabled={Boolean(d.phase)} onClick={() => void agir({ action: "accroche", id: a.id })}><b>{a.titre}</b><span>{a.repliques.map((r) => `« ${r.texte} »`).join(" ") || a.action}</span></button>)}</details>;
}
function CarteScene({ id, d, s, rang, ouverte, ouvrir, agir, importer }: { id: string; d: Drama; s: Scene; rang: number; ouverte: boolean; ouvrir: () => void; agir: Agir; importer: (cible: string, f: File | undefined) => void }) {
  const [note, setNote] = useState<"image" | "plan" | null>(null), [mot, setMot] = useState("");
  const changer = (champs: Record<string, unknown>) => void agir({ action: "scene", id: s.id, champs }), replique = (i: number, c: Partial<Replique>) => changer({ repliques: s.repliques.map((r, j) => (j === i ? { ...r, ...c } : r)).filter((r) => r.texte) });
  const v = s.plan.statut !== "vide" ? s.plan : s.image, vue = s.image.fichier, doute = [s.plan, s.image].find((x) => x.statut === "echec" || (x.avis && !x.avis.garder));
  const refaire = (genre: "image" | "plan") => { void agir({ action: "refaire", cible: `${genre}:${s.id}`, note: mot }); setNote(null); setMot(""); };
  const versions = s.plan.avant.length ? { genre: "plan", n: s.plan.avant.length } : s.image.avant.length ? { genre: "image", n: s.image.avant.length } : null;
  return (
    <li data-scene={s.id} className={cx("dr-scene", ouverte && "is-ouverte", s.cachee && "is-cachee")} onClick={() => { if (!ouverte) ouvrir(); }}>
      <button type="button" className="dr-scene-vue" style={{ aspectRatio: d.reglages.format.replace(":", " / ") }} onClick={ouvrir} aria-label={`Voir la scène ${rang}`}>{vue ? <img src={fichierDe(id, vue)} alt="" loading="lazy" /> : <span>{rang}</span>}{s.plan.fichier && <i className="dr-tourne"><Film aria-hidden="true" /></i>}<Etat v={v} /></button>
      <div className="dr-scene-mots">
        <div className="dr-scene-tete"><b>{rang}. {s.titre}</b><span>{ROLES[s.role]} · {s.plan.fichier ? dureeScene(s).toFixed(1).replace(".", ",") : s.duree} s{s.produit ? " · produit" : ""}</span>
          <span className="dr-scene-gestes">
            <button type="button" title={s.cachee ? "Remettre dans le film" : "Sortir du film"} aria-label={s.cachee ? "Remettre dans le film" : "Sortir du film"} onClick={(e) => { e.stopPropagation(); changer({ cachee: !s.cachee }); }}>{s.cachee ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}</button>
            <Bulle aligne="fin" declencheur={({ ouvert, basculer }) => <button type="button" aria-label="Autres gestes" aria-expanded={ouvert} onClick={(e) => { e.stopPropagation(); basculer(); }}><MoreHorizontal aria-hidden="true" /></button>}>{(fermer) => <div className="us-menu" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="us-ligne" onClick={() => { setNote("image"); ouvrir(); fermer(); }}><RefreshCw aria-hidden="true" /><span className="us-ligne-nom">Refaire l’image</span></button>
              {s.image.fichier && <button type="button" className="us-ligne" onClick={() => { setNote("plan"); ouvrir(); fermer(); }}><Film aria-hidden="true" /><span className="us-ligne-nom">Tourner ce plan</span></button>}
              {versions && <button type="button" className="us-ligne" onClick={() => { void agir({ action: "revenir", cible: `${versions.genre}:${s.id}`, rang: 0 }); fermer(); }}><RotateCcw aria-hidden="true" /><span className="us-ligne-nom">Version d’avant</span><span className="us-ligne-detail">{versions.n}</span></button>}
              <label className="us-ligne"><ImagePlus aria-hidden="true" /><span className="us-ligne-nom">Mettre mon image ou ma vidéo</span><input type="file" hidden accept="image/*,video/mp4,video/quicktime" onChange={(e) => { const f = e.target.files?.[0]; importer(`${f?.type.startsWith("video") ? "plan" : "image"}:${s.id}`, f); fermer(); }} /></label>
              <button type="button" className="us-ligne" onClick={() => { void agir({ action: "supprimer", id: s.id }); fermer(); }}><Trash2 aria-hidden="true" /><span className="us-ligne-nom">Supprimer la scène</span></button>
            </div>}</Bulle>
          </span></div>
        <Texte classe="dr-action" valeur={s.action} garder={(action) => changer({ action })} nom={`Ce qu’on voit, scène ${rang}`} long />
        {s.repliques.map((r, i) => <div key={i} className="dr-replique"><span title={r.jeu}>{r.perso === NARRATEUR ? "Voix off" : d.persos.find((p) => p.id === r.perso)?.nom ?? "Voix"}</span><Texte valeur={r.texte} garder={(texte) => replique(i, { texte })} nom="Réplique" /></div>)}
        {ouverte && <div className="dr-details" onClick={(e) => e.stopPropagation()}>
          {d.persos.length > 0 && <div className="dr-puces">{d.persos.map((p) => <button key={p.id} type="button" className={cx("os-chip", s.persos.includes(p.id) && "is-on")} aria-pressed={s.persos.includes(p.id)} onClick={() => changer({ persos: s.persos.includes(p.id) ? s.persos.filter((x) => x !== p.id) : [...s.persos, p.id] })}>{p.nom}</button>)}<button type="button" className={cx("os-chip", s.produit && "is-on")} aria-pressed={s.produit} onClick={() => changer({ produit: !s.produit })}><Package aria-hidden="true" />Produit</button>{d.lieux.length > 1 && <select className="os-chip" value={s.lieu} aria-label="Lieu" onChange={(e) => changer({ lieu: e.target.value })}>{d.lieux.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}</select>}{!s.plan.fichier && <select className="os-chip" value={s.duree} aria-label="Durée" onChange={(e) => changer({ duree: Number(e.target.value) })}>{Array.from({ length: 12 }, (_, i) => i + 4).map((n) => <option key={n} value={n}>{n} s</option>)}</select>}</div>}
          <div className="dr-puces">{(d.reglages.recit ? [{ id: NARRATEUR, nom: "Voix off" }] : d.persos.filter((p) => s.persos.includes(p.id))).map((p) => <button key={p.id} type="button" className="dr-plus" onClick={() => changer({ repliques: [...s.repliques, { perso: p.id, texte: "…", jeu: "" }] })}>+ {p.nom} parle</button>)}</div>
          <Texte classe="dr-ecran-mots" valeur={s.ecran} garder={(ecran) => changer({ ecran })} nom="Texte à l’écran" vide="Texte à l’écran (facultatif)" />
        </div>}
        {note && <form className="dr-note" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); refaire(note); }}><input autoFocus value={mot} onChange={(e) => setMot(e.target.value)} placeholder={note === "image" ? "Ce qui ne va pas dans l’image (facultatif)" : "Ce qui ne va pas dans le plan (facultatif)"} aria-label="Correction" /><Bouton taille="sm" onClick={() => setNote(null)}>Annuler</Bouton><Bouton plein taille="sm" type="submit">{note === "image" ? "Refaire l’image" : "Tourner le plan"}</Bouton></form>}
        {doute && !note && <p className="dr-doute">{doute.statut === "echec" ? doute.erreur : doute.avis?.note}<button type="button" onClick={(e) => { e.stopPropagation(); void agir({ action: "refaire", cible: `${doute === s.plan ? "plan" : "image"}:${s.id}`, note: doute.avis?.note ?? "" }); }}>Refaire</button>{doute.statut !== "echec" && <button type="button" onClick={(e) => { e.stopPropagation(); void agir({ action: "garder", cible: `${doute === s.plan ? "plan" : "image"}:${s.id}` }); }}>Ça me va</button>}</p>}
      </div>
    </li>
  );
}
function CarteFin({ d, agir }: { d: Drama; agir: Agir }) { const poser = (champs: Record<string, string>) => void agir({ action: "carte", champs }); return <div className="dr-carte-fin"><span>Carte de fin</span><Texte classe="is-fort" valeur={d.carte.titre} garder={(titre) => poser({ titre })} nom="Titre de la carte" /><Texte valeur={d.carte.ligne} garder={(ligne) => poser({ ligne })} nom="Offre" /><Texte valeur={d.carte.bouton} garder={(bouton) => poser({ bouton })} nom="Bouton" /></div>; }
function Controles({ d, agir, voir }: { d: Drama; agir: Agir; voir: () => void }) {
  const a = d.rendu.avis, rates = d.rendu.controles.filter((c) => !c.ok), n = (a?.points.length ?? 0) + rates.length;
  return <details className="dr-bilan">
    <summary>{a ? <b>{a.note}/100</b> : <Check aria-hidden="true" />}{n ? `${pluriel(n, "point", "points")} à regarder` : "Tout est bon"}</summary>
    <div className="dr-bilan-volet">
      {a && <p>{a.verdict}</p>}
      {n > 0 && <ul>{a?.points.map((x, i) => <li key={i}>{x.probleme}</li>)}{rates.map((c) => <li key={c.regle}>{c.regle} : {c.detail ?? "non"}</li>)}</ul>}
      <div className="dr-bilan-actions">{a && a.points.length > 0 && <Bouton taille="sm" disabled={Boolean(d.phase)} onClick={() => void agir({ action: "corriger", de: "film" })}>Corriger ces points</Bouton>}{d.rendu.creation && <button type="button" onClick={voir}>Voir dans la galerie</button>}</div>
    </div>
  </details>;
}

// ───────── Le casting et les lieux ─────────
function FicheCasting({ id, d, quoi, fermer, agir, importer }: { id: string; d: Drama; quoi: { genre: "perso" | "lieu"; id: string }; fermer: () => void; agir: Agir; importer: (cible: string, f: File | undefined) => void }) {
  const p = quoi.genre === "perso" ? d.persos.find((x) => x.id === quoi.id) : null, l = quoi.genre === "lieu" ? d.lieux.find((x) => x.id === quoi.id) : null, x = p ?? l;
  if (!x) return null;
  const poser = (champs: Record<string, string>) => void agir({ action: quoi.genre, id: quoi.id, champs }), images: [string, Visuel, string][] = p ? [[`perso:${p.id}`, p.visuel, "Visage"], [`pied:${p.id}`, p.pied, "Tenue"]] : [[`lieu:${l!.id}`, l!.visuel, "Décor"]];
  const champs: [string, string, string][] = p ? [["apparence", "À quoi il ou elle ressemble", p.apparence], ["tenue", "Sa tenue", p.tenue], ["voix", "Sa voix", p.voix], ["age", "Âge", p.age]] : [["description", "Le lieu", l!.description]];
  return <Tiroir ouvert fermer={fermer} large={560} titre={x.nom}><div className="dr-fiche">
    <div className="dr-fiche-images">{images.map(([cible, v, nom]) => <figure key={cible}><div>{v.fichier ? <img src={fichierDe(id, v.fichier)} alt={nom} /> : <span>{nom}</span>}<Etat v={v} /></div><figcaption><button type="button" onClick={() => void agir({ action: "refaire", cible })}><RefreshCw aria-hidden="true" />{v.fichier ? "Refaire" : "Dessiner"}</button><label><Upload aria-hidden="true" />Ma photo<input type="file" hidden accept="image/*" onChange={(e) => importer(cible, e.target.files?.[0])} /></label>{v.avant.length > 0 && <button type="button" onClick={() => void agir({ action: "revenir", cible, rang: 0 })}><RotateCcw aria-hidden="true" />Avant</button>}</figcaption>{v.erreur && <small>{v.erreur}</small>}</figure>)}</div>
    {champs.map(([k, nom, valeur]) => <label key={k} className="dr-champ"><span>{nom}</span><Texte valeur={valeur} garder={(t) => poser({ [k]: t })} nom={nom} long /></label>)}
    <p className="us-doux">Changer l’apparence ou la tenue marque ses scènes « à refaire ». Rien ne repart sans ton clic.</p>
  </div></Tiroir>;
}

// ───────── Une phrase pour tout changer ─────────
function Demande({ d, choisie, lacher, agir }: { d: Drama; choisie: string | null; lacher: () => void; agir: Agir }) {
  const [t, setT] = useState(""), [entier, setEntier] = useState(false), s = d.scenes.findIndex((x) => x.id === choisie), derniere = useMemo(() => [...d.fil].reverse().find((x) => x.de === "agent"), [d.fil]), zone = useRef<HTMLTextAreaElement>(null), occupe = Boolean(d.phase);
  useEffect(() => { const z = zone.current; if (z) { z.style.height = "0"; z.style.height = `${Math.min(120, z.scrollHeight)}px`; } }, [t]);
  const envoyer = () => { const texte = t.trim(); if (!texte || occupe) return; setT(""); void agir({ action: "dire", texte, cible: s >= 0 ? choisie : null }); };
  const perimes = d.scenes.filter((x) => !x.cachee && x.plan.perime && x.plan.fichier).length;
  return <div className="us-ancre dr-ancre"><div className="us-barre dr-barre">
    {(occupe || derniere) && <p className={cx("dr-reponse", entier && "is-entier")} onClick={() => setEntier((x) => !x)}>{occupe ? <><LoaderCircle aria-hidden="true" className="us-tourne" />{d.etapeDite}</> : <><Sparkles aria-hidden="true" /><span>{perimes > 0 ? `${pluriel(perimes, "plan est", "plans sont")} à retourner. ` : ""}{derniere!.texte}</span></>}</p>}
    <div className="dr-barre-ligne">
      {s >= 0 && <button type="button" className="os-chip is-on" onClick={lacher}>Scène {s + 1}<X aria-hidden="true" /></button>}
      <textarea ref={zone} rows={1} value={t} disabled={occupe} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); envoyer(); } }} placeholder={s >= 0 ? "Ce que tu veux changer dans cette scène" : "Dis ce que tu veux changer : « la fille est plus moqueuse », « coupe la scène 4 », « finis sur un fou rire »"} aria-label="Demander un changement" />
      <Bouton plein icone taille="sm" aria-label="Envoyer" disabled={!t.trim() || occupe} onClick={envoyer}><ArrowUp aria-hidden="true" /></Bouton>
    </div>
  </div></div>;
}
