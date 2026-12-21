import dns from "node:dns/promises";
import { get as http } from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import { Parser } from "htmlparser2";
import { OsErreur } from "@/lib/os/http";
import { textePublic } from "./edition-droits";
import { LIMITES } from "./pieces-commun";

// Adresses spéciales IANA, dont la traduction IPv4, le réseau local et les métadonnées des hébergeurs.
const exclues = new BlockList();
for (const plage of [
  "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16", "172.16.0.0/12",
  "192.0.0.0/24", "192.0.2.0/24", "192.31.196.0/24", "192.52.193.0/24", "192.88.99.0/24", "192.168.0.0/16",
  "192.175.48.0/24", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/3", "168.63.129.16/32",
  "2001::/23", "2001:db8::/32", "2002::/16", "2620:4f:8000::/48", "3fff::/20",
]) {
  const [ip, bits] = plage.split("/");
  exclues.addSubnet(ip, +bits, ip.includes(":") ? "ipv6" : "ipv4");
}
const mondeV6 = new BlockList();
mondeV6.addSubnet("2000::", 3, "ipv6");
export function adressePublique(ip: string) {
  if (ip.includes("%")) return false;
  if (isIP(ip) === 4) return !exclues.check(ip, "ipv4");
  return isIP(ip) === 6 && mondeV6.check(ip, "ipv6") && !exclues.check(ip, "ipv6");
}

const refuser = (page:boolean) => new OsErreur(400, page ? "Choisis une page publique accessible en http ou https, sans identifiant." : "Adresse de fichier refusée.");
const tropLourd = (page:boolean) => new OsErreur(413, page ? "La page dépasse 1 Mo. Joins plutôt un extrait en texte." : "Fichier trop lourd.");
const indisponible = (page = true) => new OsErreur(422, page ? "Impossible de lire cette page. Vérifie le lien ou joins un extrait." : "Téléchargement impossible.");
type Lecture = { page:boolean; maximum:number };
type Page = { redirection: string } | { type: string; contenu: Buffer };
type Reseau = {
  resoudre: (hote: string) => Promise<string[]>;
  demander: (url: URL, ip: string, signal: AbortSignal, lecture: Lecture) => Promise<Page>;
};

const reseau: Reseau = {
  resoudre: async hote => (await dns.lookup(hote, { all: true })).map(r => r.address),
  demander: (url, ip, signal, { page, maximum }) => new Promise<Page>((resolve, reject) => {
    // Connexion à l'IP vérifiée, sans seconde résolution ni réutilisation d'une connexion.
    // Le nom d'origine sert à Host et à la vérification du certificat TLS.
    const options = {
      hostname: ip, path: url.pathname + url.search, agent: false as const, signal,
      headers: { Host: url.host, Accept: page ? "text/html, text/plain" : "*/*", "Accept-Encoding": "identity" },
      ...(url.protocol === "https:" ? { servername: url.hostname } : {}),
    };
    (url.protocol === "https:" ? https.get : http)(options, r => {
      const echec = (erreur: Error) => { reject(erreur); r.destroy(); };
      r.on("error", reject);
      if ([301, 302, 303, 307, 308].includes(r.statusCode ?? 0) && r.headers.location) {
        resolve({ redirection: r.headers.location });
        r.destroy();
        return;
      }
      const type = r.headers["content-type"]?.split(";")[0]?.toLowerCase().trim() ?? "";
      if (r.statusCode !== 200 || (page && !["text/html", "text/plain", "application/xhtml+xml"].includes(type))
        || (r.headers["content-encoding"] ?? "identity") !== "identity") return echec(indisponible(page));
      if (Number(r.headers["content-length"]) > maximum) return echec(tropLourd(page));
      let taille = 0;
      const blocs: Buffer[] = [];
      r.on("data", (b: Buffer) => {
        taille += b.length;
        if (taille > maximum) return echec(tropLourd(page));
        blocs.push(b);
      });
      r.on("end", () => resolve({ type, contenu: Buffer.concat(blocs) }));
    }).on("error", reject);
  }),
};

/** Analyse du balisage seulement. Aucune exécution, ni lecture des images, cadres ou liens de la page. */
export function textePage(html: string) {
  const ignorer = new Set(["script", "style", "noscript", "iframe", "template", "svg", "object"]);
  let profondeur = 0, niveau = 0, texte = "";
  new Parser({
    onopentag(nom) {
      if (++niveau > 256) throw indisponible();
      if (ignorer.has(nom)) profondeur++;
      if (!profondeur && ["br", "p", "div", "li", "h1", "h2", "h3", "tr", "td"].includes(nom)) texte += " ";
    },
    ontext(t) { if (!profondeur) texte += t; },
    onclosetag(nom) { niveau--; if (ignorer.has(nom)) profondeur--; },
  }).end(html);
  return texte.replace(/\s+/gu, " ").trim();
}

// Même contrôle réseau pour les pièces et les fichiers rendus par les moteurs. Les seconds imposent HTTPS.
async function lireRessource(valeur: unknown, lecture: Lecture, services: Reseau, delai: number) {
  const { page, maximum } = lecture;
  const longueur = page ? 2048 : 8192;
  if (typeof valeur !== "string" || valeur.length > longueur || !/^https?:\/\//i.test(valeur) || /[\s\\]/.test(valeur)) throw refuser(page);
  const controle = new AbortController();
  // Un délai global, résolution DNS et redirections comprises. Nettoyage même en cas de refus avant le DNS.
  let minuterie: ReturnType<typeof setTimeout>;
  const attente = new Promise<never>((_, reject) => {
    minuterie = setTimeout(() => {
      reject(new OsErreur(504, "Le serveur met trop de temps à répondre."));
      controle.abort();
    }, delai);
  });
  let cible = valeur, precedente: URL | undefined;
  try {
    for (let i = 0; i <= 3; i++) {
      const url: URL = new URL(cible, precedente);
      const hote = url.hostname.replace(/\.$/, "");
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port || url.href.length > longueur
        || ((!page || precedente?.protocol === "https:") && url.protocol !== "https:")
        || !hote.includes(".") || isIP(hote) || /\.(?:localhost|local|internal|lan|home|arpa|onion|invalid|test|corp)$/i.test(hote)) throw refuser(page);
      // Une visite peut valider une ouverture de contrat. Refuser avant le DNS, à chaque saut.
      // Les fichiers de rendu du moteur, eux, arrivent sur des URL temporaires signées.
      if (page && textePublic(url.href) !== url.href) throw refuser(page);
      const ips = await Promise.race([attente, services.resoudre(hote)]);
      if (!ips.length || !ips.every(adressePublique)) throw refuser(page);
      const rep = await Promise.race([attente, services.demander(url, ips.find(ip => isIP(ip) === 4) ?? ips[0], controle.signal, lecture)]);
      if ("redirection" in rep) { cible = rep.redirection; precedente = url; continue; }
      if (rep.contenu.length > maximum) throw tropLourd(page);
      if (!rep.contenu.length) throw indisponible(page);
      return { hote, ...rep };
    }
    throw refuser(page);
  } catch (e) {
    throw e instanceof OsErreur ? e : indisponible(page);
  } finally { clearTimeout(minuterie!); }
}

export async function lirePage(valeur: unknown, services = reseau, delai = 10_000) {
  const { hote, type, contenu } = await lireRessource(valeur, { page:true, maximum:LIMITES.lien }, services, delai);
  const source = contenu.toString("utf8");
  const texte = type === "text/plain" ? source.trim() : textePage(source);
  if (!texte) throw indisponible();
  return { nom:hote, texte };
}

export async function lireFichierPublic(url: string, maximum: number) {
  return (await lireRessource(url, { page:false, maximum }, reseau, 180_000)).contenu;
}
