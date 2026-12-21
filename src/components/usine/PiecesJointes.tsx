"use client";

import { useEffect, useRef, useState, type ClipboardEvent as CollageReact, type DragEvent } from "react";
import { FileText, Film, Link2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { ACCEPTE, PIECES_MAX, type PieceUsine } from "@/lib/usine/pieces-commun";
import { poids } from "@/lib/os/pieces-commun";
import { api, Bouton } from "@/components/os/ui";
import { lireDepot, refusDepot, type Reference } from "./depot";

/** Fichiers et liens en mémoire uniquement. Aucune lecture de page, même côté serveur, avant l'envoi. */
export function usePieces() {
  const [liste, afficher] = useState<Reference[]>([]);
  const [survol, survoler] = useState(false);
  const [etape, situer] = useState("");
  const envoi = useRef<AbortController | null>(null);
  const deposees = useRef(new Map<Reference, string>());
  useEffect(() => () => envoi.current?.abort(), []);
  function vider() {
    envoi.current?.abort();
    deposees.current.clear();
    afficher([]);
    survoler(false);
  }
  function ajouter(pieces: Reference[]) {
    const erreur = refusDepot(pieces, liste.length);
    if (erreur) { toast.error(erreur); return false; }
    afficher([...liste, ...pieces]);
    return true;
  }
  async function envoyer() {
    const a = new AbortController();
    envoi.current = a;
    const ids: string[] = [];
    try {
      for (const p of liste) {
        situer(`Envoi de la référence ${ids.length + 1} sur ${liste.length}…`);
        // Une erreur sur la sixième pièce ne force pas à renvoyer les cinq autres.
        const id = deposees.current.get(p);
        if (id) { ids.push(id); continue; }
        if (typeof p === "string") {
          const r = await api<{ piece: PieceUsine }>("/usine/pieces", { body: { url: p }, signal: a.signal });
          if (!r.piece?.id) throw new Error("Ce lien n’a pas pu être lu.");
          ids.push(r.piece.id);
        } else {
          const r = await fetch(`/api/admin/os/usine/pieces?nom=${encodeURIComponent(p.name)}`, { method: "POST", body: p, signal: a.signal });
          const d = await r.json().catch(() => null);
          if (!r.ok || !d?.piece?.id) throw new Error(d?.error || "Ce fichier n’a pas pu être envoyé.");
          ids.push(d.piece.id);
        }
        deposees.current.set(p, ids[ids.length - 1]);
      }
      return ids;
    } finally { envoi.current = null; situer(""); }
  }
  function zone(bloque: boolean) {
    return {
      onPaste(e: CollageReact) {
        if (bloque || (e.target as HTMLElement).closest("dialog, input")) return;
        const pieces = lireDepot(e.clipboardData);
        if (pieces.length) { e.preventDefault(); ajouter(pieces); }
      },
      onDragOver(e: DragEvent) {
        if (!e.dataTransfer.types.some(t => t === "Files" || t === "text/uri-list" || t === "text/plain")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = bloque ? "none" : "copy";
        if (!bloque) survoler(true);
      },
      onDragLeave(e: DragEvent) {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) survoler(false);
      },
      onDrop(e: DragEvent) {
        survoler(false);
        const pieces = lireDepot(e.dataTransfer);
        if (pieces.length || bloque || e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          if (!bloque && pieces.length) ajouter(pieces);
        }
      },
    };
  }
  const retirer = (i: number) => {
    deposees.current.delete(liste[i]);
    afficher(liste.filter((_, n) => n !== i));
  };
  return { liste, survol, etape, ajouter, retirer, vider, envoyer, zone };
}

type Pieces = { pieces: ReturnType<typeof usePieces>; bloque: boolean };

/** Une capture peut arriver juste après le tracé du masque, avant que le chat ait le focus. */
export function useCollage(pieces: Pieces["pieces"], actif: boolean, editeur: boolean) {
  useEffect(() => {
    if (!actif) return;
    function coller(e: ClipboardEvent) {
      if (!e.clipboardData || e.defaultPrevented || document.querySelector("dialog[open], .os-modal, .os-pop")) return;
      if (editeur !== !!document.querySelector(".us-vue")) return;
      if (e.target instanceof Element && e.target.closest("input, textarea, [contenteditable]")) return;
      const jointes = lireDepot(e.clipboardData);
      if (jointes.length) { e.preventDefault(); pieces.ajouter(jointes); }
    }
    document.addEventListener("paste", coller);
    return () => document.removeEventListener("paste", coller);
  }, [pieces, actif, editeur]);
}

export function BoutonsPieces({ pieces, bloque }: Pieces) {
  const choix = useRef<HTMLInputElement>(null);
  const dialogue = useRef<HTMLDialogElement>(null);
  const [lien, saisir] = useState("");
  const refus = refusDepot([lien.trim()], pieces.liste.length);
  const plein = bloque || pieces.liste.length >= PIECES_MAX;
  return <div className="us-joindre">
    <input type="file" ref={choix} hidden multiple accept={ACCEPTE} disabled={plein} onChange={e => {
      if (e.target.files?.length) pieces.ajouter(Array.from(e.target.files));
      e.target.value = "";
    }} />
    <button className="us-rond" type="button" disabled={plein} aria-label="Joindre des fichiers" title="Joindre des images, vidéos, PDF ou textes. Tu peux aussi coller ou déposer une capture." onClick={() => choix.current?.click()}><Paperclip aria-hidden="true" /></button>
    <button className="us-rond" type="button" disabled={plein} aria-label="Joindre un lien" title="Joindre un lien" onClick={() => { saisir(""); dialogue.current?.showModal(); }}><Link2 aria-hidden="true" /></button>
    <dialog className="us-ajout-lien" ref={dialogue} aria-label="Joindre un lien">
      <form onSubmit={e => {
        e.preventDefault();
        if (!bloque && !refus && pieces.ajouter([lien.trim()])) dialogue.current?.close();
      }}>
        <label>Joindre une page publique
          <input type="url" required autoFocus value={lien} maxLength={2048} placeholder="https://…" onChange={e => saisir(e.target.value)} />
        </label>
        <p className="us-doux">{lien && refus ? refus : "L’agent la lira quand tu enverras ta demande."}</p>
        <div>
          <Bouton fantome onClick={() => dialogue.current?.close()}>Annuler</Bouton>
          <Bouton plein type="submit" disabled={plein || !!refus}>Joindre</Bouton>
        </div>
      </form>
    </dialog>
  </div>;
}

function VignetteLocale({ fichier }: { fichier: File }) {
  const [src, afficher] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(fichier);
    afficher(url);
    return () => URL.revokeObjectURL(url);
  }, [fichier]);
  return src ? <img src={src} alt="" draggable={false}/> : null;
}

export function PiecesJointes({ pieces, bloque }: Pieces) {
  const medias = pieces.liste.some(p => typeof p !== "string" && /^(image|video)\//.test(p.type));
  return <>
    {pieces.survol && <div className="us-deposer" role="status"><Paperclip size={18} aria-hidden="true" />Dépose ici tes fichiers ou ton lien</div>}
    {!!pieces.liste.length && <div className="us-joints">
      <ul aria-label="Références jointes">
        {pieces.liste.map((p, i) => {
          const nom = typeof p === "string" ? new URL(p).hostname : p.name;
          const detail = typeof p === "string" ? nom : `${nom} · ${poids(p.size)}`;
          return <li key={i} title={detail}>
            {typeof p === "string" ? <Link2 aria-hidden="true" /> : /^image\/(?:png|jpeg|webp|gif)$/.test(p.type) ? <VignetteLocale fichier={p} /> : p.type.startsWith("video/") ? <Film aria-hidden="true" /> : <FileText aria-hidden="true" />}
            <span>{nom}</span>
            <button type="button" disabled={bloque} aria-label={`Retirer ${nom}`} onClick={() => pieces.retirer(i)}><X aria-hidden="true" /></button>
          </li>;
        })}
      </ul>
      {(medias || pieces.etape) && <p className="us-doux" role="status">{pieces.etape || "L’analyse des images et vidéos peut utiliser ton forfait."}</p>}
    </div>}
  </>;
}
