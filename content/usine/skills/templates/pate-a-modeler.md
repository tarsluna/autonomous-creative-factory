---
name: pate-a-modeler
description: "Écrire et produire une pub en pâte à modeler animée image par image de 10 s : le petit monde du métier, modelé à la main, se remplit sous nos yeux. Un seul plan, bruitages doux, carte d'offre."
steps: [brief, production, qa]
---

# Le métier en pâte à modeler (`pate-a-modeler`)

**Rôle** Raconter le passage d’un décor prêt à un lieu animé par petites actions successives.
**Entrées** Niche, offre client, objets faciles à modeler et retours de relecture sur l’identité du métier.
**Étapes** Réduire le décor à quelques formes. Compter les arrivées, indiquer leur trajectoire, marquer la fin avec le geste du personnage.
**Sortie** JSON de la carte et une seule description anglaise dans `scenes.plan`, avec état initial et état final.
**Garde-fous** Les quantités de figurines ne sont jamais des chiffres de vente. Éviter les miniatures d’enseignes réelles.
**Bon exemple** Le tablier de l’artisan se tourne vers la porte. Des rouleaux de tissu arrivent un par un et se rangent sur le présentoir.
**Mauvais exemple** Un écran affiche le montant des ventes en chiffres de pâte puis des personnages tristes disparaissent.
**Contrôle** Vérifier la place disponible pour chaque pièce et le maintien de la texture mate du premier au dernier geste.

## Quand l'utiliser
- Pour montrer un résultat (le lieu qui se remplit) avec douceur et humour.
- Quand la marque veut paraître proche, artisanale, pas « agence ».
- Pas pour une offre de luxe qui exige une image précieuse (prendre `asmr-matiere`).

## Découpage
| Temps | Image | Son |
|---|---|---|
| 0 à 2 s | Le décor miniature, vide, déjà en léger mouvement (un rideau en pâte se lève) | Petits bruits de pâte |
| 2 à 7 s | Les éléments arrivent un à un, en saccades : un personnage, puis deux, des pastilles sur l'agenda, des objets sur le comptoir | Un « pop » doux par arrivée |
| 7 à 10 s | Le lieu est plein, tout le monde bouge un peu, le patron en pâte lève les bras | Clochette |
| 10 à 13 s | Carte finale | |

## Les textes, champ par champ
Pas de texte dans le film. Seule la carte parle.

| Clé | Type, longueur | Ce qu'il faut écrire |
|---|---|---|
| `etiquette` | texte, 34 signes | La cible en capitales |
| `titre` | lignes, 2 ou 3, 26 signes | Ce que le film vient de montrer, dit simplement |
| `offre` | lignes, 1 ou 2, 46 signes | Résultat des faits, garantie des faits |
| `appel` | texte, 34 signes | L'action |

Bons exemples (`titre`)
- « Une boutique qui se remplit, / ça se prépare. »
- « Samedi complet. / Fait main. »

Mauvais exemples
- « Trop mignon, non ? » : parle du film, pas de la cible.
- Un titre technique (« Acquisition multicanale ») sous un film en pâte à modeler : le ton casse.

## Les scènes à décrire (en anglais)
- `plan` : le décor miniature (quelle boutique, quelles couleurs de pâte), ce qui arrive et dans quel ordre, l'état final. Compter les éléments : « three small clay customers », « six coloured clay dots on the diary ».

Idées par métier : cuisiniste, une cuisine miniature où des couples en pâte viennent s'asseoir à l'îlot ; joaillier, un plateau d'alliances en pâte que des petites mains viennent choisir ; centre laser, un planning mural en pâte dont les cases se colorent ; véranda, une maison en pâte à laquelle une verrière vient se coller ; jets privés, un petit avion en pâte qui se pose sur un tarmac miniature où attend une file de valises.

## Variantes par marché
- **Une agence vers un métier** : le lieu du patron se remplit de clients en pâte.
- **Client vers ses acheteurs** : l'objet désiré se construit en pâte sous les yeux de l'acheteur (la cuisine qui s'assemble, la bague qui se pose dans l'écrin).
- **Anglais** : rien ne change dans le film.
- **Santé, audition, laser** : le planning ou la salle d'attente en pâte ; aucun corps, aucun appareil.

## Interdits et conformité
- Aucun texte ni chiffre modelé : le modèle les déforme.
- Aucune ressemblance avec des personnages de pâte à modeler connus.
- Pas de personnage triste ou en colère.
- Animation évidente : pas de risque de tromperie ; libellé IA de Meta conseillé.

## Contrôle qualité
1. La matière reste de la pâte du début à la fin (pas de passage au plastique lisse).
2. Le mouvement est saccadé mais lisible ; aucun élément ne fond ou ne disparaît.
3. Le nombre d'éléments à la fin correspond à la scène écrite.
4. Aucun texte parasite.
5. Le métier se reconnaît à la dernière image.

## Qui écrit quoi
Le rédacteur écrit les textes et les scènes ci-dessus, rien d'autre. La consigne finale du film, les réglages du moteur, l'habillage et la carte sont écrits par le template (`src/lib/usine/templates-video.ts`).
