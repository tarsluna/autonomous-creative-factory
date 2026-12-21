"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, Check, ChevronDown, Copy, Dices, ExternalLink, Film, Play, Image as ImageIcone, PanelTop, Pencil, ScrollText, X } from "lucide-react";
import { toast } from "sonner";
import { Bouton, Bulle, Tiroir, api, cx } from "@/components/os/ui";
import { ETAPES, type Etape } from "@/lib/usine/entonnoir";
import { FAMILLES, type EtatUsine, type Famille, type Inspiration, type TemplateVue } from "@/lib/usine/types";
import { moteurActif, pluriel, type Reglages } from "./commun";

/** Les templates du mode choisi, rangés par étape de l'entonnoir. Un clic les met dans le prochain lot ; « Prompt » montre comment les refaire. */
export function Templates({ etat, reglages, changer, basculer, hasard, vider, bas }: { etat: EtatUsine; reglages: Reglages; changer: (r: Partial<Reglages>) => void; basculer: (id: string) => void; hasard: () => void; vider: () => void; bas: number }) {
  const [famille, setFamille] = useState<Famille | null>(null), [archives, setArchives] = useState(false), [fiche, setFiche] = useState<TemplateVue | null>(null);
  const tous = useMemo(() => etat.templates.filter((t) => t.mode === reglages.mode && t.id !== "remake-statique" && Boolean(t.archive) === archives), [etat, reglages.mode, archives]);
  const nbArchives = useMemo(() => etat.templates.filter((t) => t.mode === reglages.mode && t.archive).length, [etat, reglages.mode]);
  const familles = [...new Set(tous.map((t) => t.famille))], active = famille && familles.includes(famille) ? famille : null;
  const etape = reglages.etape, moteur = moteurActif(etat, reglages);
  const sections = ETAPES.filter((e) => !etape || e.id === etape).map((e) => ({ ...e, liste: tous.filter((t) => t.etape === e.id && (!active || t.famille === active)) })).filter((s) => s.liste.length);
  return (
    <div className="us-templates" style={{ paddingBottom: bas }}>
      <div className="us-templates-tete">
        <div className="us-etapes" role="radiogroup" aria-label="Étape de l’entonnoir">
          <button type="button" role="radio" aria-checked={!etape} onClick={() => changer({ etape: null })}>Tout<i>{tous.length}</i></button>
          {ETAPES.map((e) => <button key={e.id} type="button" role="radio" aria-checked={etape === e.id} title={e.phrase} onClick={() => changer({ etape: etape === e.id ? null : e.id })}>{e.nom}<i>{tous.filter((t) => t.etape === e.id).length}</i></button>)}
        </div>
        <span className="us-templates-gestes">
          {familles.length > 2 && <Bulle aligne="fin" declencheur={({ ouvert, basculer: b }) => <button type="button" className={cx("os-chip", active && "is-on")} aria-expanded={ouvert} onClick={b}>{active ? FAMILLES[active] : "Toutes les familles"}<ChevronDown aria-hidden="true" /></button>}>{(fermer) => <div className="us-menu us-menu-familles">{[null, ...familles].map((f) => <button key={f ?? "toutes"} type="button" className={cx("us-ligne", active === f && "is-on")} onClick={() => { setFamille(f); fermer(); }}><span className="us-ligne-nom">{f ? FAMILLES[f] : "Toutes les familles"}</span><span className="us-ligne-detail">{f ? tous.filter((t) => t.famille === f).length : tous.length}</span></button>)}</div>}</Bulle>}
          {reglages.templates.length > 0 && <Bouton fantome taille="sm" onClick={vider}><X aria-hidden="true" />Retirer {pluriel(reglages.templates.length, "template", "templates")}</Bouton>}
          {nbArchives > 0 && <Bouton fantome taille="sm" aria-pressed={archives} onClick={() => setArchives(!archives)}><Archive aria-hidden="true" />{archives ? "Retour aux templates" : `Archivés (${nbArchives})`}</Bouton>}
          {!archives && <Bouton taille="sm" onClick={hasard}><Dices aria-hidden="true" />Au hasard</Bouton>}
        </span>
      </div>
      {sections.map((s) => (
        <section key={s.id} className="us-section">
          <header><b>{s.nom}</b><span>{s.phrase}</span></header>
          <div className={cx("us-templates-grille", reglages.mode === "vsl" && "us-grille-vsl", reglages.mode === "drama" && "us-grille-drama")}>
            {s.liste.map((t) => <Carte key={t.id} t={t} pris={reglages.templates.includes(t.id)} voir={() => setFiche(t)} note={t.archive ?? (t.pro && reglages.contexte?.genre === "client" ? "Pour parler à des pros" : t.grandPublic && reglages.contexte?.genre !== "client" ? "Pour une marque grand public" : t.visage ? "Photo du fondateur requise" : t.mode !== "drama" && !t.moteurs.includes(moteur) ? `Passe par ${etat.moteurs.find((m) => t.moteurs.includes(m.id) && m.pret)?.nom ?? "un autre moteur"}` : null)} sur={() => basculer(t.id)} />)}
          </div>
        </section>
      ))}
      {!sections.length && <p className="us-doux us-choix-vide">Aucun template ici.</p>}
      {fiche && <FichePrompt t={fiche} fermer={() => setFiche(null)} prendre={() => { if (!reglages.templates.includes(fiche.id)) basculer(fiche.id); setFiche(null); }} />}
    </div>
  );
}
function Carte({ t, pris, note, sur, voir }: { t: TemplateVue; pris: boolean; note: string | null; sur: () => void; voir: () => void }) {
  const [survol, setSurvol] = useState(false);
  const boite = useRef<HTMLDialogElement>(null);
  const [lecture, setLecture] = useState(false);
  const preuve = t.inspirations.map((i) => i.jours ?? 0).reduce((a, b) => Math.max(a, b), 0);
  return (
    <div className="us-modele">
      <button type="button" className={cx("us-carte", pris && "is-on")} aria-pressed={pris} onClick={sur} onMouseEnter={() => setSurvol(true)} onMouseLeave={() => setSurvol(false)}>
        <span className={cx("us-carte-image", t.famille === "vsl" && t.id !== "vsl-cartoon" && "us-extrait-large", t.mode === "drama" && "is-haut")}>
          {t.exemple ? <img src={t.exemple} alt="" loading="lazy" decoding="async" /> : t.media === "video" ? <Film aria-hidden="true" /> : t.media === "landing" ? <PanelTop aria-hidden="true" /> : <ImageIcone aria-hidden="true" />}
          {t.film && !lecture && survol && <video src={t.film} muted loop playsInline autoPlay />}
          {preuve > 0 && <span className="us-preuve">{preuve} j en ligne</span>}
          {pris && <span className="us-carte-coche"><Check aria-hidden="true" /></span>}
        </span>
        <b>{t.nom}</b>
        <span className="us-carte-idee">{t.idee}</span>
        {note && <span className="us-carte-note">{note}</span>}
      </button>
      <div className="us-modele-gestes">
        <button type="button" onClick={voir}><ScrollText aria-hidden="true" />Prompt</button>
        {t.film && <button type="button" aria-label={`Voir et écouter l’extrait · ${t.nom}`} onClick={() => { setLecture(true); setSurvol(false); boite.current?.showModal(); }}><Play aria-hidden="true" fill="currentColor" />Extrait</button>}
      </div>
      {t.film && <dialog className="us-film-dialog" ref={boite} aria-label={t.nom} onClose={() => setLecture(false)} onClick={(event) => { if (event.target === boite.current) boite.current.close(); }}>
        {lecture && <div>
          <video src={t.film} poster={t.exemple ?? undefined} controls autoPlay playsInline />
          <footer><span>{t.nom}</span><button type="button" aria-label="Fermer" onClick={() => boite.current?.close()}><X size={20} /></button></footer>
        </div>}
      </dialog>}
    </div>
  );
}

type Fiche = { id: string; nom: string; idee: string; systeme: string; consigne: string; modifiable: boolean; champs: { cle: string; nom: string; aide: string; signes: number | null }[]; scenes: { cle: string; aide: string }[]; inspirations: Inspiration[]; skills: { nom: string; titre: string; contenu: string }[] };
/** Le prompt système d'un template : tout ce qu'il faut pour le refaire à l'identique, ici ou dans un autre outil. Il se corrige sur place. */
function FichePrompt({ t, fermer, prendre }: { t: TemplateVue; fermer: () => void; prendre: () => void }) {
  const [f, setF] = useState<Fiche | null>(null), [texte, setTexte] = useState<string | null>(null), [envoi, setEnvoi] = useState(false);
  useEffect(() => { api<Fiche>(`/usine/templates/${t.id}`).then(setF).catch((e) => { toast.error(e instanceof Error ? e.message : "Fiche illisible."); }); }, [t.id]);
  const tout = f ? [`# PROMPT SYSTÈME · ${f.nom}`, f.systeme, `# CHAMPS À ÉCRIRE\n${f.champs.map((c) => `- ${c.nom} ({${c.cle}}${c.signes ? `, ${c.signes} signes au plus` : ""}) : ${c.aide}`).join("\n")}${f.scenes.length ? `\n\n# SCÈNES À DÉCRIRE (en anglais)\n${f.scenes.map((s) => `- {${s.cle}} : ${s.aide}`).join("\n")}` : ""}`, f.consigne ? `# CONSIGNE ENVOYÉE AU MODÈLE (les accolades reçoivent les champs)\n${f.consigne}` : ""].filter(Boolean).join("\n\n") : "";
  const copier = () => { void navigator.clipboard.writeText(tout).then(() => toast.success("Prompt complet copié.")); };
  const garder = async () => { if (texte === null) return; setEnvoi(true); try { setF(await api<Fiche>(`/usine/templates/${t.id}`, { body: { systeme: texte } })); setTexte(null); toast.success("Prompt enregistré. Il sert dès la prochaine création."); } catch (e) { toast.error(e instanceof Error ? e.message : "Enregistrement raté."); } finally { setEnvoi(false); } };
  return (
    <Tiroir ouvert fermer={fermer} large={680} titre={t.nom} pied={<><Bouton taille="sm" onClick={copier} disabled={!f}><Copy aria-hidden="true" />Copier le prompt complet</Bouton>{texte === null ? f?.modifiable && <Bouton taille="sm" onClick={() => setTexte(f.systeme)}><Pencil aria-hidden="true" />Corriger</Bouton> : <><Bouton taille="sm" onClick={() => setTexte(null)}>Annuler</Bouton><Bouton taille="sm" disabled={envoi} onClick={garder}>Enregistrer</Bouton></>}{texte === null && !t.archive && <Bouton plein taille="sm" onClick={prendre}>Utiliser</Bouton>}</>}>
      <div className="us-fiche-prompt">
        {t.exemple && <img src={t.exemple} alt="" />}
        <p>{t.idee}</p>
        {!!f?.inspirations.length && <div className="us-inspirations"><b>Vient de pubs qui tournent</b>{f.inspirations.map((i, n) => <div key={n}><span>{i.annonceur}{i.jours ? ` · ${i.jours} j` : ""}{i.duplicatas ? ` · ${i.duplicatas} copies` : ""}</span><small>{i.pourquoi}</small>{i.lien && <a href={i.lien} target="_blank" rel="noreferrer" aria-label={`Voir la pub de ${i.annonceur}`}><ExternalLink aria-hidden="true" /></a>}</div>)}</div>}
        {!f ? <p className="us-doux">Lecture du prompt…</p> : <>
          <h3>Prompt système</h3>
          {texte === null ? <pre>{f.systeme || "Ce template suit les skills communs ci-dessous."}</pre> : <textarea value={texte} onChange={(e) => setTexte(e.target.value)} aria-label="Prompt système" />}
          {f.champs.length > 0 && <><h3>Ce qu’il faut écrire</h3><ul>{f.champs.map((c) => <li key={c.cle}><b>{c.nom}</b> {c.aide}</li>)}{f.scenes.map((s) => <li key={s.cle}><b>Scène</b> {s.aide}</li>)}</ul></>}
          {f.consigne && <><h3>Consigne envoyée au modèle</h3><pre>{f.consigne}</pre></>}
          {f.skills.map((s) => <details key={s.nom}><summary>{s.titre}</summary><pre>{s.contenu}</pre></details>)}
        </>}
      </div>
    </Tiroir>
  );
}
