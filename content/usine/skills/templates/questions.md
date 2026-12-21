# Les questions qu'on se pose

## L'idée
Quelqu'un pense à son projet, de dos ; trois questions flottent autour de sa tête dans des nuages dessinés. On reconnaît les siennes, et la réponse arrive en bas.

## Pourquoi ça marche
Les bulles de questions autour d'une personne tournent en France dans la banque (deux versions, 72 jours) ; un courtier tient 110 jours avec une seule question en bulle ; la question suivie de sa réponse tourne chez 5 à 6 annonceurs américains. On se reconnaît dans ses propres questions.

## Quand s'en servir
Achats qui font douter : crédit, patrimoine, maison neuve, piscine, véranda, mariage, appareil auditif, vétérinaire. Pour un patron : les questions du lundi matin.

## La composition
Photo plein cadre : une personne vue de dos dans le lieu de son projet. Trois nuages de pensée blancs, dessinés à la main, autour de sa tête, avec leurs petits ronds. La réponse sur une bande de papier en bas.

## Les textes
- **Questions** (`questions`) : trois questions que la cible se pose vraiment, avec ses mots, courtes.
- **Réponse** (`reponse`) : une phrase, comment la marque répond aux trois.

## La scène
Dire qui, de dos, et où : « a man in his forties seen from behind, hands on his hips, facing an empty sloping back garden in late afternoon ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « Qui va rappeler ? » / « Ça vaut le coup ? » / « Et si personne ne vient ? » / « On répond aux trois au premier appel. »

**Un client parle à ses clients.** « Par où on commence ? » / « C'est long ? » / « Et l'hiver ? » / « Un rendez-vous, trois réponses. »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un visage ; une personne présentée comme un client ou le patron.
- Des bulles de messagerie : fausse interface.
- Une question sur la santé, l'âge, le poids ou l'argent d'une personne.
- Plus de trois questions.

## Le dernier contrôle
Les trois questions se lisent-elles ? La personne est-elle bien de dos ? Les nuages ont-ils l'air dessinés, pas d'une application ?

## Application dans l’Usine

**Rôle** Répondre aux trois hésitations d’un acheteur.

**Entrées** Questions fréquentes, parcours d’achat réel et inquiétudes récurrentes signalées par le client.

**Étapes** Ordonner les doutes de la préparation à la réalisation. Garder une seule question par bulle. Nommer à la fin le moment où le professionnel répond à ces questions.

**Sortie** Dans la création JSON, `textes` avec `questions` (3 lignes, 30 signes), `reponse` (chaîne, 40 signes). 30 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucune question sur la situation personnelle du lecteur, aucun portrait de prospect identifié. Sans promesse de délai, ne pas dater la réponse.

**Bon exemple** « Qui prend les mesures ? / Qui dessine le plan ? / Qui vient poser ? » puis « Voyons les étapes en magasin ».

**Mauvais exemple** « Vous manquez d’argent ? » devant un visage inquiet.

**Contrôle** Vérifier que les trois questions sont distinctes et que le rendez-vous proposé permet d’y répondre.
