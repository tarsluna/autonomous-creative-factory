# La notice de montage

## L'idée
Une page de notice en dessins au trait : trois cases presque sans mots disent comment ça se passe avec la marque. Compris en deux secondes, et on sourit.

## Pourquoi ça marche
Le parcours en étapes tourne chez 8 annonceurs en France, jusqu'à 148 jours (piscines) ; un vendeur de demandes pour installateurs résume son offre en trois étapes dessinées. La notice de meuble est l'image que tout le monde associe à « simple ».

## Quand s'en servir
Offre dont le déroulé rassure : cuisine, dressing, maison neuve, piscine, crédit, appareil auditif. Pour un patron : on cible, on vérifie, vous vendez.

## La composition
Vue de dessus, une page de notice sur un parquet, le coin d'un carton. Dessins au trait noir, bonhomme à tête ronde sans visage, trois cases en colonne avec un numéro entouré, la légende à droite. Le titre en haut.

## Les textes
- **Titre** (`titre`) : ce qu'on « monte », avec humour : « Votre dressing, mode d'emploi ».
- **Étapes** (`etapes`) : trois légendes de trois à six mots, dans l'ordre. Les numéros 1, 2, 3 sont dessinés par le gabarit : ne pas les écrire.

## La scène
Trois scènes, `etape1`, `etape2`, `etape3` : un geste simple chacune. « the figure measures a wall with a tape », « the figure points at a kitchen drawing », « the figure sits at the finished kitchen, arms raised ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « Votre agenda, mode d'emploi » / « On cible votre zone » / « On vérifie chaque demande » / « Vous rappelez, vous vendez »

**Un client parle à ses clients.** « Votre dressing, mode d'emploi » / « On mesure chez vous » / « On dessine avec vous » / « On pose, vous rangez »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Les codes d'une marque de meubles connue (nom, clé, bonhomme reconnaissable).
- Des références de pièces.
- Plus de trois cases.
- Un visage au bonhomme.

## Le dernier contrôle
Les trois cases se suivent-elles dans le bon ordre ? Chaque légende se lit-elle à 375 pixels de large ?

## Application dans l’Usine

**Rôle** Rendre concrètes trois étapes du parcours client.

**Entrées** Parcours réel, acteur de chaque étape, prérequis et incompréhensions signalées dans les relectures d’onboarding.

**Étapes** Choisir trois actions consécutives. Écrire le verbe et l’objet en premier. Décrire pour chaque vignette le résultat visible transmis à la suivante.

**Sortie** Dans la création JSON, `textes` avec `titre` (chaîne, 30 signes), `etapes` (3 lignes, 26 signes). 26 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `etape1`, `etape2`, `etape3` en anglais.

**Garde-fous** Ne pas sauter une autorisation, présenter l’achat comme automatique ou inventer un délai. Préférer une étape de choix à une vente conclue.

**Bon exemple** « Apportez vos mesures / Étudions le plan / Choisissez les façades » avec trois scènes distinctes si ce parcours existe.

**Mauvais exemple** « Demandez / Signez / Réussissez » avec trois copies de la même scène.

**Contrôle** Vérifier l’ordre des actions et la correspondance de chaque dessin avec sa légende.
