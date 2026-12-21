"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { cx } from "@/components/os/ui";
import type { EtatUsine } from "@/lib/usine/types";
import { credits, imageDramaDe, modeleActif, modelesVidlab, moteurActif, planDe, type Reglages } from "./commun";

/** Une ligne d'une liste de modèles : un modèle VidLab, un moteur de plans ou d'images du drama. */
type Option = { id: string; nom: string; maison: string; prix: string; conseille: boolean; pret: boolean; manque?: string };
const manque = (source: "codex" | "vidlab" | "kie") => (source === "codex" ? "Codex n’est pas installé" : source === "vidlab" ? "Clé VidLab à poser dans Connexions" : "Clé Kie à poser dans Connexions");

/**
 * Les modèles : les conseillés d'abord (quelques lignes), puis « Tous les modèles » dans un pli, avec une recherche. Le modèle choisi
 * reste visible en haut même s'il n'est pas conseillé. Un moteur sans clé est grisé et dit laquelle poser.
 */
function ListeModeles({ options, valeur, choisir }: { options: Option[]; valeur: string | null; choisir: (id: string) => void }) {
  const [q, setQ] = useState("");
  const conseilles = options.filter((o) => o.conseille), courts = (conseilles.length ? conseilles : options.slice(0, 5)).slice(0, 6);
  const pris = options.find((o) => o.id === valeur), haut = pris && !courts.includes(pris) ? [pris, ...courts] : courts;
  const mot = q.trim().toLowerCase(), trouves = mot ? options.filter((o) => `${o.nom} ${o.maison}`.toLowerCase().includes(mot)) : options;
  const ligne = (o: Option) => (
    <button key={o.id} type="button" disabled={!o.pret} className={cx("us-ligne is-haute", valeur === o.id && "is-on")} onClick={() => choisir(o.id)}>
      <span className="us-ligne-nom">{o.nom}</span><span className="us-ligne-detail">{o.maison}{o.maison ? " · " : ""}{o.pret ? o.prix : o.manque}</span>
    </button>
  );
  return (
    <>
      {haut.map(ligne)}
      {options.length > haut.length && (
        <details className="us-tous">
          <summary>Tous les modèles<i>{options.length}</i></summary>
          <label className="us-recherche"><Search aria-hidden="true" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un modèle" aria-label="Chercher un modèle" /></label>
          <div className="us-tous-liste">{trouves.map(ligne)}{!trouves.length && <p className="us-doux us-choix-vide">Aucun modèle.</p>}</div>
        </details>
      )}
    </>
  );
}

/** Le menu du moteur d'un statique ou d'une vidéo : les moteurs, puis le modèle quand VidLab est choisi. */
export function MenuMoteur({ etat, reglages: r, changer, fermer }: { etat: EtatUsine; reglages: Reglages; changer: (c: Partial<Reglages>) => void; fermer: () => void }) {
  const media = r.mode === "video" ? "video" : "image", moteur = moteurActif(etat, r), modele = modeleActif(etat, r);
  const options: Option[] = modelesVidlab(etat, media).map((m) => ({ id: m.id, nom: m.nom, maison: m.maison, prix: `${credits(m.prix)}${media === "video" ? "/s" : "/image"}`, conseille: m.conseille, pret: true }));
  return (
    <div className="us-menu is-large us-menu-defile">
      {etat.moteurs.filter((m) => m.medias.includes(media)).map((m) => (
        <button key={m.id} type="button" disabled={!m.pret} className={cx("us-ligne is-haute", moteur === m.id && "is-on")} onClick={() => { changer({ moteurs: { ...r.moteurs, [media]: m.id } }); if (m.id !== "vidlab") fermer(); }}>
          <span className="us-ligne-nom">{m.nom}</span><span className="us-ligne-detail">{m.pret ? m.phrase : m.raison}{m.credits !== null ? `, ${Math.round(m.credits)} crédits restants` : ""}</span>
        </button>
      ))}
      {/* La banque de b-roll : pas un moteur à choisir, mais ce qui nourrit les vidéos. Le lien vers Pexels est demandé par ses règles. */}
      {r.mode === "video" && etat.banques.map((b) => (
        <a key={b.id} href={b.lien} target="_blank" rel="noreferrer" className="us-ligne is-haute" title={b.nom}>
          <span className="us-ligne-nom">{b.nom}, b-roll</span><span className="us-ligne-detail">{b.pret ? b.phrase : b.raison}</span>
        </a>
      ))}
      {moteur === "vidlab" && options.length > 0 && <>
        <p className="us-menu-titre">Modèle VidLab</p>
        <ListeModeles options={options} valeur={modele?.id ?? null} choisir={(id) => { changer({ moteurs: { ...r.moteurs, [media]: "vidlab" }, modeles: { ...r.modeles, [media]: id } }); fermer(); }} />
      </>}
    </div>
  );
}

type ReglagesTournage = Pick<Reglages["drama"], "plans" | "qualite" | "images">;
/** Drama : qui tourne les plans, en quelle définition, et qui dessine les images. Le même contenu dans la barre et dans l'éditeur. */
export function ChoixPlans({ etat, d, poser }: { etat: EtatUsine; d: ReglagesTournage; poser: (c: Partial<ReglagesTournage>) => void }) {
  const plans: Option[] = etat.plans.map((p) => ({ id: p.id, nom: p.nom, maison: p.maison, prix: `${credits(p.seconde)}/s`, conseille: p.conseille, pret: p.pret, manque: manque(p.source) }));
  const images: Option[] = etat.imagesDrama.map((p) => ({ id: p.id, nom: p.nom, maison: p.maison, prix: p.image ? `${credits(p.image)}/image` : "0 crédit", conseille: p.conseille, pret: p.pret, manque: manque(p.source) }));
  return (
    <div className="us-menu is-large us-menu-defile">
      <p className="us-menu-titre">Plans</p>
      <ListeModeles options={plans} valeur={planDe(etat, d.plans)?.id ?? null} choisir={(plans) => poser({ plans })} />
      <p className="us-menu-titre">Définition du film</p>
      {([["brouillon", "Standard", "La définition du modèle, cadrée au montage"], ["final", "1080p", "Chaque plan agrandi, 2 crédits la seconde en plus"]] as const).map(([id, nom, aide]) => (
        <button key={id} type="button" className={cx("us-ligne is-haute", d.qualite === id && "is-on")} onClick={() => poser({ qualite: id })}><span className="us-ligne-nom">{nom}</span><span className="us-ligne-detail">{aide}</span></button>
      ))}
      <p className="us-menu-titre">Images du storyboard</p>
      <ListeModeles options={images} valeur={imageDramaDe(etat, d.images)?.id ?? null} choisir={(images) => poser({ images })} />
    </div>
  );
}
