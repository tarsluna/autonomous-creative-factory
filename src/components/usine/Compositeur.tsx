"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, ChevronDown, Clock, Dices, Drama as Masques, ExternalLink, FileText, Film, Image as ImageIcone, LayoutGrid, LoaderCircle, Minus, Plus, Search, Target, UserRound, X } from "lucide-react";
import { Bouton, Bulle, api, cx } from "@/components/os/ui";
import { FORMATS_PUB, FORMAT_VSL, NOMBRE_MAX_MODE, NOMBRE_MIN, mediaDe, type Creation, type EtatUsine, type Mode, type PageGalerie } from "@/lib/usine/types";
import { DUREES, dureeDite } from "@/lib/usine/drama/types";
import { ChoixContexte } from "./ChoixContexte";
import { BoutonsPieces, PiecesJointes, useCollage, type usePieces } from "./PiecesJointes";
import { ChoixPlans, MenuMoteur } from "./ChoixMoteurs";
import { duMode, formatDe, modeleActif, moteurActif, nombreDe, planDe, pluriel, trouverContexte, type Reglages } from "./commun";

type Piece = { cle: string; titre: string; detail: string; type: string; vignette: string | null; url: string };
/** Les trois choses que la barre lance. */
const MODES_BARRE = [["image", "Statique", ImageIcone], ["video", "Vidéo", Film], ["drama", "Drama", Masques]] as const;
const IDEE: Record<Mode, string> = { image: "Une idée", video: "Une idée", drama: "La big idea", landing: "Un angle pour la page", vsl: "Un angle pour la VSL" };

/** La barre de composition, ancrée en bas : tout ce qu'il faut pour lancer un lot, en une phrase qui se lit de gauche à droite. */
export function Compositeur({ etat, reglages, changer, hasard, voirTemplates, lancer, occupe, pieces }: {
  pieces: ReturnType<typeof usePieces>;
  etat: EtatUsine; reglages: Reglages; changer: (r: Partial<Reglages>) => void; hasard: () => void; voirTemplates: () => void; lancer: () => void; occupe: boolean;
}) {
  const r = reglages, contexte = trouverContexte(etat, r.contexte), moteur = moteurActif(etat, r), nomMoteur = etat.moteurs.find((m) => m.id === moteur);
  const media = mediaDe(r.mode), pub = r.mode === "image" || r.mode === "video", nombre = nombreDe(r), max = NOMBRE_MAX_MODE[r.mode], format = formatDe(r);
  const choisis = r.templates.map((id) => etat.templates.find((t) => t.id === id)).filter((t) => t !== undefined);
  const photo = contexte && choisis.some(t => t.visage) ? [contexte.genre, contexte.ref].join(":") : null;
  const [photoValidee, validerPhoto] = useState<string | null>(null);
  const manquePhoto = Boolean(photo && photo !== photoValidee);
  const [cout, setCout] = useState<number | null>(null);
  useCollage(pieces, etat.modifiable && !occupe, false);
  const drama = r.mode === "drama", plan = planDe(etat, r.drama.plans), modele = modeleActif(etat, r);
  useEffect(() => {
    if (!etat.modifiable) return;
    if (drama) { setCout(plan ? Math.round((plan.seconde + (r.drama.qualite === "final" ? 2 : 0)) * r.drama.duree + 16 + (r.drama.recit ? 26 : 0)) : null); return; }
    const a = new AbortController();
    const i = setTimeout(() => { api<{ total: number }>("/usine/devis", { body: { mode: r.mode, nombre, format, moteur: pub ? moteur : null, modele: modele?.id ?? null, templates: r.templates, vsl: r.mode === "landing" ? r.vsl : null }, signal: a.signal }).then((d) => setCout(d.total)).catch(() => {}); }, 200);
    return () => { clearTimeout(i); a.abort(); };
  }, [r.mode, nombre, format, r.templates, r.vsl, moteur, modele?.id, pub, etat.modifiable, drama, plan, r.drama.duree, r.drama.qualite, r.drama.recit]);
  const zone = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const z = zone.current; if (z) { z.style.height = "0"; z.style.height = `${Math.min(140, z.scrollHeight)}px`; } }, [r.consigne]);
  const mode = (m: Mode) => changer({ mode: m, templates: [] });
  const modes = (
    <div className="us-bascule" role="radiogroup" aria-label="Type de créative">
      {MODES_BARRE.map(([m, nom, I]) => <button key={m} type="button" role="radio" aria-checked={r.mode === m} title={nom} onClick={() => mode(m)}><I aria-hidden="true" /><span>{nom}</span></button>)}
    </div>
  );
  if (!etat.modifiable) return <div className="us-barre"><div className="us-barre-haut">{modes}</div></div>;
  return (
    <div className="us-barre" role="region" aria-label="Nouveau lot" {...pieces.zone(occupe)}>
      <PiecesJointes pieces={pieces} bloque={occupe} />
      <div className="us-barre-haut">
        {modes}
        <textarea ref={zone} rows={1} disabled={occupe} value={r.consigne} maxLength={drama ? 4000 : 2000} onChange={(e) => changer({ consigne: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (!manquePhoto && !occupe) lancer(); } }}
          placeholder={drama ? `La big idea du drama${contexte ? ` pour ${contexte.nom}` : ""}, en une phrase. L’usine écrit, tourne et monte.` : contexte ? `${IDEE[r.mode]} pour ${contexte.nom} ? Sinon, l’usine choisit.` : `${IDEE[r.mode]} ? Sinon, l’usine choisit.`} aria-label="Consigne" />
        <div className="us-eventail">
          <button type="button" className="us-eventail-pile" onClick={voirTemplates} aria-label={choisis.length ? `${pluriel(choisis.length, "template choisi", "templates choisis")}, voir` : "Choisir des templates"} title={choisis.length ? choisis.map((t) => t.nom).join(", ") : "Choisir des templates"}>
            {choisis.length ? <span className="us-eventail-vues">{choisis.slice(0, 10).map((t) => <span key={t.id} className="us-mini" title={t.nom}>{t.exemple ? <img src={t.exemple} alt="" /> : <LayoutGrid aria-hidden="true" />}</span>)}</span>
              : <><LayoutGrid aria-hidden="true" />Templates</>}
          </button>
          {choisis.length > 0 && <button type="button" className="us-rond" aria-label="Retirer les templates" title="Laisser l’usine choisir" onClick={() => changer({ templates: [] })}><X aria-hidden="true" /></button>}
          {!drama && <button type="button" className="us-rond is-de" aria-label="Tirer les templates au hasard" title="Templates au hasard" onClick={hasard}><Dices aria-hidden="true" /></button>}
        </div>
      </div>
      <div className="us-barre-bas">
        <div className="us-puces">
          <BoutonsPieces pieces={pieces} bloque={occupe} />
          <Bulle cote="haut" declencheur={({ ouvert, basculer }) => <button type="button" className={cx("us-puce", !contexte && "is-vide")} aria-expanded={ouvert} onClick={basculer}><Target aria-hidden="true" /><span>{contexte ? contexte.nom : "Marque"}</span><ChevronDown aria-hidden="true" /></button>}>
            {(fermer) => <ChoixContexte etat={etat} valeur={r.contexte} choisir={(c) => { changer({ contexte: c ? { genre: c.genre, ref: c.ref } : null }); fermer(); }} />}
          </Bulle>
          <Bulle cote="haut" declencheur={({ ouvert, basculer }) => <button type="button" className="us-puce is-docs" aria-label="Documents" aria-expanded={ouvert} onClick={basculer}><FileText aria-hidden="true" /><span>{r.documents.length ? pluriel(r.documents.length, "document", "documents") : "Documents"}</span></button>}>
            {() => <ChoixDocuments reglages={r} changer={changer} />}
          </Bulle>
          {contexte && photo && <PhotoVisage valider={validerPhoto} key={`${contexte.genre}:${contexte.ref}`} genre={contexte.genre} id={contexte.ref} />}
          {(pub || drama) && <Bulle cote="haut" declencheur={({ ouvert, basculer }) => <button type="button" className="us-puce" aria-expanded={ouvert} onClick={basculer}><Cadre f={r.format} /><span>{r.format}</span></button>}>
            {(fermer) => <div className="us-menu">{FORMATS_PUB.map((f) => <button key={f.id} type="button" className={cx("us-ligne", r.format === f.id && "is-on")} onClick={() => { changer({ format: f.id }); fermer(); }}><Cadre f={f.id} /><span className="us-ligne-nom">{f.nom}</span><span className="us-ligne-detail">{f.aide}</span></button>)}</div>}
          </Bulle>}
          {drama && <PucesDrama etat={etat} reglages={r} changer={changer} />}
          {pub && <>
          <Bulle cote="haut" declencheur={({ ouvert, basculer }) => <button type="button" className="us-puce" aria-expanded={ouvert} onClick={basculer}><span>{modele?.nom ?? nomMoteur?.nom ?? "Moteur"}</span><ChevronDown aria-hidden="true" /></button>}>
            {(fermer) => <MenuMoteur etat={etat} reglages={r} changer={changer} fermer={fermer} />}
          </Bulle>
          </>}
          {max > 1 && <div className="us-nombre" role="group" aria-label="Nombre de créatives">
            <button type="button" aria-label="Une de moins" disabled={nombre <= NOMBRE_MIN} onClick={() => changer({ nombre: nombre - 1 })}><Minus aria-hidden="true" /></button>
            <output>{nombre}</output>
            <button type="button" aria-label="Une de plus" disabled={nombre >= max} onClick={() => changer({ nombre: nombre + 1 })}><Plus aria-hidden="true" /></button>
          </div>}
        </div>
        <div className="us-lancer">
          {cout !== null && <span className="us-doux" title={drama ? "Rien n’est tourné avant ton clic. 1 crédit = 0,005 $." : undefined}>{drama ? `≈ ${cout} crédits au tournage` : cout > 0 ? `${cout} crédits` : choisis.some(t => t.voixEleven) ? "0 crédit" : "Sans crédit"}{choisis.some(t => t.voixEleven) && <span title="La voix est décomptée séparément sur le compte ElevenLabs."> · Voix ElevenLabs</span>}</span>}
          <Bouton plein taille="sm" disabled={occupe || manquePhoto} onClick={lancer}>{occupe && <LoaderCircle aria-hidden="true" className="us-tourne" />}{drama ? "Écrire le drama" : r.mode === "vsl" ? "Générer la VSL" : r.mode === "landing" && r.vsl?.startsWith("nouvelle:") ? "Générer le funnel" : r.mode === "landing" && nombre === 1 ? "Générer la page" : `Générer ${nombre}`}</Bouton>
        </div>
      </div>
    </div>
  );
}
/** Le mode Drama : la durée, puis la source (qui tourne les plans, qui dessine les images) avec son prix à la seconde. */
function PucesDrama({ etat, reglages: r, changer }: { etat: EtatUsine; reglages: Reglages; changer: (r: Partial<Reglages>) => void }) {
  const d = r.drama, poser = (c: Partial<Reglages["drama"]>) => changer({ drama: { ...d, ...c } }), plan = planDe(etat, d.plans);
  const style = d.rendu === "3d" ? (d.recit ? "3D, racontée" : "3D, dialoguée") : d.recit ? "Réaliste, racontée" : "Réaliste";
  return <>
    <Bulle cote="haut" declencheur={({ ouvert, basculer }) => <button type="button" className="us-puce" aria-expanded={ouvert} onClick={basculer}><span>{style}</span><ChevronDown aria-hidden="true" /></button>}>
      {(fermer) => <div className="us-menu is-large">{([["reel", false, "Réaliste, dialoguée", "Comme filmée : le rendu de 6 gagnantes sur 10"], ["3d", true, "3D, racontée", "Une voix raconte son histoire, façon film d’animation"], ["3d", false, "3D, dialoguée", "Les personnages jouent la scène"], ["reel", true, "Réaliste, racontée", "Une voix off sur des scènes filmées"]] as const).map(([rendu, recit, nom, aide]) => <button key={nom} type="button" className={cx("us-ligne is-haute", d.rendu === rendu && d.recit === recit && "is-on")} onClick={() => { poser({ rendu, recit }); fermer(); }}><span className="us-ligne-nom">{nom}</span><span className="us-ligne-detail">{aide}</span></button>)}</div>}
    </Bulle>
    <Bulle cote="haut" declencheur={({ ouvert, basculer }) => <button type="button" className="us-puce" aria-expanded={ouvert} onClick={basculer}><Clock aria-hidden="true" /><span>{dureeDite(d.duree)}</span></button>}>
      {(fermer) => <div className="us-menu">{DUREES.map((s) => <button key={s} type="button" className={cx("us-ligne", d.duree === s && "is-on")} onClick={() => { poser({ duree: s }); fermer(); }}><span className="us-ligne-nom">{dureeDite(s)}</span><span className="us-ligne-detail">{s <= 30 ? "Un choc, une chute" : s <= 60 ? "Offre, sketch, test d’accroche" : s <= 120 ? "Une histoire courte" : s <= 240 ? "Un épisode" : "La durée des plus grosses gagnantes"}</span></button>)}</div>}
    </Bulle>
    <Bulle cote="haut" declencheur={({ ouvert, basculer }) => <button type="button" className="us-puce" aria-expanded={ouvert} onClick={basculer}><span>{plan?.nom ?? "Moteur"}</span><ChevronDown aria-hidden="true" /></button>}>
      {() => <ChoixPlans etat={etat} d={d} poser={poser} />}
    </Bulle>
  </>;
}
const Cadre = ({ f }: { f: string }) => <span className="us-cadre" data-f={f} aria-hidden="true" />;


/** La vraie photo de la personne, pour « La tête du fondateur » : posée une fois par client, gardée ensuite. */
export function PhotoVisage({ genre, id, valider, reprendre }: { genre: string; id: string; valider?: (cle: string | null) => void; reprendre?: () => void }) {
  const adresse = `/api/admin/os/usine/visage?${new URLSearchParams({ genre, ref: id })}`;
  const [etat, setEtat] = useState<{ vue: string | null; mot: string }>({ vue: null, mot: reprendre ? "Ajouter et lancer" : "Ajouter la photo" });
  const [version, setVersion] = useState(0);
  const verification = useRef<AbortController | null>(null);
  useEffect(() => {
    const a = new AbortController();
    verification.current = a;
    let url = "";
    valider?.(null);
    fetch(adresse, { signal: a.signal, cache: "no-store" }).then(async (r) => {
      if (!r.ok || r.status === 204 || !r.headers.get("content-type")?.startsWith("image/")) return;
      const image = await r.blob();
      if (a.signal.aborted || !image.size) return;
      url = URL.createObjectURL(image);
      setEtat({ vue: url, mot: "Changer la photo" });
      valider?.([genre, id].join(":"));
    }).catch(() => {});
    return () => { a.abort(); if (url) URL.revokeObjectURL(url); };
  }, [adresse, version, genre, id, valider]);
  const poser = async (f: File | undefined) => {
    if (!f) return;
    verification.current?.abort();
    valider?.(null);
    setEtat((e) => ({ ...e, mot: "Envoi…" }));
    const r = await fetch(adresse, { method: "POST", headers: { "content-type": f.type || "image/jpeg" }, body: f }).catch(() => null);
    if (r?.ok) { setVersion((v) => v + 1); reprendre?.(); }
    else { if (etat.vue) valider?.([genre, id].join(":")); const j = (await r?.json().catch(() => null)) as { error?: string } | null; setEtat((e) => ({ ...e, mot: j?.error ?? "Envoi raté, recommence" })); }
  };
  if (reprendre && etat.vue) return <button type="button" className="us-pilule" onClick={reprendre}>Lancer avec la photo</button>;
  return (
    <label className={cx("us-puce is-photo", !etat.vue && "is-vide")} title="La vraie photo de la personne qui parle">
      {etat.vue ? <img src={etat.vue} alt="" /> : <UserRound aria-hidden="true" />}<span>{etat.mot}</span>
      <input type="file" disabled={etat.mot === "Envoi…"} accept="image/jpeg,image/png,image/webp" onChange={(e) => { void poser(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );
}

/** Les pièces de l'espace Documents : celles du contexte d'abord, tout le drive dès qu'on cherche. */
function ChoixDocuments({ reglages, changer }: { reglages: Reglages; changer: (r: Partial<Reglages>) => void }) {
  const [q, setQ] = useState("");
  const [pieces, setPieces] = useState<Piece[] | null>(null);
  const c = reglages.contexte;
  useEffect(() => {
    const a = new AbortController();
    const i = setTimeout(() => {
      const p = new URLSearchParams({ q, ...(c ? { genre: c.genre, ref: c.ref } : {}) });
      api<{ pieces: Piece[] }>(`/usine/documents?${p}`, { signal: a.signal }).then((d) => setPieces(d.pieces)).catch((e) => { if (e?.name !== "AbortError") setPieces([]); });
    }, q ? 220 : 0);
    return () => { clearTimeout(i); a.abort(); };
  }, [q, c]);
  const pris = new Set(reglages.documents.map((d) => d.cle));
  const basculer = (p: Piece) => changer({ documents: pris.has(p.cle) ? reglages.documents.filter((d) => d.cle !== p.cle) : [...reglages.documents, { cle: p.cle, titre: p.titre }].slice(0, 8) });
  return (
    <div className="us-choix is-docs">
      <label className="us-recherche"><Search aria-hidden="true" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher dans Documents" aria-label="Chercher dans Documents" /></label>
      <div className="us-choix-liste">
        {pieces === null ? <p className="us-doux us-choix-vide"><LoaderCircle aria-hidden="true" className="us-tourne" /></p> : pieces.map((p) => (
          <div key={p.cle} className={cx("us-piece", pris.has(p.cle) && "is-on")}>
            <button type="button" aria-pressed={pris.has(p.cle)} onClick={() => basculer(p)}>
              <span className="us-piece-vue">{p.vignette ? <img src={p.vignette} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} /> : <FileText aria-hidden="true" />}</span>
              <span className="us-piece-mots"><b>{p.titre}</b>{p.detail && <small>{p.detail}</small>}</span>
              <span className="us-case" aria-hidden="true" />
            </button>
            {p.url && <a href={p.url} target="_blank" rel="noreferrer" aria-label={`Ouvrir ${p.titre}`} title="Ouvrir"><ExternalLink aria-hidden="true" /></a>}
          </div>
        ))}
        {pieces?.length === 0 && <p className="us-doux us-choix-vide">Aucun document ici.</p>}
      </div>
      <p className="us-doux us-choix-pied">{c ? "La fiche et tous les documents de la marque sont déjà lus. Coche ici ceux à mettre en avant." : "Choisis d’abord une marque."}</p>
    </div>
  );
}
