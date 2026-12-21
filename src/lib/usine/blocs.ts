import type { Concept } from "./types";

/**
 * Les blocs fixes des consignes d'image, repris mot pour mot des skills (« direction-artistique-gpt-image », « creatives » de
 * campagnes-niches-meta, et la direction « éditorial » validée). On ne les réécrit pas : un essai (tests/usine.test.ts)
 * compare RULES et FOOT au texte du skill embarqué dans content/usine/skills.
 */
export const INK = "#1C1A17";
export const IVOIRE = "#F7F4EE";
export const ED = "Luxury editorial print advertisement in the restraint of a high-end fashion or hospitality house campaign: generous negative space, one focal point, perfect alignment, nothing superfluous.";
export const PHOTO = "Photorealistic editorial photograph, bright natural daylight, soft and airy, high-key, refined colour grading with gentle warm tones, medium-format camera look, realistic adults with natural skin and natural poses, no forced smile, no brand, no logo, no readable text anywhere in the scene except the text specified below.";
export const SERIF = "an elegant high-contrast didone serif (the spirit of Canela or Didot), regular weight";
export const SANS = "a thin geometric sans-serif, uppercase, very wide letter spacing";
export const GRASSE = "a clean modern grotesque sans-serif, bold, tight line spacing";
export const BANS = "STYLE BANS: no highlighter, no pill-shaped badge, no button, no card, no drop shadow, no sticker, no arrow, no icon, no gradient, no heavy bold font.";
export const FOOT = "Leave the bottom 10% of the canvas completely empty: plain background, no text, no line, no shape.";
export const BORD = "Edge-to-edge composition filling the whole frame. No white margins, no header or footer bar, no border.";
const RATIO = { "4:5": "portrait 4:5", "9:16": "vertical 9:16", "1:1": "square 1:1", "16:9": "landscape 16:9" } as const;
// Commun aux statiques. Les consignes propres à chaque composition et les blocs des skills restent entiers.
export const COMPOSITION_STATIQUE = [
  "Keep the prescribed number, order, hierarchy, alignment and relative size of every panel, subject and text block. Preserve empty space and the specified line breaks. Fit the layout inside all safe margins.",
  "Scene descriptions supply visual details only. Render each quoted passage once in its assigned position, including required disclosures. Never print instructions, production labels, field names, placeholders or reference text.",
  "Never invent visual or written evidence such as review stars, endorsements, certifications, awards or performance claims.",
].join(" ");
/** Le bloc RULES du skill direction-artistique-gpt-image (ratio et marché remplis). */
export const regles = (format: keyof typeof RATIO, langue: "fr" | "en" = "fr", ton: "editorial" | "natif" = "editorial") =>
  COMPOSITION_STATIQUE + " " +
  `TEXT RULES: render the ${langue === "fr" ? "French" : "English"} text EXACTLY as written between the double quotation marks: same words, same accents (é, è, ê, à, â, ç, î, ô, ù), same apostrophes and punctuation, each sentence complete, sharp and fully legible, never cropped. Do not render the quotation marks themselves. Do not add any other word, number, slogan, logo, brand name, watermark, emoji, exclamation mark, hashtag, sticker or fake button. Do not render colour codes or font names as text. Keep every piece of text at least 7% away from each edge of the canvas. FORMAT: static advertisement for the Meta feed, ${RATIO[format]}, ${ton === "natif" ? "believable and ordinary, like something a real person photographed, never glossy" : "bright, clean, premium, high-impact"}, ${langue === "fr" ? "French" : "international"} market.${format === "9:16" ? " Keep the top 14% and the bottom 20% free of any text (platform interface)." : ""}`;

/** Les apostrophes droites deviennent typographiques ; un guillemet ne passe jamais. */
const propre = (s: string) => s.replace(/["“”«»]/g, "’").replace(/(\p{L})'(?=\p{L})/gu, "$1’").replace(/\s+/g, " ").trim();
/** Un texte cité dans la consigne, sans jamais laisser passer un guillemet qui couperait la citation. */
export const cite = (s: unknown) => `"${propre(String(s ?? ""))}"`;
/** Plusieurs lignes, coupées où elles doivent l'être. */
export const lignes = (v: unknown) => (Array.isArray(v) ? v : [v]).map((x) => cite(x)).join(" / ");
export const nettoyer = propre;

// Les templates natifs (templates-natifs.ts) : un objet vrai, une photo de téléphone, une écriture à la main.
export const SUJET = "Photorealistic documentary photograph of a real place and real objects, natural daylight, true colours, ordinary and believable, slightly imperfect, not staged, no brand, no logo, no readable text except the text specified below.";
export const TEL = "Ordinary photograph taken in a hurry with a smartphone by a normal person: slightly tilted framing, available light, a little noise, true colours, nothing styled, no filter, no brand, no logo, no readable text in the scene.";
export const MAIN = "in genuine human handwriting (uneven baseline, natural pressure, letters that differ from one another, never a computer font), perfectly legible with every accent";
const enAnglais = (s: string) => s.replaceAll("render the French text", "render the English text").replaceAll("French interface", "English interface").replaceAll("French market", "international market")
  .replaceAll('"Exemple"', '"Example"').replaceAll('"EXEMPLE DE DEMANDE"', '"SAMPLE ENQUIRY"');
/** Dans un statique, traduire les instructions et les mentions fixes, jamais le contenu des champs cités. */
export function enLangue(prompt: string, langue: "fr" | "en") {
  if (langue === "fr") return prompt;
  // Hors des guillemets : la langue parlée et le décor. « natural French » → « natural American English », « a French street » → « an American street ».
  const voix = (s: string) => s.replace(/\b([Aa]) French (?=[a-z])/g, (_, a: string) => `${a}n American `).replace(/\bFrench (lyrics|voice|voices|accent|speech|dialogue)/g, "American English $1")
    .replace(/\bordinary French (?=[a-z])/g, "ordinary American ").replace(/\bFrench (?=(?:city|street|town|square|pop|kitchen|house|suburb|shop|market|region|dictionary|woman|man|craftsman|craftswoman|owner|family))/g, "American ").replace(/\bFrench\b/g, "American English").replace(/\bFrance\b/g, "the United States");
  if (!prompt.includes(COMPOSITION_STATIQUE)) return enAnglais(prompt).replace(/"[^"]*"|[^"]+/g, (s) => (s.startsWith('"') ? s : voix(s)));
  return prompt.replace(/"[^"]*"|[^"]+/g, (s) => {
    if (s.startsWith('"') && s !== '"Exemple"' && s !== '"EXEMPLE DE DEMANDE"') return s;
    return enAnglais(s);
  });
}

// Les aides d'un template : ses textes cités, ses lignes, ses scènes.
export const T = (c: Concept, k: string) => cite(c.textes[k] ?? "");
export const L = (c: Concept, k: string) => lignes(c.textes[k] ?? "");
export const S = (c: Concept, k: string) => (c.scenes[k] ?? "").replace(/"/g, "").trim();
export const nb = (c: Concept, k: string) => (Array.isArray(c.textes[k]) ? (c.textes[k] as unknown[]).length : 1);
