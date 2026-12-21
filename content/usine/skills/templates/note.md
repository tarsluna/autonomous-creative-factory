# La note de téléphone

## Application dans l’Usine

**Rôle** Transformer un problème récurrent en note d’action.

**Entrées** Tâches du destinataire, offre disponible et retours de relecture sur ses priorités réelles.

**Étapes** Donner un titre lié à un moment. Ordonner les lignes comme les tâches de la journée. Relier la dernière ligne à la prestation qui enlève une friction.

**Sortie** Dans la création JSON, `textes` avec `titre` (chaîne, 30 signes), `lignes` (3 à 5 lignes, 40 signes). 45 mots maximum à l’image, limites de signes par chaîne. `scenes` vide ({}).

**Garde-fous** Sans condition chiffrée établie, rester sur une tâche. Aucun rappel personnel, faux curseur, case interactive ou promesse inventée.

**Bon exemple** « Avant le rendez-vous / Relever la largeur / Photographier la fenêtre / Faire étudier le plan ».

**Mauvais exemple** « À faire / Réussir / Tout déléguer / Doubler les ventes ».

**Contrôle** Vérifier que chaque ligne nomme une action distincte et que la dernière correspond à un service proposé.
