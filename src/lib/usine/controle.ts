import { montantsPublics as montants } from "../montants-publics";
import { masquePublicitaire } from "@/lib/ads-prompt-context";
import { cite, nettoyer } from "./blocs";
import type { Faits } from "./contexte";
import type { Template } from "./templates";
import { VISAGE_QUI_PARLE } from "./templates-video";
import type { Concept, Controle, Format, Message, Paire, Textes } from "./types";
import { controlesImage } from "./controle-image";
import { controlesVideo } from "./controle-video";

/**
 * Les règles des skills qu'une machine peut vérifier, rejouées sur chaque création avant de dépenser une image. Chaque contrôle dit
 * de quel skill il vient. `bloquant` : le rédacteur reprend sa copie une fois ; si le défaut reste, la file arrête cette création avant le rendu.
 */
export function textesPlats(t: Textes): string[] {
  return Object.values(t).flatMap((v): string[] => (typeof v === "string" ? [v] : (v as (string | Message | Paire)[]).flatMap((x) => (typeof x === "string" ? [x] : "titre" in x ? [x.titre, x.texte] : [x.texte])))).filter((x) => x.trim());
}
const mots = (xs: string[]) => xs.join(" ").split(/\s+/).filter((m) => /[\p{L}\d]/u.test(m)).length;
const bas = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const MARQUES = /\b(facebook|instagram|whatsapp|messenger|meta|google|apple|iphone|imessage|chatgpt|openai|tiktok|linkedin|youtube|canva|snapchat|snap|reddit|pinterest|trustpilot|uber|airbnb|leboncoin|seloger|doctolib)\b/i;
const JARGON = /\b(leads?|booster|boostez|scaler|360|leader|n°\s?1|numero 1|revolutionn\w+|incroyable|unique en son genre)\b/i;
const OFFRE_INTERDITE = /\b(gratuit\w*|offerte?s?|0\s?€|sans engagement|satisfait)\b/i;
const EMOJI = /\p{Extended_Pictographic}/u;
/** Les chiffres d'un texte, hors heures (« 23:12 », « 9 h 30 ») et dates d'exemple, qui ne sont pas des promesses. */
const HORAIRES = /\b(?:[01]?\d|2[0-3])(?:\s*h(?:\s*[0-5]\d)?|:[0-5]\d)\b/gi;
const NOMBRES = /\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)?/g;
const nombres = (s: string) => (s.match(NOMBRES) ?? []).map(x => x.replace(/\s/g, "").replace(",", "."));
const aplat = (s: string) => bas(s).replace(/[^a-z0-9]+/g, " ").trim();

/** Seules les fourchettes de chiffre d’affaires du questionnaire échappent au contrôle du prix. */
function sansTranches(textes: Textes): Textes {
  if (!Array.isArray(textes.quiz)) return textes;
  return { ...textes, quiz: (textes.quiz as Paire[]).map(q => {
    if (!/chiffre d.affaires|annual revenue/i.test(q.titre)) return q;
    return { ...q, texte: q.texte.split("|").filter(x => !/^\s*(?:moins de|plus de|de|entre|[<>])?\s*\d[\d .,€$£]*(?:(?:à|et|-)\s*\d[\d .,€$£]*)?\s*$/i.test(x)).join("|") };
  }) };
}

/**
 * AVANT LA RÉSERVATION : pour une marque qui vend sur rendez-vous, un texte lu avant la prise de rendez-vous peut ne donner ni prix, ni
 * garantie, ni objectif chiffré, ni condition de budget. Règle gardée pour qui veut l'activer sur ses templates ; aucune marque ne l'impose ici.
 */
export const REGLE_AVANT_RDV = "Avant la réservation : ni prix, ni garantie, ni objectif chiffré, ni condition de budget";
const PRIX = /\d[\d\s\u00a0\u202f.,]*\s?(?:€|eur(?:os?)?\b|k€|m€)|€|\b(?:HT|TTC)\b|\btarifs?\s+(?:de|à partir)|\bà partir de\s+\d/i;
const GARANTIE = /\b(?:garanti\w*|rembours\w*|satisfait\w*\s+ou)\b/i;
const UNITES = "demandes?|projets?|rendez-vous|rdv|prospects?|clients?|contacts?|devis|chantiers?|ventes?|signatures?|patients?|dossiers?|mandats?|commandes?|appels?|visites?|réservations?|inscriptions?";
const OBJECTIF = new RegExp(`\\b\\d+\\s*(?:à\\s*\\d+\\s*)?(?:nouve(?:aux|lles)\\s+)?(?:${UNITES})\\b|\\b\\d+\\s?%|\\bx\\s?\\d|\\b(?:doubl|tripl|quadrupl)\\w+|\\b(?:en|sous|dès)\\s+\\d+\\s+(?:jours?|semaines?|mois)\\b`, "i");
const BUDGET = /\bbudget\s+(?:publicitaire|pub\b|m[ée]dia|minimum|minimal|mensuel|de\s+publicit[ée])|\b(?:publicit[ée]|pub)\s+(?:minimum|minimale)|\binvesti\w*\s+(?:au moins|au minimum|un minimum)|\bminimum\s+(?:de\s+)?\d/i;
export function avantReservation(brut: Textes): string | null {
  const textes = sansTranches(brut);
  const hors = (cles: string[]) => textesPlats(Object.fromEntries(Object.entries(textes).filter(([k]) => !cles.includes(k)))).join(" \n ");
  const partout = hors([]), promesses = hors(["preuves"]);
  const trouve = partout.match(PRIX) ?? partout.match(GARANTIE) ?? partout.match(BUDGET) ?? promesses.match(OBJECTIF);
  return trouve ? trouve[0].trim() : null;
}

/** Le contrôle qui arrête une création au lieu de la signaler : un faux avis ne sort pas de l'usine. */
export const REGLE_SOURCE = "L’avis est recopié mot pour mot d’un document";
export function controler(t: Template, c: Concept, faits: Faits, source: string, format: Format): Controle[] {
  const tous = textesPlats(c.textes), annonce = Object.values(c.annonce).filter(Boolean);
  const plat = [...tous, ...annonce].join(" \n ");
  const prompt = t.prompt(c, format);
  const sortie: Controle[] = [];
  const dire = (regle: string, skill: string, ok: boolean, detail?: string, bloquant = true) => { sortie.push({ regle, skill, ok, ...(detail && !ok ? { detail } : {}), ...(bloquant ? { bloquant } : {}) }); };

  if (t.media === "image") sortie.push(...controlesImage(t, c, faits, source, { format, prompt }));
  else sortie.push(...controlesVideo(t, c, faits));

  const manquants = t.champs.filter((x) => !x.facultatif).filter((x) => { const v = c.textes[x.cle]; return Array.isArray(v) ? v.length < (x.min ?? 1) : !v; });
  dire("Tous les textes du template sont écrits", t.id, !manquants.length, manquants.map((x) => x.nom).join(", "));
  const longs = t.champs.flatMap((x) => { const v = c.textes[x.cle]; return x.signes && v ? textesPlats({ v }).filter((s) => s.length > x.signes! * 1.2) : []; });
  dire("Chaque ligne tient dans sa longueur", t.id, !longs.length, longs.slice(0, 2).join(" / "));
  const n = mots(tous);
  dire(`${t.mots} mots au plus à l’image`, "creatives-statiques", t.media === "video" || n <= t.mots * 1.15, `${n} mots`);
  if (t.media === "image") {
    const absents = tous.filter((x) => !prompt.includes(cite(x)));
    dire("Chaque texte est cité mot pour mot dans la consigne", "direction-artistique-gpt-image", !absents.length, absents[0]);
    dire("Le bloc des règles de texte est entier", "direction-artistique-gpt-image", prompt.includes("Do not add any other word, number, slogan, logo, brand name") && prompt.includes("at least 7% away from each edge"));
  }
  dire("Ni emoji, ni point d’exclamation, ni hashtag", "controle-qualite", !EMOJI.test(plat) && !/[!#]/.test(plat), plat.match(/[!#]/)?.[0]);
  dire("Aucune marque tierce hors offre", "controle-qualite", !MARQUES.test(plat), plat.match(MARQUES)?.[0]);
  dire("Aucun jargon d’agence", "controle-qualite", !JARGON.test(plat), plat.match(JARGON)?.[0]);
  // « Offert », « gratuit » : seulement si la fiche ou les documents de la marque le disent.
  const interdit = plat.match(OFFRE_INTERDITE)?.[0];
  dire("Rien de « gratuit » que l’offre ne dit pas", "controle-qualite", !interdit || bas(source).includes(bas(interdit)), interdit);
  if (t.media === "landing") {
    // Une preuve se recopie : la citation (ou la ligne entière) doit se retrouver dans les faits ou les documents.
    const lu = ` ${aplat(`${source} ${JSON.stringify(faits)}`)} `;
    const fausse = textesPlats({ v: c.textes.preuves ?? [] }).map(aplat).find(x => !x || !lu.includes(` ${x} `));
    dire("Chaque preuve est recopiée des faits ou des documents", "landing-page", fausse === undefined, fausse?.slice(0, 80));
    const fort = typeof c.textes.titre_fort === "string" ? c.textes.titre_fort : "", titre = typeof c.textes.titre === "string" ? c.textes.titre : "";
    dire("Les mots forts sont dans le titre, à l’identique", "landing-page", !fort || titre.toLowerCase().includes(fort.toLowerCase()), fort, false);
    const quiz = Array.isArray(c.textes.quiz) ? (c.textes.quiz as Paire[]) : null;
    if (quiz) { const mal = quiz.find((q) => { const n = String(q?.texte ?? "").split("|").map((x) => x.trim()).filter(Boolean).length; return n < 2 || n > 5; }); dire("Chaque question a de 2 à 5 réponses séparées par « | »", t.id, !mal, mal?.titre); }
  }
  // Sur une landing page, une preuve est la parole d'un client, recopiée : son « je » n'est pas celui de la marque.
  const dit = t.media === "landing" ? textesPlats(Object.fromEntries(Object.entries(c.textes).filter(([k]) => k !== "preuves"))).join(" \n ") : plat;
  dire("Jamais « je » dans une créa", "copy-direct", t.voix === "personne" || t.je === true || t.id === "conversation" || t.id === "reponse-ia" || t.id === "demande" || t.id === "motion-conversation" || !/(^|[\s«"])(je|j[’'])\b/i.test(dit), dit.match(/(^|\s)(je|j[’'])\s?\S*/i)?.[0]);
  // Chaque chiffre d'une promesse vient des faits : c'est l'interdit le plus important du skill.
  const promesses = [...Object.entries(sansTranches(c.textes)).flatMap(([k, v]) => textesPlats({ v }).map(x => {
    if (k === "date") return x.replace(/\b\d{1,2}\s+(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\b/gi, "");
    // L'heure d'une scène (« 23 h 40 », « 6:40 a.m. ») n'est pas une promesse, ni dans l’ouverture ou la fin d’un article.
    return ["heure", "notifs", "entrees", "messages", "haut", "manque", "barre", "reponse", "recit", "fin"].includes(k) ? x.replace(HORAIRES, "") : x;
  })), ...annonce];
  // Une couleur hexadécimale, un exemple ou un commentaire de relecture ne justifient jamais un chiffre.
  const { accent: _couleur, reglementation: _interdits, douleurs: _douleurs, objections: _objections, avatar: _avatar, ...donnees } = faits;
  const connus = new Set(nombres(`${source} ${JSON.stringify(donnees)}`));
  const inventes = promesses.flatMap(nombres).filter(x => !connus.has(x));
  dire("Aucun chiffre inventé : tous viennent des faits", "controle-qualite", !inventes.length, inventes.slice(0, 4).join(", "));
  const autorises = new Set(montants(`${source} ${JSON.stringify(donnees)}`));
  const inconnu = promesses.flatMap(montants).find(x => !autorises.has(x));
  dire("Prix et pourcentages gardent leur unité d’origine", t.id, !inconnu, inconnu);
  if (faits.prixPublic !== undefined) {
    const montantsPublics = new Set(montants(faits.prixPublic ?? ""));
    const interdits = promesses.flatMap(montants).filter(x => !x.endsWith("%") && !montantsPublics.has(x));
    dire("Seuls les prix autorisés dans le questionnaire sont affichables", t.id, !interdits.length);
    if (faits.prixPublic?.includes("Oui, en « à partir de »")) {
      dire("Le prix conserve la mention à partir de", t.id, promesses.every(x => !montants(x).some(m => !m.endsWith("%")) || /à partir de|starting (?:at|from)/i.test(x)));
    }
  }
  if (faits.accordAvis === false) {
    // Une démonstration de la méthode est recevable en VSL. Une citation ou
    // un récit de client reste interdit, même si le document source le contient.
    const preuves = textesPlats({ v: c.textes.preuves ?? [] });
    const avis = /[«»"“”]|\b(?:avis|t[ée]moign\w*|je|moi|nous avons|j['’]|merci|grâce à|recommande\w*|selon (?:un|une|nos) client|retour client|[ée]toiles?)\b|(?:^|\s)[—–]\s*\p{Lu}/iu;
    dire("Aucun avis sans accord écrit", t.id, !t.source && !preuves.some(x => t.famille !== "vsl" || avis.test(x)));
  }
  const brouillon = /\[(?:à compléter|preuve à fournir|à confirmer|insérer[^\]]*|nom|client|e-mail|téléphone|lien|masqué|ancien chiffre)\]|\{[a-z_]+\}/i;
  const rendu = [plat, c.titre, ...Object.values(c.scenes)].join("\n");
  dire("Aucun champ à remplir ni donnée masquée dans la sortie", t.id, !brouillon.test(rendu) && masquePublicitaire(rendu) === rendu);
  if ((t.id === "promesse" || t.id === "aplat") && faits.chiffre) {
    const unite = textesPlats({ v: c.textes.unite ?? "" }).join(" ");
    dire("Le chiffre garde la quantité, l’unité et la période de l’offre", t.id,
      String(c.textes.chiffre).trim() === faits.chiffre.trim() && aplat(unite) === aplat([faits.unite, faits.periode].filter(Boolean).join(" ")));
  }
  // Un avis de client se recopie ; il ne s'écrit pas.
  if (t.source) {
    const ecrits = t.champs.filter(x => x.source).flatMap(x => textesPlats({ v: c.textes[x.cle] ?? "" })).flatMap(x => x.split(/…|\.{3}/)).map(aplat).filter(Boolean);
    const auteur = aplat(String(c.textes.auteur ?? ""));
    // Les extraits, y compris les coupes, doivent apparaître dans cet ordre dans le même paragraphe.
    const existe = !!auteur && ecrits.length > 0 && source.split(/\n\s*\n|\n(?=### )/).some(bloc => {
      let reste = ` ${aplat(bloc)} `;
      if (auteur && !reste.includes(` ${auteur} `)) return false;
      return ecrits.every(x => {
        const pos = reste.indexOf(` ${x} `);
        if (pos < 0) return false;
        reste = reste.slice(pos + 1 + x.length);
        return true;
      });
    });
    dire(REGLE_SOURCE, "controle-qualite", existe, "citation ou attribution absente du même passage");
  }
  // « Remboursé » ou « garanti » : seulement si les faits le disent.
  const risque = promesses.some(x => /\b(garanti\w*|rembours\w*)\b/i.test(x) && !(t.famille === "vsl" && x.trim().endsWith("?")));
  dire("La garantie n’est dite que si elle existe", "controle-qualite", !risque || Boolean(faits.garantie || faits.garantieComplete || source.split(/\n|[.!?] /).some(x => /rembours|garanti/i.test(x) && !/\b(sans|pas de|aucune?|non|interdit|refus)\b/i.test(x))), "garantie absente des faits");
  // Le b-roll : une recherche Pexels en anglais par phrase dite, sur ce qu'on filme, jamais une personne qui parle.
  const broll = t.recette?.broll;
  if (broll) {
    const qs = broll.requetes(c), n = (t.recette?.dits?.(c) ?? []).filter((x) => x.trim()).length;
    const mal = qs.find((q) => !/^[a-z0-9'’ -]+$/i.test(q) || q.split(/\s+/).length > 8 || q.split(/\s+/).some((m) => VISAGE_QUI_PARLE.test(m.toLowerCase())));
    dire("Une recherche b-roll en anglais par phrase dite, sans personne qui parle", t.skills[0] ?? t.id, qs.length >= Math.max(1, n) && !mal, mal ?? `${qs.length} recherche(s) pour ${n} phrase(s)`);
  }
  if (t.garde) sortie.push(...t.garde(c));
  if (annonce.length && t.media !== "landing" && t.famille !== "vsl") {
    const ouverture = c.annonce.texte.split(/(?<=[.?!…])\s+|\n/)[0]!;
    dire("L’ouverture de l’annonce tient en 125 signes", "annonce-meta", ouverture.length <= 125, `${ouverture.length} signes`, false);
    dire("Titre d’annonce : 40 signes, description : 30", "creatives-statiques", c.annonce.titre.length <= 40 && c.annonce.description.length <= 30, `${c.annonce.titre.length} et ${c.annonce.description.length}`, false);
  }
  return sortie;
}
export const defauts = (c: Controle[]) => c.filter((x) => !x.ok && x.bloquant);
/** Les règles de lot : diversité des familles (skill creatives-statiques). */
export function controlerLot(ts: Template[]): Controle {
  const n = ts.length, f = new Set(ts.map((t) => t.famille)).size;
  const possible = new Set(ts.map((t) => t.id)).size;
  const attendu = Math.min(possible, n <= 4 ? n : n <= 8 ? 4 : 6);
  return { regle: "Les familles de concepts sont variées", skill: "creatives-statiques", ok: f >= attendu, detail: `${f} familles sur ${n} créatives` };
}
export { nettoyer };
