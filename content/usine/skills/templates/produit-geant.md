---
name: produit-geant
description: "Écrire et produire une pub « objet géant en ville » de 8 à 10 s : l'objet du métier, immense, posé dans une rue française, filmé comme au téléphone par un passant. Un seul plan, puis la carte d'offre."
steps: [brief, production, qa]
---

# L'objet géant en ville (`produit-geant`)

**Rôle** Rendre une offre visible par un objet démesuré clairement fictif.
**Entrées** Niche, produit ou outil emblématique du client, promesse réelle et retours de relecture sur la crédibilité de l’échelle.
**Étapes** Fixer la base au sol, donner une référence de taille, faire lever le regard puis ramener la chute à une action réaliste.
**Sortie** JSON avec carte et `scenes.plan` en anglais. Préciser matière, hauteur, comparaison avec un adulte et ombre de contact.
**Garde-fous** Ne jamais présenter la scène comme un événement local réel. Choisir une place dégagée sans risque ni monument identifiable.
**Bon exemple** Un dé à coudre de huit mètres posé sur le parvis, un banc à sa base et des reflets changeants sur le métal.
**Mauvais exemple** Un objet qui tombe sur des passants, présenté comme un fait divers de la veille.
**Contrôle** Contrôler la silhouette à deux distances. L’objet garde sa taille relative aux fenêtres et son ancrage pendant le mouvement.

## Quand l'utiliser
- Pour faire sourire et arrêter le pouce avec une image jamais vue du métier.
- Quand l'idée de l'offre est la **visibilité** : « Difficile de vous rater. »
- Pas pour expliquer, pas pour prouver. Et jamais pour faire croire à une vraie installation.

## Découpage
| Temps | Image | Son |
|---|---|---|
| 0 à 2 s | La rue, vue d'un trottoir, téléphone à la main. L'objet géant est déjà dans le cadre, en partie | La ville, des pas |
| 2 à 6 s | La caméra se lève et découvre l'objet en entier. Il fait une chose simple (il s'ouvre, il tourne, il brille) | Un souffle, un grincement lourd, des « oh » lointains |
| 6 à 8 s | Des passants s'arrêtent, lèvent la tête, l'un d'eux filme | Rires étouffés |
| 8 à 11 s | Carte finale | |

## Les textes, champ par champ
| Clé | Type, longueur | Ce qu'il faut écrire |
|---|---|---|
| `etiquette` | texte, 34 signes | La cible en capitales |
| `titre` | lignes, 2 ou 3, 26 signes | La chute : elle relie la taille de l'objet à l'offre |
| `offre` | lignes, 1 ou 2, 46 signes | Résultat des faits, garantie des faits |
| `appel` | texte, 34 signes | L'action |

Bons exemples (`titre`)
- « Il existe plus simple / pour qu'on vous remarque. »
- « Être vu, / sans bloquer la rue. »

Mauvais exemples
- « Incroyable mais vrai ! » : mensonge et point d'exclamation.
- « Vu à Lyon hier » : fait croire à un événement réel.
- Un titre qui n'a aucun rapport avec la taille ou la visibilité.

## Les scènes à décrire (en anglais)
- `plan` : l'objet (lequel, matière, couleur), sa hauteur en mètres à côté d'un adulte de 1,75 m, où il est posé, ce qu'il fait, comment réagissent les passants.
- Lieu : une place ou une rue de ville française **ordinaire** (immeubles en pierre, platanes, terrasse). Aucun monument, aucune enseigne.

Idées par métier : joaillier, un écrin de velours géant qui s'ouvre ; cuisiniste, un tiroir géant qui sort d'une façade et se referme en douceur ; audioprothésiste, un casque de chantier antibruit géant posé sur un kiosque (jamais un appareil auditif) ; véranda, une verrière géante qui se déplie au-dessus d'une place ; robes de mariée, un voile géant qui flotte entre deux immeubles ; jets privés, un avion en papier géant posé sur un rond-point.

## Variantes par marché
- **Une agence vers un métier** : l'objet est l'emblème du métier ; la chute parle de se faire remarquer des bons acheteurs.
- **Client vers ses acheteurs** : l'objet est celui que l'acheteur désire ; la chute dit où le trouver à taille réelle (« En vrai, il tient dans la main. Sur rendez-vous. »).
- **Anglais** : même film ; rue européenne neutre.
- **Santé, audition, laser** : jamais un appareil médical ni une partie du corps en géant.

## Interdits et conformité
- Aucun monument, aucune enseigne, aucune marque, aucun véhicule de marque reconnaissable.
- Aucune scène de danger, de dégât ou de panique.
- Ne jamais écrire ni laisser entendre que la scène a eu lieu (texte de l'annonce compris).
- Lieu photoréaliste et scène inventée : libellé IA de Meta à la mise en ligne.

## Contrôle qualité
1. L'objet garde la même taille et la même forme tout le plan.
2. Son ombre et ses reflets sont cohérents avec la lumière de la rue.
3. Aucun texte lisible sur les façades.
4. On reconnaît l'objet du métier en une seconde.
5. La chute de la carte fait le lien avec l'offre.

## Qui écrit quoi
Le rédacteur écrit les textes et les scènes ci-dessus, rien d'autre. La consigne finale du film, les réglages du moteur, l'habillage et la carte sont écrits par le template (`src/lib/usine/templates-video.ts`).
