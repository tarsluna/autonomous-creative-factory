# La liste presque cochée

## L'idée
La liste du projet : tout est coché au stylo sauf une ligne, entourée deux fois. Ce qui manque, c'est l'offre.

## Pourquoi ça marche
La liste à cocher avec la ville tient 342 jours en France ; une checklist de déménagement tient 213 jours ; une photographe de mariage coche robe, salle, traiteur et fleurs, et laisse sa ligne vide (65 jours). Le cerveau veut finir la liste.

## Quand s'en servir
Tout projet en étapes : mariage, maison, piscine, déménagement, saison, rentrée. Pour un patron : la liste de la saison.

## La composition
Vue un peu au-dessus, une page de bloc-notes lignée posée sur la table du projet, un stylo bleu à côté. Titre souligné, coches faites à la main, la dernière ligne sans coche, entourée deux fois, une petite flèche et une note.

## Les textes
- **Titre** (`titre`) : le nom de la liste : « Mariage », « Avant l'été ».
- **Lignes cochées** (`faits`) : trois ou quatre étapes déjà faites, courtes.
- **Ce qui manque** (`manque`) : la seule ligne non cochée, c'est l'offre.
- **Note** (`note`, facultatif) : un mot près du cercle.

## La scène
Dire la table et deux objets du projet : « a kitchen table with a coffee cup and a fabric swatch, morning light ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « Cette saison » / « Refaire le site » / « Former l'équipe » / « Commander le stock » / « Trouver les clients » / « on s'en occupe »

**Un client parle à ses clients.** « Mariage » / « Robe » / « Salle » / « Traiteur » / « Les alliances » / « on vous attend »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Des cases imprimées ou des coches d'application : fausse interface.
- Une ligne manquante qui n'est pas l'offre.
- Plus de cinq lignes.
- Une écriture trop serrée.

## Le dernier contrôle
La dernière ligne est-elle la seule sans coche, et bien entourée ? Tout se lit-il, sans faute ?

## Application dans l’Usine

**Rôle** Isoler la prochaine étape utile d’un projet.

**Entrées** Parcours usuel, prérequis, prestation du client et oublis signalés pendant les relectures.

**Étapes** Placer trois ou quatre préparatifs avant l’intervention. Cocher uniquement ces étapes sur papier. Entourer le manque et réserver une éventuelle note à son traitement.

**Sortie** Dans la création JSON, `textes` avec `titre` (chaîne, 26 signes), `faits` (3 à 4 lignes, 24 signes), `manque` (chaîne, 26 signes), `note` (chaîne, 26 signes, facultatif). 32 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucune information privée présentée comme déjà connue. Ne pas cocher une autorisation non obtenue ou afficher des cases interactives.

**Bon exemple** « Projet de terrasse / Observer le soleil / Mesurer l’espace / Choisir l’usage » puis « Faire dessiner le plan » entouré.

**Mauvais exemple** Afficher « Crédit accepté » comme une démarche déjà accomplie par le lecteur.

**Contrôle** Comparer l’ordre des préparatifs et vérifier que seule l’étape apportée par l’offre reste ouverte.
