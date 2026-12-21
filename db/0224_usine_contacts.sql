-- L'usine : les contacts des landing pages. Chaque envoi d'un formulaire public (`/f/<slug>`) est gardé ici AVANT d'être remis
-- au circuit existant : `leads` pour une marque (comme un
-- lead Meta de ce client). C'est le compteur de la galerie et le filet de sécurité : si la remise échoue, le contact n'est pas perdu
-- (`transmis_le` vide, `erreur`), et il se rejoue au prochain envoi de la page. Additif : rien d'existant n'est modifié.
CREATE TABLE IF NOT EXISTS usine_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creation_id uuid REFERENCES usine_creations(id) ON DELETE SET NULL,
  slug text NOT NULL,
  -- `crm` : hérité, inutilisé ; `client` : un lead du client (contexte client).
  destination text NOT NULL CHECK (destination IN ('crm','client')),
  client_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  nom text NOT NULL,
  entreprise text,
  telephone text NOT NULL,
  email text NOT NULL,
  -- Les réponses du questionnaire : [{"question":"…","reponse":"…"}].
  reponses jsonb NOT NULL DEFAULT '[]',
  -- D'où vient la visite : utm_source, utm_medium, utm_campaign, utm_content, utm_term, utm_id, fbclid.
  utm jsonb NOT NULL DEFAULT '{}',
  -- La fiche créée : `crm_leads.id` (hérité) ou `leads.id`.
  lead_id text,
  transmis_le timestamptz,
  erreur text,
  essais integer NOT NULL DEFAULT 0,
  cree_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS usine_contacts_creation_idx ON usine_contacts(creation_id, cree_le DESC);
CREATE INDEX IF NOT EXISTS usine_contacts_slug_idx ON usine_contacts(slug, cree_le DESC);
CREATE INDEX IF NOT EXISTS usine_contacts_attente_idx ON usine_contacts(cree_le) WHERE transmis_le IS NULL;

-- Ce que la page publique doit retrouver sans relire le lot : {marque, langue, image:{cle,petite,largeur,hauteur}, logo:{cle,largeur,hauteur}}.
ALTER TABLE usine_creations ADD COLUMN IF NOT EXISTS page jsonb;
