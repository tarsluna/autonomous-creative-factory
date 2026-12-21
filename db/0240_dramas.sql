-- Les dramas : un document par film (scénario, casting, images, plans, montage). Le détail vit dans `doc` ; `version` monte à chaque écriture.
CREATE TABLE IF NOT EXISTS usine_dramas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contexte_genre text NOT NULL, contexte_ref text NOT NULL, contexte_nom text NOT NULL,
  titre text NOT NULL DEFAULT '', doc jsonb NOT NULL, version int NOT NULL DEFAULT 1,
  creation_id uuid, cree_par uuid, cree_le timestamptz NOT NULL DEFAULT now(), maj_le timestamptz NOT NULL DEFAULT now(), archive_le timestamptz
);
CREATE INDEX IF NOT EXISTS usine_dramas_maj ON usine_dramas (maj_le DESC) WHERE archive_le IS NULL;
-- Les vidéos de référence déjà lues : une relecture ne repaie pas.
CREATE TABLE IF NOT EXISTS usine_gagnantes (
  id text PRIMARY KEY, marque text, media text NOT NULL, pub jsonb NOT NULL, demontage jsonb, media_cle text, vignette_cle text, vues_cle text,
  lu_le timestamptz NOT NULL DEFAULT now(), favori boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS usine_gagnantes_lu ON usine_gagnantes (lu_le DESC);
CREATE TABLE IF NOT EXISTS usine_gagnantes_listes (cle text PRIMARY KEY, ids text[] NOT NULL, total int, credits int, lu_le timestamptz NOT NULL DEFAULT now());
