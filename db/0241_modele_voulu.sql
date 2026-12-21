-- 0241 : le modèle choisi chez un moteur qui en propose plusieurs (VidLab). Vide : celui d'office.
ALTER TABLE usine_creations ADD COLUMN IF NOT EXISTS modele_voulu text;
