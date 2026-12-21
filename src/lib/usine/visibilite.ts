/** Le périmètre NULL désigne la direction. La suppression d'un profil met client_id à NULL
 * sans changer le genre : seuls l'offre et les niches sont alors des dossiers partagés. */
export const creationsVisibles = (clients: string) =>
  `(${clients}::uuid[] IS NULL OR (c.client_id IS NULL AND c.contexte_genre IN ('offre','niche')) OR c.client_id = ANY(${clients}::uuid[]))`;

/** Les contacts suivent le destinataire enregistré à la collecte, même sur une ancienne page déplacée. */
export const CONTACT_DE_LA_PAGE = `u.creation_id=c.id AND u.slug=c.slug AND
  ((c.contexte_genre='client' AND u.destination='client' AND u.client_id=c.client_id)
   OR (c.contexte_genre IN ('offre','niche') AND u.destination='crm' AND u.client_id IS NULL))`;

/** Ne jamais rattacher un film déplacé à un autre client, même si les deux
 * dossiers sont ouverts à l'auteur. Vérification refaite à chaque lecture. */
export const dossierOriginal = (alias: "c" | "v") =>
  `NOT EXISTS (SELECT 1 FROM usine_lots l WHERE l.id=${alias}.lot_id
    AND (l.contexte_genre,l.contexte_ref,l.client_id) IS DISTINCT FROM
        (${alias}.contexte_genre,${alias}.contexte_ref,${alias}.client_id))`;

/** Une ancienne page déplacée reste classée dans la Galerie, sans formulaire ni aperçu. */
export const DOSSIER_PAGE = `((c.contexte_genre='client' AND c.client_id IS NOT NULL AND c.client_id::text=c.contexte_ref)
  OR (c.contexte_genre IN ('offre','niche') AND c.client_id IS NULL)) AND ${dossierOriginal("c")}`;

export const VSL_DE_LA_PAGE = `v.id=c.vsl_id AND v.media='video' AND v.template LIKE 'vsl-%' AND v.archive_le IS NULL
  AND (v.contexte_genre,v.contexte_ref,v.client_id) IS NOT DISTINCT FROM (c.contexte_genre,c.contexte_ref,c.client_id)
  AND (v.contexte_genre<>'client' OR v.client_id::text=v.contexte_ref) AND ${dossierOriginal("v")}`;

/** Même ensemble de pages dans la fiche et lors du rangement, production comprise. */
export const PAGE_AVEC_VSL = `c.media='landing' AND c.archive_le IS NULL AND c.statut<>'annulee'
  AND ${DOSSIER_PAGE} AND EXISTS (SELECT 1 FROM usine_creations v WHERE ${VSL_DE_LA_PAGE})`;

/** Produire exige un dossier encore actif, même pour la direction. La référence
 * textuelle d'un ancien client ne suffit jamais à rouvrir ses fichiers. */
export const DOSSIER_ACTIF = `((c.contexte_genre IN ('offre','niche') AND c.client_id IS NULL)
  OR (c.contexte_genre='client' AND c.client_id::text=c.contexte_ref AND EXISTS
    (SELECT 1 FROM profiles p WHERE p.id=c.client_id AND p.role='client' AND p.is_active IS NOT FALSE)))`;
