import type { SessionView } from "@/lib/auth/store";
import { sql, withTransaction } from "@/lib/db/pg";
import { OsErreur } from "@/lib/os/http";
import { textePublic } from "./edition-droits";
import { limiteMontage } from "./edition-film";
import { conflit, dossierEdition, exigerSansRetouche, etatEdition, lireSelection, type Version } from "./edition-modele";
import { reveiller } from "./file";
import { lireIdsPieces, verifierPieces } from "./pieces";

export async function lireEdition(session: SessionView, id: string) {
  const etat = await etatEdition(session, await dossierEdition(session,id));
  if (etat.enCours) reveiller();
  return etat;
}

export async function ajouterVersion(id: string, version: Version, parent: number, numero: number, titre: string) {
  await sql(`INSERT INTO usine_versions (creation_id,numero,parent,titre,fichier_cle,vignette_cle,mime,concept,composition,duree)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [id,numero,parent,titre,version.fichier_cle,version.vignette_cle,version.mime,
      JSON.stringify(version.concept),version.composition && JSON.stringify(version.composition),version.duree]);
}

export async function demanderEdition(session: SessionView, id: string, b: Record<string, unknown>) {
  await withTransaction(async () => {
    const d = await dossierEdition(session,id,true);
    const base = d.actuelle.numero;
    // Un rangement ne change pas le numéro. Vérifier aussi le dossier vu par l'auteur
    // sous le même verrou que l'ajout du tour ou la restauration.
    const contexte = b.contexte as { genre?: unknown; ref?: unknown } | undefined;
    if (b.base !== base || contexte?.genre !== d.original.contexte_genre || contexte.ref !== d.original.contexte_ref) throw conflit();
    await exigerSansRetouche([id]);
    const param = [id,session.user.id,base,d.original.contexte_ref];
    if (b.action === "restaurer") {
      const cible = d.versions.find(v => v.numero === b.version && v.numero < base);
      if (!cible) throw new OsErreur(400,"Choisis une version précédente.");
      await ajouterVersion(id,cible,cible.numero,base+1,`Retour à la version ${cible.numero}`);
      await sql(`INSERT INTO usine_editions (creation_id,acteur,base,contexte_ref,instruction,statut,reponse,version)
        VALUES ($1,$2,$3,$4,$5,'fini',$6,$7)`,[...param,`Restaurer la version ${cible.numero}`,
        `Version ${cible.numero} rétablie. Les autres versions restent accessibles.`,base+1]);
      return;
    }
    const refus = d.original.media === "video" && limiteMontage(d.actuelle.duree);
    if (refus) throw new OsErreur(422,refus);
    const instruction = typeof b.texte === "string" ? textePublic(b.texte.trim()) : "";
    if (b.action !== "discuter" || !instruction || instruction.length > 5000)
      throw new OsErreur(400,"Écris une demande de 1 à 5 000 caractères.");
    const selection = lireSelection(b.selection,d.original.media);
    const pieces = lireIdsPieces(b.pieces);
    if (pieces.length) await verifierPieces(session,pieces);
    await sql(`INSERT INTO usine_editions (creation_id,acteur,base,contexte_ref,instruction,question,selection,pieces)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,[...param,instruction,b.question === true,selection && JSON.stringify(selection),pieces]);
  });
  return lireEdition(session,id);
}
