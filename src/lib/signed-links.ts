/** Un lien signé donne accès sans session : invitation, offre, démarrage, livrable, formulaire, proposition, contrat et son PDF, paiement, cours, ressources, mot de passe, désinscription et webhooks privés.
 * Il se lit seulement par qui a le droit d'envoyer le message qui le porte. */
const SIGNED_PATH = /(?:\/acces\/?(?:\?[^#\s<>"']*)?#|\/offre\/|\/demarrage\/|\/livrable\/[^\s<>"'?]+\?t=|\/onboarding\/|\/attestation\/|\/retour\/|\/cours(?:\/agenda)?\?t=|\/ressources\/|\/proposition\/|\/contrat\/|\/paiement\/|\/stop\/|\/api\/(?:agent\/os\/routines|integrations\/webhook)\/|\/reset-password\?token=)/i;

export const MASKED_LINK = "[lien signé masqué]";
// Examiner le chemin même sans domaine, en conservant les liens publics tels quels.
export const maskSignedLinks = (text: string) => text.replace(/(?:https?:\/\/|\/)[^\s<>"']*/gi, lien => {
  const chemin = lien.replace(/%([\da-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex,16)));
  return SIGNED_PATH.test(chemin) ? MASKED_LINK : lien;
});
