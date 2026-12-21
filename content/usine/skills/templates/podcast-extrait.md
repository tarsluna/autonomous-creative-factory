---
name: podcast-extrait
description: "Écrire et produire un extrait de podcast de fiction de 14 s : deux personnes inventées devant des micros, une question, une réponse à contre-pied, sous-titres, carte finale. Aucune vraie émission imitée."
steps: [brief, production, qa]
---

# L'extrait de podcast (`podcast-extrait`)

**Rôle** Faire entendre une objection et son explication dans un studio fictif.
**Entrées** Niche et offre client, objection récurrente, historique des arguments mal compris et retours de relecture.
**Étapes** Transformer cette objection en question courte. Faire porter la réponse sur un détail du métier que les plans peuvent montrer.
**Sortie** JSON avec une `question`, deux lignes de `reponse`, trois requêtes dans `broll` et des descriptions distinctes de chaque personne.
**Garde-fous** Aucun titre professionnel inventé ni argument d’autorité. Si la cause reste incertaine, formuler une possibilité.
**Bon exemple** « Le client hésite sur le prix ? » « Il hésite parfois sur la taille. » « Le plan au sol aide à se projeter. »
**Mauvais exemple** « Une étude exclusive vient de le prouver. »
**Contrôle** Lire les trois phrases sans le décor. L’argument doit rester crédible sans micro ni caution extérieure.

## Quand l'utiliser
- Quand l'idée est une **opinion à contre-pied** sur le métier (« Le problème n'est pas votre showroom. »).
- Quand il faut du sérieux sans tourner : le décor de studio donne du poids à une phrase.
- Pas pour un témoignage client, ni pour citer une étude.

## Découpage
| Temps | Image | Son |
|---|---|---|
| 0 à 3,5 s | Plan large de profil : deux personnes, deux micros sur bras, studio chaleureux | L'hôte pose la question |
| 3,5 à 12 s | Coupe franche : plan serré sur l'invité, micro au premier plan | La réponse, en deux temps : le contre-pied, puis la raison |
| 12 à 14 s | Retour plan large : l'hôte hoche la tête, petit rire | Un rire bref, sans parole ajoutée |
| 14 à 17 s | Carte finale | Fin de la musique |

Sous-titres courts pendant tout le film, calés sur la voix entendue. Au montage, le b-roll couvre le milieu : le studio se voit au début et à la fin.

## B-roll : au moins la moitié du film
**Face caméra IA : au moins 50 % de b-roll, Pexels d'abord si connecté.** Sinon, utiliser Wikimedia Commons en CC0 sans clé. Garder un sujet distinctif dans chaque recherche, sans marque ni nom de client. Le visage ouvre et conclut. La voix continue sur les gestes. Si la réponse laisse le temps, revenir brièvement au visage entre deux gestes. Reprendre l’objet nommé, la lumière et le lieu. Aucun autre visage, aucune caution client. Sans plan adapté, le visage reste à l’image et le montage le signale. Sous-titres courts, bouche dégagée et aucun titre de contexte. Fond musical local discret dès le premier insert.

## Les textes, champ par champ
| Clé | Type, longueur | Ce qu'il faut écrire |
|---|---|---|
| `etiquette` | texte, 34 signes | La cible en capitales |
| `question` | texte, 80 signes | La question de l'hôte, naïve et directe. 13 mots au plus |
| `reponse` | lignes, 2 lignes de 110 signes | Ligne 1 : le contre-pied. Ligne 2 : la raison, concrète. 30 mots en tout |
| `titre` | lignes, 2, 26 signes | Carte finale : la phrase à retenir |
| `offre` | lignes, 1 ou 2, 46 signes | Résultat des faits, garantie des faits |
| `appel` | texte, 34 signes | L'action |

## Les scènes à décrire (en anglais)
- `invite` : âge, allure, vêtements, attitude. Quelqu'un du métier ou d'à côté, crédible, pas un mannequin.
- `hote` : âge, allure. Différent de l'invité au premier coup d'œil (âge, couleur de vêtement).
- `studio` : couleurs, matières, lumière. Aucun logo, aucun nom d'émission, aucune enseigne lumineuse à texte.
- `broll` : une recherche vidéo en anglais par phrase dite (question, réponse ligne 1, ligne 2), séparées par « | », 2 à 6 mots : `two shop windows on a street | hand scrolling a smartphone at home | customers entering a shop`.

## Variantes par marché
- **Une agence vers un métier** : l'invité explique la différence entre deux confrères. Le résultat est dans l'unité du métier.
- **Client vers ses acheteurs** : l'invité explique comment bien choisir (un artisan, une bague, un centre) ; la carte donne le nom de la boutique.
- **Anglais** : même structure, question de 12 mots, réponse de 28 mots.
- **Santé, audition, laser** : aucun conseil médical, aucune promesse de résultat ; l'invité parle de l'accueil et de la démarche. Jamais de blouse blanche.

## Interdits et conformité
- Jamais une vraie émission, un vrai animateur, un vrai expert, ni quelqu'un qui leur ressemble.
- Jamais de titre (« docteur », « expert ») ni de chiffre attribué à une étude.
- Jamais de témoignage : l'invité n'est pas un client.
- Personnes photoréalistes générées : libellé IA de Meta et ligne « Mise en scène. Personnages générés par IA. » dans le texte de l'annonce.

## Contrôle qualité
1. Écouter : deux voix bien différentes, français naturel, aucune phrase coupée.
2. La bouche de l'invité suit toute la réponse ; l'hôte ne bouge pas les lèvres pendant la réponse.
3. Mêmes personnes et mêmes vêtements dans les trois plans.
4. Aucun texte ni logo dans le studio.
5. La phrase de la carte finale est celle qu'on retient de la réponse.

## Qui écrit quoi
Le rédacteur écrit les textes et les scènes ci-dessus, rien d'autre. La consigne finale du film, les réglages du moteur, l'habillage et la carte sont écrits par le template (`src/lib/usine/templates-video.ts`).

Sans banque, le montage illustre les objets nommés ou revient au visage. Ne rien inventer.

Voix finale ElevenLabs. Respecter les mots et la langue du brief. Une voix par rôle.
