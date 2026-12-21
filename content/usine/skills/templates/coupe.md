# La coupe dessinée

## L'idée
Le produit coupé en deux comme dans un manuel scolaire, et trois traits qui montrent ce qu'on ne voit jamais. On comprend, donc on croit.

## Pourquoi ça marche
Le schéma pédagogique tient 440 jours en France ; plan, coupe et schéma étiqueté tournent chez 5 annonceurs américains ; un installateur de douches pour seniors annote sa photo de quatre bulles, en deux versions. Montrer l'intérieur prouve le savoir-faire sans le dire.

## Quand s'en servir
Quand la qualité est cachée : terrasse, piscine, poêle et conduit, véranda, portail motorisé, dressing, maison neuve, alarme. Pour un patron : la coupe d'une campagne (ciblage, vérification, suivi).

## La composition
Une planche de vieux manuel scolaire : trait noir précis, couleurs plates et douces, hachures légères, papier blanc cassé. L'objet coupé au centre, trois traits fins vers trois étiquettes dans les marges. Titre en haut, une phrase en italique en bas.

## Les textes
- **Titre** (`titre`) : ce qu'on regarde, une ou deux lignes : « Ce qu'il y a sous / une terrasse qui dure ».
- **Repères** (`reperes`) : trois éléments cachés, chacun en deux à cinq mots avec ce qu'il change.
- **Chute** (`chute`) : une phrase qui relie à la marque.

## La scène
Dire ce qu'on coupe et les couches, de haut en bas, en anglais : « a wooden deck on joists, a gravel bed, a geotextile sheet, compacted soil ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « Ce qu'il y a sous / un agenda plein » / « Une cible choisie » / « Des demandes vérifiées » / « Un suivi chaque semaine » / « Le travail qu'on ne voit pas. »

**Un client parle à ses clients.** « Ce qu'il y a sous / une terrasse qui dure » / « Lambourdes : pas de creux » / « Gravier : l'eau s'en va » / « Toile : pas d'herbe » / « Tout ce qu'on voit tient à ça. »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un corps, un organe, une peau, une oreille.
- Une mesure ou une cote absente des faits.
- Plus de trois étiquettes.
- Un rendu 3D brillant : c'est un dessin de manuel.

## Le dernier contrôle
Les trois étiquettes pointent-elles sur la bonne partie ? Se lisent-elles ? Le dessin reste-t-il simple ?

## Application dans l’Usine

**Rôle** Révéler la fonction de trois éléments cachés.

**Entrées** Description du produit, composants confirmés, bénéfices étayés et erreurs de dessin remontées par le client.

**Étapes** Identifier trois pièces visibles dans une même coupe. Les ranger dans l’ordre du dessin, relier chacune à un usage et garder de la place pour les traits.

**Sortie** Dans la création JSON, `textes` avec `titre` (1 à 2 lignes, 26 signes), `reperes` (3 lignes, 30 signes), `chute` (chaîne, 40 signes). 30 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucun organe, mesure supposée, coefficient de performance ou composant absent de la fiche. Sans bénéfice prouvé, donner uniquement le rôle observable.

**Bon exemple** Pour un tiroir équipé, « Coulisse pour guider / Butée pour arrêter / Amortisseur pour freiner ».

**Mauvais exemple** « Isolation parfaite » sur une couche qui ne figure dans aucun document.

**Contrôle** Vérifier trois traits vers trois composants distincts et retrouver leur fonction dans la fiche.
