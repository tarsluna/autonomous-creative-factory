import { OsErreur } from "@/lib/os/http";
import { getObject } from "@/lib/storage";
import { controler, defauts } from "./controle";
import type { Contexte } from "./contexte";
import { textePublic } from "./edition-droits";
import { templateParId } from "./templates";
import type { Concept, Format } from "./types";

export const OUTILS_PAGE = 'operation = {"retouches":[{"cle":"titre","avant":"extrait exact et unique","apres":"remplacement"}]}. Uniquement des clés présentes dans champs. Pour accent, une couleur #RRGGBB. Jamais de lien, de HTML, de script, de changement de formulaire ou de preuve.';

function champs(c: Concept) {
  const valeurs = [{ cle: "accent", texte: c.accent }];
  for (const [k,v] of Object.entries(c.textes)) {
    if (k === "quiz" || k === "preuves" || !/^[a-z0-9_]+$/i.test(k)) continue;
    if (typeof v === "string") valeurs.push({ cle: k, texte: v });
    else if (Array.isArray(v)) v.forEach((entree, i) => {
      if (typeof entree === "string") valeurs.push({ cle: k+"."+i, texte: entree });
      else if (entree && "titre" in entree) for (const cle of ["titre","texte"] as const)
        valeurs.push({ cle: k+"."+i+"."+cle, texte: entree[cle] });
    });
  }
  return valeurs;
}
export const champsPage = (c: Concept) => champs(c).filter(x => x.texte && x.texte === textePublic(x.texte));

type Retouche = { cle: string; avant: string; apres: string };
export function corrigerPage(c: Concept, operation: { retouches?: Retouche[] }, selection?: string) {
  const invalide = () => new OsErreur(422, "Choisis le passage exact à modifier sur la page.");
  if (!Array.isArray(operation?.retouches) || !operation.retouches.length || operation.retouches.length > 12) throw invalide();
  const copie = structuredClone(c);
  for (const p of operation.retouches) {
    const champ = champsPage(copie).find(x => x.cle === p?.cle);
    if (!champ || (selection && p.cle !== selection) || typeof p.avant !== "string" || !p.avant ||
        typeof p.apres !== "string" || p.apres.length > 2000 || /[<>]|https?:|\/\/|data:|javascript:|!\[/i.test(p.apres) ||
        p.apres !== textePublic(p.apres) || champ.texte.indexOf(p.avant) < 0 ||
        champ.texte.indexOf(p.avant) !== champ.texte.lastIndexOf(p.avant)) throw invalide();
    const texte = champ.texte.replace(p.avant, () => p.apres).trim();
    if (!texte) throw invalide();
    if (p.cle === "accent") {
      if (!/^#[a-f0-9]{6}$/i.test(texte)) throw invalide();
      copie.accent = texte;
    } else {
      const [k,i,partie] = p.cle.split(".");
      const valeur = copie.textes[k];
      if (typeof valeur === "string") copie.textes[k] = texte;
      else if (partie === "titre" || partie === "texte") {
        const item = valeur[Number(i)];
        if (typeof item === "string" || !("titre" in item)) throw invalide();
        item[partie] = texte;
      } else valeur[Number(i)] = texte;
    }
  }
  return JSON.stringify(copie) === JSON.stringify(c) ? null : copie;
}

export function verifierPage(template: string, avant: Concept, apres: Concept, format: Format, contexte: Contexte) {
  const t = templateParId(template);
  if (!t || t.media !== "landing") throw new OsErreur(409, "Ce modèle n’est plus disponible.");
  const controles = (c: Concept) => defauts(controler(t,c,contexte.faits,contexte.texte,format));
  const existants = controles(avant);
  const blocage = controles(apres).find(x => !existants.some(y => y.regle === x.regle && y.detail === x.detail));
  if (blocage) throw new OsErreur(422, "La page ne passe pas le contrôle. " + blocage.regle);
}
