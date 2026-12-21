# Lequel est le vôtre ?

## L'idée
Quatre photos d'un même métier, quatre styles, une question. On cherche le sien avant de savoir que c'est une pub, et on le cherche longtemps.

## Pourquoi ça marche
La grille « lequel êtes-vous » tourne chez 8 annonceurs en France, jusqu'à 177 jours ; la grille de photos nommées (six rangements à avoir) tient plus de 120 jours chez un fabricant de dressings américain. On s'arrête pour se trouver.

## Quand s'en servir
Tout métier qui a des styles : cuisine, jardin, dressing, robe, bague, portail, véranda, poêle. Pour un patron : quatre façons de trouver ses clients, quatre agendas.

## La composition
Une grille de deux sur deux, photos vraies, même lumière, même hauteur d'appareil, séparées d'un filet blanc. Une petite étiquette blanche en haut à gauche de chaque photo. La question en très grandes lettres noires au-dessus, sur fond clair.

## Les textes
- **Question** (`question`) : « Lequel est le vôtre ? », ou la même question accordée (« Laquelle… ? »).
- **Étiquettes** (`etiquettes`) : quatre noms d'un ou deux mots, les mots de la cible, dans l'ordre : haut gauche, haut droite, bas gauche, bas droite.

## La scène
Les quatre scènes `photo1`, `photo2`, `photo3` et `photo4` montrent la même chose dans quatre styles, même angle, même heure : « a small modern kitchen in matt sage green, seen from the doorway ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « Lequel est le vôtre ? » / « Le carnet » / « Le tableur » / « Le salon pro » / « Le bouche-à-oreille »

**Un client parle à ses clients.** « Laquelle est la vôtre ? » / « Bohème » / « Épurée » / « Champêtre » / « Citadine »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Des cases, des coches, des numéros, un « votez » : un sondage dessiné est une fausse interface.
- Quatre photos de lumières ou d'angles différents.
- Une étiquette qui juge (« démodée ») ou qui vise une personne.
- Plus de quatre photos.

## Le dernier contrôle
Les quatre étiquettes sont-elles lisibles, sans faute, à la bonne place ? Les photos se ressemblent-elles assez pour être comparées ?

## Application dans l’Usine

**Rôle** Faciliter un choix entre quatre variantes réelles.

**Entrées** Catalogue actuel, critère de choix cité par les clients et variantes jugées trop proches en relecture.

**Étapes** Fixer un seul axe de comparaison. Placer les options dans l’ordre haut gauche, haut droite, bas gauche, bas droite. Maintenir distance, lumière et angle, modifier une caractéristique observable.

**Sortie** Dans la création JSON, `textes` avec `question` (chaîne, 26 signes), `etiquettes` (4 lignes, 16 signes). 18 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `photo1`, `photo2`, `photo3`, `photo4` en anglais.

**Garde-fous** Sans quatre variantes attestées, ne pas compléter le catalogue. Éviter les cases de vote, les prix et les classements.

**Bon exemple** Pour quatre finitions disponibles, « Quel aspect choisir ? / Mat / Satiné / Brossé / Poli » sur le même métal.

**Mauvais exemple** « Gris / Petit / Meilleur prix / Indispensable », mélange de couleur, taille et slogans.

**Contrôle** Relier chaque photo à son étiquette et vérifier que les quatre réponses portent sur le même critère.
