-- 0221 : les sélections de la galerie
-- envoyées en pub (hérité, inutilisé dans cette version).
-- AJOUT PUR ET IDEMPOTENT : une table nouvelle. Rien n'est renommé, rien n'est supprimé ; rejouable.

-- Un envoi : des créations de l'usine, une campagne Meta qui existe, et le NOUVEL ensemble que l'agent y prépare (jamais un ensemble existant).
CREATE TABLE IF NOT EXISTS usine_envois (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id text NOT NULL,
  -- Le compte publicitaire (act_…), le client à qui il est (NULL : le compte de l'agence).
  compte text NOT NULL CHECK (compte ~ '^act_[0-9]{5,25}$'),
  client_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  campagne_id text NOT NULL CHECK (campagne_id ~ '^[0-9]{5,30}$'),
  campagne_nom text NOT NULL,
  creations uuid[] NOT NULL,
  note text NOT NULL DEFAULT '',
  -- Les faits de la niche ou du client, lus avec les droits de la personne au moment de l'envoi.
  contexte jsonb NOT NULL DEFAULT '{}',
  conversation_id uuid,
  -- envoye : l'agent y travaille ; a_creer : ses textes sont prêts, l'ensemble se crée chez Meta, en pause ;
  -- a_valider : créé, en pause, une personne décide dans Review ; en_ligne : activé ; echec ; annule.
  statut text NOT NULL DEFAULT 'envoye' CHECK (statut IN ('envoye','a_creer','a_valider','en_ligne','echec','annule')),
  -- Ce que l'agent a décidé : {nom, textes, titres, descriptions, modele, formulaire, ecarter, budget, verification}.
  plan jsonb,
  -- Ce qui est fait chez Meta, étape par étape : {ensemble, medias, annonces}. Une reprise repart de là, jamais deux fois la même chose.
  resultat jsonb NOT NULL DEFAULT '{}',
  raison text,
  tentatives integer NOT NULL DEFAULT 0,
  pris_le timestamptz,
  rejouer_le timestamptz,
  cree_par uuid NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now(),
  maj_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS usine_envois_a_faire_idx ON usine_envois(maj_le) WHERE statut IN ('a_creer','a_valider');
CREATE INDEX IF NOT EXISTS usine_envois_creations_idx ON usine_envois USING gin(creations);
