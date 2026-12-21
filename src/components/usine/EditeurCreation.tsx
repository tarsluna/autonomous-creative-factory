"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Columns2, Download, Heart, History, Info, LoaderCircle, RefreshCw, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { api, ApiErreur, cx, Onglets, Portail } from "@/components/os/ui";
import type { Creation, DetailCreation, EtatUsine } from "@/lib/usine/types";
import type { EtatEditeur, SelectionEditeur } from "@/lib/usine/edition-types";
import { ApercuCreation, fichierLocal } from "./ApercuCreation";
import { FicheCreation, quand, type Gestes } from "./FicheCreation";
import { Discussion } from "./Discussion";
import { EnCours } from "./Galerie";
import { enCours, memeContexte, ratio } from "./commun";

type Props = Gestes & {
  id: string;
  liste: Creation[];
  etat: EtatUsine;
  fermer: () => void;
  actualiser: (id: string) => void;
};
type Volet = "chat" | "versions" | "fiche";
type Mobile = "rendu" | "chat";

async function etatDe(url: string, body?: Record<string, unknown>) {
  const e = await api<EtatEditeur>(url + "/editeur", { body });
  if (!e.contexte || !Array.isArray(e.versions) || !Array.isArray(e.messages) || !e.versions.some(v => v.numero === e.actuelle))
    throw new ApiErreur(502, "La version n’a pas pu être vérifiée. Actualise la créative.");
  return e;
}

/** Le portail garde les filtres et la position du mur. Changer de création ouvre une session distincte. */
export function EditeurCreation(props: Props) {
  return <Portail><Session key={props.id} {...props} /></Portail>;
}

function Session({ id, liste, etat, fermer, actualiser, ...gestes }: Props) {
  const [detail, charger] = useState<DetailCreation | null>(null);
  const [edition, afficher] = useState<EtatEditeur | null>(null);
  const [volet, ouvrir] = useState<Volet>("chat");
  const [mobile, onglet] = useState<Mobile>("rendu");
  const [comparer, face] = useState<number | null>(null);
  const [selection, choisir] = useState<SelectionEditeur | null>(null);
  const [erreur, alerter] = useState("");
  const [erreurFiche, signalerFiche] = useState("");
  const [refus, signalerRefus] = useState("");
  const [horsLigne, interrompre] = useState(false);
  const [envoi, travailler] = useState(false);
  const [revision, relire] = useState(0);
  const cadre = useRef<HTMLDivElement>(null);
  const demande = useRef(0);
  const verrou = useRef(false);
  const verifier = useRef(false);
  const saisie = useRef(false);
  const rang = liste.findIndex(x => x.id === id);
  const tuile = liste[rang];
  const c = tuile ?? detail;
  const genre = c?.contexte.genre, ref = c?.contexte.ref;
  const numeroGalerie = c?.version, retouche = c?.retouche;
  const url = `/usine/creations/${encodeURIComponent(id)}`;
  const pret = c?.statut === "prete" && !!c.url;
  const attente = !!edition?.enCours;
  const occupe = envoi || attente;
  const version = edition?.versions.find(v => v.numero === edition.actuelle);
  const avant = edition?.versions.find(v => v.numero === comparer && v.numero !== version?.numero);
  const telecharger = fichierLocal(version?.telecharger);
  const dossierOuvert = useRef<EtatEditeur["contexte"] | undefined>(c?.contexte);
  const derniere = useRef<number | null>(null);

  useEffect(() => {
    const a = new AbortController();
    api<DetailCreation>(url, { signal: a.signal }).then(d => {
      if (a.signal.aborted) return;
      charger(d);
      signalerFiche("");
    }).catch(e => {
      if (a.signal.aborted) return;
      if (e instanceof ApiErreur && [401,403,404].includes(e.status)) { toast.error(e.message); fermer(); return; }
      // Le chat a pu s'ouvrir avant cette requête. Garder la saisie et ses fichiers en place.
      signalerFiche(e instanceof ApiErreur ? e.message : "Impossible de charger les détails.");
    });
    return () => a.abort();
  }, [url, tuile?.statut, revision, fermer]);

  // La Galerie remplace parfois la tuile à l’identique. Seuls son dossier et son état comptent.
  const recevoir = useCallback((e: EtatEditeur) => {
    // Ne jamais réassocier automatiquement une saisie ou ses pièces au nouveau dossier.
    if ((dossierOuvert.current && !memeContexte(dossierOuvert.current,e.contexte)) ||
        (genre && (genre !== e.contexte.genre || ref !== e.contexte.ref))) {
      toast.error("Cette créative a changé de dossier. Rouvre-la pour continuer.");
      actualiser(id);
      fermer();
      return;
    }
    dossierOuvert.current = e.contexte;
    if (e.actuelle !== numeroGalerie || e.enCours !== retouche) actualiser(id);
    if (derniere.current !== null && derniere.current !== e.actuelle) {
      choisir(null);
      face(null);
      if (saisie.current) alerter("Une nouvelle version est disponible. Ton message est conservé. Vérifie la sélection avant d’envoyer.");
    }
    derniere.current = e.actuelle;
    afficher(e);
    signalerRefus("");
    interrompre(false);
  }, [actualiser, fermer, id, genre, ref, numeroGalerie, retouche]);

  const synchroniser = useCallback(async () => {
    if (verrou.current) return;
    const n = ++demande.current;
    try {
      const etat = await etatDe(url);
      if (n === demande.current) recevoir(etat);
    } catch (e) {
      if (n !== demande.current) return;
      if (e instanceof ApiErreur && [401,403,404].includes(e.status)) { toast.error(e.message); fermer(); }
      else if (e instanceof ApiErreur && e.status === 422) { signalerRefus(e.message); interrompre(false); }
      else interrompre(true);
    }
  }, [url, recevoir, fermer]);
  useEffect(() => { if (pret && !refus) void synchroniser(); }, [pret, synchroniser, revision, refus]);
  useEffect(() => {
    if (!pret || envoi || refus) return;
    let enVol = false;
    const suivre = async () => {
      if (document.hidden || enVol) return;
      enVol = true;
      try { await synchroniser(); } finally { enVol = false; }
    };
    const t = setInterval(suivre, attente ? 1500 : 10000);
    if (verifier.current) { verifier.current = false; void suivre(); }
    window.addEventListener("focus", suivre);
    return () => { clearInterval(t); window.removeEventListener("focus", suivre); demande.current++; };
  }, [pret, envoi, attente, synchroniser, refus]);

  async function agir(body: Record<string, unknown>, pieces?: () => Promise<string[]>) {
    if (!edition?.modifiable || occupe || verrou.current) return false;
    verrou.current = true;
    demande.current++;
    travailler(true);
    alerter("");
    try {
      const ids = await pieces?.();
      const resultat = await etatDe(url, { ...body, pieces: ids, base: edition.actuelle, contexte: edition.contexte });
      if (pieces) saisie.current = false;
      recevoir(resultat);
      if (body.action === "restaurer") { ouvrir("chat"); onglet("rendu"); }
      return true;
    } catch (e) {
      // Revoir l'état de la file sans renvoyer une demande dont l'accusé a pu se perdre.
      verifier.current = true;
      actualiser(id);
      alerter(e instanceof Error && (e instanceof ApiErreur || e.name === "Error") ? e.message : "Envoi interrompu. Vérifie la dernière version.");
      return false;
    } finally { verrou.current = false; travailler(false); }
  }
  // Le démontage du chat annule le transfert de ses pièces. Attendre l'accusé
  // d'enregistrement du tour, puis laisser la Galerie suivre le travail de l'agent.
  const pas = useCallback((n: number) => {
    const voisin = liste[rang + n];
    if (!verrou.current && rang >= 0 && voisin) gestes.aller(voisin.id);
  }, [liste, rang, gestes.aller]);
  useEffect(() => {
    const avant = document.activeElement;
    cadre.current?.focus();
    return () => { if (avant instanceof HTMLElement) avant.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector(".os-modal, .us-vue .os-pop, dialog[open]")) return;
      if (e.key === "Escape") { if (avant) face(null); else if (!verrou.current) fermer(); }
      else if (e.key === "Tab") {
        const cibles = Array.from(cadre.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], textarea, input, select, [tabindex='0'], video, iframe") ?? []).filter(x => x.getClientRects().length);
        const cible = e.shiftKey ? cibles.at(-1) : cibles[0];
        if (document.activeElement === (e.shiftKey ? cibles[0] : cibles.at(-1)) || (document.activeElement === cadre.current && e.shiftKey)) {
          cible?.focus();
        } else return;
      } else if ((e.target as Element).closest("input, textarea, select, video, svg") || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      else if (e.key === "ArrowRight") pas(1);
      else if (e.key === "ArrowLeft") pas(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [avant, fermer, pas]);

  function voir(n: number) { face(n); ouvrir("versions"); onglet("rendu"); }
  const groupe = c && detail?.freres.length
    ? [c, ...liste.filter(x => detail.freres.includes(x.id))].sort((a,b) => b.date.localeCompare(a.date)) : [];
  const chargement = <span className="us-suite" role="status"><LoaderCircle aria-hidden="true" className="us-tourne" />Ouverture…</span>;
  return <div ref={cadre} className="ed us-vue" role="dialog" aria-modal="true" aria-label="Éditeur de créatives" data-mobile={mobile} tabIndex={-1}>
    <header className="ed-haut">
      <button type="button" className="ed-icone" aria-label="Retour à la galerie" disabled={envoi} title={envoi ? "Attends la fin de l’envoi" : "Retour à la galerie"} onClick={fermer}><ArrowLeft size={18} aria-hidden="true"/></button>
      <div className="ed-titre">
        <h1>Éditeur de créatives</h1>
        {c && <span>{c.contexte.nom} · {c.templateNom}{c.media !== "landing" && " · " + c.format}</span>}
      </div>
      {c && <div className="ed-actions">
        {rang >= 0 && liste.length > 1 && <div className="us-parcourir">
          <button type="button" disabled={envoi || !rang} className="ed-icone" aria-label="Créative précédente" onClick={() => pas(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>
          <span className="ed-info">{rang + 1} / {liste.length}</span>
          <button type="button" disabled={envoi || rang === liste.length-1} className="ed-icone" aria-label="Créative suivante" onClick={() => pas(1)}><ChevronRight size={18} aria-hidden="true" /></button>
        </div>}
        {edition?.modifiable && <button type="button" className={cx("ed-icone", c.favori && "us-aime")} aria-label={c.favori ? "Retirer des favoris" : "Mettre en favori"} aria-pressed={c.favori} title="Favori" onClick={() => gestes.geste(c, "favori")}><Heart size={17} aria-hidden="true" /></button>}
        {telecharger && <a className="ed-btn us-telecharger" href={telecharger} aria-label="Télécharger la version actuelle"><Download size={17} aria-hidden="true"/><span>Télécharger</span></a>}
      </div>}
    </header>
    {erreurFiche && <div className="ed-alerte" role="alert">
      {erreurFiche}
      <button type="button" aria-label="Recharger les détails" onClick={() => relire(i => i + 1)}><RefreshCw size={17} aria-hidden="true" /></button>
    </div>}
    {(refus || erreur || horsLigne || edition?.erreur) && <div className="ed-alerte" role="alert">
      {refus || erreur || edition?.erreur || "Connexion interrompue. Nouvelle tentative en cours…"}
      <button type="button" aria-label="Actualiser" onClick={() => { alerter(""); void synchroniser(); }}><RefreshCw size={17} aria-hidden="true" /></button>
    </div>}
    {!c ? chargement : <>
      <div className="ed-switch">
        <button type="button" aria-pressed={mobile === "rendu"} onClick={() => onglet("rendu")}>Aperçu{version && " · v" + version.numero}</button>
        <button type="button" aria-pressed={mobile === "chat"} onClick={() => onglet("chat")}>{pret ? "Discussion" : "Détails"}{selection && " · 1"}</button>
      </div>
      <div className="ed-grille">
        <section className="ed-rendu" aria-label="Aperçu de la créative">
          <div className="us-rendu-tete">
            <h2 title={c.titre}>{c.titre}</h2>
            {version && <span className="ed-info">{version.numero === 1 ? "Original" : "Brouillon · v" + version.numero}</span>}
            {avant ? <button type="button" className="ed-icone" aria-label="Fermer la comparaison" onClick={() => face(null)}><X size={17} aria-hidden="true" /></button>
              : version && version.numero > 1 && <button type="button" className="ed-btn" onClick={() => voir(version.numero - 1)}><Columns2 size={16} aria-hidden="true" />Comparer</button>}
          </div>
          {version ? <div className={cx("us-rendus", avant && "is-duo")}>
            {[...(avant ? [avant] : []), version].map(v => <div key={v.numero + ":" + revision} className="us-rendu">
              {avant && <div className="us-doux">{v.numero === 1 ? "Original" : "Version " + v.numero}{v === version && " · Actuelle"}</div>}
              <ApercuCreation creation={c} version={v} actif={!avant && !!edition?.modifiable && !occupe}
                selection={avant ? null : selection} choisir={s => { choisir(s); ouvrir("chat"); }} />
            </div>)}
          </div> : refus ? <p className="ed-vide">Aperçu indisponible.</p> : pret ? chargement : <div className="us-scene-cadre" style={{ aspectRatio: String(ratio(c)) }}>
            {enCours(c) ? <EnCours c={c} template={etat.templates.find(t => t.id === c.template)} large /> : <p className="us-scene-vide">{c.erreur || "Conducteur seul, sans film. Retrouve son texte dans Détails."}</p>}
          </div>}
          {groupe.length > 1 && !avant && <div className="us-lot">{groupe.map(x => <button key={x.id} type="button" disabled={envoi} className={cx(x.id === id && "is-on")} aria-label={x.titre} aria-current={x.id === id} onClick={() => gestes.aller(x.id)}>
            {fichierLocal(x.vignette) ? <img src={fichierLocal(x.vignette)} alt="" /> : <LoaderCircle aria-hidden="true" className={cx(enCours(x) && "us-tourne")} />}
          </button>)}</div>}
        </section>
        <aside className="ed-chat" aria-label="Discussion et versions">
          {pret && <Onglets<Volet> valeur={volet} onChange={v => { ouvrir(v); if (v !== "versions") face(null); }}
            onglets={[{ id: "chat", nom: "Discussion" }, { id: "versions", nom: "Versions", icone: History }, { id: "fiche", nom: "Détails", icone: Info }]} />}
          {(!pret || volet === "fiche") && <FicheCreation c={c} d={detail} etat={etat} {...gestes} aller={id => { if (!verrou.current) gestes.aller(id); }}
            modifier={!envoi && (pret ? !!edition?.modifiable : etat.modifiable)} relire={() => relire(i => i + 1)} />}
          {pret && !edition && !refus && volet !== "fiche" && chargement}
          {edition && <>
            <Discussion visible={volet === "chat"} edition={edition} c={c} occupe={occupe}
              selection={selection} effacer={() => choisir(null)} ecrire={v => { saisie.current = v; }} comparer={voir}
              envoyer={async (texte, question, pieces) => agir({ action: "discuter", texte, question, selection }, pieces)} />
            {volet === "versions" && <div className="ed-scroll us-historique">
              <h2>Versions de la créative</h2>
              <p className="ed-info">L’original est conservé. Restaurer crée une nouvelle version.</p>
              {[...edition.versions].reverse().map(v => {
                const actuelle = v.numero === edition.actuelle;
                return <section key={v.numero}>
                  <h3>{v.numero === 1 ? "Original" : "Version " + v.numero}{actuelle && " · Actuelle"}</h3>
                  <p>{v.titre}</p><time className="ed-info" dateTime={v.date}>{quand(v.date)}</time>
                  <div className="ed-ligne">
                    {!actuelle && <button type="button" className="ed-btn" aria-pressed={v.numero === comparer} onClick={() => voir(v.numero)}><Columns2 size={16} aria-hidden="true" />Comparer</button>}
                    {!actuelle && edition.modifiable && <button type="button" className="ed-btn" disabled={occupe} onClick={() => void agir({ action: "restaurer", version: v.numero })}><Undo2 size={16} aria-hidden="true"/>Restaurer</button>}
                    {fichierLocal(v.telecharger) && <a className="ed-icone" aria-label={`Télécharger la version ${v.numero}`} href={fichierLocal(v.telecharger)}><Download size={16} aria-hidden="true" /></a>}
                  </div>
                </section>;
              })}
            </div>}
          </>}
        </aside>
      </div>
    </>}
  </div>;
}
