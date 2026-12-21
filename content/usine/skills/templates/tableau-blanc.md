---
name: tableau-blanc
description: "Écrire une pub « tableau blanc » de 18 à 22 s : un trait qui se dessine, trois étapes reliées par des flèches, une voix off facultative, la carte d'offre. Rendue par le moteur Motion, texte exact."
steps: [brief, production, qa]
---

# Le dessin qui explique (`tableau-blanc`)

**Rôle** Expliquer une méthode en trois dessins qui se lisent de gauche à droite.
**Entrées** Niche, offre du client, déroulé confirmé et retours de relecture sur les étapes confondues.
**Étapes** Partir du résultat recherché pour choisir la question. Identifier un geste et un objet différent pour chaque étape.
**Sortie** JSON avec `question`, trois paires `etapes` de titre et texte, carte et trois dessins décrits en anglais dans le même ordre.
**Garde-fous** Aucune étape de prestation non confirmée. Garder les mots dans les légendes du code et les objets dans les dessins.
**Bon exemple** « Mesurer » accompagné de « Les dimensions de votre pièce » et du dessin d’un mètre déplié.
**Mauvais exemple** « Optimisation » puis « Optimisation de la solution » accompagnés d’un nuage abstrait.
**Contrôle** Imaginer les légendes permutées. Si les dessins conviennent encore à chaque étape, préciser les objets.

## Quand l'utiliser
- Quand la cible ne comprend pas encore **comment** l'offre produit le résultat.
- Pour une offre avec un parcours clair : avant, pendant, après ; ou étape 1, 2, 3.
- Pas pour un simple constat (prendre `kinetic-typo`) ni pour une émotion (prendre un film).

## Découpage
| Temps | Écran |
|---|---|
| 0 à 2,5 s | Papier ivoire. La question s'écrit en haut, soulignée d'un trait |
| 2,5 à 7 s | Dessin 1 se trace à gauche (ou en haut en 9:16), son titre s'écrit, son texte apparaît |
| 7 à 8 s | Une flèche se trace vers le dessin suivant |
| 8 à 12,5 s | Dessin 2, son titre, son texte |
| 12,5 à 13,5 s | Deuxième flèche |
| 13,5 à 18 s | Dessin 3, entouré d'un cercle à la couleur d'accent |
| 18 à 21 s | Carte finale |

Le film est muet : tout se lit.

## Les textes, champ par champ
| Clé | Type, longueur | Ce qu'il faut écrire |
|---|---|---|
| `etiquette` | texte, 34 signes | La cible en capitales |
| `question` | texte, 44 signes | La question que se pose la cible. Commence par « Comment » ou « Pourquoi » |
| `etapes` | paires, 3 exactement : titre 18 signes, texte 44 signes | Le titre est un verbe à l'infinitif ou un nom ; le texte dit ce qui se passe, vu de la cible |
| `titre` | lignes, 2, 26 signes | Carte finale |
| `offre` | lignes, 1 ou 2, 46 signes | Résultat des faits, garantie des faits |
| `appel` | texte, 34 signes | L'action |

Bons exemples
- `question` : « Comment remplir un agenda sans vitrine ? »
- `etapes` : « Montrer » / « Vos réalisations, devant ceux qui cherchent » ; « Trier » / « Seules les vraies demandes arrivent » ; « Recevoir » / « Le rendez-vous est déjà pris »

Mauvais exemples
- `question` : « Notre méthode » : ce n'est pas une question, personne ne se la pose.
- Titre d'étape : « Optimisation du tunnel » : jargon.
- Quatre étapes : le format n'en porte que trois.
- Un texte d'étape qui parle de l'outil (« On configure le formulaire ») au lieu de ce que la cible reçoit.

## Les scènes à décrire (en anglais)
- `dessin1`, `dessin2`, `dessin3` : un dessin au trait par étape, 8 à 15 mots chacun. Des objets simples du métier : une vitrine, un téléphone, une poignée de main, un agenda, une porte. Jamais de texte dans le dessin, jamais de visage détaillé.

## Variantes par marché
- **Une agence vers un métier** : les trois étapes sont montrer, trier, recevoir (ou les mots des faits). Le résultat est dans l'unité du métier : rendez-vous, essayages, bilans, visites.
- **Client vers ses acheteurs** : les trois étapes sont le parcours de l'acheteur chez le client (prendre rendez-vous, être reçu, repartir avec…).
- **Anglais** : police d'écriture identique, textes plus courts.
- **Santé, audition, laser** : pas de dessin de corps ni d'oreille appareillée ; dessiner le lieu et l'accueil.

## Interdits et conformité
- Pas de main qui dessine générée par un modèle vidéo (rendu faux, déjà rejeté ailleurs) : le trait se trace seul.
- Aucun chiffre hors des faits. Aucune promesse de résultat dans un titre d'étape.
- Ni emoji, ni marque tierce, ni logo d'un réseau social.

## Contrôle qualité
1. Les trois dessins ont le même trait (même épaisseur, même style).
2. Chaque titre est lisible avant que le dessin suivant commence.
3. Sans le son, l'explication se comprend.
4. En 9:16, rien dans les 14 % du haut ni les 20 % du bas.
5. Avec la voix : chaque étape commence au mot qui la nomme.

## Qui écrit quoi
Le rédacteur écrit les textes et les scènes ci-dessus, rien d'autre. La consigne finale du film, les réglages du moteur, l'habillage et la carte sont écrits par le template (`src/lib/usine/templates-video.ts`).
