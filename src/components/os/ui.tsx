"use client";

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Mail, MessageCircle, MessageSquareText, X, type LucideIcon } from "lucide-react";
import { IconeSlack, IconeTelegram, IconeWhatsApp, RobotAgent, type Icone } from "./icones";

/** Briques de l'interface de l'OS (classes `os-*` de src/app/admin/os.css). À composer, pas à réinventer. */
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ───────── Appels à l'API de l'OS ─────────
export class ApiErreur extends Error { constructor(public status: number, message: string) { super(message); } }
export async function api<T = any>(chemin: string, init?: { method?: string; body?: unknown; signal?: AbortSignal }): Promise<T> {
  const r = await fetch(`/api/admin/os${chemin}`, {
    method: init?.method ?? (init?.body ? "POST" : "GET"), signal: init?.signal, cache: "no-store",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined, body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiErreur(r.status, d?.error || "Une erreur est survenue.");
  return d as T;
}

// ───────── Temps réel : une seule attente longue par onglet, partagée par tous les écrans ─────────
/** `t` : la table qui a bougé. Depuis le bus annonce aussi les étapes d'un travail (`os_pensee`) et les tables du fil d'un prospect
 * (migration 0145 : e-mails, appels, événements de vente…) : tout autre nom de table passe tel quel. */
export type OsEvt = { t: "os_messages" | "os_reviews" | "os_work" | "os_lessons" | "os_pensee" | (string & {}); id: string; c: string | null };
const abonnes = new Set<(e: OsEvt) => void>();
let boucle = false;
async function ecouter() {
  if (boucle) return;
  boucle = true;
  let pause = 0;
  while (abonnes.size) {
    try {
      const r = await fetch("/api/admin/os/evenements", { cache: "no-store" });
      if (r.status === 401 || r.status === 403) break;
      if (!r.ok) throw new Error();
      const d = await r.json();
      pause = 0;
      for (const e of (d.evts ?? []) as OsEvt[]) abonnes.forEach((f) => f(e));
    } catch { pause = Math.min((pause || 500) * 2, 8000); await new Promise((res) => setTimeout(res, pause)); }
  }
  boucle = false;
}
/** Appelle `sur` à chaque événement de l'OS (nouveau message, review, travail, leçon). */
export function useEvenements(sur: (e: OsEvt) => void) {
  const ref = useRef(sur);
  ref.current = sur;
  useEffect(() => {
    const f = (e: OsEvt) => ref.current(e);
    abonnes.add(f); void ecouter();
    return () => { abonnes.delete(f); };
  }, []);
}

// ───────── Dates ─────────
const J = 86_400_000;
export function heureCourte(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso), n = new Date();
  const jours = Math.floor((new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / J);
  if (jours <= 0) return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (jours === 1) return "Hier";
  if (jours < 7) return d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "");
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
}
export function jourLong(iso: string): string {
  const d = new Date(iso), n = new Date();
  const jours = Math.floor((new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / J);
  if (jours <= 0) return "Aujourd’hui";
  if (jours === 1) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}
export const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
export function ilYA(iso: string | null | undefined): string {
  if (!iso) return "jamais";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "à l’instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  return `il y a ${Math.floor(s / 86400)} j`;
}

// ───────── Avatar : humain = rond, agent = carré arrondi, pastille du réseau ─────────
export type Reseau = "app" | "slack" | "whatsapp" | "email" | "sms" | "telegram";
/** Le canal d'une conversation, avec son icône : la vraie marque pour Slack, WhatsApp et Telegram, un trait pour le reste. */
export const RESEAUX: Record<Reseau, { nom: string; icone: Icone }> = {
  app: { nom: "Usine", icone: MessageCircle }, slack: { nom: "Slack", icone: IconeSlack }, whatsapp: { nom: "WhatsApp", icone: IconeWhatsApp },
  email: { nom: "E-mail", icone: Mail }, sms: { nom: "SMS", icone: MessageSquareText }, telegram: { nom: "Telegram", icone: IconeTelegram },
};
export const initialesDe = (nom: string) => (nom || "?").split(/[\s·\-'’#@.]+/).filter(Boolean).slice(0, 2).map((m) => [...m][0]!.toUpperCase()).join("") || "?"; // [...m] : un caractère entier, jamais la moitié d’un (noms en lettres décorées)
/**
 * Une personne : rond à initiales. Un agent : carré arrondi avec son visage (le même partout, tiré de `graine` ou de son nom ;
 * `etat` lui donne l'expression et le mouvement de ce qu'il fait). La pastille dit le canal.
 */
export function Avatar({ nom, agent = false, graine, taille, reseau, src, className, etat }: { nom: string; agent?: boolean; graine?: string | null; taille?: "sm" | "lg"; reseau?: Reseau; src?: string | null; className?: string; etat?: import("./visages/dessin").EtatVisage | null }) {
  const Net = reseau && reseau !== "app" ? RESEAUX[reseau].icone : null;
  return (
    <span className={cx("os-avatar", agent && "is-agent", taille && `is-${taille}`, className)} aria-hidden="true">
      {src ? <img src={src} alt="" /> : agent ? <RobotAgent graine={graine || nom} etat={etat} /> : initialesDe(nom)}
      {Net && <span className="os-net" data-net={reseau}><Net /></span>}
    </span>
  );
}

// ───────── Contrôles ─────────
export function Bouton({ plein, fantome, taille, icone, ton, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { plein?: boolean; fantome?: boolean; taille?: "sm" | "lg"; icone?: boolean; ton?: "ok" | "no" }) {
  return <button type="button" {...p} className={cx("os-btn", plein && "is-solid", fantome && "is-ghost", taille && `is-${taille}`, icone && "is-icon", ton && `is-${ton}`, className)}>{children}</button>;
}
export function Interrupteur({ actif, onChange, label, disabled }: { actif: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={actif} aria-label={label} disabled={disabled} className="os-switch" onClick={() => onChange(!actif)} />;
}
export function Onglets<T extends string>({ valeur, onChange, onglets, className }: { valeur: T; onChange: (v: T) => void; onglets: { id: T; nom: string; icone?: LucideIcon; compte?: number }[]; className?: string }) {
  return (
    <div role="tablist" className={cx("os-tabs", className)}>
      {onglets.map((o) => (
        <button key={o.id} role="tab" type="button" aria-selected={valeur === o.id} className="os-tab" onClick={() => onChange(o.id)}>
          {o.icone && <o.icone aria-hidden="true" />}{o.nom}{o.compte ? <span className="os-badge">{o.compte}</span> : null}
        </button>
      ))}
    </div>
  );
}
export function Champ({ label, aide, children }: { label: string; aide?: string; children: ReactNode }) {
  return <label className="os-field"><span>{label}</span>{children}{aide && <small>{aide}</small>}</label>;
}
export function Vide({ icone: Icone, titre, children, action }: { icone?: LucideIcon; titre: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="os-empty">{Icone && <Icone aria-hidden="true" />}<b>{titre}</b>{children && <p>{children}</p>}{action}</div>;
}

// ───────── Surfaces temporaires ─────────
function useEchap(fermer: () => void, actif = true) {
  useEffect(() => {
    if (!actif) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); fermer(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [fermer, actif]);
}
export function Portail({ children }: { children: ReactNode }) {
  const [pret, setPret] = useState(false);
  useEffect(() => setPret(true), []);
  const racine = pret ? document.querySelector("[data-os]") ?? document.body : null;
  return racine ? createPortal(children, racine) : null;
}
export function Tiroir({ ouvert, fermer, titre, large, children, pied }: { ouvert: boolean; fermer: () => void; titre: ReactNode; large?: number; children: ReactNode; pied?: ReactNode }) {
  useEchap(fermer, ouvert);
  if (!ouvert) return null;
  return (
    <Portail>
      <div className="os-veil" onClick={fermer} />
      <aside className="os-drawer" role="dialog" aria-modal="true" style={large ? { width: `min(${large}px, 100vw)` } : undefined}>
        <header><div className="os-grow os-title">{titre}</div><Bouton fantome icone aria-label="Fermer" onClick={fermer}><X /></Bouton></header>
        <div className="os-scroll">{children}</div>
        {pied && <footer className="os-pied">{pied}</footer>}
      </aside>
    </Portail>
  );
}
export function Fenetre({ ouvert, fermer, titre, children, pied, large }: { ouvert: boolean; fermer: () => void; titre: ReactNode; children: ReactNode; pied?: ReactNode; large?: number }) {
  useEchap(fermer, ouvert);
  if (!ouvert) return null;
  return (
    <Portail>
      <div className="os-veil" onClick={fermer} />
      <div className="os-modal" role="dialog" aria-modal="true" style={large ? { width: `min(${large}px, calc(100vw - 32px))` } : undefined}>
        <header><div className="os-grow os-title">{titre}</div><Bouton fantome icone aria-label="Fermer" onClick={fermer}><X /></Bouton></header>
        <div className="os-modal-corps">{children}</div>
        {pied && <footer className="os-pied">{pied}</footer>}
      </div>
    </Portail>
  );
}
/** Menu ou bulle ancrée à son déclencheur (se ferme au clic dehors et à Échap). */
export function Bulle({ declencheur, children, cote = "bas", aligne = "debut" }: { declencheur: (p: { ouvert: boolean; basculer: () => void }) => ReactNode; children: (fermer: () => void) => ReactNode; cote?: "bas" | "haut"; aligne?: "debut" | "fin" }) {
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEchap(() => setOuvert(false), ouvert);
  useEffect(() => {
    if (!ouvert) return;
    const clic = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOuvert(false); };
    document.addEventListener("mousedown", clic);
    return () => document.removeEventListener("mousedown", clic);
  }, [ouvert]);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      {declencheur({ ouvert, basculer: () => setOuvert((v) => !v) })}
      {ouvert && <div className="os-pop" style={{ position: "absolute", minWidth: 200, [cote === "bas" ? "top" : "bottom"]: "calc(100% + 6px)", [aligne === "debut" ? "left" : "right"]: 0, overflow: "hidden" }}>{children(() => setOuvert(false))}</div>}
    </div>
  );
}
