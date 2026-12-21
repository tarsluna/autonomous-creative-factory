-- Une seule analyse par référence entre les files de production et d’édition.
-- Le témoin se renouvelle tant que le traitement est actif. Une reprise reçoit un autre identifiant.
ALTER TABLE usine_pieces
  ADD COLUMN IF NOT EXISTS analyse_id uuid,
  ADD COLUMN IF NOT EXISTS analyse_le timestamptz;
