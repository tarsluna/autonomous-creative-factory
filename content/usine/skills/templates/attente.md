# Le coût de l'attente

## L'idée
Deux tas côte à côte : un énorme, un minuscule. La perte se voit avant de se lire. Aucun chiffre à croire, une proportion à regarder.

## Pourquoi ça marche
Les graphiques de manque à gagner tiennent 360 jours, les tas d'objets plus de 900 chez un annonceur. L'objet évite la promesse chiffrée, que Meta surveille.

## Quand s'en servir
Patrons débordés par ce qui ne rapporte pas : devis, appels, rendez-vous sans suite. Grand public : factures, catalogues, abonnements.

## La composition
Une table vue de face, mur uni. À gauche, la pile absurde. À droite, un ou deux objets, bien éclairés. Un petit carton devant chaque tas.

## Les textes
- **Titre** : un constat qui pose le décor, deux lignes.
- **Le grand tas** : ce qui s'accumule.
- **Le petit tas** : ce qui compte.
- Pas de nombre, sauf s'il est dans les faits.

## La scène
Des objets vrais et reconnaissables en une seconde : classeurs, devis froissés, cartes de visite, catalogues de meubles. Le petit tas : une clé, un contrat, une tasse posée pour un client.

## Deux exemples du bon ton
**Une agence parle à un patron.** « Votre lundi, / vu de face. » / à gauche « Les devis sans réponse » / à droite « Les clients prêts »

**Un client parle à ses clients.** « Deux ans de recherche. / Une visite. » / à gauche « Les catalogues » / à droite « Votre plan »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Deux tas qui se ressemblent.
- Un reproche (« Vous perdez de l'argent »).
- Dettes, santé, argent perdu promis comme gagné.
- Plus de deux tas.

## Le dernier contrôle
Couvre les textes : comprend-on encore l'idée ?

## Application dans l’Usine

**Rôle** Faire sentir une différence sans fabriquer de statistique.

**Entrées** Accumulation familière de la cible, résultat recherché et retours du client sur les comparaisons trompeuses.

**Étapes** Choisir deux objets liés au même projet. Montrer la quantité à gauche et la décision à droite sur une même table avec une même lumière. Donner à chaque côté son propre libellé.

**Sortie** Dans la création JSON, `textes` avec `titre` (2 lignes, 24 signes), `gauche` (1 à 2 lignes, 22 signes), `droite` (1 à 2 lignes, 22 signes). 22 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `gauche`, `droite` en anglais.

**Garde-fous** Ne pas suggérer un taux de conversion mesuré. Aucun document identifiable, montant de perte supposé ou reproche personnel.

**Bon exemple** « Avant la pose / du portail » avec « Les catalogues » face à « Le plan retenu ».

**Mauvais exemple** « 90 % de vos devis sont perdus » à partir de la taille des piles.

**Contrôle** Comparer les deux scènes et les deux légendes, puis écarter toute proportion présentée comme une mesure réelle.
