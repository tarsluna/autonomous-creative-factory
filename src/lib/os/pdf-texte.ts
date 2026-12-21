import { constants, inflateSync } from "node:zlib";

/**
 * Lecteur de texte d'un PDF, sans dépendance (Node pur). Il sert à donner à un agent le contenu d'une pièce jointe : on veut le
 * texte dans l'ordre de lecture, pas la mise en page. Tout est borné : longueur du texte, nombre de pages, temps de lecture,
 * octets gonflés (une bombe de compression s'arrête à la limite), profondeur des structures. Il ne lève jamais.
 *
 * Ce qu'il lit : objets indirects et flux d'objets, flux Flate (prédicteurs PNG), ASCIIHex et ASCII85, arbre des pages,
 * polices avec ToUnicode, polices simples par leur encodage (WinAnsi, MacRoman, Standard, Differences), formulaires (XObject).
 * Ce qu'il ne lit pas : un PDF protégé, un scan sans couche de texte, une police composite sans ToUnicode, les filtres LZW,
 * l'écriture de droite à gauche ou verticale. Le texte sort dans l'ordre où le fichier le dessine (pas de tri par position).
 *
 * Règle de la source : aucun caractère invisible écrit en clair (séparateur de ligne, espace insécable, zone privée), seulement
 * des échappements. Un U+2028 en clair dans une expression régulière casse la compilation du serveur (essai dans les tests).
 */
export type LecturePdf = { texte: string; pages: number; etat: "lu" | "partiel" | "illisible"; raison?: "protege" | "sans-texte" | "abime" | "limite" };
export type LimitesPdf = { caracteres?: number; pages?: number; ms?: number; octetsGonfles?: number };

const DEFAUT = { caracteres: 40_000, pages: 80, ms: 1_200, octetsGonfles: 48 * 1024 * 1024 };
/** Un seul flux ne gonfle jamais au-delà. */
const PAR_FLUX = 12 * 1024 * 1024;
/** Au-delà, le fichier n'est même pas parcouru. */
const TAILLE_MAX = 80 * 1024 * 1024;
const PROFONDEUR_VALEUR = 32;
const PROFONDEUR_FORMULAIRE = 4;
const MAX_ELEMENTS = 400_000;
const MAX_CODES = 70_000;
/** Le lecteur décode au plus quatre octets par code de police. */
const codePolice = (n: number) => Number.isSafeInteger(n) && n >= 0 && n <= 0xffff_ffff;
/** Une chaîne littérale plus longue que ça n'en est pas une (parenthèse jamais refermée dans des octets quelconques). */
const MAX_CHAINE = 4 * 1024 * 1024;

// ───────── Valeurs d'un PDF ─────────
class Nom { constructor(readonly v: string) {} }
class Ref { constructor(readonly num: number) {} }
/** Une chaîne : ses octets bruts, un caractère par octet. */
class Chaine { constructor(readonly v: string) {} }
/** Un mot nu : opérateur d'un flux de contenu, ou mot clé inconnu. */
class Op { constructor(readonly v: string) {} }
type Dict = Map<string, Val>;
type Val = number | boolean | null | Nom | Ref | Chaine | Op | Val[] | Dict;
class Abime extends Error {}

const BLANC = new Uint8Array(256);
const FIN = new Uint8Array(256);
for (const c of [0, 9, 10, 12, 13, 32]) { BLANC[c] = 1; FIN[c] = 1; }
for (const c of "()<>[]{}/%") FIN[c.charCodeAt(0)] = 1;
const HEXV = new Int8Array(256).fill(-1);
for (let i = 0; i < 16; i++) { HEXV["0123456789abcdef".charCodeAt(i)] = i; HEXV["0123456789ABCDEF".charCodeAt(i)] = i; }

type Curseur = { i: number };

/** Saute les blancs et les commentaires. */
function sauter(s: string, i: number): number {
  for (;;) {
    const c = s.charCodeAt(i);
    if (BLANC[c] === 1) { i++; continue; }
    if (c === 37) { while (i < s.length) { const d = s.charCodeAt(i); if (d === 10 || d === 13) break; i++; } continue; }
    return i;
  }
}

function litterale(s: string, p: Curseur, i: number): Chaine {
  let niveau = 1, o = "", debut = i + 1;
  const bout = Math.min(s.length, i + MAX_CHAINE);
  for (let j = i + 1; j < bout; j++) {
    const c = s.charCodeAt(j);
    if (c === 92) {
      o += s.slice(debut, j);
      const d = s.charCodeAt(++j);
      if (d >= 48 && d <= 55) {
        let v = d - 48;
        for (let k = 0; k < 2; k++) { const e = s.charCodeAt(j + 1); if (e >= 48 && e <= 55) { v = v * 8 + e - 48; j++; } else break; }
        o += String.fromCharCode(v & 255);
      } else if (d === 110) o += "\n";
      else if (d === 114) o += "\r";
      else if (d === 116) o += "\t";
      else if (d === 98) o += "\b";
      else if (d === 102) o += "\f";
      else if (d === 13) { if (s.charCodeAt(j + 1) === 10) j++; }
      else if (d !== 10 && d >= 0) o += s[j];
      debut = j + 1;
    } else if (c === 40) niveau++;
    else if (c === 41 && --niveau === 0) { p.i = j + 1; return new Chaine(o + s.slice(debut, j)); }
  }
  throw new Abime();
}

/** Lit une valeur (ou un mot nu) à partir du curseur. `refs` : reconnaître « 12 0 R » (jamais dans un flux de contenu). */
function lire(s: string, p: Curseur, prof: number, refs: boolean): Val {
  if (prof > PROFONDEUR_VALEUR) throw new Abime();
  const i = sauter(s, p.i);
  const c = s.charCodeAt(i);
  if (!(c >= 0)) throw new Abime();
  if (c === 47) {
    let j = i + 1;
    while (j < s.length && FIN[s.charCodeAt(j)] !== 1) j++;
    p.i = j;
    const brut = s.slice(i + 1, j);
    return new Nom(brut.includes("#") ? brut.replace(/#([0-9A-Fa-f]{2})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16))) : brut);
  }
  if (c === 40) return litterale(s, p, i);
  if (c === 60 && s.charCodeAt(i + 1) === 60) {
    const d: Dict = new Map();
    p.i = i + 2;
    for (let n = 0; ; n++) {
      if (n > MAX_ELEMENTS) throw new Abime();
      const k = sauter(s, p.i);
      const e = s.charCodeAt(k);
      if (!(e >= 0)) throw new Abime();
      if (e === 62 && s.charCodeAt(k + 1) === 62) { p.i = k + 2; return d; }
      p.i = k;
      const cle = lire(s, p, prof + 1, refs);
      if (p.i <= k) p.i = k + 1;
      if (!(cle instanceof Nom)) continue;
      const apres = sauter(s, p.i);
      if (s.charCodeAt(apres) === 62 && s.charCodeAt(apres + 1) === 62) { d.set(cle.v, null); continue; }
      p.i = apres;
      d.set(cle.v, lire(s, p, prof + 1, refs));
    }
  }
  if (c === 60) {
    const k = s.indexOf(">", i + 1);
    if (k < 0) throw new Abime();
    p.i = k + 1;
    let o = "", demi = -1;
    for (let x = i + 1; x < k; x++) {
      const v = HEXV[s.charCodeAt(x)];
      if (!(v >= 0)) continue;
      if (demi < 0) demi = v; else { o += String.fromCharCode(demi * 16 + v); demi = -1; }
    }
    return new Chaine(demi >= 0 ? o + String.fromCharCode(demi * 16) : o);
  }
  if (c === 91) {
    const t: Val[] = [];
    p.i = i + 1;
    for (;;) {
      if (t.length > MAX_ELEMENTS) throw new Abime();
      const k = sauter(s, p.i);
      const e = s.charCodeAt(k);
      if (!(e >= 0)) throw new Abime();
      if (e === 93) { p.i = k + 1; return t; }
      p.i = k;
      t.push(lire(s, p, prof + 1, refs));
      if (p.i <= k) p.i = k + 1;
    }
  }
  if ((c >= 48 && c <= 57) || c === 43 || c === 45 || c === 46) {
    let j = i + 1, entier = c >= 48 && c <= 57;
    while (j < s.length) {
      const d = s.charCodeAt(j);
      if (d >= 48 && d <= 57) j++;
      else if (d === 46 || d === 45) { entier = false; j++; }
      else break;
    }
    const n = parseFloat(s.slice(i, j));
    p.i = j;
    if (refs && entier && Number.isSafeInteger(n)) {
      let k = j;
      while (BLANC[s.charCodeAt(k)] === 1) k++;
      let g = k;
      while (g - k < 6) { const d = s.charCodeAt(g); if (d >= 48 && d <= 57) g++; else break; }
      if (k > j && g > k) {
        let r = g;
        while (BLANC[s.charCodeAt(r)] === 1) r++;
        const suite = s.charCodeAt(r + 1);
        if (r > g && s.charCodeAt(r) === 82 && (!(suite >= 0) || FIN[suite] === 1)) { p.i = r + 1; return new Ref(n); }
      }
    }
    return Number.isFinite(n) ? n : null;
  }
  // Un délimiteur égaré : on l'avale pour avancer.
  if (FIN[c] === 1) { p.i = i + 1; return new Op(s[i]); }
  let j = i + 1;
  while (j < s.length && FIN[s.charCodeAt(j)] !== 1) j++;
  p.i = j;
  const mot = s.slice(i, j);
  return mot === "true" ? true : mot === "false" ? false : mot === "null" ? null : new Op(mot);
}

// ───────── Encodages des polices simples ─────────
type Table = (string | undefined)[];
const ASCII: Table = Array.from({ length: 256 }, (_v, i) => (i >= 32 && i < 127 ? String.fromCharCode(i) : undefined));
const CP1252 = "€\u0000‚ƒ„…†‡ˆ‰Š‹Œ\u0000Ž\u0000\u0000‘’“”•–—˜™š›œ\u0000žŸ";
const WIN: Table = ASCII.map((v, i) => (i >= 0xa0 ? String.fromCharCode(i) : i >= 0x80 ? (CP1252[i - 0x80] === "\u0000" ? undefined : CP1252[i - 0x80]) : v));
const MAC_HAUT = "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\u0000ÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ";
const MAC: Table = ASCII.map((v, i) => (i >= 0x80 ? (MAC_HAUT[i - 0x80] === "\u0000" ? undefined : MAC_HAUT[i - 0x80]) : v));
const STD: Table = ASCII.slice();
STD[0x27] = "’"; STD[0x60] = "‘";
for (const [code, car] of [
  [0xa1, "¡"], [0xa2, "¢"], [0xa3, "£"], [0xa4, "⁄"], [0xa5, "¥"], [0xa6, "ƒ"], [0xa7, "§"], [0xa8, "¤"], [0xa9, "'"], [0xaa, "“"], [0xab, "«"], [0xac, "‹"], [0xad, "›"],
  [0xae, "ﬁ"], [0xaf, "ﬂ"], [0xb1, "–"], [0xb2, "†"], [0xb3, "‡"], [0xb4, "·"], [0xb6, "¶"], [0xb7, "•"], [0xb8, "‚"], [0xb9, "„"], [0xba, "”"], [0xbb, "»"], [0xbc, "…"],
  [0xbd, "‰"], [0xbf, "¿"], [0xc1, "`"], [0xc2, "´"], [0xc3, "ˆ"], [0xc4, "˜"], [0xc5, "¯"], [0xc6, "˘"], [0xc7, "˙"], [0xc8, "¨"], [0xca, "˚"], [0xcb, "¸"], [0xcd, "˝"],
  [0xce, "˛"], [0xcf, "ˇ"], [0xd0, "—"], [0xe1, "Æ"], [0xe3, "ª"], [0xe8, "Ł"], [0xe9, "Ø"], [0xea, "Œ"], [0xeb, "º"], [0xf1, "æ"], [0xf5, "ı"], [0xf8, "ł"], [0xf9, "ø"],
  [0xfa, "œ"], [0xfb, "ß"],
] as [number, string][]) STD[code] = car;

/** Les noms de glyphes utiles : ponctuation ASCII, Latin-1, typographie française. Le reste (« uniXXXX », lettre seule) se déduit. */
const GLYPHES = new Map<string, string>();
{
  const ponctuation = "space exclam quotedbl numbersign dollar percent ampersand quotesingle parenleft parenright asterisk plus comma hyphen period slash zero one two three four five six seven eight nine colon semicolon less equal greater question at".split(" ");
  ponctuation.forEach((n, i) => GLYPHES.set(n, String.fromCharCode(0x20 + i)));
  "bracketleft backslash bracketright asciicircum underscore grave".split(" ").forEach((n, i) => GLYPHES.set(n, String.fromCharCode(0x5b + i)));
  "braceleft bar braceright asciitilde".split(" ").forEach((n, i) => GLYPHES.set(n, String.fromCharCode(0x7b + i)));
  const latin1 = "nbspace exclamdown cent sterling currency yen brokenbar section dieresis copyright ordfeminine guillemotleft logicalnot sfthyphen registered macron degree plusminus twosuperior threesuperior acute mu paragraph periodcentered cedilla onesuperior ordmasculine guillemotright onequarter onehalf threequarters questiondown Agrave Aacute Acircumflex Atilde Adieresis Aring AE Ccedilla Egrave Eacute Ecircumflex Edieresis Igrave Iacute Icircumflex Idieresis Eth Ntilde Ograve Oacute Ocircumflex Otilde Odieresis multiply Oslash Ugrave Uacute Ucircumflex Udieresis Yacute Thorn germandbls agrave aacute acircumflex atilde adieresis aring ae ccedilla egrave eacute ecircumflex edieresis igrave iacute icircumflex idieresis eth ntilde ograve oacute ocircumflex otilde odieresis divide oslash ugrave uacute ucircumflex udieresis yacute thorn ydieresis".split(" ");
  latin1.forEach((n, i) => GLYPHES.set(n, String.fromCharCode(0xa0 + i)));
  for (const [n, car] of Object.entries({
    nbspace: " ", nonbreakingspace: " ", sfthyphen: "-", minus: "-", OE: "Œ", oe: "œ", Ydieresis: "Ÿ", Scaron: "Š", scaron: "š", Zcaron: "Ž", zcaron: "ž", Lslash: "Ł", lslash: "ł",
    quoteleft: "‘", quoteright: "’", quotedblleft: "“", quotedblright: "”", quotesinglbase: "‚", quotedblbase: "„", guilsinglleft: "‹", guilsinglright: "›",
    endash: "–", emdash: "—", ellipsis: "…", bullet: "•", dagger: "†", daggerdbl: "‡", perthousand: "‰", Euro: "€", euro: "€", trademark: "™", florin: "ƒ", fraction: "⁄",
    fi: "fi", fl: "fl", ff: "ff", ffi: "ffi", ffl: "ffl", circumflex: "ˆ", tilde: "˜", dotlessi: "ı", caron: "ˇ", breve: "˘", dotaccent: "˙", ring: "˚", ogonek: "˛", hungarumlaut: "˝",
    periodcentered: "·", middot: "·", mu: "µ", micro: "µ",
  })) GLYPHES.set(n, car);
}
function glyphe(nom: string): string | undefined {
  const connu = GLYPHES.get(nom);
  if (connu !== undefined) return connu;
  if (nom.length === 1) return nom;
  const m = /^uni([0-9A-Fa-f]{4})$/.exec(nom) ?? /^u([0-9A-Fa-f]{4,6})$/.exec(nom);
  if (m) {
    const cp = parseInt(m[1], 16);
    return cp > 31 && cp < 0x110000 && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : undefined;
  }
  // « eacute.sc », « a.alt » : la variante d'un glyphe connu.
  const point = nom.indexOf(".");
  return point > 0 ? glyphe(nom.slice(0, point)) : undefined;
}

// ───────── Polices ─────────
type Plage = [number, number];
type Plages = Map<number, Plage[]>;

/** Une recherche par longueur de code, même pour les CMap avec des milliers
 * de plages disjointes. Les intervalles sont triés et fusionnés à la lecture. */
function contient(plages: Plage[] | undefined, code: number): boolean {
  if (!plages) return false;
  let debut = 0, fin = plages.length;
  while (debut < fin) {
    const milieu = (debut + fin) >>> 1;
    if (code < plages[milieu][0]) fin = milieu;
    else if (code > plages[milieu][1]) debut = milieu + 1;
    else return true;
  }
  return false;
}

type Police = {
  /** Octets par code : 1, 2… ou 0 quand le codespacerange mélange plusieurs longueurs (`plages` tranche). */
  octets: number;
  /** Intervalles [premier, dernier] par nombre d'octets du codespacerange. */
  plages: Plages;
  uni: Map<number, string> | null;
  table: Table | null;
  /** Rien de lisible dans cette police : on avance sans écrire (jamais de bouillie). */
  muette: boolean;
  composite: boolean;
  larges: Map<number, number> | null;
  simples: number[] | null;
  premier: number;
  defaut: number;
  /** Les largeurs ne sont pas dans le fichier : la position est estimée (police standard), avec une marge d'erreur par caractère. */
  flou: boolean;
};
/**
 * Les polices standard (Helvetica, Times, Courier) n'écrivent pas leurs largeurs dans le fichier : celles des codes 32 à 126,
 * en millièmes de la taille. Elles servent à suivre la position du texte, donc à retrouver les espaces entre deux cellules.
 */
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const TIMES = [
  250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444,
  921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500,
  333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541,
];
/** Les largeurs supposées d'une police qui n'en donne pas (codes 32 à 255) : celles de la police standard la plus proche. */
function largeursStandard(base: string): number[] {
  if (/Courier|Mono/i.test(base)) return Array<number>(224).fill(600);
  const table = /Times|Serif|Georgia|Garamond/i.test(base) && !/Sans/i.test(base) ? TIMES : HELVETICA;
  return [...table, ...Array<number>(224 - table.length).fill(table === TIMES ? 500 : 556)];
}
const PAR_DEFAUT: Police = { octets: 1, plages: new Map(), uni: null, table: WIN, muette: false, composite: false, larges: null, simples: largeursStandard(""), premier: 32, defaut: 0, flou: true };

/** Lit un CMap ToUnicode : codespacerange, bfchar, bfrange (les deux formes). */
function lireCmap(t: string, tard: () => boolean): { uni: Map<number, string>; plages: Plages } {
  const uni = new Map<number, string>();
  const plages: Plages = new Map();
  const utf16 = (h: string): string => {
    if (h.length <= 2) return String.fromCharCode(parseInt(h || "0", 16));
    const entier = (h.length % 4 ? h.padStart(h.length + 4 - (h.length % 4), "0") : h).slice(0, 64);
    let o = "";
    for (let i = 0; i < entier.length; i += 4) o += String.fromCharCode(parseInt(entier.slice(i, i + 4), 16));
    return o;
  };
  const suivant = (base: string, pas: number): string => {
    if (!pas || !base) return base;
    const cp = base.charCodeAt(base.length - 1) + pas;
    return base.slice(0, -1) + String.fromCharCode(cp & 0xffff);
  };
  const jetons = /<([0-9A-Fa-f \t\r\n]*)>|\[|\]|(begincodespacerange|endcodespacerange|beginbfchar|endbfchar|beginbfrange|endbfrange)/g;
  let mode = "", file: string[] = [], dansTableau: string[] | null = null;
  // Les plages peuvent se recouvrir. Compter aussi les codes réécrits, indépendamment de la taille de la Map.
  let reste = MAX_CODES;
  for (let m = jetons.exec(t), n = 0; m && n < 4 * MAX_CODES && reste > 0; m = jetons.exec(t), n++) {
    if ((n & 1023) === 0 && tard()) break;
    if (m[2]) { mode = m[2].startsWith("begin") ? m[2].slice(5) : ""; file = []; dansTableau = null; continue; }
    if (!mode) continue;
    if (m[0] === "[") { dansTableau = []; continue; }
    if (m[0] === "]") {
      if (mode === "bfrange" && dansTableau && file.length === 2) {
        const lo = parseInt(file[0], 16), hi = parseInt(file[1], 16);
        if (codePolice(lo) && codePolice(hi) && hi >= lo) {
          const nombre = Math.min(hi - lo + 1, dansTableau.length, reste);
          for (let k = 0; k < nombre; k++) uni.set(lo + k, utf16(dansTableau[k]));
          reste -= nombre;
        }
      }
      file = []; dansTableau = null;
      continue;
    }
    const h = m[1].replace(/[ \t\r\n]/g, "");
    if (dansTableau) { dansTableau.push(h); continue; }
    file.push(h);
    if (mode === "codespacerange" && file.length === 2) {
      const lo = parseInt(file[0], 16), hi = parseInt(file[1], 16);
      const octets = file[0].length / 2;
      if (Number.isInteger(octets) && octets >= 1 && octets <= 4 && file[0].length === file[1].length && codePolice(lo) && codePolice(hi) && hi >= lo) {
        const intervalles = plages.get(octets) ?? [];
        intervalles.push([lo, hi]);
        plages.set(octets, intervalles);
      }
      file = [];
    } else if (mode === "bfchar" && file.length === 2) {
      const code = parseInt(file[0], 16);
      if (codePolice(code)) { uni.set(code, utf16(file[1])); reste--; }
      file = [];
    } else if (mode === "bfrange" && file.length === 3) {
      const lo = parseInt(file[0], 16), hi = parseInt(file[1], 16), base = utf16(file[2]);
      if (codePolice(lo) && codePolice(hi) && hi >= lo) {
        const nombre = Math.min(hi - lo + 1, 65_536, reste);
        for (let k = 0; k < nombre; k++) uni.set(lo + k, suivant(base, k));
        reste -= nombre;
      }
      file = [];
    }
  }
  for (const intervalles of plages.values()) {
    intervalles.sort((a, b) => a[0] - b[0]);
    let fin = 0;
    for (const plage of intervalles) {
      const avant = intervalles[fin - 1];
      if (avant && plage[0] <= avant[1] + 1) avant[1] = Math.max(avant[1], plage[1]);
      else intervalles[fin++] = plage;
    }
    intervalles.length = fin;
  }
  return { uni, plages };
}

// ───────── Matrices (convention PDF : point × matrice) ─────────
type Mat = readonly [number, number, number, number, number, number];
const ID: Mat = [1, 0, 0, 1, 0, 0];
const mul = (a: Mat, b: Mat): Mat => [
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5],
];
const decale = (tx: number, ty: number, m: Mat): Mat => [m[0], m[1], m[2], m[3], tx * m[0] + ty * m[2] + m[4], tx * m[1] + ty * m[3] + m[5]];

// ───────── Texte rendu ─────────
const LIGATURES: Record<string, string> = { "ﬀ": "ff", "ﬁ": "fi", "ﬂ": "fl", "ﬃ": "ffi", "ﬄ": "ffl", "ﬅ": "st", "ﬆ": "st" };
/** Espaces normalisées, deux retours à la ligne au plus, aucun caractère de contrôle ni caractère privé. */
function propre(t: string): string {
  return t
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")
    .normalize("NFC")
    .replace(/[ﬀ-ﬆ]/g, (c) => LIGATURES[c])
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u2028-\u202E\u2060\uFEFF\uE000-\uF8FF\uFFF0-\uFFFF]/g, "")
    .replace(/[\t\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .replace(/ {2,}/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const VIDE = (raison: LecturePdf["raison"], pages = 0): LecturePdf => ({ texte: "", pages, etat: "illisible", raison });
const borne = (v: unknown, defaut: number, max: number): number => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : defaut);

/** Ne lève jamais. `lu` : tout le texte tient dans les limites · `partiel` : coupé (longueur, pages, temps) · `illisible` : rien d'exploitable. */
export function lirePdf(octets: Uint8Array, limites: LimitesPdf = {}): LecturePdf {
  try { return parcourirPdf(octets, limites ?? {}); }
  catch { return VIDE("abime"); }
}

function parcourirPdf(octets: Uint8Array, limites: LimitesPdf): LecturePdf {
  if (!(octets instanceof Uint8Array) || octets.byteLength < 8) return VIDE("abime");
  if (octets.byteLength > TAILLE_MAX) return VIDE("limite");
  const L = {
    caracteres: Math.floor(borne(limites.caracteres, DEFAUT.caracteres, 2_000_000)), pages: Math.floor(borne(limites.pages, DEFAUT.pages, 5_000)),
    ms: borne(limites.ms, DEFAUT.ms, 60_000), octetsGonfles: borne(limites.octetsGonfles, DEFAUT.octetsGonfles, 512 * 1024 * 1024),
  };
  const echeance = Date.now() + L.ms;
  let reste = L.octetsGonfles;
  /** Une limite a coupé la lecture (temps, octets gonflés) : le texte rendu n'est pas complet. */
  let limite = false;
  const tard = () => { if (Date.now() >= echeance) { limite = true; return true; } return false; };

  const tampon = Buffer.from(octets.buffer, octets.byteOffset, octets.byteLength);
  const s = tampon.toString("latin1");
  if (!s.slice(0, 1024).includes("%PDF-")) return VIDE("abime");

  // ───── 1. Tous les objets du fichier, dans l'ordre : le dernier défini gagne (mises à jour ajoutées en fin de fichier).
  type Entree = { pos: number; val: Val; flux: [number, number] | null; src: string | null; ou: number };
  const objets = new Map<number, Entree>();
  const queues: { pos: number; d: Dict }[] = [];
  const conteneurs: Entree[] = [];
  const enTete = /(\d{1,10})[ \t\r\n\f\0]{1,8}(\d{1,5})[ \t\r\n\f\0]{1,8}obj(?![A-Za-z])/g;
  for (let m = enTete.exec(s), n = 0; m; m = enTete.exec(s), n++) {
    if ((n & 127) === 127 && tard()) break;
    const p = { i: enTete.lastIndex };
    let val: Val;
    // Un objet illisible peut avoir coûté cher à parcourir : on regarde l'heure à chaque échec.
    try { val = lire(s, p, 0, true); } catch { if (tard()) break; continue; }
    const e: Entree = { pos: m.index, val, flux: null, src: null, ou: 0 };
    let j = sauter(s, p.i);
    if (val instanceof Map && s.startsWith("stream", j)) {
      j += 6;
      if (s.charCodeAt(j) === 13) j++;
      if (s.charCodeAt(j) === 10) j++;
      let fin = -1;
      const longueur = val.get("Length");
      if (typeof longueur === "number" && longueur >= 0 && j + longueur <= s.length && s.startsWith("endstream", sauter(s, j + longueur))) fin = j + longueur;
      if (fin < 0) { const k = s.indexOf("endstream", j); fin = k < 0 ? s.length : k; }
      e.flux = [j, fin];
      enTete.lastIndex = fin;
      const type = val.get("Type");
      if (type instanceof Nom && type.v === "XRef") queues.push({ pos: m.index, d: val });
      if (type instanceof Nom && type.v === "ObjStm") conteneurs.push(e);
    } else enTete.lastIndex = Math.max(p.i, enTete.lastIndex);
    objets.set(Number(m[1]), e);
  }
  for (let k = s.lastIndexOf("trailer"), n = 0; k >= 0 && n < 16; k = k > 0 ? s.lastIndexOf("trailer", k - 1) : -1, n++) {
    try { const v = lire(s, { i: k + 7 }, 0, true); if (v instanceof Map) queues.push({ pos: k, d: v }); } catch { /* queue illisible : une autre servira */ }
  }
  queues.sort((a, b) => b.pos - a.pos);

  const objet = (num: number): Entree | undefined => {
    const e = objets.get(num);
    if (e && e.src !== null) {
      const src = e.src;
      e.src = null;
      try { e.val = lire(src, { i: e.ou }, 0, true); } catch { e.val = null; }
    }
    return e;
  };
  const suivre = (v: Val | undefined): Val | undefined => {
    for (let k = 0; k < 8 && v instanceof Ref; k++) v = objet(v.num)?.val;
    return v instanceof Ref ? undefined : v;
  };
  const dict = (v: Val | undefined): Dict | null => { const r = suivre(v); return r instanceof Map ? r : null; };
  const tableau = (v: Val | undefined): Val[] | null => { const r = suivre(v); return Array.isArray(r) ? r : null; };
  const nombre = (v: Val | undefined): number | null => { const r = suivre(v); return typeof r === "number" && Number.isFinite(r) ? r : null; };
  const nomDe = (v: Val | undefined): string | null => { const r = suivre(v); return r instanceof Nom ? r.v : null; };

  // ───── 2. Flux : filtres connus seulement, sous le plafond d'octets gonflés.
  const gonfler = (data: Buffer): Buffer | null => {
    const max = Math.floor(Math.min(PAR_FLUX, reste));
    if (max <= 0) { limite = true; return null; }
    try {
      const r = inflateSync(data, { maxOutputLength: max, finishFlush: constants.Z_SYNC_FLUSH });
      reste -= r.length;
      return r;
    } catch (err) {
      if ((err as { code?: string }).code === "ERR_BUFFER_TOO_LARGE") { reste -= max; limite = true; }
      return null;
    }
  };
  const predire = (data: Buffer, parms: Dict | null): Buffer | null => {
    const pred = parms ? nombre(parms.get("Predictor")) ?? 1 : 1;
    if (pred <= 1) return data;
    if (pred < 10 || !parms) return null;
    const couleurs = nombre(parms.get("Colors")) ?? 1, bits = nombre(parms.get("BitsPerComponent")) ?? 8, colonnes = nombre(parms.get("Columns")) ?? 1;
    const bpp = Math.max(1, Math.ceil((couleurs * bits) / 8)), ligne = Math.ceil((couleurs * bits * colonnes) / 8);
    if (!(ligne > 0) || ligne > 1 << 20) return null;
    const rangs = Math.floor(data.length / (ligne + 1));
    const out = Buffer.alloc(rangs * ligne);
    for (let r = 0; r < rangs; r++) {
      const type = data[r * (ligne + 1)], src = r * (ligne + 1) + 1, dst = r * ligne;
      for (let x = 0; x < ligne; x++) {
        const a = x >= bpp ? out[dst + x - bpp] : 0, b = r > 0 ? out[dst + x - ligne] : 0, c = x >= bpp && r > 0 ? out[dst + x - ligne - bpp] : 0;
        let v = data[src + x];
        if (type === 1) v += a;
        else if (type === 2) v += b;
        else if (type === 3) v += (a + b) >> 1;
        else if (type === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        out[dst + x] = v & 255;
      }
    }
    return out;
  };
  const hexa = (data: Buffer): Buffer => {
    const out = Buffer.alloc((data.length >> 1) + 1);
    let n = 0, demi = -1;
    for (let i = 0; i < data.length; i++) {
      if (data[i] === 62) break;
      const v = HEXV[data[i]];
      if (v < 0) continue;
      if (demi < 0) demi = v; else { out[n++] = demi * 16 + v; demi = -1; }
    }
    if (demi >= 0) out[n++] = demi * 16;
    return out.subarray(0, n);
  };
  const base85 = (data: Buffer): Buffer | null => {
    if (data.length * 4 > Math.min(PAR_FLUX, reste)) { limite = true; return null; }
    const out = Buffer.alloc(data.length * 4 + 4);
    let n = 0, t = 0, k = 0;
    for (let i = 0; i < data.length; i++) {
      const c = data[i];
      if (c === 126) break;
      if (c === 122 && k === 0) { n += 4; continue; }
      if (c < 33 || c > 117) continue;
      t = t * 85 + (c - 33);
      if (++k === 5) { out.writeUInt32BE(t % 4294967296, n); n += 4; t = 0; k = 0; }
    }
    if (k > 1) {
      for (let x = k; x < 5; x++) t = t * 85 + 84;
      const quatre = Buffer.alloc(4);
      quatre.writeUInt32BE(t % 4294967296, 0);
      for (let x = 0; x < k - 1; x++) out[n++] = quatre[x];
    }
    reste -= n;
    return out.subarray(0, n);
  };
  const decoder = (e: Entree | undefined): Buffer | null => {
    if (!e || !e.flux || !(e.val instanceof Map)) return null;
    let data: Buffer | null = tampon.subarray(e.flux[0], e.flux[1]);
    const f = suivre(e.val.get("Filter"));
    const filtres = f == null ? [] : Array.isArray(f) ? f.slice(0, 8).map((x) => nomDe(x)) : [nomDe(f)];
    const pr = suivre(e.val.get("DecodeParms"));
    const parms = Array.isArray(pr) ? pr.map((x) => dict(x)) : [dict(pr)];
    for (let k = 0; k < filtres.length && data; k++) {
      const nom = filtres[k];
      if (nom === "FlateDecode" || nom === "Fl") { data = gonfler(data); if (data) data = predire(data, parms[k] ?? null); }
      else if (nom === "ASCIIHexDecode" || nom === "AHx") data = hexa(data);
      else if (nom === "ASCII85Decode" || nom === "A85") data = base85(data);
      else return null;
    }
    return data;
  };

  // ───── 3. Protégé ? La racine ?
  if (queues.some((q) => q.d.has("Encrypt") && q.d.get("Encrypt") !== null)) {
    let pages = 0;
    for (const e of objets.values()) if (e.val instanceof Map && e.val.get("Type") instanceof Nom && (e.val.get("Type") as Nom).v === "Page") pages++;
    return VIDE("protege", pages);
  }
  // Les objets rangés dans des flux d'objets : lus à la demande, le conteneur le plus récent gagne.
  conteneurs.sort((a, b) => a.pos - b.pos);
  for (const c of conteneurs) {
    if (tard()) break;
    const d = c.val as Dict;
    const n = nombre(d.get("N")), premier = nombre(d.get("First"));
    if (n === null || premier === null || n < 0 || premier < 0) continue;
    const data = decoder(c);
    if (!data) continue;
    const src = data.toString("latin1");
    const p = { i: 0 };
    try {
      for (let k = 0; k < Math.min(n, 100_000); k++) {
        const num = lire(src, p, 0, false), ou = lire(src, p, 0, false);
        if (typeof num !== "number" || typeof ou !== "number" || p.i > premier) break;
        const deja = objets.get(num);
        if (!deja || deja.pos < c.pos) objets.set(num, { pos: c.pos, val: null, flux: null, src, ou: premier + ou });
      }
    } catch { /* en-tête du flux d'objets abîmé : ce qui est déjà lu reste */ }
  }
  let racine: Dict | null = null;
  for (const q of queues) { racine = dict(q.d.get("Root")); if (racine) break; }
  if (!racine) for (const num of objets.keys()) { if (tard()) break; const d = dict(new Ref(num)); if (d && nomDe(d.get("Type")) === "Catalog") { racine = d; break; } }

  // ───── 4. Les pages, dans l'ordre de l'arbre ; les ressources descendent des parents.
  type Page = { d: Dict; res: Dict | null };
  const pages: Page[] = [];
  let total = 0;
  if (racine) {
    const vus = new Set<number>();
    const pile: { v: Val | undefined; res: Dict | null; prof: number }[] = [{ v: racine.get("Pages"), res: null, prof: 0 }];
    for (let noeuds = 0; pile.length && noeuds < 200_000; noeuds++) {
      if ((noeuds & 255) === 255 && tard()) break;
      const n = pile.pop()!;
      if (n.v instanceof Ref) { if (vus.has(n.v.num)) continue; vus.add(n.v.num); }
      const d = dict(n.v);
      if (!d) continue;
      const res = dict(d.get("Resources")) ?? n.res;
      const type = nomDe(d.get("Type")), enfants = tableau(d.get("Kids"));
      if (enfants && type !== "Page") {
        if (n.prof < 48) for (let k = enfants.length - 1; k >= 0; k--) pile.push({ v: enfants[k], res, prof: n.prof + 1 });
      } else if (type === "Page" || (type !== "Pages" && (d.has("Contents") || d.has("MediaBox")))) {
        total++;
        if (pages.length < L.pages) pages.push({ d, res });
      }
    }
  }
  if (!total) {
    // Arbre introuvable ou abîmé : toutes les pages du fichier, par numéro d'objet.
    let examines = 0;
    for (const num of [...objets.keys()].sort((a, b) => a - b)) {
      if ((examines++ & 255) === 0 && tard()) break;
      const d = dict(new Ref(num));
      if (!d || nomDe(d.get("Type")) !== "Page") continue;
      total++;
      if (pages.length >= L.pages) continue;
      let res = dict(d.get("Resources")), parent = dict(d.get("Parent"));
      for (let k = 0; !res && parent && k < 8; k++) { res = dict(parent.get("Resources")); parent = dict(parent.get("Parent")); }
      pages.push({ d, res });
    }
  }
  if (!total) return VIDE(limite ? "limite" : "abime");

  // ───── 5. Polices
  const polices = new Map<number, Police>();
  const construire = (d: Dict): Police => {
    const sous = nomDe(d.get("Subtype")), base = nomDe(d.get("BaseFont")) ?? "";
    const composite = sous === "Type0";
    let uni: Map<number, string> | null = null, plages: Plages = new Map();
    const tu = d.get("ToUnicode");
    if (tu instanceof Ref) {
      const data = decoder(objet(tu.num));
      if (data) { const c = lireCmap(data.toString("latin1"), tard); if (c.uni.size) { uni = c.uni; plages = c.plages; } }
    }
    // Une police simple se lit toujours octet par octet, quoi que dise son CMap (beaucoup annoncent <0000> <FFFF> à tort).
    const octets = !composite ? 1 : plages.size === 1 ? [...plages.keys()][0] : plages.size > 1 ? 0 : 2;
    if (composite) {
      const descendant = dict(tableau(d.get("DescendantFonts"))?.[0]);
      const larges = new Map<number, number>();
      const w = descendant ? tableau(descendant.get("W")) : null;
      if (w) {
        let reste = MAX_CODES;
        for (let i = 0; i < w.length && reste > 0; ) {
          const c = nombre(w[i]), suite = suivre(w[i + 1]);
          if (c === null) break;
          if (Array.isArray(suite)) {
            if (codePolice(c)) {
              const n = Math.min(suite.length, 0x1_0000_0000 - c, reste);
              for (let k = 0; k < n; k++) { const l = nombre(suite[k]); if (l !== null) larges.set(c + k, l); }
              reste -= n;
            }
            i += 2;
          } else {
            const l = nombre(w[i + 2]);
            if (typeof suite !== "number" || l === null) break;
            if (codePolice(c) && codePolice(suite) && suite >= c) {
              const n = Math.min(suite - c + 1, reste);
              for (let k = 0; k < n; k++) larges.set(c + k, l);
              reste -= n;
            }
            i += 3;
          }
        }
      }
      return { octets, plages, uni, table: null, muette: !uni, composite, larges, simples: null, premier: 0, defaut: (descendant ? nombre(descendant.get("DW")) : null) ?? 1000, flou: false };
    }
    // Police simple : son encodage, corrigé par ses différences.
    const enc = suivre(d.get("Encoding"));
    const baseEnc = enc instanceof Nom ? enc.v : enc instanceof Map ? nomDe(enc.get("BaseEncoding")) : null;
    const type1 = sous === "Type1" || sous === "MMType1";
    const table = (baseEnc === "MacRomanEncoding" ? MAC : baseEnc === "StandardEncoding" || (!baseEnc && type1) ? STD : WIN).slice();
    const differences = enc instanceof Map ? tableau(enc.get("Differences")) : null;
    if (differences) {
      let code = 0;
      for (const x of differences.slice(0, 4096)) {
        if (typeof x === "number") code = Math.floor(x);
        else if (x instanceof Nom) { if (code >= 0 && code < 256) table[code] = glyphe(x.v); code++; }
      }
    }
    const descripteur = dict(d.get("FontDescriptor"));
    const drapeaux = descripteur ? nombre(descripteur.get("Flags")) ?? 0 : 0;
    const symbolique = /Symbol|Dingbats|Wingdings|Webdings/i.test(base) || ((drapeaux & 4) === 4 && !enc && /^[A-Z]{6}\+/.test(base));
    const echelle = sous === "Type3" ? (nombre(tableau(d.get("FontMatrix"))?.[0]) ?? 0.001) * 1000 : 1;
    const largeurs = tableau(d.get("Widths"));
    if (!largeurs) return { octets, plages, uni, table, muette: symbolique && !uni, composite, larges: null, simples: largeursStandard(base), premier: 32, defaut: 0, flou: true };
    return {
      octets, plages, uni, table, muette: symbolique && !uni, composite, larges: null, simples: largeurs.slice(0, 1024).map((x) => (nombre(x) ?? 0) * echelle),
      premier: nombre(d.get("FirstChar")) ?? 0, defaut: (descripteur ? nombre(descripteur.get("MissingWidth")) : null) ?? 0, flou: false,
    };
  };
  const police = (v: Val | undefined): Police => {
    const num = v instanceof Ref ? v.num : -1;
    const connue = num >= 0 ? polices.get(num) : undefined;
    if (connue) return connue;
    const d = dict(v);
    let p = PAR_DEFAUT;
    if (d) { try { p = construire(d); } catch { p = { ...PAR_DEFAUT, muette: true }; } }
    if (num >= 0 && polices.size < 4096) polices.set(num, p);
    return p;
  };

  // ───── 6. Le texte d'une page : les opérateurs de texte, la position de chaque morceau pour retrouver espaces et lignes.
  let sortie: string[] = [];
  let ecrits = 0, lus = 0, muets = 0, plein = false;
  let dernier: { x: number; y: number; s: number; tolerance: number } | null = null;
  const budget = L.caracteres + 4096;
  let avant = 0;

  const ecrire = (t: string, x0: number, y0: number, x1: number, y1: number, taille: number, flou: boolean) => {
    if (dernier) {
      const ref = Math.max(taille, dernier.s), dy = Math.abs(y0 - dernier.y), dx = x0 - dernier.x;
      if (dy > 0.45 * ref) sortie.push(dy > 1.9 * ref ? "\n\n" : "\n");
      else if (dx > 0.2 * ref + dernier.tolerance || dx < -0.6 * ref - dernier.tolerance) sortie.push(" ");
    }
    sortie.push(t);
    ecrits += t.length;
    if (avant + ecrits > budget) plein = true;
    dernier = { x: x1, y: y1, s: taille, tolerance: flou ? 0.04 * taille * t.length : 0 };
  };

  type Etat = { ctm: Mat; pol: Police; taille: number; tc: number; tw: number; th: number; tl: number };
  const six = (pile: Val[]): Mat | null => {
    if (pile.length < 6) return null;
    const m = pile.slice(-6);
    return m.every((x) => typeof x === "number") ? (m as unknown as Mat) : null;
  };
  const un = (pile: Val[], rang = 1): number | null => { const v = pile[pile.length - rang]; return typeof v === "number" ? v : null; };

  const interpreter = (c: string, res: Dict | null, ctm: Mat, prof: number, enCours: Set<number>): void => {
    const fontes = res ? dict(res.get("Font")) : null, xobjets = res ? dict(res.get("XObject")) : null;
    const p = { i: 0 };
    const pile: Val[] = [];
    const sauves: Etat[] = [];
    let e: Etat = { ctm, pol: PAR_DEFAUT, taille: 12, tc: 0, tw: 0, th: 1, tl: 0 };
    let tm: Mat = ID, tlm: Mat = ID;
    let erreurs = 0;

    const montrer = (elements: Val[]) => {
      const pol = e.pol, taille = e.taille;
      let operations = 0;
      for (const x of elements) {
        if (plein || ((operations++ & 1023) === 0 && tard())) { plein = true; return; }
        if (typeof x === "number") { tm = decale((-x / 1000) * taille * e.th, 0, tm); continue; }
        if (!(x instanceof Chaine) || !x.v) continue;
        const brut = x.v, n = brut.length;
        let t = "", avance = 0;
        for (let i = 0; i < n; ) {
          if (avant + ecrits + t.length > budget || ((operations++ & 1023) === 0 && tard())) { plein = true; break; }
          let len = pol.octets, code = 0;
          if (len === 0) {
            len = 1; code = brut.charCodeAt(i);
            let v = 0;
            for (let l = 1; l <= 4 && i + l <= n; l++) {
              v = v * 256 + brut.charCodeAt(i + l - 1);
              if (contient(pol.plages.get(l), v)) { len = l; code = v; break; }
            }
          } else {
            if (i + len > n) len = n - i;
            for (let o = 0; o < len; o++) code = code * 256 + brut.charCodeAt(i + o);
          }
          i += len;
          const u = pol.muette ? undefined : pol.uni?.get(code) ?? pol.table?.[code];
          if (u !== undefined) { t += u; lus++; } else if (pol.muette) muets++;
          const largeur = pol.composite ? pol.larges?.get(code) ?? pol.defaut : pol.simples?.[code - pol.premier] ?? pol.defaut;
          avance += (largeur / 1000) * taille + e.tc + (len === 1 && code === 32 ? e.tw : 0);
        }
        avance *= e.th;
        if (t) {
          const m = mul(tm, e.ctm);
          ecrire(t, m[4], m[5], m[4] + avance * m[0], m[5] + avance * m[1], Math.abs(taille) * Math.hypot(m[0], m[1]) || 1, pol.flou);
        }
        tm = decale(avance, 0, tm);
      }
    };
    const ligne = () => { tlm = decale(0, -e.tl, tlm); tm = tlm; };

    for (let jetons = 0; !plein; jetons++) {
      if ((jetons & 255) === 255 && tard()) return;
      const i = sauter(c, p.i);
      if (i >= c.length) return;
      p.i = i;
      let v: Val;
      try { v = lire(c, p, 0, false); }
      catch { if (++erreurs > 64 || tard()) return; p.i = Math.max(p.i, i + 1); pile.length = 0; continue; }
      if (!(v instanceof Op)) { if (pile.length >= 1024) pile.length = 0; pile.push(v); continue; }
      switch (v.v) {
        case "BT": tm = ID; tlm = ID; break;
        case "q": if (sauves.length < 64) sauves.push({ ...e }); break;
        case "Q": { const r = sauves.pop(); if (r) e = r; break; }
        case "cm": { const m = six(pile); if (m) e.ctm = mul(m, e.ctm); break; }
        case "Tf": {
          const nom = pile[pile.length - 2], taille = un(pile);
          if (nom instanceof Nom) e.pol = fontes?.has(nom.v) ? police(fontes.get(nom.v)) : PAR_DEFAUT;
          if (taille !== null) e.taille = taille;
          break;
        }
        case "Tc": e.tc = un(pile) ?? e.tc; break;
        case "Tw": e.tw = un(pile) ?? e.tw; break;
        case "Tz": e.th = (un(pile) ?? 100) / 100; break;
        case "TL": e.tl = un(pile) ?? e.tl; break;
        case "Td": case "TD": {
          const tx = un(pile, 2), ty = un(pile);
          if (tx === null || ty === null) break;
          if (v.v === "TD") e.tl = -ty;
          tlm = decale(tx, ty, tlm); tm = tlm;
          break;
        }
        case "Tm": { const m = six(pile); if (m) { tm = m; tlm = m; } break; }
        case "T*": ligne(); break;
        case "Tj": montrer(pile.slice(-1)); break;
        case "'": ligne(); montrer(pile.slice(-1)); break;
        case "\"": { const aw = un(pile, 3), ac = un(pile, 2); if (aw !== null) e.tw = aw; if (ac !== null) e.tc = ac; ligne(); montrer(pile.slice(-1)); break; }
        case "TJ": { const t = pile[pile.length - 1]; if (Array.isArray(t)) montrer(t); break; }
        case "Do": {
          const nom = pile[pile.length - 1];
          if (!(nom instanceof Nom) || !xobjets || prof >= PROFONDEUR_FORMULAIRE) break;
          const ref = xobjets.get(nom.v);
          if (!(ref instanceof Ref) || enCours.has(ref.num)) break;
          const ent = objet(ref.num);
          const d = ent && ent.val instanceof Map ? ent.val : null;
          if (!d || nomDe(d.get("Subtype")) !== "Form") break;
          const data = decoder(ent);
          if (!data) break;
          const m = six(tableau(d.get("Matrix")) ?? []);
          enCours.add(ref.num);
          interpreter(data.toString("latin1"), dict(d.get("Resources")) ?? res, m ? mul(m, e.ctm) : e.ctm, prof + 1, enCours);
          enCours.delete(ref.num);
          break;
        }
        case "BI": {
          // Image en ligne : des octets bruts entre « ID » et « EI », qu'on enjambe.
          let k = p.i;
          for (;;) { const f = c.indexOf("ID", k); if (f < 0) return; k = f + 2; if (BLANC[c.charCodeAt(f - 1)] === 1 && BLANC[c.charCodeAt(f + 2)] === 1) break; }
          for (;;) {
            const f = c.indexOf("EI", k);
            if (f < 0) return;
            k = f + 2;
            const apres = c.charCodeAt(f + 2);
            if (BLANC[c.charCodeAt(f - 1)] === 1 && (!(apres >= 0) || FIN[apres] === 1)) break;
          }
          p.i = k;
          break;
        }
        default: break;
      }
      pile.length = 0;
    }
  };

  const contenuDe = (d: Dict): string => {
    const c = d.get("Contents");
    const cible = suivre(c);
    const liste: Val[] = Array.isArray(cible) ? cible : c instanceof Ref ? [c] : [];
    const parts: string[] = [];
    for (const x of liste.slice(0, 1024)) {
      if (tard()) break;
      if (!(x instanceof Ref)) continue;
      const data = decoder(objet(x.num));
      if (data) parts.push(data.toString("latin1"));
    }
    return parts.join("\n");
  };

  const morceaux: string[] = [];
  let longueur = 0, coupe = total > pages.length;
  for (let n = 0; n < pages.length; n++) {
    if (longueur >= L.caracteres || tard()) { coupe = true; break; }
    sortie = []; ecrits = 0; dernier = null; avant = longueur;
    interpreter(contenuDe(pages[n].d), pages[n].res, ID, 0, new Set());
    if (plein) coupe = true;
    const t = propre(sortie.join(""));
    if (!t) continue;
    const bloc = n > 0 && total > 1 ? `--- page ${n + 1} ---\n${t}` : t;
    morceaux.push(bloc);
    longueur += bloc.length + 2;
    if (plein) break;
  }
  if (limite) coupe = true;

  let texte = morceaux.join("\n\n");
  if (texte.length > L.caracteres) {
    coupe = true;
    texte = texte.slice(0, L.caracteres);
    const fin = texte.charCodeAt(texte.length - 1);
    if (fin >= 0xd800 && fin <= 0xdbff) texte = texte.slice(0, -1);
    texte = texte.trimEnd();
  }
  if (!texte) return VIDE(coupe ? "limite" : "sans-texte", total);
  if (coupe) return { texte, pages: total, etat: "partiel", raison: "limite" };
  // Une part notable du document est écrite dans des polices qu'on ne sait pas lire : le texte rendu n'est pas tout.
  if (muets > 0 && muets * 5 > lus + muets) return { texte, pages: total, etat: "partiel", raison: "sans-texte" };
  return { texte, pages: total, etat: "lu" };
}
