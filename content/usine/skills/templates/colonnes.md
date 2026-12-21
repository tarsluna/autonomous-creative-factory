# Les deux colonnes

## Application dans l’Usine

**Rôle** Comparer deux parcours à périmètre égal.

**Entrées** Alternative documentée, offre du client, trois différences prouvées et objections comparatives reçues en relecture.

**Étapes** Écrire un titre par colonne puis trois paires portant dans l’ordre sur les mêmes critères. Garder des constructions parallèles. Conclure par une seule ligne d’offre.

**Sortie** Dans la création JSON, `textes` avec `etiquette` (chaîne, 34 signes), `gauche` (4 lignes, 24 signes), `droite` (4 lignes, 24 signes), `offre` (1 ligne, 48 signes). 34 mots maximum à l’image, limites de signes par chaîne. `scenes` vide ({}).

**Garde-fous** Éviter toute affirmation sur un concurrent ou un prix non comparable. Sans alternative connue, confronter questions et réponses vérifiées.

**Bon exemple** « À préparer / Le plan / Les mesures / Les envies » face à « À l’atelier / Implantation / Ajustement / Finitions » si ces étapes sont incluses.

**Mauvais exemple** « Ailleurs / Cher / Lent / Raté » face à « Ici / Parfait / Rapide / Garanti ».

**Contrôle** Vérifier quatre entrées par colonne, dont un titre, et comparer chaque paire à la même étape.
