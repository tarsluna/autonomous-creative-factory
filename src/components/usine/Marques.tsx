"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowLeft, FileText, ImagePlus, LoaderCircle, Plus, Sparkles, Trash2, Upload, UserRound, Wand2 } from "lucide-react";
import { Bouton, Champ, Interrupteur, api, cx } from "@/components/os/ui";
import { lireEtatUsine } from "./etat";

/**
 * L'écran « Marques » (`?vue=marque`, `&ref=<id>` pour une fiche). Tout ce que l'usine sait d'une marque se pose ici, de A à Z :
 * l'offre, la cible, le ton, le style, les preuves, les limites, puis les documents, le logo, les photos du produit et le visage du fondateur.
 * Les rédacteurs lisent la fiche et tous les documents à chaque lot (local/context.ts).
 */
type Fichier = { nom: string; titre: string; taille: number };
export type Marque = {
  id: string; nom: string; langue: "fr" | "en"; secteur: string; offre: string; cible: string; zone: string; promesse: string; chiffre: string; unite: string;
  garantie: string; prix: string; appel: string; ton: string; style: string; couleur: string; fond: string; encre: string; limites: string;
  douleurs: string[]; objections: string[]; objets: string[]; avis: boolean; mention: string;
  documents: Fichier[]; produits: { nom: string; role: string }[]; logo: boolean; visage: boolean; complet: boolean; manque: string[];
};
type Brouillon = Omit<Marque, "douleurs" | "objections" | "objets" | "documents" | "produits" | "logo" | "visage" | "complet" | "manque"> & { douleurs: string; objections: string; objets: string };
const enBrouillon = (m: Marque): Brouillon => ({ ...m, douleurs: m.douleurs.join("\n"), objections: m.objections.join("\n"), objets: m.objets.join("\n") });
const aller = (q: string) => { history.pushState(null, "", `/admin/usine${q}`); window.dispatchEvent(new Event("popstate")); };
const relireVolet = () => { void lireEtatUsine(true).then(() => window.dispatchEvent(new Event("usine:marques"))).catch(() => {}); };

export function Marques({ marque: id }: { marque: string | null }) {
  return <div className="os-page us-page mq-page">{id ? <Fiche key={id} id={id} /> : <Liste />}</div>;
}

// ───────── La liste ─────────
function Liste() {
  const [marques, setMarques] = useState<Marque[] | null>(null);
  const [nom, setNom] = useState("");
  const [cree, setCree] = useState(false);
  useEffect(() => { api<{ marques: Marque[] }>("/usine/marques").then((d) => setMarques(d.marques)).catch((e) => toast.error(e.message)); }, []);
  const creer = async () => {
    if (!nom.trim()) return;
    setCree(true);
    try { const d = await api<{ marque: Marque }>("/usine/marques", { body: { nom } }); relireVolet(); aller(`?vue=marque&ref=${d.marque.id}`); }
    catch (e) { toast.error((e as Error).message); setCree(false); }
  };
  return (
    <div className="mq-corps">
      <header className="mq-tete"><h1>Marques</h1><p>Chaque marque porte son contexte complet : offre, cible, ton, style, documents, logo et photos du produit. L’usine écrit et dessine à partir de là.</p></header>
      <form className="mq-nouvelle" onSubmit={(e) => { e.preventDefault(); void creer(); }}>
        <input className="os-input" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom de la nouvelle marque" aria-label="Nom de la nouvelle marque" maxLength={60} />
        <Bouton plein type="submit" disabled={!nom.trim() || cree}>{cree ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}Créer</Bouton>
      </form>
      {!marques ? <p className="us-doux"><LoaderCircle className="animate-spin" aria-hidden="true" /></p> : (
        <div className="mq-grille">
          {marques.map((m) => (
            <button key={m.id} type="button" className="mq-carte" onClick={() => aller(`?vue=marque&ref=${m.id}`)}>
              <span className="mq-pastille" style={{ background: m.fond, color: m.encre, borderColor: m.couleur }}>{m.logo ? <img src={`/api/admin/os/usine/marques/${m.id}/logo`} alt="" /> : m.nom.slice(0, 1)}</span>
              <b>{m.nom}</b>
              <small>{m.complet ? [m.secteur, `${m.documents.length} document${m.documents.length > 1 ? "s" : ""}`, m.produits.length ? `${m.produits.length} photo${m.produits.length > 1 ? "s" : ""} produit` : ""].filter(Boolean).join(" · ") : `À compléter : ${m.manque.join(", ")}`}</small>
            </button>
          ))}
          {!marques.length && <p className="us-doux">Aucune marque pour l’instant. Donne-lui un nom ci-dessus, puis remplis sa fiche ou laisse l’IA la remplir depuis ses documents.</p>}
        </div>
      )}
    </div>
  );
}

// ───────── La fiche ─────────
function Fiche({ id }: { id: string }) {
  const [m, setM] = useState<Marque | null>(null);
  const [b, setB] = useState<Brouillon | null>(null);
  const [sale, setSale] = useState(false);
  const [occupe, setOccupe] = useState<string | null>(null);
  const base = `/usine/marques/${id}`;
  const prendre = useCallback((x: Marque, garder = false) => { setM(x); if (!garder) { setB(enBrouillon(x)); setSale(false); } }, []);
  useEffect(() => { api<{ marque: Marque }>(base).then((d) => prendre(d.marque)).catch((e) => toast.error(e.message)); }, [base, prendre]);
  const poser = <K extends keyof Brouillon>(k: K, v: Brouillon[K]) => { setB((x) => (x ? { ...x, [k]: v } : x)); setSale(true); };

  const enregistrer = async () => {
    if (!b) return;
    setOccupe("enregistrer");
    try { const d = await api<{ marque: Marque }>(base, { body: { ...b, douleurs: b.douleurs, objections: b.objections, objets: b.objets } }); prendre(d.marque); relireVolet(); toast.success("Fiche enregistrée."); }
    catch (e) { toast.error((e as Error).message); } finally { setOccupe(null); }
  };
  const remplir = async () => {
    if (sale) await enregistrer();
    setOccupe("remplir");
    try {
      const d = await api<{ proposition: Record<string, unknown> }>(`${base}/remplir`, { body: {} });
      setB((x) => {
        if (!x) return x;
        const p = d.proposition, s = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : ""), l = (k: string) => (Array.isArray(p[k]) ? (p[k] as string[]).join("\n") : "");
        const garder = (k: keyof Brouillon, v: string) => ((x[k] as string)?.trim() ? (x[k] as string) : v);
        return { ...x, secteur: garder("secteur", s("secteur")), offre: garder("offre", s("offre")), cible: garder("cible", s("cible")), zone: garder("zone", s("zone")),
          promesse: garder("promesse", s("promesse")), chiffre: garder("chiffre", s("chiffre")), unite: garder("unite", s("unite")), garantie: garder("garantie", s("garantie")),
          prix: garder("prix", s("prix")), appel: garder("appel", s("appel")), ton: garder("ton", s("ton")), style: garder("style", s("style")), limites: garder("limites", s("limites")),
          douleurs: garder("douleurs", l("douleurs")), objections: garder("objections", l("objections")), objets: garder("objets", l("objets")), langue: p.langue === "en" ? "en" : x.langue };
      });
      setSale(true);
      toast.success("Proposition prête : relis-la, corrige, puis enregistre.");
    } catch (e) { toast.error((e as Error).message); } finally { setOccupe(null); }
  };
  const supprimer = async () => {
    if (!m || !window.confirm(`Supprimer ${m.nom}, sa fiche et tous ses fichiers ? Les créations déjà faites restent dans la galerie.`)) return;
    try { await api(base, { method: "DELETE" }); relireVolet(); aller("?vue=marque"); } catch (e) { toast.error((e as Error).message); }
  };
  const envoyer = async (quoi: "logo" | "produit", f: File, role = "") => {
    setOccupe(quoi);
    try {
      const r = await fetch(`/api/admin/os${base}/${quoi}${role ? `?role=${encodeURIComponent(role)}` : ""}`, { method: "POST", body: f });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Envoi refusé.");
      prendre(d.marque, true);
    } catch (e) { toast.error((e as Error).message); } finally { setOccupe(null); }
  };
  const retirer = async (quoi: "documents" | "logo" | "produit", nom = "") => {
    try { const d = await api<{ marque: Marque }>(`${base}/${quoi}?nom=${encodeURIComponent(nom)}`, { method: "DELETE" }); prendre(d.marque, true); } catch (e) { toast.error((e as Error).message); }
  };

  if (!m || !b) return <div className="mq-corps"><p className="us-doux"><LoaderCircle className="animate-spin" aria-hidden="true" /></p></div>;
  const texte = (k: keyof Brouillon, label: string, aide?: string, o: { lignes?: number; max?: number; place?: string } = {}) => (
    <Champ label={label} aide={aide}>
      {o.lignes ? <textarea className="os-textarea" rows={o.lignes} maxLength={o.max} value={String(b[k] ?? "")} placeholder={o.place} onChange={(e) => poser(k, e.target.value as never)} />
        : <input className="os-input" maxLength={o.max} value={String(b[k] ?? "")} placeholder={o.place} onChange={(e) => poser(k, e.target.value as never)} />}
    </Champ>
  );
  return (
    <div className="mq-corps">
      <header className="mq-tete">
        <button type="button" className="mq-retour" onClick={() => aller("?vue=marque")}><ArrowLeft aria-hidden="true" />Marques</button>
        <h1>{b.nom || "Sans nom"}</h1>
        <p>{m.complet ? "Fiche complète : l’usine peut écrire pour cette marque." : `Il manque ${m.manque.join(", ")} pour lancer une création.`}</p>
        <div className="mq-actions">
          <Bouton onClick={() => void remplir()} disabled={!!occupe}>{occupe === "remplir" ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Wand2 aria-hidden="true" />}Remplir avec l’IA</Bouton>
          <Bouton plein onClick={() => void enregistrer()} disabled={!sale || !!occupe}>{occupe === "enregistrer" ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}Enregistrer</Bouton>
          {m.complet && !sale && <Bouton onClick={() => aller(`?${new URLSearchParams({ genre: "client", ref: id })}`)}><Sparkles aria-hidden="true" />Créer des pubs</Bouton>}
        </div>
      </header>

      <Section titre="Documents" aide="Tout ce que les rédacteurs lisent avant d’écrire : la page d’accueil du site, une étude de marché, les avis clients, le guide de marque. En Markdown ou en texte. « Remplir avec l’IA » part d’eux.">
        <Documents base={base} docs={m.documents} prendre={(x) => prendre(x, true)} retirer={(n) => void retirer("documents", n)} />
      </Section>

      <Section titre="Identité">
        <div className="mq-deux">{texte("nom", "Nom", undefined, { max: 60 })}{texte("secteur", "Secteur", "Le métier ou la catégorie.", { max: 80, place: "Cuisines sur mesure" })}</div>
        <div className="mq-deux">{texte("zone", "Zone", "Pays ou ville servis.", { max: 80, place: "Lyon et alentours" })}
          <Champ label="Langue des pubs"><select className="os-select" value={b.langue} onChange={(e) => poser("langue", e.target.value === "en" ? "en" : "fr")}><option value="fr">Français</option><option value="en">Anglais</option></select></Champ></div>
      </Section>

      <Section titre="Offre">
        {texte("offre", "Ce qui est vendu", "Deux ou trois phrases : quoi, pour qui, comment.", { lignes: 3, max: 1200 })}
        {texte("cible", "Cible", "Qui achète, sa situation, ce qu’il veut.", { lignes: 2, max: 600 })}
        {texte("promesse", "Promesse", "Le bénéfice principal en une phrase.", { max: 200 })}
        <div className="mq-deux">{texte("chiffre", "Preuve chiffrée", "Un chiffre vrai, prouvable.", { max: 24, place: "4,9/5" })}{texte("unite", "Ce qu’il mesure", undefined, { max: 80, place: "sur 212 avis Google" })}</div>
        <div className="mq-deux">{texte("prix", "Prix public", "Vide : aucun prix dans les pubs.", { max: 160 })}{texte("appel", "Appel à l’action", undefined, { max: 60, place: "Prendre rendez-vous" })}</div>
        {texte("garantie", "Garantie", "Vide : aucune garantie dans les pubs.", { max: 300 })}
      </Section>

      <Section titre="Ton et style">
        {texte("ton", "Ton", "Vouvoiement ou tutoiement, registre, mots à éviter.", { lignes: 2, max: 600 })}
        {texte("style", "Style visuel", "Couleurs, lumière, matières, typographie, ce qu’on voit dans ses images.", { lignes: 3, max: 900 })}
        <div className="mq-couleurs">
          {([["couleur", "Accent"], ["fond", "Fond de la carte de fin"], ["encre", "Texte de la carte de fin"]] as const).map(([k, n]) => (
            <label key={k} className="mq-couleur"><input type="color" value={b[k]} onChange={(e) => poser(k, e.target.value)} aria-label={n} /><span>{n}</span></label>
          ))}
        </div>
        <div className="mq-images">
          <Image titre="Logo" src={m.logo ? `/api/admin/os${base}/logo?t=${Date.now()}` : null} fond={b.fond} occupe={occupe === "logo"} poser={(f) => void envoyer("logo", f)} retirer={() => void retirer("logo")} aide="PNG transparent de préférence. Posé sur la carte de fin des vidéos." />
          <Visage id={id} pose={m.visage} />
        </div>
      </Section>

      <Section titre="Photos du produit" aide="Le modèle d’image les regarde avant de dessiner : il refait le vrai produit au lieu d’en inventer un. Six au plus.">
        <Produits base={base} m={m} occupe={occupe === "produit"} poser={(f, r) => void envoyer("produit", f, r)} retirer={(n) => void retirer("produit", n)} />
      </Section>

      <Section titre="Ce que vit la cible" aide="Une ligne par idée.">
        <div className="mq-trois">{texte("douleurs", "Douleurs", undefined, { lignes: 5 })}{texte("objections", "Objections", undefined, { lignes: 5 })}{texte("objets", "Objets de son quotidien", "Photographiables.", { lignes: 5 })}</div>
      </Section>

      <Section titre="Règles">
        {texte("limites", "Ce qu’on ne dit jamais", "Allégations interdites, réglementation, sujets exclus.", { lignes: 3, max: 1200 })}
        {texte("mention", "Mention légale", "Ajoutée sous la carte de fin quand une allégation porte un astérisque.", { lignes: 2, max: 400 })}
        <div className="mq-ligne"><Interrupteur actif={b.avis} onChange={(v) => poser("avis", v)} label="Citer les avis clients" /><span>Les avis et témoignages des documents peuvent être cités</span></div>
      </Section>

      <footer className="mq-pied"><Bouton fantome ton="no" onClick={() => void supprimer()}><Trash2 aria-hidden="true" />Supprimer la marque</Bouton></footer>
    </div>
  );
}

function Section({ titre, aide, children }: { titre: string; aide?: string; children: ReactNode }) {
  return <section className="mq-section"><h2>{titre}</h2>{aide && <p className="us-doux">{aide}</p>}<div className="mq-champs">{children}</div></section>;
}

function Documents({ base, docs, prendre, retirer }: { base: string; docs: Fichier[]; prendre: (m: Marque) => void; retirer: (nom: string) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [titre, setTitre] = useState("");
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);
  const poser = async (nom: string, t: string) => {
    const d = await api<{ marque: Marque }>(`${base}/documents`, { body: { nom, texte: t } });
    prendre(d.marque);
  };
  const deposer = async (fs: FileList | null) => {
    if (!fs?.length) return;
    setEnvoi(true);
    try {
      for (const f of Array.from(fs)) {
        if (!/\.(md|txt|markdown|csv|json|html?)$/i.test(f.name)) { toast.error(`${f.name} : seuls les textes se lisent ici (.md, .txt, .csv, .html). Pour un PDF, copie son texte avec « Coller un texte ».`); continue; }
        let t = await f.text();
        if (/\.html?$/i.test(f.name)) t = new DOMParser().parseFromString(t, "text/html").body.innerText;
        await poser(f.name, t);
      }
    } catch (e) { toast.error((e as Error).message); } finally { setEnvoi(false); if (fichier.current) fichier.current.value = ""; }
  };
  return (
    <>
      <ul className="mq-docs">
        {docs.map((d) => <li key={d.nom}><FileText aria-hidden="true" /><span>{d.titre}</span><small>{Math.max(1, Math.round(d.taille / 1000))} k</small><button type="button" aria-label={`Retirer ${d.titre}`} onClick={() => retirer(d.nom)}><Trash2 aria-hidden="true" /></button></li>)}
        {!docs.length && <li className="us-doux">Aucun document.</li>}
      </ul>
      <div className="mq-actions">
        <input ref={fichier} type="file" multiple accept=".md,.txt,.markdown,.csv,.json,.html,.htm" hidden onChange={(e) => void deposer(e.target.files)} />
        <Bouton onClick={() => fichier.current?.click()} disabled={envoi}>{envoi ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}Ajouter des fichiers</Bouton>
        <Bouton onClick={() => setOuvert((x) => !x)} aria-expanded={ouvert}><Plus aria-hidden="true" />Coller un texte</Bouton>
      </div>
      {ouvert && (
        <form className="mq-coller" onSubmit={async (e) => { e.preventDefault(); setEnvoi(true); try { await poser(titre || "Document", texte); setTitre(""); setTexte(""); setOuvert(false); } catch (x) { toast.error((x as Error).message); } finally { setEnvoi(false); } }}>
          <input className="os-input" value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Titre (par exemple « Page d’accueil du site »)" maxLength={80} />
          <textarea className="os-textarea" rows={8} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Colle ici le texte : une page du site, une étude, des avis…" />
          <div className="mq-actions"><Bouton plein type="submit" disabled={!texte.trim() || envoi}>Ajouter</Bouton></div>
        </form>
      )}
    </>
  );
}

function Image({ titre, src, fond, aide, occupe, poser, retirer }: { titre: string; src: string | null; fond: string; aide: string; occupe: boolean; poser: (f: File) => void; retirer: () => void }) {
  const r = useRef<HTMLInputElement>(null);
  return (
    <div className="mq-image">
      <button type="button" className="mq-vue" style={{ background: fond }} onClick={() => r.current?.click()} aria-label={`${src ? "Changer" : "Ajouter"} : ${titre}`}>
        {occupe ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : src ? <img src={src} alt="" /> : <ImagePlus aria-hidden="true" />}
      </button>
      <input ref={r} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) poser(f); e.target.value = ""; }} />
      <div><b>{titre}</b><small className="us-doux">{aide}</small>{src && <button type="button" className="mq-lien" onClick={retirer}>Retirer</button>}</div>
    </div>
  );
}

/** Le visage du fondateur, pour le template « La tête du fondateur » : une vraie photo, jamais un visage inventé. */
function Visage({ id, pose }: { id: string; pose: boolean }) {
  const [la, setLa] = useState(pose);
  const [t, setT] = useState(0);
  const [occupe, setOccupe] = useState(false);
  const r = useRef<HTMLInputElement>(null);
  const q = new URLSearchParams({ genre: "client", ref: id });
  const poser = async (f: File) => {
    setOccupe(true);
    try { const x = await fetch(`/api/admin/os/usine/visage?${q}`, { method: "POST", body: f }); const d = await x.json().catch(() => ({})); if (!x.ok) throw new Error(d.error || "Photo refusée."); setLa(true); setT(Date.now()); }
    catch (e) { toast.error((e as Error).message); } finally { setOccupe(false); }
  };
  return (
    <div className="mq-image">
      <button type="button" className="mq-vue is-rond" onClick={() => r.current?.click()} aria-label="Photo du fondateur">
        {occupe ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : la ? <img src={`/api/admin/os/usine/visage?${q}&t=${t}`} alt="" /> : <UserRound aria-hidden="true" />}
      </button>
      <input ref={r} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void poser(f); e.target.value = ""; }} />
      <div><b>Visage du fondateur</b><small className="us-doux">Facultatif. Sert au template « La tête du fondateur », avec son accord.</small></div>
    </div>
  );
}

function Produits({ base, m, occupe, poser, retirer }: { base: string; m: Marque; occupe: boolean; poser: (f: File, role: string) => void; retirer: (nom: string) => void }) {
  const r = useRef<HTMLInputElement>(null);
  const [role, setRole] = useState("");
  return (
    <>
      <div className="mq-produits">
        {m.produits.map((p) => (
          <figure key={p.nom} className="mq-produit">
            <img src={`/api/admin/os${base}/produit?nom=${encodeURIComponent(p.nom)}`} alt={p.role || "Photo du produit"} />
            <figcaption>{p.role || "Produit"}</figcaption>
            <button type="button" aria-label="Retirer cette photo" onClick={() => retirer(p.nom)}><Trash2 aria-hidden="true" /></button>
          </figure>
        ))}
      </div>
      {m.produits.length < 6 && (
        <div className="mq-nouvelle">
          <input className="os-input" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Ce que montre la photo (facultatif) : « le flacon de 50 ml, vue de face »" maxLength={200} />
          <input ref={r} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { poser(f, role); setRole(""); } e.target.value = ""; }} />
          <Bouton onClick={() => r.current?.click()} disabled={occupe} className={cx(occupe && "is-occupe")}>{occupe ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}Ajouter une photo</Bouton>
        </div>
      )}
    </>
  );
}
