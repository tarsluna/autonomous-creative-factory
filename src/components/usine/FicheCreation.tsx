"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Archive, Check, CircleAlert, Clapperboard, ClipboardCopy, Clock, Copy, ExternalLink, LayoutGrid, Link2, LoaderCircle, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Bouton, Bulle, Onglets, api, cx } from "@/components/os/ui";
import { nombreDuMode } from "@/lib/usine/types";
import type { Creation, DetailCreation, EtatUsine, FunnelCreation, PageGalerie, Textes } from "@/lib/usine/types";
import { enCours, pluriel } from "./commun";
import { fichierLocal } from "./ApercuCreation";

const texteDe = (v: Textes[string]): string => (typeof v === "string" ? v : v.map((x) => (typeof x === "string" ? x : "de" in x ? `${x.de === "eux" ? "Eux" : "Nous"} : ${x.texte}` : `${x.titre} : ${x.texte}`)).join("\n"));
const copier = (t: string) => { void navigator.clipboard.writeText(t).then(() => toast.success("Copié")); };

/** Le nom lisible d'un modèle : « gpt-image-2-6/sunburst-text-to-image » se lit « GPT Image 2.6 ». */
const nomModele = (m: string | null) => (!m ? null : /gpt-image/.test(m) ? "GPT Image 2.6" : /seedance/.test(m) ? `Seedance 2.5${/Commons CC0/.test(m) ? " et b-roll Commons CC0" : /b-roll Pexels/.test(m) ? " et b-roll Pexels" : /inserts animés/.test(m) ? " et inserts animés" : ""}${/voix ElevenLabs/.test(m) ? " · voix ElevenLabs" : ""}` : /^b-roll Pexels/.test(m) ? "B-roll Pexels" : m);

type Onglet = "page" | "annonce" | "skills" | "prompt";
export type Gestes = {
  aller: (id: string) => void;
  geste: (c: Creation, g: "favori" | "variations" | "refaire" | "archiver") => void;
  reprendre: (c: Creation) => void;
};

/** La fiche et les actions historiques concernent toujours la version d’origine. */
export function FicheCreation({ c, d, etat, aller, geste, reprendre, modifier, relire }: Gestes & {
  c: Creation; d: DetailCreation | null; etat: EtatUsine; modifier: boolean; relire: () => void;
}) {
  const [onglet, setOnglet] = useState<Onglet>("page");
  const ko = d?.controles.filter((x) => !x.ok) ?? [];
  const template = etat.templates.find((t) => t.id === c.template);
  const page = c.media === "landing", adresse = c.page?.adresse && /^\/f\/[a-zA-Z0-9_-]+$/.test(c.page.adresse) ? c.page.adresse : null, enLigne = page && c.statut === "prete" && Boolean(adresse);
  const actif: Onglet = onglet === "page" && !page ? "annonce" : onglet;
  const poserVsl = (vsl: string | null) => {
    api(`/usine/creations/${c.id}`, { body: { action: "vsl", vsl } }).then(() => { relire(); toast.success(vsl ? "VSL posée sur la page." : "VSL retirée de la page."); }).catch((e) => toast.error(e.message));
  };
  return (
        <div className="us-fiche">
          <header>
            <div><h2>{c.titre}</h2><p className="us-doux">{[c.contexte.nom, c.origine === "import" ? null : c.templateNom, c.media === "landing" ? null : c.format, nomModele(c.modele)].filter(Boolean).join(" · ")}</p></div>
          </header>
          <p className="us-doux">Ces actions utilisent l’original. Les retouches restent dans l’éditeur.</p>
          <div className="us-fiche-gestes">
            {enLigne && c.page?.lien && <Bouton plein onClick={() => copier(c.page!.lien!)}><Link2 aria-hidden="true" />Copier le lien</Bouton>}
            {enLigne && <a className="os-btn" href={c.page?.lien ? adresse! : c.url ?? adresse!} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" />Ouvrir</a>}
            {modifier && <>
            {template && !enCours(c) && !page && <Bouton plein onClick={() => geste(c, "variations")}><Copy aria-hidden="true" />{pluriel(nombreDuMode(c.mode), "variation", "variations")}</Bouton>}
            {c.origine !== "import" && c.statut !== "indisponible" && !enCours(c) && <Bouton icone aria-label={c.statut === "echec" ? "Relancer" : "Refaire la même"} title={c.statut === "echec" ? "Relancer" : "Refaire la même"} onClick={() => geste(c, "refaire")}><RotateCcw aria-hidden="true" /></Bouton>}
            {template && <Bouton icone aria-label="Utiliser ce template" title="Utiliser ce template" onClick={() => reprendre(c)}><LayoutGrid aria-hidden="true" /></Bouton>}
            <Bouton icone aria-label="Retirer de la galerie" title="Retirer de la galerie" onClick={() => geste(c, "archiver")}><Archive aria-hidden="true" /></Bouton>
            </>}
          </div>
          {!d ? <p className="us-doux"><LoaderCircle aria-hidden="true" className="us-tourne" /></p> : !d.prompt ? (
            <p className="us-doux">{c.origine !== "import" ? (enCours(c) ? "Les textes s’écrivent." : "Aucun texte n’a été écrit.") : `Créative importée. ${template ? `Ses variations reprennent le template « ${template.nom} ».` : ""}`}</p>
          ) : (
            <>
              <Onglets<Onglet> valeur={actif} onChange={setOnglet} onglets={[...(page ? [{ id: "page" as const, nom: "Page", compte: c.page?.contacts || undefined }] : []), { id: "annonce", nom: "Textes" }, { id: "skills", nom: "Skills", compte: ko.length || undefined }, { id: "prompt", nom: page ? "Résumé" : "Prompt" }]} />
              <div className="us-fiche-corps">
                {actif === "page" && <FichePage c={c} funnel={d.funnel} enLigne={enLigne} poserVsl={modifier && c.statut !== "indisponible" ? poserVsl : undefined} aller={aller} />}
                {actif === "annonce" && <>
                  {d.funnel && d.funnel.pages.length > 0 && <section className="us-bloc"><h3>Landing pages qui portent cette VSL</h3>
                    {d.funnel.pages.map((p) => <button key={p.id} type="button" className="us-ligne is-haute" onClick={() => aller(p.id)}><span className="us-ligne-nom">{p.titre}</span><span className="us-ligne-detail">{[p.adresse, pluriel(p.contacts, "contact", "contacts")].filter(Boolean).join(" · ")}</span></button>)}
                  </section>}
                  {d.annonce && ([["Texte principal", d.annonce.texte], ["Titre", d.annonce.titre], ["Description", d.annonce.description]] as const).filter(([, v]) => v).map(([nom, v]) => <Bloc key={nom} nom={nom} texte={v} />)}
                  {Object.entries(d.textes).length > 0 && <Bloc nom={c.media === "video" ? "Dans la vidéo" : page ? "Sur la page" : "Sur l’image"} texte={Object.values(d.textes).map(texteDe).filter(Boolean).join(page ? "\n\n" : "\n")} />}
                  {d.consigne && <Bloc nom="Consigne" texte={d.consigne} />}
                </>}
                {actif === "skills" && <>
                  <section className="us-bloc"><h3>Skills lus en entier</h3>
                    {d.skills.map((s) => <div key={s.nom} className="us-skill"><Check aria-hidden="true" /><span><b>{s.titre}</b><small>{[s.version ? `version ${s.version}` : "dépôt", `${s.caracteres.toLocaleString("fr-FR")} caractères`, s.empreinte.slice(0, 8)].join(" · ")}</small></span></div>)}
                    {!d.skills.length && <p className="us-doux">Aucun skill lu.</p>}
                  </section>
                  <section className="us-bloc"><h3>{ko.length ? pluriel(ko.length, "point à revoir", "points à revoir") : "Tous les contrôles passent"}</h3>
                    {[...d.controles].sort((a, b) => Number(a.ok) - Number(b.ok)).map((x) => <div key={x.regle} className={cx("us-skill", !x.ok && "is-ko")}>{x.ok ? <Check aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}<span><b>{x.regle}</b><small>{x.detail || x.skill}</small></span></div>)}
                  </section>
                  {d.documents.length > 0 && <section className="us-bloc"><h3>Documents lus</h3>{d.documents.map((x) => <p key={x.cle}>{x.titre}</p>)}</section>}
                  {d.redacteur && <p className="us-doux">Textes écrits par {d.redacteur}.</p>}
                </>}
                {actif === "prompt" && <Bloc nom={page ? "Ce que dit la page" : `Envoyé à ${nomModele(c.modele) ?? "l’agent motion"}`} texte={d.prompt} />}
              </div>
            </>
          )}
        </div>
  );
}

export const quand = (iso: string) => {
  const d = new Date(iso), min = Math.round((Date.now() - d.getTime()) / 60_000);
  if (min < 1) return "à l’instant";
  if (min < 60) return `il y a ${min} min`;
  const heure = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString() ? `aujourd’hui à ${heure}` : `${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} à ${heure}`;
};

/** L'onglet « Page » d'une landing : son lien public, les contacts reçus (prénom et date seulement) et la VSL posée dessus. */
function FichePage({ c, funnel, enLigne, poserVsl, aller }: { c: Creation; funnel: FunnelCreation | undefined; enLigne: boolean; poserVsl?: (vsl: string | null) => void; aller: (id: string) => void }) {
  const lien = c.page?.lien ?? null, contacts = funnel?.contacts ?? [], total = c.page?.contacts ?? 0, vsl = funnel?.vsl ?? null;
  const etape = (c as Creation & { etape?: string | null }).etape;
  return (
    <>
      <section className="us-bloc">
        <h3>Lien public{lien && enLigne && <button type="button" aria-label="Copier le lien public" title="Copier" onClick={() => copier(lien)}><ClipboardCopy aria-hidden="true" /></button>}</h3>
        {lien && enLigne ? <p className="us-lien">{lien}</p> : <p className="us-doux">{enCours(c) ? `La page se fabrique${etape ? ` : ${etape}` : ""}.` : c.statut === "prete" ? "Page locale : télécharge le fichier HTML pour la mettre en ligne. Son bouton mène à la boutique ou au Skool de la marque." : "Cette page n’est pas en ligne."}</p>}
        {lien && enLigne && <p className="us-doux">Retirer la page de la galerie la met hors ligne.</p>}
      </section>
      <section className="us-bloc">
        <h3>{total ? pluriel(total, "contact reçu", "contacts reçus") : "Contacts"}</h3>
        {!total && <p className="us-doux">Aucun contact pour l’instant.</p>}
        {contacts.map((k, i) => <div key={`${k.date}:${i}`} className="us-contact"><b>{k.prenom}</b><span>{quand(k.date)}</span>{!k.transmis && <span className="us-contact-etat"><Clock aria-hidden="true" />Remise en attente</span>}</div>)}
        {total > contacts.length && contacts.length > 0 && <p className="us-doux">Les {contacts.length} derniers. Les coordonnées se lisent dans {c.contexte.genre === "client" ? "les leads du client" : "le CRM"}.</p>}
      </section>
      <section className="us-bloc">
        <h3>VSL sur la page</h3>
        {vsl ? (
          <button type="button" className="us-vsl" onClick={() => aller(vsl.id)} aria-label={`Ouvrir la VSL ${vsl.titre}`}>
            {fichierLocal(vsl.vignette) ? <img src={fichierLocal(vsl.vignette)} alt="" /> : <span className="us-vsl-vide"><Clapperboard aria-hidden="true" /></span>}
            <span><b>{vsl.titre}</b><small>{vsl.statut === "prete" ? "En haut de la page" : vsl.statut === "echec" || vsl.statut === "annulee" ? "Le film n’est pas sorti : la page reste sans vidéo" : "En cours de montage : la page la prend dès qu’elle est prête"}</small></span>
          </button>
        ) : <p className="us-doux">La page reste sans vidéo.</p>}
        {poserVsl && <div className="us-bloc-gestes">
          <Bulle cote="haut" declencheur={({ ouvert, basculer }) => <Bouton taille="sm" aria-expanded={ouvert} onClick={basculer}><Clapperboard aria-hidden="true" />{vsl ? "Changer la VSL" : "Poser une VSL"}</Bouton>}>
            {(fermer) => <ChoixVslPage c={c} actuelle={vsl?.id ?? null} choisir={(v) => { fermer(); poserVsl(v); }} />}
          </Bulle>
          {vsl && <Bouton taille="sm" onClick={() => poserVsl(null)}>Retirer</Bouton>}
        </div>}
      </section>
    </>
  );
}

/** Les VSL de la galerie pour ce contexte (cette niche, ce client) : celle qu'on pose sur la page. */
function ChoixVslPage({ c, actuelle, choisir }: { c: Creation; actuelle: string | null; choisir: (vsl: string) => void }) {
  const [faites, setFaites] = useState<Creation[] | null>(null);
  const { genre, ref } = c.contexte;
  useEffect(() => {
    const a = new AbortController();
    api<PageGalerie>(`/usine/galerie?${new URLSearchParams({ mode: "vsl", limite: "12", genre, ref })}`, { signal: a.signal }).then((d) => setFaites(d.creations.filter((x) => x.statut !== "echec" && x.statut !== "annulee"))).catch((e) => { if (e?.name !== "AbortError") setFaites([]); });
    return () => a.abort();
  }, [genre, ref]);
  return (
    <div className="us-menu is-large">
      {faites === null ? <p className="us-menu-titre"><LoaderCircle aria-hidden="true" className="us-tourne" /></p> : !faites.length ? <p className="us-menu-titre">Aucune VSL pour {c.contexte.nom}. Lance-en une depuis la barre (mode VSL).</p>
        : faites.map((v) => <button key={v.id} type="button" className={cx("us-ligne is-haute", actuelle === v.id && "is-on")} onClick={() => choisir(v.id)}><span className="us-ligne-nom">{v.titre}</span><span className="us-ligne-detail">{v.templateNom}{v.statut === "prete" ? "" : ", en cours de montage"}</span></button>)}
    </div>
  );
}

function Bloc({ nom, texte }: { nom: string; texte: string }) {
  return <section className="us-bloc"><h3>{nom}<button type="button" aria-label={`Copier : ${nom}`} title="Copier" onClick={() => copier(texte)}><ClipboardCopy aria-hidden="true" /></button></h3><p>{texte}</p></section>;
}
