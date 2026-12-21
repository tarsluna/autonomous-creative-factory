-- Un dépôt consomme sa place avant le décodage, même en cas d'échec. Pas de contenu dans le compteur.
CREATE TABLE IF NOT EXISTS usine_tentatives_depot (
  id uuid PRIMARY KEY,
  depose_par uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  cree_le timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS usine_tentatives_auteur_idx ON usine_tentatives_depot(depose_par,cree_le);

INSERT INTO usine_tentatives_depot(id,depose_par,cree_le)
SELECT id,depose_par,cree_le FROM usine_pieces WHERE cree_le > now() - interval '10 minutes'
ON CONFLICT DO NOTHING;

-- Ne perdre la clé de stockage qu'après confirmation de la suppression.
ALTER TABLE usine_pieces ADD COLUMN IF NOT EXISTS suppression_le timestamptz;
