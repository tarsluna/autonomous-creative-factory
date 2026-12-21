-- 0220 : les lots et les créations de l'usine.
-- AJOUT PUR ET IDEMPOTENT : deux tables nouvelles. Rien n'est renommé, rien n'est supprimé ; rejouable.

-- Un lot : une demande de 1 à 10 créatives pour un contexte (une marque ; `niche` et `offre` sont hérités et ne servent pas).
CREATE TABLE IF NOT EXISTS usine_lots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  media text NOT NULL CHECK (media IN ('image','video')),
  contexte_genre text NOT NULL CHECK (contexte_genre IN ('niche','client','offre')),
  contexte_ref text NOT NULL,
  contexte_nom text NOT NULL,
  client_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  nombre integer NOT NULL CHECK (nombre BETWEEN 1 AND 10),
  format text NOT NULL DEFAULT '4:5',
  moteur text NOT NULL,
  -- Ce que la personne a demandé en plus (facultatif) et les pièces du drive qu'elle a tirées ([{cle,titre}]).
  consigne text NOT NULL DEFAULT '',
  documents jsonb NOT NULL DEFAULT '[]',
  -- Le contexte lu au moment de la demande, avec les droits de la personne : {faits, texte, sources}.
  contexte jsonb NOT NULL DEFAULT '{}',
  -- Les skills réellement lus pour écrire le lot : [{nom, fichier, version, empreinte, caracteres}].
  skills jsonb NOT NULL DEFAULT '[]',
  -- Le groupe d'un « batch pour tous les clients » (même valeur sur tous ses lots).
  groupe uuid,
  statut text NOT NULL DEFAULT 'attente' CHECK (statut IN ('attente','ecriture','production','fini','echec')),
  redacteur text,
  erreur text,
  cree_par uuid,
  agent_id text,
  cree_le timestamptz NOT NULL DEFAULT now(),
  fini_le timestamptz
);
CREATE INDEX IF NOT EXISTS usine_lots_statut_idx ON usine_lots(statut) WHERE statut IN ('attente','ecriture','production');
CREATE INDEX IF NOT EXISTS usine_lots_groupe_idx ON usine_lots(groupe) WHERE groupe IS NOT NULL;

-- Une création : une image ou une vidéo, avec ce qui l'a produite (template, textes, consigne, skills, contrôles).
CREATE TABLE IF NOT EXISTS usine_creations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id uuid REFERENCES usine_lots(id) ON DELETE SET NULL,
  parent_id uuid REFERENCES usine_creations(id) ON DELETE SET NULL,
  rang integer NOT NULL DEFAULT 0,
  media text NOT NULL CHECK (media IN ('image','video')),
  template text NOT NULL,
  contexte_genre text NOT NULL CHECK (contexte_genre IN ('niche','client','offre')),
  contexte_ref text NOT NULL,
  contexte_nom text NOT NULL,
  client_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  titre text NOT NULL DEFAULT '',
  -- Ce que le rédacteur a écrit : {textes, scenes, accent, annonce}.
  concept jsonb NOT NULL DEFAULT '{}',
  prompt text NOT NULL DEFAULT '',
  skills jsonb NOT NULL DEFAULT '[]',
  controles jsonb NOT NULL DEFAULT '[]',
  format text NOT NULL DEFAULT '4:5',
  moteur text NOT NULL,
  modele text,
  tache text,
  statut text NOT NULL DEFAULT 'attente' CHECK (statut IN ('attente','ecriture','generation','prete','echec','annulee')),
  erreur text,
  essais integer NOT NULL DEFAULT 0,
  fichier_cle text,
  vignette_cle text,
  mime text,
  octets bigint,
  largeur integer,
  hauteur integer,
  duree numeric,
  cout numeric,
  favori boolean NOT NULL DEFAULT false,
  origine text NOT NULL DEFAULT 'usine' CHECK (origine IN ('usine','import','agent')),
  origine_ref text UNIQUE,
  cree_par uuid,
  agent_id text,
  cree_le timestamptz NOT NULL DEFAULT now(),
  debut_le timestamptz,
  fini_le timestamptz,
  maj_le timestamptz NOT NULL DEFAULT now(),
  archive_le timestamptz
);
CREATE INDEX IF NOT EXISTS usine_creations_galerie_idx ON usine_creations(cree_le DESC, id DESC) WHERE archive_le IS NULL;
CREATE INDEX IF NOT EXISTS usine_creations_contexte_idx ON usine_creations(contexte_genre, contexte_ref) WHERE archive_le IS NULL;
CREATE INDEX IF NOT EXISTS usine_creations_template_idx ON usine_creations(template) WHERE archive_le IS NULL;
CREATE INDEX IF NOT EXISTS usine_creations_file_idx ON usine_creations(cree_le) WHERE statut IN ('attente','ecriture','generation');
CREATE INDEX IF NOT EXISTS usine_creations_lot_idx ON usine_creations(lot_id);
