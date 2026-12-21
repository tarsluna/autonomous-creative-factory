-- L'usine : landing pages et VSL. Une landing est un média à part (`landing`) ; une VSL reste une vidéo (template `vsl-…`, 16:9).
-- `vsl_id` : la VSL posée dans une landing (le funnel). `slug` : l'adresse publique de la landing (`/f/<slug>`).
ALTER TABLE usine_lots DROP CONSTRAINT IF EXISTS usine_lots_media_check;
ALTER TABLE usine_lots ADD CONSTRAINT usine_lots_media_check CHECK (media IN ('image','video','landing'));
ALTER TABLE usine_creations DROP CONSTRAINT IF EXISTS usine_creations_media_check;
ALTER TABLE usine_creations ADD CONSTRAINT usine_creations_media_check CHECK (media IN ('image','video','landing'));
ALTER TABLE usine_creations ADD COLUMN IF NOT EXISTS vsl_id uuid REFERENCES usine_creations(id) ON DELETE SET NULL;
ALTER TABLE usine_creations ADD COLUMN IF NOT EXISTS slug text;
CREATE UNIQUE INDEX IF NOT EXISTS usine_creations_slug_idx ON usine_creations(slug) WHERE slug IS NOT NULL;
CREATE INDEX IF NOT EXISTS usine_creations_vsl_idx ON usine_creations(vsl_id) WHERE vsl_id IS NOT NULL;
