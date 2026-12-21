"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Check, CircleHelp, LoaderCircle, Scan, Sparkles, X } from "lucide-react";
import type { Creation } from "@/lib/usine/types";
import type { EtatEditeur, SelectionEditeur } from "@/lib/usine/edition-types";
import { BoutonsPieces, PiecesJointes, useCollage, usePieces } from "./PiecesJointes";
import { nomSelection } from "./ApercuCreation";

type Props = {
  visible: boolean;
  c: Creation;
  edition: EtatEditeur;
  occupe: boolean;
  selection: SelectionEditeur | null;
  effacer: () => void;
  ecrire: (saisie: boolean) => void;
  comparer: (n: number) => void;
  envoyer: (texte: string, question: boolean, pieces: () => Promise<string[]>) => Promise<boolean>;
};

const aide = {
  image: "Trace un rectangle ou passe le pinceau sur la zone à modifier. Le reste de l’image restera intact.",
  video: "Choisis une scène ou arrête la vidéo à l’instant à retoucher. Tu peux ajuster le rythme, le son ou les mots.",
  landing: "Choisis un passage sous l’aperçu ou indique le texte à reprendre. La page en ligne reste intacte.",
};
const exemples = {
  image: "Rends le titre plus lisible",
  video: "Baisse le volume de moitié",
  landing: "Raccourcis le titre de la page",
};

/** Texte brut uniquement. Un exemple remplit le champ sans lancer l’agent. */
export function Discussion({ visible, c, edition, occupe, selection, effacer, ecrire, comparer, envoyer }: Props) {
  const [texte, saisir] = useState("");
  const [question, demander] = useState(false);
  const pieces = usePieces();
  const champ = useRef<HTMLTextAreaElement>(null);
  const fil = useRef<HTMLDivElement>(null);
  const lecture = !edition.modifiable;
  useCollage(pieces, visible && !lecture && !occupe, true);
  const vide = !texte.trim();
  const nom = selection && nomSelection(selection);
  function modifier(t: string) { saisir(t); ecrire(!!t.trim()); }
  function proposer(t: string, q: boolean) { modifier(t); demander(q); champ.current?.focus(); }
  useEffect(() => {
    const zone = fil.current;
    if (!visible || !zone) return;
    // Sur téléphone, le fil peut être masqué quand la réponse arrive. Attendre sa réouverture.
    if (zone.clientHeight) {
      zone.scrollTop = zone.scrollHeight;
      return;
    }
    const ouverture = new ResizeObserver(() => {
      if (!zone.clientHeight) return;
      zone.scrollTop = zone.scrollHeight;
      ouverture.disconnect();
    });
    ouverture.observe(zone);
    return () => ouverture.disconnect();
  }, [edition.messages.length, visible, occupe]);
  async function soumettre() {
    if (occupe || lecture || vide) return;
    if (await envoyer(texte.trim(), question, pieces.envoyer)) {
      modifier("");
      pieces.vider();
      demander(false);
      if (!question) effacer();
    }
  }
  return <div hidden={!visible} className="us-discussion" {...pieces.zone(lecture || occupe)}>
    <div className="ed-agent">
      <span className="ed-avatar"><Sparkles size={18} aria-hidden="true"/></span>
      <div><h2>Agent créatif</h2><span className="ed-info">{c.contexte.nom} · Version {edition.actuelle}</span></div>
    </div>
    <div className="ed-fil" ref={fil} aria-live="polite">
      {!edition.messages.length && <div className="ed-debut">
        <h3>{lecture ? "Aucune discussion" : "Que veux-tu ajuster ?"}</h3>
        <p>{lecture ? "Les échanges de l’équipe apparaîtront ici." : aide[c.media]}</p>
        {!lecture && vide && !occupe && <div className="us-idees">
          <button type="button" className="ed-btn" onClick={() => proposer(exemples[c.media], false)}>{exemples[c.media]}</button>
          <button type="button" className="ed-btn" onClick={() => proposer("Que changerais-tu pour attirer l’attention ?", true)}>Demander un avis</button>
        </div>}
      </div>}
      {edition.messages.map((m, i) => <div key={i} className="ed-tour">
        {m.role === "user" ? <div className="ed-question">
          {(m.selection || !!m.nbPieces) && <div className="ed-info">{[
            m.selection && nomSelection(m.selection),
            m.nbPieces ? m.nbPieces + (m.nbPieces === 1 ? " référence" : " références") : null,
          ].filter(Boolean).join(" · ")}</div>}
          {m.texte}
        </div> : <div className="ed-reponse">
          <strong><Sparkles size={14} aria-hidden="true"/>Agent créatif</strong>
          <p>{m.texte}</p>
          {m.version && <button type="button" className="ed-ok ed-ligne" onClick={() => comparer(m.version === edition.actuelle ? m.version - 1 : m.version!)}>
            <Check size={15} aria-hidden="true" />Version {m.version} · Comparer
          </button>}
        </div>}
      </div>)}
      {occupe && <span className="ed-ligne ed-info" role="status"><LoaderCircle className="us-tourne" size={16} aria-hidden="true"/>{pieces.etape || (edition.enCours ? "L’agent travaille…" : "Envoi de la demande…")}</span>}
    </div>
    {lecture ? <p className="ed-info">Lecture seule</p> : <div className="ed-bas">
      <div className="ed-saisie">
        {nom && <button type="button" className="us-cible" title="Retirer la sélection" aria-label={`Retirer la sélection · ${nom}`} disabled={occupe} onClick={effacer}><Scan size={15} aria-hidden="true"/><span>{nom}</span><X size={15} aria-hidden="true"/></button>}
        <PiecesJointes pieces={pieces} bloque={occupe} />
        <textarea ref={champ} rows={3} value={texte} maxLength={5000} disabled={occupe} aria-label="Demande à l’agent"
          placeholder={question ? "Pose ta question sans modifier la créative…" : nom ? "Que changer dans la sélection ?" : "Décris une retouche ou pose une question…"}
          onChange={e => modifier(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void soumettre(); } }} />
        <div className="ed-ligne">
          <BoutonsPieces pieces={pieces} bloque={occupe} />
          <button type="button" className="us-question" title="Répondre sans modifier la créative" aria-pressed={question} disabled={occupe} onClick={() => { demander(!question); champ.current?.focus(); }}>
            <CircleHelp size={15} aria-hidden="true"/>Question
          </button>
          <button type="button" className="ed-icone ed-blanc" aria-label="Envoyer à l’agent" disabled={occupe || vide} onClick={() => void soumettre()}><ArrowUp size={19} aria-hidden="true"/></button>
        </div>
      </div>
    </div>}
  </div>;
}
