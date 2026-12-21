-- Les originaux restent dans usine_creations. Les brouillons sont privés, y compris pour une page déjà en ligne.
CREATE TABLE IF NOT EXISTS usine_pieces (
  id uuid PRIMARY KEY,
  depose_par uuid NOT NULL REFERENCES profiles(id),
  nom text NOT NULL,
  genre text NOT NULL,
  octets integer NOT NULL CHECK (octets >= 0),
  fichier_cle text NOT NULL,
  texte text NOT NULL DEFAULT '',
  cree_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS usine_pieces_auteur_idx ON usine_pieces(depose_par, cree_le);

-- Une demande de chat est prise par la boucle de production de l’Usine.
CREATE TABLE IF NOT EXISTS usine_editions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creation_id uuid NOT NULL REFERENCES usine_creations(id) ON DELETE CASCADE,
  acteur uuid NOT NULL REFERENCES profiles(id),
  base integer NOT NULL CHECK (base > 0),
  contexte_ref text NOT NULL,
  instruction text NOT NULL,
  question boolean NOT NULL DEFAULT false,
  selection jsonb,
  pieces uuid[] NOT NULL DEFAULT '{}',
  statut text NOT NULL DEFAULT 'attente' CHECK (statut IN ('attente','travail','fini','echec')),
  essai integer NOT NULL DEFAULT 0,
  tache text,
  decision jsonb,
  reponse text,
  version integer,
  cree_le timestamptz NOT NULL DEFAULT now(),
  maj_le timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS usine_edition_en_cours ON usine_editions(creation_id) WHERE statut IN ('attente','travail');
CREATE INDEX IF NOT EXISTS usine_edition_fil ON usine_editions(creation_id,cree_le);

-- v1 est l’original, implicite. Restaurer ajoute une ligne et réutilise les octets déjà rangés.
CREATE TABLE IF NOT EXISTS usine_versions (
  creation_id uuid NOT NULL REFERENCES usine_creations(id) ON DELETE CASCADE,
  numero integer NOT NULL CHECK (numero > 1),
  parent integer NOT NULL CHECK (parent > 0 AND parent < numero),
  titre text NOT NULL,
  fichier_cle text NOT NULL,
  vignette_cle text,
  mime text NOT NULL,
  concept jsonb NOT NULL,
  composition jsonb,
  duree numeric,
  cree_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (creation_id,numero)
);
