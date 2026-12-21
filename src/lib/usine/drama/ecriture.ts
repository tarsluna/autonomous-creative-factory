import type { Contexte } from "../contexte";
import { modifier } from "./magasin";
import { choix, ent, obj, oui, penser, skill, tab, txt, type Schema } from "./penser";
import { NARRATEUR, ROLES, visuelVide, type Accroche, type Drama, type Perso, type Lieu, type Replique, type RoleScene, type Scene } from "./types";

/**
 * L'histoire. Trois agents se suivent : le scénariste écrit, le relecteur note et demande des corrections (une réécriture si la note est
 * basse), le réalisateur traduit chaque scène en consignes d'image et de plan. Les répliques restent la propriété du scénario : le
 * réalisateur ne pose que leur repère ({{R1}}, {{R2}}…), remplacé par le texte exact au moment de tourner.
 */
const REPLIQUE = obj({ personnage: txt("identifiant du personnage qui parle"), texte: txt("ce qu'on entend, mot pour mot, dans la langue du film"), jeu: txt("comment c'est dit, en anglais, 3 à 10 mots") });
const SCENE = obj({
  id: txt("s1, s2, s3…"), role: choix("sa fonction dans l'histoire", Object.keys(ROLES)), titre: txt("2 à 5 mots, en français"), duree: ent("secondes", 4, 15), lieu: txt("identifiant du lieu"),
  personnages: tab({ type: "string" }, "identifiants présents à l'image"), action: txt("ce qu'on VOIT, en français, 1 à 3 phrases, au présent"), repliques: tab(REPLIQUE, "dans l'ordre ; vide si la scène est muette", 0, 5),
  ecran: txt("texte posé à l'écran au montage, ou vide ; 6 mots au plus ; jamais une mention légale ni « Dramatization » (le montage les pose)"), produit: oui("le produit est visible"),
});
const SCENARIO: Schema = obj({
  titre: txt("le titre de travail, en français"), logline: txt("l'histoire en une phrase, en français"), ressort: txt("pourquoi on reste jusqu'au bout, en français"),
  personnages: tab(obj({ id: txt("prénom en minuscules, sans accent"), nom: txt("prénom"), age: txt("âge"), role: txt("qui il est dans l'histoire, en français"), apparence: txt("visage, cheveux, peau, corpulence, signes particuliers, ordinaires et précis, en anglais"), tenue: txt("une seule tenue pour tout le film, en anglais"), voix: txt("timbre, débit, accent, en anglais") }), "", 1, 6),
  lieux: tab(obj({ id: txt("un mot en minuscules, sans accent"), nom: txt("en français"), description: txt("le lieu, sa lumière, son désordre, en anglais") }), "", 1, 6),
  scenes: tab(SCENE, "", 2, 40),
  accroches: tab(obj({ titre: txt("3 à 6 mots, en français"), action: txt("ce qu'on voit, en français"), repliques: tab(REPLIQUE, "", 0, 3), ecran: txt("texte à l'écran ou vide ; 6 mots au plus ; jamais une mention légale ni « Dramatization » (le montage les pose)") }), "trois autres façons d'ouvrir le film, jouables avec le même casting et le même premier lieu", 3, 3),
  carte: obj({ titre: txt("la carte de fin, 6 mots au plus, dans la langue du film"), ligne: txt("l'offre exacte, 14 mots au plus, dans la langue du film ; la raison de cliquer d'abord. Les conditions vont dans le texte de l'annonce, et « scène jouée » est déjà à l'image"), bouton: txt("2 à 4 mots") }),
  annonce: obj({ texte: txt("le texte principal de l'annonce"), titre: txt("40 signes au plus"), description: txt("30 signes au plus") }),
});
const AVIS: Schema = obj({ note: ent("sur 100", 0, 100), forces: tab({ type: "string" }, "", 0, 4), corrections: tab({ type: "string" }, "précises, scène par scène, la plus grave d'abord", 0, 12) });
const MISE_EN_SCENE: Schema = obj({
  personnages: tab(obj({ id: txt("identifiant"), visage: txt("la consigne complète de l'image A, le visage, en anglais"), tenue: txt("la consigne complète de l'image B, la tenue en pied d'après l'image A, en anglais") })),
  lieux: tab(obj({ id: txt("identifiant"), consigne: txt("la consigne complète du décor vide, en anglais") })),
  scenes: tab(obj({ id: txt("identifiant"), image: txt("la consigne de l'image clé, en anglais"), plan: txt("la consigne du plan filmé, en anglais, avec les repères {{R1}}, {{R2}}… à la place exacte des répliques") })),
});

type SceneEcrite = { id: string; role: RoleScene; titre: string; duree: number; lieu: string; personnages: string[]; action: string; repliques: { personnage: string; texte: string; jeu: string }[]; ecran: string; produit: boolean };
type ScenarioEcrit = {
  titre: string; logline: string; ressort: string; personnages: (Omit<Perso, "visuel" | "pied">)[]; lieux: (Omit<Lieu, "visuel">)[]; scenes: SceneEcrite[];
  accroches: { titre: string; action: string; repliques: SceneEcrite["repliques"]; ecran: string }[]; carte: Drama["carte"]; annonce: Drama["annonce"];
};
const mots = (rs: { texte: string }[]) => rs.reduce((n, r) => n + r.texte.split(/\s+/).filter(Boolean).length, 0);
/** Assez de temps pour jouer la scène (règle du scénariste) : 2,5 mots par seconde, un souffle par changement de voix, une réaction. */
export const dureeUtile = (s: { duree: number; repliques: { texte: string; personnage?: string; perso?: string }[] }) => {
  const changes = s.repliques.filter((r, i) => i > 0 && (r.personnage ?? r.perso) !== (s.repliques[i - 1]!.personnage ?? s.repliques[i - 1]!.perso)).length;
  const parole = s.repliques.length ? mots(s.repliques) / 2.7 + 0.5 + 0.35 * changes + 0.5 : 0;
  return Math.max(4, Math.min(15, Math.max(Math.round(s.duree), Math.ceil(parole))));
};
const versRepliques = (rs: SceneEcrite["repliques"]): Replique[] => rs.filter((r) => r.texte.trim()).map((r) => ({ perso: r.personnage, texte: r.texte.trim(), jeu: r.jeu }));
const versScene = (s: SceneEcrite, avant?: Scene): Scene => ({
  id: s.id, role: s.role in ROLES ? s.role : "conflit", titre: s.titre, duree: dureeUtile(s), lieu: s.lieu, persos: s.personnages, action: s.action, repliques: versRepliques(s.repliques), ecran: s.ecran, produit: s.produit,
  image: avant?.image ?? visuelVide(), plan: avant?.plan ?? visuelVide(), voix: avant?.voix ?? visuelVide(), hd: avant?.hd ?? visuelVide(), coupe: avant?.coupe ?? { debut: 0, fin: null }, mots: avant?.mots ?? null, cachee: avant?.cachee ?? false, volume: avant?.volume ?? 1,
});

/** Le scénario sans ses fichiers, tel que les agents le lisent. */
export const alleger = (d: Drama) => ({
  titre: d.titre, logline: d.logline, ressort: d.ressort,
  personnages: d.persos.map(({ visuel: _v, pied: _p, ...p }) => p), lieux: d.lieux.map(({ visuel: _v, ...l }) => l),
  scenes: d.scenes.map((s) => ({ id: s.id, role: s.role, titre: s.titre, duree: s.duree, lieu: s.lieu, personnages: s.persos, action: s.action, repliques: s.repliques.map((r) => ({ personnage: r.perso, texte: r.texte, jeu: r.jeu })), ecran: s.ecran, produit: s.produit })),
  carte: d.carte, annonce: d.annonce,
});

const marque = (ctx: Contexte) => `# LA MARQUE (la seule vérité sur le produit, l'offre et ce qu'on a le droit de dire)\n${ctx.texte.slice(0, 26_000)}`;
export type Modele = { id: string; nom: string; etape: string; [cle: string]: unknown };

const dire = (id: string, phase: Drama["phase"], mot: string) => modifier(id, (d) => { d.phase = phase; d.etapeDite = mot; });

export async function ecrireScenario(id: string, ctx: Contexte, modele: Modele | null, analyse: unknown): Promise<void> {
  const d0 = await modifier(id, (d) => { d.phase = "ecriture"; d.etapeDite = "J’écris l’histoire"; d.erreur = null; return structuredClone(d); });
  const r = d0.reglages, langue = r.langue === "en" ? "anglais américain parlé" : "français parlé";
  const commande = [
    marque(ctx),
    `# LA BIG IDEA\n${d0.idee || "(aucune : trouve la plus forte pour cette marque et cette étape)"}`,
    `# LA COMMANDE\nDurée totale visée : ${r.duree} s, carte de fin comprise (2 s). Somme des scènes entre ${Math.round(r.duree * 0.88)} et ${Math.round(r.duree * 1.06)} s.\nLangue des répliques, de la carte et de l'annonce : ${langue}. Le reste suit la langue indiquée par chaque champ.\nÉtape : ${r.etape.toUpperCase()}. Format : ${r.format}.\nRendu : ${r.rendu === "3d" ? "3D de long métrage d'animation (personnages expressifs, décors détaillés)" : "ultra-réaliste, comme filmé au téléphone ou dans une vraie série"}.\n${r.recit ? `Forme : RÉCIT raconté à la première personne par une voix off du début à la fin (180 à 200 mots par minute). Toutes les répliques ont pour personnage « ${NARRATEUR} » ; personne ne parle à l'image. Une phrase de voix off = une image. Décris la voix du narrateur dans « voix » du personnage principal.` : "Forme : scènes DIALOGUÉES."}`,
    modele ? `# LE MODÈLE NARRATIF À SUIVRE (sa structure, pas ses mots)\n${JSON.stringify(modele, null, 1).slice(0, 9000)}` : "",
    analyse ? `# LA PUB GAGNANTE À REFAIRE POUR CETTE MARQUE\nMême ressort, même découpage, même rythme, même place du produit. Nouveaux visages, nouveau lieu si besoin, nos mots, nos allégations permises.\n${JSON.stringify(analyse, null, 1).slice(0, 16_000)}` : "",
  ].filter(Boolean).join("\n\n");
  const systeme = await skill("drama/scenariste", "drama/dialogues", "copy-direct");
  let s = await penser<ScenarioEcrit>({ systeme, message: commande, schema: SCENARIO, effort: "medium" });
  await poser(id, s);
  await dire(id, "relecture", "Je relis comme un script doctor");
  const relire = async (x: ScenarioEcrit) => penser<{ note: number; forces: string[]; corrections: string[] }>({ systeme: await skill("drama/critique", "drama/dialogues"), message: `${commande}\n\n# LE SCÉNARIO À RELIRE\n${JSON.stringify(x, null, 1)}`, schema: AVIS, effort: "low" });
  // La durée se compte, elle ne se juge pas : le modèle déborde volontiers, et chaque seconde se paie au tournage.
  const trop = (x: ScenarioEcrit) => { const t = x.scenes.reduce((n, y) => n + y.duree, 0); return t > r.duree * 1.12 ? `DURÉE : les scènes font ${t} s pour ${r.duree} s visées. Supprime ou fusionne les scènes qui n'avancent pas l'histoire et resserre les autres, jusqu'à ${Math.round(r.duree * 0.97)} s au plus.` : null; };
  let avis = await relire(s).catch(() => null);
  const long = trop(s); if (long) avis = { note: Math.min(avis?.note ?? 80, 80), forces: avis?.forces ?? [], corrections: [long, ...(avis?.corrections ?? [])] };
  if (avis && avis.note < 85 && avis.corrections.length) {
    await dire(id, "relecture", `Noté ${avis.note} sur 100, je réécris les passages faibles`);
    const mieux = await penser<ScenarioEcrit>({ systeme, message: `${commande}\n\n# TA VERSION PRÉCÉDENTE\n${JSON.stringify(s, null, 1)}\n\n# LES CORRECTIONS DU RELECTEUR (note ${avis.note}/100)\n${avis.corrections.map((c) => `- ${c}`).join("\n")}\n\nRends le scénario entier, corrigé. Garde ce qui marchait.`, schema: SCENARIO, effort: "medium" }).catch(() => null);
    if (mieux) {
      const second = await relire(mieux).catch(() => null);
      if (!second || second.note >= avis.note || (long && !trop(mieux))) { s = mieux; avis = second ?? avis; await poser(id, s); }
    }
  }
  await modifier(id, (d) => { d.note = avis?.note ?? null; d.critique = avis?.corrections ?? []; });
  await mettreEnScene(id, ctx);
}

/** Pose un scénario neuf dans le document : les fichiers déjà faits sont gardés quand la scène n'a pas bougé. */
function poser(id: string, s: ScenarioEcrit) {
  return modifier(id, (d) => {
    const persos = new Set(s.personnages.map((p) => p.id)), lieux = new Set(s.lieux.map((l) => l.id));
    d.titre = s.titre; d.logline = s.logline; d.ressort = s.ressort; d.carte = s.carte; d.annonce = s.annonce;
    d.persos = s.personnages.map((p) => ({ ...p, visuel: visuelVide(), pied: visuelVide() })); d.lieux = s.lieux.map((l) => ({ ...l, visuel: visuelVide() }));
    d.scenes = s.scenes.map((x, i) => versScene({ ...x, id: `s${i + 1}`, lieu: lieux.has(x.lieu) ? x.lieu : s.lieux[0]!.id, personnages: x.personnages.filter((p) => persos.has(p)) }));
    // Un récit se raconte, même si le modèle a fait parler quelqu'un.
    if (d.reglages.recit) for (const x of d.scenes) for (const r of x.repliques) r.perso = NARRATEUR;
    d.accroches = s.accroches.map((a, i): Accroche => ({ id: `a${i + 1}`, titre: a.titre, action: a.action, repliques: versRepliques(a.repliques), ecran: a.ecran }));
  });
}

type Consignes = { personnages: { id: string; visage: string; tenue: string }[]; lieux: { id: string; consigne: string }[]; scenes: { id: string; image: string; plan: string }[] };
/** Les consignes de tournage. Sans liste : tout le film, par paquets de huit scènes. Avec : ces scènes seulement. */
export async function mettreEnScene(id: string, ctx: Contexte, seules?: string[]): Promise<void> {
  const { rolesScene } = await import("./references"), { modePlan, moteursPlan } = await import("./plans");
  await moteursPlan();
  const d = await modifier(id, (x) => { x.phase = seules ? x.phase : "mise-en-scene"; if (!seules) x.etapeDite = "Je prépare chaque plan comme un réalisateur"; return structuredClone(x); });
  const systeme = await skill("drama/realisateur"), scenario = JSON.stringify(alleger(d), null, 1);
  const cibles = d.scenes.filter((s) => !seules || seules.includes(s.id)), paquets: Scene[][] = [];
  for (let i = 0; i < cibles.length; i += 8) paquets.push(cibles.slice(i, i + 8));
  const mode = modePlan(d.reglages.plans);
  const refs = (s: Scene) => { const r = rolesScene(d, s, ctx.ref); return `Scène ${s.id}\n${r.map((x, i) => `- Image ${i + 1} = ${x}`).join("\n")}${mode === "references" ? `\n- Pour le plan vidéo seulement : Image ${r.length + 1} = the key frame, opening composition of shot 1` : "\n- Le plan vidéo part de l'image clé seule : n'y cite aucune image, décris les personnes en toutes lettres"}`; };
  const base = `# LE MODE DU PLAN VIDÉO\n${mode === "depart" ? "DEPUIS L'IMAGE CLÉ : suis la section 4." : "RÉFÉRENCES : suis la section 4 bis."}\n\n# LE RENDU\n${d.reglages.rendu === "3d" ? "3D de long métrage d'animation : suis la section « Variante 3D »." : "Ultra-réaliste : suis les modèles de base."}${d.reglages.recit ? " RÉCIT : la voix off est ajoutée au montage. Personne ne parle à l'image, bouches fermées ou gestes seuls ; le son du plan ne contient que des ambiances et des bruitages ; n'écris aucun repère {{R}}. Coupe toutes les 1,5 à 2 s." : " Coupe toutes les 2 à 3 s : 2 à 5 plans par prise."}\n\n# LE PRODUIT\n${ctx.texte.slice(0, 3500)}\n\n# LE SCÉNARIO ENTIER\n${scenario}\n\n# LE FORMAT\n${d.reglages.format}. Langue parlée : ${d.reglages.langue === "en" ? "American English" : "French from France"}.`;
  const demander = (scenes: Scene[], decor: boolean, connu = "") => penser<Consignes>({ systeme, schema: MISE_EN_SCENE, effort: "medium", message: `${base}${connu}\n\n# À ÉCRIRE\n${decor ? `Les ${d.persos.length} personnages, les ${d.lieux.length} lieux, et ` : "Laisse « personnages » et « lieux » vides. Écris "}les scènes ${scenes.map((s) => s.id).join(", ")}. Chaque réplique de la scène a son repère {{R1}}, {{R2}}… dans l'ordre, posé à la place exacte de la réplique, guillemets ou accolades compris : « RILEY (on camera) says, puzzled: {{R1}} ». Ne recopie jamais le texte d'une réplique.\n\n# LES RÉFÉRENCES DE CHAQUE SCÈNE (ordre imposé ; n'en cite aucune autre)\n${scenes.map(refs).join("\n\n")}` });
  const premier = await demander(paquets[0] ?? [], !seules);
  const connu = `\n\n# PERSONNAGES ET LIEUX DÉJÀ FIXÉS\n${JSON.stringify(seules ? { personnages: d.persos.map((p) => ({ id: p.id, visage: p.visuel.consigne, tenue: p.pied.consigne })), lieux: d.lieux.map((l) => ({ id: l.id, consigne: l.visuel.consigne })) } : { personnages: premier.personnages, lieux: premier.lieux })}`;
  const reste = await Promise.all(paquets.slice(1).map((p) => demander(p, false, connu)));
  await modifier(id, (x) => {
    for (const p of premier.personnages) { const y = x.persos.find((q) => q.id === p.id); if (y && !seules) { y.visuel.consigne = p.visage; y.pied.consigne = p.tenue; } }
    for (const l of premier.lieux) { const y = x.lieux.find((q) => q.id === l.id); if (y && !seules) y.visuel.consigne = l.consigne; }
    for (const s of [premier, ...reste].flatMap((c) => c.scenes)) { const y = x.scenes.find((q) => q.id === s.id); if (y) { y.image.consigne = s.image; y.plan.consigne = s.plan; if (!seules && y.image.statut === "pret" && y.image.consigne) y.image.perime = true; } }
    if (!seules) { x.phase = null; x.etapeDite = ""; }
  });
}

// ───────── Retoucher en parlant ─────────
const RETOUCHE: Schema = obj({
  reponse: txt("ce que tu as changé, en français, 35 mots au plus, sans flatterie ; dis « scène 2 », jamais « s2 »"),
  scenes: tab(SCENE, "les scènes modifiées ou ajoutées, ENTIÈRES ; une scène nouvelle prend un identifiant nouveau"),
  supprimees: tab({ type: "string" }, "identifiants des scènes à retirer"),
  ordre: tab({ type: "string" }, "l'ordre complet des identifiants après ta retouche"),
  personnages: tab(obj({ id: txt("identifiant"), nom: txt(""), age: txt(""), role: txt(""), apparence: txt("en anglais"), tenue: txt("en anglais"), voix: txt("en anglais") }), "seulement ceux qui changent ou s'ajoutent"),
  lieux: tab(obj({ id: txt("identifiant"), nom: txt(""), description: txt("en anglais") }), "seulement ceux qui changent ou s'ajoutent"),
  carte: obj({ titre: txt(""), ligne: txt(""), bouton: txt("") }),
  annonce: obj({ texte: txt("recopié tel quel s'il ne change pas"), titre: txt(""), description: txt("") }),
  images: tab({ type: "string" }, "identifiants des scènes, personnages ou lieux dont l'image est à refaire telle quelle, sans changer le scénario (défaut visuel signalé)"),
  correction: txt("pour ces images seulement : la correction à ajouter à la consigne, en anglais, ou vide"),
});
type Retouche = { reponse: string; scenes: SceneEcrite[]; supprimees: string[]; ordre: string[]; personnages: Omit<Perso, "visuel" | "pied">[]; lieux: Omit<Lieu, "visuel">[]; carte: Drama["carte"]; annonce: Drama["annonce"]; images: string[]; correction: string };
export async function retoucher(id: string, ctx: Contexte, demande: string, cible: string | null): Promise<{ scenes: string[]; visuels: string[] }> {
  const d = await modifier(id, (x) => { x.phase = "retouche"; x.etapeDite = "Je retouche"; x.erreur = null; x.fil.push({ de: "moi", texte: demande, le: new Date().toISOString() }); return structuredClone(x); });
  const r = await penser<Retouche>({
    systeme: `${await skill("drama/scenariste", "drama/dialogues", "copy-direct")}\n\n---\n\nTu retouches un scénario existant. Change seulement ce que la demande touche, et ce qui doit suivre pour que l'histoire tienne. Une scène non concernée n'est pas rendue. Recopie la carte et l'annonce telles quelles si elles ne changent pas.`,
    message: `${marque(ctx)}\n\n# LE SCÉNARIO ACTUEL\n${JSON.stringify(alleger(d), null, 1)}\n\n# LA DEMANDE${cible ? ` (à propos de « ${cible} »)` : ""}\n${demande}`, schema: RETOUCHE, effort: "medium" });
  const changees: string[] = [];
  const visuels = await modifier(id, (x) => {
    for (const p of r.personnages) { const y = x.persos.find((q) => q.id === p.id); if (!y) x.persos.push({ ...p, visuel: visuelVide(), pied: visuelVide() }); else { const tete = y.apparence !== p.apparence, tenue = y.tenue !== p.tenue; Object.assign(y, p); if (tete) { y.visuel.perime = true; y.visuel.consigne = ""; } if (tete || tenue) { y.pied.perime = true; y.pied.consigne = ""; } } }
    for (const l of r.lieux) { const y = x.lieux.find((q) => q.id === l.id); if (!y) x.lieux.push({ ...l, visuel: visuelVide() }); else { const bouge = y.description !== l.description; Object.assign(y, l); if (bouge) { y.visuel.perime = true; y.visuel.consigne = ""; } } }
    for (const s of r.scenes) {
      const i = x.scenes.findIndex((q) => q.id === s.id), avant = x.scenes[i], neuve = versScene(s, avant);
      if (avant) { marquerPerime(neuve, avant, x.reglages.recit); x.scenes[i] = neuve; } else x.scenes.push(neuve);
      changees.push(s.id);
    }
    x.scenes = x.scenes.filter((s) => !r.supprimees.includes(s.id));
    const rang = new Map(r.ordre.map((v, i) => [v, i]));
    if (x.scenes.every((s) => rang.has(s.id))) x.scenes.sort((a, b) => rang.get(a.id)! - rang.get(b.id)!);
    x.carte = r.carte; x.annonce = r.annonce; x.rendu.perime = true;
    const refaire = r.images.filter((v) => !changees.includes(v));
    for (const v of [...x.persos, ...x.lieux].filter((q) => refaire.includes(q.id)).map((q) => q.visuel).concat(x.scenes.filter((s) => refaire.includes(s.id)).map((s) => s.image))) if (r.correction) v.consigne = `${v.consigne}\n\nCORRECTION: ${r.correction}`;
    x.fil.push({ de: "agent", texte: r.reponse, le: new Date().toISOString() });
    x.phase = null; x.etapeDite = "";
    return refaire;
  });
  return { scenes: changees, visuels };
}
/** Ce qui a changé décide de ce qui est à refaire : une réplique ne touche pas l'image, un lieu touche tout. */
/** Dans un récit, le texte vit dans la voix off : le changer redit la voix (un crédit), il ne retourne pas le plan. */
export function marquerPerime(apres: Scene, avant: Scene, recit = false) {
  const image = apres.action !== avant.action || apres.lieu !== avant.lieu || apres.produit !== avant.produit || apres.persos.join() !== avant.persos.join();
  const texte = JSON.stringify(apres.repliques) !== JSON.stringify(avant.repliques);
  if (recit && texte && apres.voix?.statut === "pret") apres.voix.perime = true;
  const plan = image || (recit ? false : apres.duree !== avant.duree || texte);
  if (image && apres.image.statut !== "vide") apres.image.perime = true;
  if (plan) { if (apres.plan.statut !== "vide") apres.plan.perime = true; apres.plan.consigne = ""; }
  if (image) apres.image.consigne = "";
}
