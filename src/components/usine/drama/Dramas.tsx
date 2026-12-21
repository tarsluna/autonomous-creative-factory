"use client";

import { useEffect, useState } from "react";
import { Drama as Masques, LoaderCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Bouton, Vide, api, cx } from "@/components/os/ui";
import type { DramaLigne } from "@/lib/usine/drama/types";
import { minutage } from "./Lecteur";

/** Les dramas en cours et finis. Un clic rouvre l'éditeur là où on l'a laissé. */
export function Dramas({ ouvrir, nouveau, bas }: { ouvrir: (id: string) => void; nouveau: () => void; bas: number }) {
  const [l, setL] = useState<DramaLigne[] | null>(null);
  const lire = () => api<{ dramas: DramaLigne[] }>("/usine/dramas").then((d) => setL(d.dramas)).catch((e) => { toast.error(e instanceof Error ? e.message : "Lecture impossible."); setL([]); });
  useEffect(() => { void lire(); }, []);
  const vivant = l?.some((d) => d.enCours);
  useEffect(() => { if (!vivant) return; const i = setInterval(() => { if (!document.hidden) void lire(); }, 4000); return () => clearInterval(i); }, [vivant]);
  const retirer = async (d: DramaLigne) => { await api(`/usine/dramas/${d.id}`, { body: { action: "archiver" } }).catch(() => {}); setL((x) => x?.filter((y) => y.id !== d.id) ?? null); toast("Drama retiré.", { action: { label: "Annuler", onClick: () => { void api(`/usine/dramas/${d.id}`, { body: { action: "archiver", oui: false } }).catch(() => {}).then(lire); } } }); };
  if (!l) return <p className="us-suite"><LoaderCircle aria-hidden="true" className="us-tourne" /></p>;
  if (!l.length) return <div className="us-templates"><Vide icone={Masques} titre="Aucun drama pour l’instant" action={<Bouton plein onClick={nouveau}>Écrire le premier</Bouton>}>Écris une idée en une phrase dans la barre, ou refais une pub qui gagne depuis « Winners ».</Vide></div>;
  return <div className="us-templates" style={{ paddingBottom: bas }}><div className="us-templates-grille us-grille-drama dr-liste">{l.map((d) => <div key={d.id} className="us-modele"><button type="button" className="us-carte" onClick={() => ouvrir(d.id)}><span className="us-carte-image is-haut">{d.vignette ? <img src={d.vignette} alt="" loading="lazy" /> : <Masques aria-hidden="true" />}<span className={cx("us-preuve", d.pret && "is-pret")}>{d.enCours && <LoaderCircle aria-hidden="true" className="us-tourne" />}{d.etat}</span></span><b>{d.titre}</b><span className="us-carte-idee">{d.contexte.nom}{d.scenes ? ` · ${d.scenes} scènes · ${minutage(d.duree)}` : ""}</span></button><div className="us-modele-gestes"><button type="button" onClick={() => void retirer(d)}><Trash2 aria-hidden="true" />Retirer</button></div></div>)}</div></div>;
}
