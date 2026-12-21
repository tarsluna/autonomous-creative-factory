---
name: kinetic-typo
description: "Écrire une pub de typographie animée de 10 à 12 s rendue par le moteur Motion : quatre à six phrases courtes qui arrivent au rythme de la lecture, un mot d'accent, une bascule de couleur, la carte d'offre. Aucun crédit."
steps: [brief, production, qa]
---

# Les mots qui frappent (`kinetic-typo`)

**Rôle** Faire tenir le raisonnement dans le rythme des mots affichés.
**Entrées** Niche, offre client, termes familiers et dernières relectures sur les passages difficiles à lire.
**Étapes** Écrire trois constats puis deux ou trois lignes de réponse. Déplacer le mot porteur dans la réponse et supprimer les répétitions.
**Sortie** JSON avec `phrases` de cinq mots maximum par ligne, un `mot_fort` recopié dans la réponse, une carte et `scenes` vide.
**Garde-fous** Aucun signe de spectaculaire ajouté pour compenser une phrase faible. Un prix isolé ne doit pas servir de mot fort.
**Bon exemple** « Les devis attendent. / Le téléphone sonne. / Qui rappelle ? / Le suivi indique / la prochaine relance. » avec « relance ».
**Mauvais exemple** Mettre en relief « résultat » quand seule la première ligne emploie ce terme.
**Contrôle** Compter les mots après chaque coupure puis relire seulement les lignes en couleur pour vérifier la réponse.

## Quand l'utiliser
- Quand l'idée tient dans les mots : un contraste, un constat, une promesse chiffrée.
- Pour remplir un lot à coût nul, ou tester cinq accroches le même jour.
- Pas pour expliquer un mécanisme (prendre `tableau-blanc`).

## Découpage
Douze secondes : neuf de phrases, trois de carte. Chaque phrase reste à l'écran selon sa longueur.

| Temps | Écran |
|---|---|
| 0 à 5 s environ | Fond gris chaud. Les trois phrases du problème, l'une après l'autre, mot à mot. La troisième, la plus courte, marque un temps d'arrêt |
| vers 5 s | Coupe franche : le fond passe à la couleur d'accent |
| 5 à 9 s | Les phrases de réponse. Le `mot_fort` est en italique serif |
| 9 à 12 s | Carte finale : titre, offre, appel, marque |

## Les textes, champ par champ
| Clé | Type, longueur | Ce qu'il faut écrire |
|---|---|---|
| `etiquette` | texte, 34 signes | La cible en capitales |
| `phrases` | lignes, 4 à 6, 30 signes | Trois lignes de problème, puis deux ou trois de réponse. Une idée par ligne |
| `mot_fort` | texte, 16 signes | Un mot présent dans une des phrases de réponse, écrit à l'identique |
| `titre` | lignes, 2, 26 signes | Carte finale |
| `offre` | lignes, 1 ou 2, 46 signes | Résultat des faits, garantie des faits |
| `appel` | texte, 34 signes | L'action |

Bons exemples (`phrases`, pour des joailliers)
1. « Une bague en vitrine. »
2. « Trois personnes s'arrêtent. »
3. « Aucune n'entre. »
4. « Et si elles avaient rendez-vous ? »
5. « Avant même de passer la porte. »

Mauvais exemples
- « BOOSTEZ VOTRE CHIFFRE D'AFFAIRES » : capitales, jargon, aucune image mentale.
- Une phrase de 9 mots : elle ne tient pas sur deux lignes en 4:5.
- Six phrases qui disent la même chose : chaque ligne doit faire avancer.
- Un `mot_fort` qui n'est pas dans les phrases : le moteur ne le trouvera pas.

Règle d'écriture : lire les phrases à voix haute en tapant du doigt. Si le doigt hésite, la ligne est trop longue.

## Scènes
Aucune scène à décrire : le template n'utilise pas de modèle d'image.

## Variantes par marché
- **Une agence vers un métier** : le problème est une scène du métier en trois images mentales ; la réponse est le résultat, pas l'outil.
- **Client vers ses acheteurs** : le problème est une hésitation d'acheteur (« Vous comparez. Vous hésitez. Vous repoussez. ») ; la réponse est ce que la boutique fait de différent.
- **Anglais** : mêmes temps ; les phrases anglaises sont plus courtes, garder 4 à 5 lignes.
- **Santé, audition, laser** : pas de « vous souffrez de… » (Meta interdit de laisser entendre qu'on connaît l'état de santé du spectateur). Parler de la démarche, pas du symptôme.

## Interdits et conformité
- Ni emoji, ni point d'exclamation, ni hashtag, ni marque tierce.
- Aucun chiffre hors des faits ; la garantie seulement si elle existe.
- Jamais « je » au nom de la marque.
- Pas de son obligatoire : si une musique est ajoutée plus tard, elle doit être générée et tracée.

## Contrôle qualité
1. Chaque phrase tient sur deux lignes au plus dans les trois formats.
2. Chaque phrase reste lisible au moins 1,2 s après son dernier mot.
3. La coupe de couleur tombe entre la dernière phrase de problème et la première de réponse.
4. Le `mot_fort` est bien en italique et dans la phrase attendue.
5. Lecture sur un téléphone : le plus petit texte fait au moins 28 px sur 1080.

## Qui écrit quoi
Le rédacteur écrit les textes et les scènes ci-dessus, rien d'autre. La consigne finale du film, les réglages du moteur, l'habillage et la carte sont écrits par le template (`src/lib/usine/templates-video.ts`).
