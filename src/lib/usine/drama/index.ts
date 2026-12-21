import { promises as fs } from "node:fs";
import path from "node:path";
import { OsErreur } from "@/lib/os/http";
import { listerClients, estGenre, chargerContexte } from "../contexte";
import { lireMarque } from "@local/marques";
import { estEtape } from "../entonnoir";
import { localUser } from "@local/session";
import type { SessionView } from "@/lib/auth/store";
import { dureeUtile, ecrireScenario, marquerPerime, mettreEnScene, retoucher, type Modele } from "./ecriture";
import { prendre, ranger } from "./fichiers";
import { archiver, creer, lire, lister, modifier, type Ligne } from "./magasin";
import { CREDITS_FINITION, coutImage, coutPlan, modePlan, moteursImage, moteursPlan, reglagesSurs } from "./plans";
import { CREDITS_MUSIQUE, creditsVoix } from "../moteurs/vidlab";
import { planche, sonde } from "./ecoute";
import { contexteDe, demander, demanderImages, demanderMontage, demanderPlans, enchainer, reveiller, visuelDe, type Cible } from "./travaux";
import { DUREES, NARRATEUR, REGLAGES_DRAMA, decorDe, dureeFilm, enTravail, suiteDe, visibles, visuelVide, type Devis, type Drama, type DramaLigne, type DramaVue, type Origine, type Reglages, type Scene, type Visuel } from "./types";

/** Le mode Drama, côté serveur : ce que les routes appellent. Chaque geste rend le document à jour. */
export const fichierDrama = (id: string, nom: string) => `/api/admin/os/usine/dramas/${id}/f/${nom}`;

// ───────── Les modèles narratifs ─────────
let modeles: { a: number; liste: Modele[] } | null = null;
export async function modelesDrama(): Promise<Modele[]> {
  const f = path.join(process.cwd(), "content", "usine", "dramas", "modeles.json"), s = await fs.stat(f).catch(() => null);
  if (!s) return [];
  if (modeles?.a !== s.mtimeMs) modeles = { a: s.mtimeMs, liste: JSON.parse(await fs.readFile(f, "utf8")) as Modele[] };
  return modeles.liste;
}

// ───────── Lire ─────────
export function devisDe(d: Drama): Devis {
  const s = visibles(d), image = coutImage(d.reglages), reste = (v: { statut: string; perime: boolean }) => v.statut !== "pret" || v.perime;
  const persos = new Set(s.flatMap((x) => x.persos)), lieux = new Set(s.map((x) => x.lieu));
  // La voix d'un récit : une seule prise pour toutes les scènes qui l'attendent. Avec une clé ElevenLabs, elle se compte sur ce compte.
  const aDire = d.reglages.recit && !process.env.ELEVENLABS_API_KEY ? s.filter((x) => x.repliques.length && x.voix?.statut !== "pret").reduce((n, x) => n + x.repliques.reduce((m, r) => m + r.texte.length + 2, 0), 0) : 0;
  return {
    images: Math.round(image * ([...d.persos.filter((p) => persos.has(p.id)).flatMap((p) => [p.visuel, p.pied]), ...d.lieux.filter((l) => lieux.has(l.id)).map((l) => l.visuel), ...s.map((x) => x.image)].filter(reste).length)),
    plans: s.filter((x) => reste(x.plan)).reduce((n, x) => n + coutPlan(d.reglages, x.duree), 0) + creditsVoix(aDire),
    finition: Math.round((d.reglages.musique && !d.musique.fichier ? CREDITS_MUSIQUE : 0) + (d.reglages.qualite === "final" ? s.filter((x) => x.hd?.statut !== "pret" || x.hd.perime).reduce((n, x) => n + CREDITS_FINITION * (x.plan.duree ?? x.duree), 0) : 0)),
  };
}
const vueDe = async (l: Ligne): Promise<DramaVue> => (await moteursPlan(), { id: l.id, version: l.version, contexte: { genre: l.contexte_genre, ref: l.contexte_ref, nom: l.contexte_nom }, maj: l.maj_le, doc: l.doc, devis: devisDe(l.doc), modele: (await modelesDrama()).find((m) => m.id === l.doc.reglages.modele)?.nom ?? null });
export async function vue(id: string): Promise<DramaVue> {
  const l = await lire(id);
  if (enTravail(l.doc)) reveiller();
  return vueDe(l);
}
const ETAT = { ecrire: "Scénario à écrire", images: "Images à dessiner", plans: "Scènes à tourner", monter: "Film à monter", pret: "Film prêt" } as const;
export async function liste(): Promise<DramaLigne[]> {
  return (await lister()).map((l) => {
    const d = l.doc, v = d.rendu.affiche ?? d.scenes.find((s) => s.image.fichier)?.image.fichier ?? null;
    return { id: l.id, titre: d.titre || d.idee.slice(0, 80) || "Nouveau drama", contexte: { genre: l.contexte_genre, ref: l.contexte_ref, nom: l.contexte_nom }, maj: l.maj_le, vignette: v ? fichierDrama(l.id, v) : null,
      etat: d.phase ? d.etapeDite : ETAT[suiteDe(d)], duree: Math.round(dureeFilm(d)), scenes: visibles(d).length, pret: d.rendu.statut === "pret", enCours: enTravail(d) };
  });
}
export { moteursImage, moteursPlan };

// ───────── Créer ─────────
export function lireReglages(b: Record<string, unknown>, base: Reglages = REGLAGES_DRAMA): Reglages {
  const un = <T extends string>(v: unknown, xs: readonly T[], d: T): T => (xs.includes(v as T) ? (v as T) : d);
  return {
    duree: DUREES.includes(Number(b.duree) as never) ? Number(b.duree) : base.duree, langue: un(b.langue, ["fr", "en"], base.langue), format: un(b.format, ["9:16", "4:5", "1:1", "16:9"], base.format), etape: estEtape(b.etape) ? b.etape : base.etape,
    modele: typeof b.modele === "string" ? b.modele.slice(0, 60) || null : b.modele === null ? null : base.modele, images: typeof b.images === "string" ? b.images.slice(0, 90) : base.images, plans: typeof b.plans === "string" ? b.plans.slice(0, 90) : base.plans, qualite: un(b.qualite, ["brouillon", "final"], base.qualite),
    sousTitres: un(b.sousTitres, ["mots", "sobre", "aucun"], base.sousTitres), musique: typeof b.musique === "boolean" ? b.musique : base.musique, rendu: un(b.rendu, ["reel", "3d"], base.rendu), recit: typeof b.recit === "boolean" ? b.recit : base.recit, mention: typeof b.mention === "boolean" ? b.mention : base.mention, auto: typeof b.auto === "boolean" ? b.auto : base.auto, plafond: Number.isFinite(Number(b.plafond)) ? Math.max(0, Number(b.plafond)) : base.plafond,
  };
}
export const dramaVide = (idee: string, reglages: Reglages, origine: Origine = null): Drama => ({
  idee, titre: "", logline: "", ressort: "", origine, reglages, persos: [], lieux: [], scenes: [], accroches: [], carte: { titre: "", ligne: "", bouton: "" }, annonce: { texte: "", titre: "", description: "" },
  note: null, critique: [], phase: "ecriture", etapeDite: "J’écris l’histoire", erreur: null, musique: { statut: "vide", fichier: null, style: "", tache: null, volume: 1 },
  rendu: { statut: "vide", fichier: null, affiche: null, duree: null, erreur: null, le: null, creation: null, controles: [], perime: false }, fil: [], depense: 0,
});
/** Un travail d'agent en arrière-plan : son échec s'écrit dans le document, jamais dans le vide. */
export function enFond(id: string, faire: () => Promise<void>) {
  void faire().then(() => enchainer(id)).catch(async (e) => {
    console.error("[drama]", id, e);
    await modifier(id, (d) => { d.phase = null; d.etapeDite = ""; d.erreur = (e instanceof Error ? e.message : String(e)).slice(0, 300); }).catch(() => {});
  });
}
export async function creerDrama(session: SessionView, b: Record<string, unknown>, analyse?: { origine: Origine; lire: () => Promise<unknown> }): Promise<DramaVue> {
  const c = (b.contexte ?? {}) as { genre?: unknown; ref?: unknown };
  if (!estGenre(c.genre) || typeof c.ref !== "string") throw new OsErreur(400, "Choisis d’abord une marque.");
  const choisi = (await listerClients(session)).find((x) => x.genre === c.genre && x.ref === c.ref);
  if (!choisi) throw new OsErreur(404, "Cette marque n’existe pas ici.");
  const idee = typeof b.idee === "string" ? b.idee.trim().slice(0, 4000) : "", tous = await modelesDrama(), modele = tous.find((m) => m.id === b.modele) ?? null;
  if (!idee && !modele && !analyse) throw new OsErreur(400, "Écris la big idea en une phrase, ou choisis un modèle.");
  const reglages = await reglagesSurs(lireReglages({ langue: lireMarque(choisi.ref)?.langue ?? "fr", ...(modele ? { etape: modele.etape } : {}), ...b }));
  const contexte = { genre: choisi.genre as Ligne["contexte_genre"], ref: choisi.ref, nom: choisi.nom };
  const id = await creer(contexte, dramaVide(idee, reglages, analyse?.origine ?? null), session.user.id);
  const documents = Array.isArray(b.documents) ? b.documents.flatMap((x) => (typeof (x as { cle?: string })?.cle === "string" ? [(x as { cle: string }).cle] : [])).slice(0, 8) : [];
  enFond(id, async () => {
    let lu: unknown = null;
    if (analyse) { await modifier(id, (d) => { d.phase = "analyse"; d.etapeDite = "Je démonte la pub gagnante, image par image"; }); lu = await analyse.lire(); const D = Number((lu as { duree?: number })?.duree); if (b.duree === undefined && D > 0) await modifier(id, (d) => { d.reglages.duree = [...DUREES].sort((x, y) => Math.abs(x - D) - Math.abs(y - D))[0]!; }); }
    await ecrireScenario(id, await chargerContexte(localUser, contexte, documents), modele, lu);
  });
  return vue(id);
}

// ───────── Agir ─────────
const scene = (d: Drama, id: unknown): Scene => { const s = d.scenes.find((x) => x.id === id); if (!s) throw new OsErreur(404, "Cette scène n’existe plus."); return s; };
const mot = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);
const libre = (d: Drama) => { if (d.phase) throw new OsErreur(409, "L’agent écrit encore. Attends qu’il finisse."); };
/** Les champs d'une scène corrigés à la main. Ce qui change à l'image rend l'image et le plan à refaire ; une coupe, non. */
function corriger(d: Drama, s: Scene, c: Record<string, unknown>) {
  const avant = structuredClone(s);
  if (mot(c.titre, 120) !== undefined) s.titre = mot(c.titre, 120)!;
  if (mot(c.action, 1500) !== undefined) s.action = mot(c.action, 1500)!;
  if (mot(c.ecran, 160) !== undefined) s.ecran = mot(c.ecran, 160)!;
  if (Array.isArray(c.repliques)) s.repliques = c.repliques.flatMap((r) => { const x = r as Record<string, unknown>; return typeof x?.texte === "string" && (x.perso === NARRATEUR || d.persos.some((p) => p.id === x.perso)) ? [{ perso: String(x.perso), texte: x.texte.slice(0, 400), jeu: String(x.jeu ?? "").slice(0, 160) }] : []; }).slice(0, 8);
  if (Number.isFinite(Number(c.duree)) && c.duree !== undefined) s.duree = Math.max(4, Math.min(15, Math.round(Number(c.duree))));
  else if (Array.isArray(c.repliques)) s.duree = Math.max(s.duree, dureeUtile(s));
  if (typeof c.lieu === "string" && d.lieux.some((l) => l.id === c.lieu)) s.lieu = c.lieu;
  if (Array.isArray(c.persos)) s.persos = c.persos.filter((p): p is string => d.persos.some((q) => q.id === p)).slice(0, 5);
  if (typeof c.produit === "boolean") s.produit = c.produit;
  if (typeof c.cachee === "boolean") s.cachee = c.cachee;
  if (Number.isFinite(Number(c.volume)) && c.volume !== undefined) s.volume = Math.max(0, Math.min(2, Number(c.volume)));
  if (c.coupe && typeof c.coupe === "object") {
    const k = c.coupe as { debut?: unknown; fin?: unknown }, D = s.plan.duree ?? s.duree, debut = Math.max(0, Math.min(D - 0.3, Number(k.debut) || 0)), fin = k.fin === null ? null : Math.max(debut + 0.3, Math.min(D, Number(k.fin) || D));
    s.coupe = { debut: Number(debut.toFixed(2)), fin: fin === null ? null : Number(fin.toFixed(2)) }; s.coupeMain = true;
  }
  marquerPerime(s, avant, d.reglages.recit);
  d.rendu.perime = true;
}
export async function agirDrama(id: string, b: Record<string, unknown>): Promise<DramaVue> {
  const a = b.action;
  if (a === "scene") await modifier(id, (d) => { corriger(d, scene(d, b.id), (b.champs ?? {}) as Record<string, unknown>); });
  else if (a === "ordre") await modifier(id, (d) => { const ids = Array.isArray(b.ids) ? b.ids : [], r = new Map(ids.map((x, i) => [x, i])); if (d.scenes.every((s) => r.has(s.id))) { d.scenes.sort((x, y) => r.get(x.id)! - r.get(y.id)!); d.rendu.perime = true; } });
  else if (a === "supprimer") await modifier(id, (d) => { scene(d, b.id); d.scenes = d.scenes.filter((s) => s.id !== b.id); d.rendu.perime = true; });
  else if (a === "perso" || a === "lieu") await modifier(id, (d) => {
    const x = (a === "perso" ? d.persos : d.lieux).find((q) => q.id === b.id); if (!x) throw new OsErreur(404, "Introuvable.");
    const c = (b.champs ?? {}) as Record<string, unknown>, o = x as unknown as Record<string, unknown>;
    for (const k of a === "perso" ? ["nom", "age", "role", "apparence", "tenue", "voix"] : ["nom", "description"]) if (mot(c[k], 1200) !== undefined && c[k] !== o[k]) { o[k] = mot(c[k], 1200); const perimer = (v: Visuel) => { v.consigne = ""; if (v.statut === "pret") v.perime = true; }; if (["apparence", "description", "age"].includes(k)) perimer(x.visuel); if (["apparence", "tenue", "age"].includes(k) && "pied" in x) perimer(x.pied); }
  });
  else if (a === "carte") await modifier(id, (d) => { const c = (b.champs ?? {}) as Record<string, unknown>; for (const k of ["titre", "ligne", "bouton"] as const) if (mot(c[k], 220) !== undefined) d.carte[k] = mot(c[k], 220)!; d.rendu.perime = true; });
  else if (a === "titre") await modifier(id, (d) => { d.titre = mot(b.titre, 120) ?? d.titre; });
  else if (a === "reglages") { const voulu = await reglagesSurs(lireReglages((b.reglages ?? {}) as Record<string, unknown>, (await lire(id)).doc.reglages)); await modifier(id, (d) => { const n = voulu; if (n.sousTitres !== d.reglages.sousTitres || n.musique !== d.reglages.musique || n.mention !== d.reglages.mention || n.qualite !== d.reglages.qualite) d.rendu.perime = true;
    // Un moteur qui lit l'image autrement demande des consignes de plan réécrites.
    if (modePlan(n.plans) !== modePlan(d.reglages.plans)) for (const s of d.scenes) if (s.plan.statut !== "pret") s.plan.consigne = ""; d.reglages = n; }); }
  else if (a === "accroche") await modifier(id, (d) => {
    // L'accroche choisie prend la place de la première scène ; l'ancienne devient une des trois, rien ne se perd.
    libre(d); const i = d.accroches.findIndex((x) => x.id === b.id), s = d.scenes[0]; if (i < 0 || !s) throw new OsErreur(404, "Accroche introuvable.");
    const neuve = d.accroches[i]!, avant = structuredClone(s);
    d.accroches[i] = { id: neuve.id, titre: s.titre, action: s.action, repliques: s.repliques, ecran: s.ecran };
    Object.assign(s, { titre: neuve.titre, action: neuve.action, repliques: neuve.repliques, ecran: neuve.ecran, persos: [...new Set([...neuve.repliques.map((r) => r.perso), ...(neuve.repliques.length ? [] : s.persos)])] });
    s.duree = dureeUtile({ duree: 4, repliques: s.repliques }); marquerPerime(s, avant); s.image.perime = s.image.statut !== "vide"; s.image.consigne = ""; d.rendu.perime = true;
  });
  else if (a === "revenir") await modifier(id, (d) => {
    const v = visuelDe(d, b.cible as Cible), i = Number(b.rang), x = v?.avant[i]; if (!v || !x || !v.fichier) throw new OsErreur(404, "Version introuvable.");
    v.avant.splice(i, 1); v.avant.unshift({ fichier: v.fichier, consigne: v.consigne, duree: v.duree }); Object.assign(v, { fichier: x.fichier, consigne: x.consigne, duree: x.duree, perime: false, avis: null }); d.rendu.perime = true;
    const s = String(b.cible).startsWith("plan:") ? d.scenes.find((q) => `plan:${q.id}` === b.cible) : null; if (s) { s.coupe = { debut: 0, fin: null }; s.mots = null; }
  });
  else if (a === "images") await modifier(id, (d) => { libre(d); demanderImages(d); d.erreur = null; });
  else if (a === "plans") await modifier(id, (d) => { libre(d); demanderPlans(d); d.erreur = null; });
  else if (a === "monter") await modifier(id, (d) => { if (suiteDe(d) === "images" || suiteDe(d) === "plans") throw new OsErreur(409, "Il manque encore des scènes tournées."); demanderMontage(d); });
  else if (a === "refaire") await modifier(id, (d) => {
    const v = visuelDe(d, b.cible as Cible); if (!v) throw new OsErreur(404, "Introuvable.");
    const note = mot(b.note, 600)?.trim(); if (note) v.consigne = `${v.consigne}\n\nCORRECTION (prevails over anything above): ${note}`;
    demander(v, true);
  });
  else if (a === "garder") await modifier(id, (d) => { const v = visuelDe(d, b.cible as Cible); if (v) v.avis = null; const c = d.rendu.controles.find((x) => x.regle.startsWith("Aucun plan signalé")), n = visibles(d).filter((x) => x.plan.avis && !x.plan.avis.garder).length; if (c) { c.ok = !n; c.detail = n ? `${n} plan(s) à revoir` : undefined; } });
  else if (a === "auto") { await modifier(id, (d) => { const n = devisDe(d); d.reglages.auto = b.oui !== false; d.reglages.plafond = d.depense + Math.max(Number(b.plafond) || 0, n.images + n.plans + n.finition); }); await enchainer(id); }
  else if (a === "arreter") await modifier(id, (d) => { d.reglages.auto = false; for (const v of [...decorDe(d), ...d.scenes.flatMap((s) => [s.image, s.plan])]) if (v.statut === "file" && !v.tache) v.statut = v.fichier ? "pret" : "vide"; });
  else if (a === "dire" || a === "corriger") {
    const doc0 = (await lire(id)).doc, lues = a !== "corriger" ? [] : b.de === "film" ? (doc0.rendu.avis?.points ?? []).map((p) => `[${p.scene}] ${p.correction}`) : doc0.critique;
    const demande = a === "corriger" ? lues.length ? `Applique les corrections du relecteur, sans toucher au reste :\n${lues.map((c) => `- ${c}`).join("\n")}` : "" : mot(b.texte, 3000)?.trim(); if (!demande) throw new OsErreur(400, "Dis ce que tu veux changer.");
    const l = await lire(id); libre(l.doc);
    enFond(id, async () => {
      const ctx = await contexteDe(l), r = await retoucher(id, ctx, demande, typeof b.cible === "string" ? b.cible : null);
      if (a === "corriger") await modifier(id, (d) => { if (b.de === "film") { if (d.rendu.avis) d.rendu.avis.points = []; } else { d.critique = []; d.note = null; } });
      await modifier(id, (d) => {
        // Ce qui était déjà dessiné suit la retouche tout seul quand c'est gratuit ; un plan payant attend un clic.
        if (d.reglages.images === "codex") { for (const p of d.persos) { if (p.visuel.perime || (r.visuels.includes(p.id) && p.visuel.statut === "pret")) { demander(p.visuel, true); if (p.pied.fichier) demander(p.pied, true); } else if (p.pied.perime) demander(p.pied, true); } for (const l of d.lieux) if (l.visuel.perime || (r.visuels.includes(l.id) && l.visuel.statut === "pret")) demander(l.visuel, true); for (const s of d.scenes) if ((s.image.perime && s.image.statut === "pret") || (r.visuels.includes(s.id) && s.image.statut === "pret")) demander(s.image, true); }
        else for (const v of [...d.persos, ...d.lieux].filter((p) => r.visuels.includes(p.id)).map((p) => p.visuel).concat(d.scenes.filter((s) => r.visuels.includes(s.id)).map((s) => s.image))) v.perime = true;
      });
      reveiller();
    });
    await modifier(id, (d) => { d.phase = "retouche"; d.etapeDite = "Je retouche"; });
  }
  else if (a === "reecrire") { const l = await lire(id); libre(l.doc); const m = (await modelesDrama()).find((x) => x.id === l.doc.reglages.modele) ?? null; await modifier(id, (d) => { if (mot(b.idee, 4000)) d.idee = mot(b.idee, 4000)!; d.phase = "ecriture"; d.etapeDite = "J’écris l’histoire"; }); enFond(id, async () => ecrireScenario(id, await contexteDe(l), m, null)); }
  else if (a === "mettre-en-scene") { const l = await lire(id); libre(l.doc); enFond(id, async () => mettreEnScene(id, await contexteDe(l))); }
  else if (a === "archiver") { await archiver(id, b.oui !== false); if (b.oui !== false) return { id, version: 0 } as DramaVue; }
  else throw new OsErreur(400, "Geste inconnu.");
  reveiller();
  return vue(id);
}

/** Un fichier posé par la personne : sa propre image pour un personnage, un lieu ou une scène, ou son propre plan (une vidéo). */
export async function deposerDrama(id: string, cible: Cible | "nouveau", octets: Buffer, mime: string): Promise<DramaVue> {
  const video = /^video\//.test(mime);
  if (!video && !/^image\/(jpeg|png|webp)$/.test(mime)) throw new OsErreur(415, "Une image JPEG, PNG ou WebP, ou une vidéo MP4.");
  if (video) {
    const m = await sonde(octets); if (!m.duree || !m.largeur) throw new OsErreur(415, "Vidéo illisible.");
    const nom = await ranger(id, "import", "mp4", octets), vueNom = await ranger(id, "import", "jpg", await planche(octets, m.duree, 1, 720));
    await modifier(id, (d) => {
      const pret = (fichier: string, duree: number | null) => ({ ...visuelVide(), statut: "pret" as const, fichier, duree, consigne: "Fichier importé" });
      let s = cible === "nouveau" ? null : d.scenes.find((x) => cible === `plan:${x.id}` || cible === `image:${x.id}`) ?? null;
      if (!s) { const n = Math.max(0, ...d.scenes.map((x) => Number(x.id.slice(1)) || 0)) + 1; s = { id: `s${n}`, role: "escalade", titre: "Plan importé", duree: Math.min(15, Math.max(4, Math.round(m.duree))), lieu: d.lieux[0]?.id ?? "", persos: [], action: "Plan importé", repliques: [], ecran: "", produit: false, image: visuelVide(), plan: visuelVide(), voix: visuelVide(), hd: visuelVide(), coupe: { debut: 0, fin: null }, mots: null, cachee: false, volume: 1 }; d.scenes.push(s); }
      s.plan = pret(nom, Number(m.duree.toFixed(2))); s.image = s.image.statut === "pret" ? s.image : pret(vueNom, null); s.coupe = { debut: 0, fin: null }; s.mots = null; d.rendu.perime = true;
    });
  } else {
    const nom = await ranger(id, "import", mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg", octets);
    await modifier(id, (d) => { const v = cible === "nouveau" ? null : visuelDe(d, cible); if (!v) throw new OsErreur(404, "Introuvable."); if (v.fichier) v.avant.unshift({ fichier: v.fichier, consigne: v.consigne, duree: null }); Object.assign(v, { fichier: nom, statut: "pret", perime: false, erreur: null, avis: null, tache: null }); const s = cible.startsWith("image:") ? d.scenes.find((x) => `image:${x.id}` === cible) : null; if (s && s.plan.statut === "pret") s.plan.perime = true; d.rendu.perime = true; });
  }
  return vue(id);
}
export { prendre };
