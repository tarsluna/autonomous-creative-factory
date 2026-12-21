# La photo façon Snapchat

## L'idée
Une photo de téléphone et une barre sombre avec une phrase. On croit voir la story d'un proche, et la phrase ne se comprend qu'avec la photo.

## Pourquoi ça marche
Le style est rare en publicité : deux annonceurs repérés, dont un à 275 jours. C'est un pari peu cher, à tester en 9:16. Il arrête parce qu'il ne dit pas ce qu'il vend.

## Quand s'en servir
Cibles jeunes ou familières : artisans, restaurateurs, coiffeurs, créateurs, décorateurs. Pour le luxe : la barre seule, sur un détail magnifique.

## La composition
Photo plein cadre, prise trop vite. Une seule barre noire translucide sur toute la largeur, une ligne blanche au centre. Rien d'autre.

## Les textes
- **Légende** : neuf mots au plus, en minuscules, sans point. Une pensée, pas une accroche. Elle contredit un peu la photo, ou l'avoue.

## La scène
Un moment que l'on n'aurait pas dû photographier : le café froid sur le capot, l'agenda barbouillé, le chien dans la cuisine en travaux, le bouquet sur le siège passager. Flash, contre-jour, flou léger permis.

## Deux exemples du bon ton
**Une agence parle à un patron.** « lundi 8 h et l'agenda est déjà plein » sur un comptoir encombré, un café, la lumière du matin.

**Un client parle à ses clients.** « elle a dit oui au plan en huit minutes » sur deux mains et un plan de cuisine.

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Le fantôme, le minuteur, un pseudo, un emoji, un bouton.
- Une phrase de vente ou une promesse.
- Une photo de studio.
- Deux phrases.

## Le dernier contrôle
Un ami enverrait-il vraiment cette photo avec cette phrase ?

## Application dans l’Usine

**Rôle** Raconter un instant de métier avec une légende brève.

**Entrées** Détail incongru du quotidien, ton du client et retours sur le degré de familiarité des stories précédentes.

**Étapes** Décrire une action saisie au téléphone. Retirer de la légende tout ce que la photo montre déjà. Garder l’implicite qui donne un sens à la scène.

**Sortie** Dans la création JSON, `textes` avec `barre` (chaîne, 48 signes). 14 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Ne jamais copier une publication privée ou donner un nom de plateforme. Exclure explication commerciale, délai et faux témoignage.

**Bon exemple** Devant un tablier rempli d’échantillons, « elle voulait juste voir une couleur ».

**Mauvais exemple** « Découvrez notre nouvelle collection de cuisines. »

**Contrôle** Compter au plus neuf mots, tout en minuscules sans point final, puis vérifier que le sourire dépend de la photo.
