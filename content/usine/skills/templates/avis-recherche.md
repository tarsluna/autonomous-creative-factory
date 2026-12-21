# L'avis de recherche

## L'idée
Une affichette scotchée dans la rue de la cible : on cherche quelqu'un de précis, ici. On ne vend rien, donc on lit. Le lecteur vérifie s'il correspond.

## Pourquoi ça marche
Le format le plus repris que nous ayons vu : 18 annonceurs en France et en Italie, jusqu'à 568 jours en ligne, décliné ville par ville par une grande enseigne. Chez nous, la lettre « Nous recherchons » a sorti des demandes à 19 €.

## Quand s'en servir
Offre locale, exclusivité par ville, recrutement de premiers clients, projet précis. Tous les métiers, y compris le luxe (carton crème sur un panneau de club).

## La composition
Une feuille blanche, imprimée à la maison, quatre bouts de scotch, des languettes à arracher dont deux manquent. Le mur dit le quartier. Le titre occupe à lui seul un tiers de la feuille.

## Les textes
- **Lieu** : la ville si on la connaît, sinon « Dans votre ville ».
- **Titre** : « On cherche » + qui. Le métier en entier : « un cuisiniste », pas « un partenaire ».
- **Critères** : trois conditions que la moitié des lecteurs n'a pas. C'est ce qui rend l'annonce crédible. Les meilleures parlent du planning, du type de projet, de la façon de travailler.
- **Gain** : une phrase, tirée de l'offre.

## La scène
La rue de la cible : devanture fermée, mur de pierre, vitrine d'un fournisseur, porte d'atelier, abribus. Toujours en plein jour, avec un détail du pays.

## Deux exemples du bon ton
**Une agence parle à un patron.** « NANTES ET ALENTOURS / On cherche un cuisiniste / De la place dès janvier / Aime dessiner sur mesure / Répond le jour même / Les demandes sont pour lui seul. »

**Un client parle à ses clients.** « QUARTIER DES CHARTRONS / On cherche deux cuisines à refaire / D'avant l'an 2000 / Travaux avant l'été / Propriétaires patients / Le plan en 3D est compris. »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un nombre absurde (« 300 personnes ») : on n'y croit pas.
- Des critères qui vont à tout le monde (« motivé », « sérieux »).
- Une tranche d'âge, un problème de santé, une fausse offre d'emploi.
- Une affiche trop jolie : elle doit avoir l'air faite par le patron.

## Le dernier contrôle
Le nombre est-il vrai ? Le métier est-il écrit en entier ? Un passant saurait-il en deux secondes s'il est concerné ?

## Application dans l’Usine

**Rôle** Qualifier un projet local par une affichette.

**Entrées** Métier et zone d’intervention, projets acceptés, exclusions commerciales et retours du client sur les mauvaises demandes.

**Étapes** Désigner le projet, puis trier par nature des travaux, degré de préparation et modalité attendue. Relier le gain à une prestation documentée. Sans ville, écrire « Dans votre ville ».

**Sortie** Dans la création JSON, `textes` avec `lieu` (chaîne, 28 signes), `titre` (2 à 3 lignes, 18 signes), `criteres` (3 lignes, 32 signes), `gain` (chaîne, 38 signes). 36 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Ne simuler ni recrutement salarié ni offre à durée limitée. Aucun critère démographique, seuil arbitraire ou territoire exclusif non confirmé.

**Bon exemple** « On cherche / un projet de / dressing » avec « Sous une pente / Mesures disponibles / Pose souhaitée ».

**Mauvais exemple** « On recrute cinq propriétaires de plus de 60 ans ».

**Contrôle** Vérifier que chaque critère qualifie un projet indépendamment des deux autres et que le gain ne figure pas parmi les critères.
