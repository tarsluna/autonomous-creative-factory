import sharp from "sharp";
import { planche } from "./ecoute";
import { prendre } from "./fichiers";
import { modifier } from "./magasin";
import { ent, num, obj, penser, skill, tab, txt } from "./penser";
import { dureeScene, visibles, type Drama, type Rendu } from "./types";

/**
 * Les deux regards du montage. Le monteur lit les plans tournés, mot par mot, et choisit où couper et quelle musique poser. Le directeur
 * regarde le film fini comme un inconnu dans son fil, le note, et nomme ce qui l'arrête. Ni l'un ni l'autre ne dépense un crédit.
 */
const petite = async (o: Buffer, l: number) => sharp(o).resize({ width: l, withoutEnlargement: true }).jpeg({ quality: 76 }).toBuffer();
async function vuesPlans(id: string, d: Drama): Promise<{ nom: string; octets: Buffer }[]> {
  const s = visibles(d).slice(0, 40), l = s.length > 12 ? 420 : 620;
  return Promise.all(s.map(async (x) => ({ nom: `${x.id}.jpg`, octets: await petite(await planche(await prendre(id, x.plan.fichier!), x.plan.duree ?? x.duree, s.length > 12 ? 3 : 6, 260), l) })));
}
const COUPES = obj({
  scenes: tab(obj({ id: txt("identifiant"), debut: num("entrée dans le plan, en secondes, à la dixième"), fin: num("sortie, en secondes, à la dixième"), raison: txt("six mots") })),
  musique: obj({ style: txt("la musique sous les voix, en anglais, 25 mots au plus : instruments, tempo, évolution ; instrumental, aucun artiste cité"), volume: num("1 = normal, de 0.5 à 1.4") }),
  mot: txt("ce que tu as fait, en français, 18 mots au plus ; dis « scène 2 », jamais « s2 »"),
});
export async function caler(id: string, d: Drama): Promise<void> {
  const s = visibles(d), plans = s.map((x) => ({ id: x.id, role: x.role, duree: x.plan.duree, action: x.action, coupe_actuelle: x.coupe, taillee_a_la_main: Boolean(x.coupeMain), mots: (x.mots ?? []).map((m) => `${m.m}@${m.t.toFixed(1)}-${m.fin.toFixed(1)}`).join(" ") || "(muet)" }));
  const r = await penser<{ scenes: { id: string; debut: number; fin: number }[]; musique: { style: string; volume: number }; mot: string }>({
    systeme: await skill("drama/monteur"), effort: "low", schema: COUPES, images: await vuesPlans(id, d), ms: 6 * 60_000,
    message: `# LE FILM\n${d.titre} : ${d.logline}\nForme : ${d.reglages.recit ? "récit en voix off (ne raccourcis jamais une scène sous la fin de son dernier mot)" : "scènes dialoguées"}, ${d.reglages.rendu === "3d" ? "3D" : "ultra-réaliste"}.\n\n# LES PLANS, dans l'ordre (une planche de vues par plan, même nom)\n${JSON.stringify(plans, null, 1)}\n\nNe change pas l'ordre. Une réplique n'est jamais entamée ni coupée : entrée au moins 0,15 s avant son premier mot, sortie au moins 0,35 s après son dernier. Garde les réactions qui racontent quelque chose. Les instants viennent d'une transcription (±0,3 s) : dans le doute, laisse plus large.` });
  await modifier(id, (x) => {
    for (const c of r.scenes) {
      const y = x.scenes.find((q) => q.id === c.id), D = y?.plan.duree; if (!y || !D || y.coupeMain) continue;
      const a = y.mots?.[0]?.t ?? D, b = y.mots?.at(-1)?.fin ?? 0;
      const debut = Math.max(0, Math.min(c.debut, Math.max(0, a - 0.15))), fin = Math.min(D, Math.max(c.fin, b + 0.35));
      if (fin - debut >= 1) y.coupe = { debut: Number(debut.toFixed(2)), fin: fin > D - 0.06 ? null : Number(fin.toFixed(2)) };
    }
    if (!x.musique.fichier) x.musique.style = r.musique.style;
    x.musique.volume = Math.max(0.5, Math.min(1.4, r.musique.volume || 1));
    if (r.mot) x.fil.push({ de: "agent", texte: r.mot, le: new Date().toISOString() });
  });
}

const AVIS = obj({
  note: ent("sur 100, comparé aux drama ads qui dépensent le plus", 0, 100), verdict: txt("en français, deux phrases franches : est-ce qu'on s'arrête, est-ce qu'on y croit, est-ce qu'on clique"),
  points: tab(obj({ scene: txt("identifiant de la scène, ou « film »"), probleme: txt("ce qui cloche, visible ou audible, en français, 20 mots au plus"), correction: txt("ce qu'il faut demander pour le corriger, en français, une phrase directement applicable") }), "le plus grave d'abord ; vide si rien ne gêne", 0, 6),
});
export async function regarder(id: string, d: Drama, film: Buffer, duree: number, controles: Rendu["controles"], faits = ""): Promise<Rendu["avis"]> {
  let t = 0; const minutage = visibles(d).map((s) => { const a = t; t += dureeScene(s); return `${s.id} ${a.toFixed(1)}-${t.toFixed(1)} s : ${s.repliques.map((r) => `${r.perso} « ${r.texte} »`).join(" ") || s.action}`; }).join("\n");
  const n = Math.min(48, Math.max(12, Math.round(duree / 2)));
  return penser<NonNullable<Rendu["avis"]>>({
    systeme: `${await skill("copy-direct")}\n\n---\n\nTu es le directeur de création. Tu regardes une drama ad finie comme quelqu'un qui tombe dessus dans son fil, puis comme celui qui va payer sa diffusion. Les repères des gagnantes : conflit dans la première phrase, une coupe toutes les 2 à 3 s, des gens qu'on croit réels, un produit qui change l'histoire, des sous-titres lisibles, une seule action demandée. Tu ne juges que ce qui se voit sur les vues et se lit dans le minutage ; tu ne supposes pas un défaut. Qui parle et le calage des lèvres sont déjà vérifiés au son : une vue fixe tombe souvent entre deux mots, n'en tire rien. Une paupière à mi-course ou un geste en cours n'est pas un défaut non plus. Tu ne demandes pas de refaire ce qui marche : un plan retourné coûte des crédits. Une faute de conformité passe avant tout.`,
    message: `# LES CHOIX DE LA PERSONNE (on ne les discute pas)\nRendu : ${d.reglages.rendu === "3d" ? "3D de film d'animation, voulu" : "ultra-réaliste"}. Forme : ${d.reglages.recit ? "récit en voix off à la première personne, voulu" : "scènes dialoguées"}. La mention « ${d.reglages.langue === "en" ? "Dramatization" : "Scène jouée"} » est posée en petit en bas des premières secondes, et la carte de fin porte la mention légale quand la marque l'exige : ne les redemande pas.\n\nfilm.jpg : ${n} vues du film, à intervalle régulier, de gauche à droite puis de haut en bas (une toutes les ${(duree / n).toFixed(1)} s).\n\n# LE MINUTAGE\n${minutage}\nCarte de fin : ${d.carte.titre} / ${d.carte.ligne} / ${d.carte.bouton}\n\n${faits ? `# LES SEULS FAITS PERMIS (une correction n'en ajoute jamais un autre)\n${faits.slice(0, 9000)}\n\n` : ""}# LES MESURES\n${controles.map((c) => `${c.ok ? "ok" : "à voir"} : ${c.regle}${c.detail ? ` (${c.detail})` : ""}`).join("\n")}`,
    schema: AVIS, images: [{ nom: "film.jpg", octets: await planche(film, duree, n, 300) }], effort: "medium", ms: 5 * 60_000 }).catch(() => null);
}
