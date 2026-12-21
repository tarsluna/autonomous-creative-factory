# La petite annonce

## L'idée
Une page de petites annonces du journal local, une seule entourée au feutre rouge : « Cherche » ou « Vends ».

## Pourquoi ça marche
C'est la variante de notre meilleure publicité (la lettre « Nous recherchons », première dans 6 ensembles sur 8). L'avis de recherche est le format le plus repris en France (18 annonceurs, jusqu'à 568 jours), et des audioprothésistes l'impriment en « gazette » (quatre versions).

## Quand s'en servir
Exclusivité par ville, recrutement de premiers clients, projet précis. « VENDS » pour l'humour (« Vends vieille cuisine, cause projet »).

## La composition
Gros plan d'une page de journal, papier journal, des dizaines de petites annonces floues en colonnes. Une seule, au centre, nette et plus grande, entourée au feutre rouge avec une petite flèche.

## Les textes
- **Premier mot** (`rubrique`) : « CHERCHE », « RECHERCHE » ou « VENDS ».
- **Annonce** (`annonce`) : deux à quatre lignes, style télégraphique. Lieu et nombre seulement s'ils sont dans les faits.
- **Contact** (`contact`) : « Écrire à … », le nom de la marque.

## La scène
Dire où le journal est posé : « the zinc counter of a village café, an espresso cup and a pen ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « CHERCHE » / « Cuisiniste sérieux / pour projets prêts à signer. / Agenda libre souhaité. » / « Écrire à l'agence »

**Un client parle à ses clients.** « VENDS » / « Vieille cuisine, bon état, / cause projet neuf. » / « Écrire à l'Atelier Bois Clair »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un numéro de téléphone ou un prix.
- Le nom d'un vrai journal.
- Une annonce de rencontre.
- Plusieurs annonces lisibles.

## Le dernier contrôle
L'annonce entourée est-elle la seule lisible ? Le premier mot est-il en capitales grasses ?

## Application dans l’Usine

**Rôle** Résumer un besoin de projet en annonce de quartier.

**Entrées** Niche, offre réelle, nom public, territoire et critères affinés à partir des retours commerciaux.

**Étapes** Choisir « CHERCHE » pour un projet ou « VENDS » pour un décalage clairement humoristique. Donner un critère métier, puis une façon de s’adresser à la marque.

**Sortie** Dans la création JSON, `textes` avec `rubrique` (chaîne, 12 signes), `annonce` (2 à 4 lignes, 30 signes), `contact` (chaîne, 28 signes). 30 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucun numéro, adresse ou prix. Écarter toute formulation ressemblant à une offre d’emploi ou à une annonce réelle portant sur un bien fictif.

**Bon exemple** « CHERCHE / Cuisine sous pente / à repenser / Écrire à Atelier Cèdre » pour une offre de conception.

**Mauvais exemple** « Recrute vendeurs immédiatement » avec un numéro personnel.

**Contrôle** Identifier le projet, distinguer la demande d’une embauche et conserver seulement un contact public sans coordonnées.
