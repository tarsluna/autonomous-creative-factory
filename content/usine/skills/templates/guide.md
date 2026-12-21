# Le guide posé

## L'idée
Un petit livret vrai, posé sur la table du métier, son titre bien lisible. On a envie de le feuilleter avant de comprendre que c'est une pub : il promet une réponse, pas une vente.

## Pourquoi ça marche
Le format éditorial le plus durable de nos recherches en France : 16 annonceurs, jusqu'à 1 185 jours en ligne (habitat, santé, placement). Les « top 10 » et les guides de saison tiennent aussi plus de 900 jours. Il se lit comme un service rendu.

## Quand s'en servir
Dès que la marque a un vrai document à donner : guide, catalogue, étude, carnet de réalisations. Achats réfléchis : cuisine, piscine, véranda, crédit, patrimoine, maison neuve, mariage. Pour un patron : le guide de l'agence sur son métier, s'il existe.

## La composition
Photo prise un peu au-dessus. Un livret A5 agrafé, couverture d'une couleur pleine, tourné de cinq degrés, occupe la moitié de l'image. Le titre est imprimé sur la couverture. La question est posée en haut, en grandes lettres blanches sur bandes noires. Rien d'autre.

## Les textes
- **Question** (`question`) : la question que la cible taperait dans un moteur de recherche, avec ses mots, en une ou deux lignes.
- **Titre du livret** (`titre`) : deux ou trois lignes courtes. Il promet une réponse précise (« Le guide / de la véranda / qui sert l'hiver »). Il vient des faits ou de la consigne.
- **Sous-titre** (`sous_titre`, facultatif) : pour qui, ou ce qu'on y trouve. « Offert » seulement si l'offre le dit.

## La scène
Dire la table du métier et deux objets vrais posés au bord, en anglais : « a light oak kitchen worktop, a folded tape measure and a coffee cup at the edge ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « Où trouver / de bons clients ? » / « Le guide / des agendas / pleins » / « Pour les paysagistes »

**Un client parle à ses clients.** « Véranda : / par où commencer ? » / « Le guide / de la véranda / qui sert l'hiver » / « Les questions à poser avant le devis »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un livret qui n'existe pas chez la marque.
- « Offert » ou « gratuit » sans que l'offre le dise.
- Une couverture chargée : photo, logo, badge, sommaire.
- Un titre racoleur (« le secret que personne ne dit »).

## Le dernier contrôle
Lit-on le titre du livret à 375 pixels de large ? La question est-elle celle de la cible, avec ses mots ? Le livret existe-t-il vraiment ?

## Application dans l’Usine

**Rôle** Mettre en scène un livret que le lecteur peut réellement obtenir.

**Entrées** Titre officiel, sommaire, mode d’accès, offre du client et questions mal résolues dans les retours précédents.

**Étapes** Choisir une question à laquelle un chapitre répond. Reprendre le titre intégral dans son ordre sur deux ou trois lignes. Ajouter le public concerné seulement si cela aide à choisir.

**Sortie** Dans la création JSON, `textes` avec `question` (1 à 2 lignes, 26 signes), `titre` (2 à 3 lignes, 20 signes), `sous_titre` (chaîne, 40 signes, facultatif). 30 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Ne pas créer de guide, d’édition imprimée, d’accès libre ou de gratuité à partir d’une idée. Sans livret confirmé, laisser son titre vide pour correction.

**Bon exemple** Pour un catalogue réellement nommé « Les plans de cuisine », demander « Où placer l’îlot ? » si le catalogue traite cette question.

**Mauvais exemple** « Le guide offert des secrets de pose » inventé à partir d’une brochure commerciale.

**Contrôle** Associer la question à un passage du livret et vérifier que le mode d’accès existe.
