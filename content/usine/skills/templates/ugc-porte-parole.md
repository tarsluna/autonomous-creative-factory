---
name: ugc-porte-parole
description: "Écrire et produire une pub UGC face caméra réaliste de 12 s en une seule prise : une personne inventée parle en selfie, sous-titres courts, appel dit à voix haute, carte finale."
steps: [brief, production, qa]
---

# Le conseil en selfie (`ugc-porte-parole`)

**Rôle** Faire parler un porte-parole fictif au nom de la marque.
**Entrées** Niche, offre et geste du client, situation observée, dernières relectures sur le ton et la prononciation.
**Étapes** Nommer la scène observée, donner une différence vérifiable, dire l’action de la carte. Associer un plan de métier à chaque phrase.
**Sortie** JSON de la création, `accroche` puis deux `paroles`, trente mots dits maximum. Décrire `personne` et trois recherches dans `broll`.
**Garde-fous** Aucun vécu client joué. Retirer les mots difficiles à prononcer ou déjà mal lus.
**Bon exemple** « Le magasin est fermé. Les demandes arrivent encore. » Puis « Le formulaire note le projet. » et « Découvrez comment le recevoir. »
**Mauvais exemple** « J’ai essayé leur méthode et doublé mes ventes. »
**Contrôle** Compter les mots et vérifier qu’en coupant avant la carte on entend déjà l’action.

## Quand l'utiliser
- Pour une offre qui s'explique en trois phrases : une situation que la cible a vue, ce que fait la marque, l'appel.
- Quand les statiques saturent et qu'il faut un visage sans tourner.
- Pas pour une offre réglementée qui demande des mentions longues, ni quand les faits ne donnent aucune preuve (prendre alors `pov-metier` ou `asmr-matiere`).

## Découpage
Une prise de douze secondes, parlée par le modèle ; le b-roll se pose au montage.

| Temps | Image | Son |
|---|---|---|
| 0 à 2,5 s | La personne plein cadre, en selfie, téléphone à bout de bras | L'accroche : une situation observée |
| 2,5 à 9 s | B-roll Pexels, un plan par phrase : ce dont elle parle | La fin de l'accroche, la différence |
| 9 à 12 s | Retour sur elle, regard droit dans l'objectif | L'appel dit |
| 12 à 15 s | Carte finale | |

## B-roll : au moins la moitié du film
**Face caméra IA : au moins 50 % de b-roll, Pexels d'abord si connecté.** Sinon, Commons CC0 sans clé. Nommer un objet précis, sans marque ni nom de client. Le visage ouvre et conclut. Garder la voix et raccorder lumière, lieu et geste. Aucun autre visage ni caution client. Sans plan adapté, signaler le retour au visage. Sous-titres courts, bouche dégagée et aucun titre de contexte. Fond musical local discret dès le premier insert.

Sous-titres courts pendant tout le film, calés sur la voix entendue.

## Les textes, champ par champ
| Clé | Type, longueur | Ce qu'il faut écrire |
|---|---|---|
| `etiquette` | texte, 34 signes | La cible en capitales. « CUISINISTES » |
| `accroche` | texte, 80 signes | La première phrase dite : une situation que la cible a vue de ses yeux. 13 mots au plus |
| `paroles` | lignes, 2 exactement, 90 signes | Ligne 1 : la différence, ce que fait la marque. Ligne 2 : l'appel dit. 9 mots par ligne. 30 mots au plus avec l'accroche (2,6 mots par seconde) |
| `mots_forts` | lignes, 1 à 3, 14 signes, facultatif | Des mots dits dans le film, écrits à l'identique : ils passent en or. Jamais un prix, jamais « leads » |
| `titre` | lignes, 2 ou 3, 26 signes | Carte finale : la promesse |
| `offre` | lignes, 1 ou 2, 46 signes | Le résultat des faits, puis la garantie des faits |
| `appel` | texte, 34 signes | « Voir si votre zone est libre » |

## Les scènes à décrire (en anglais)
- `personne` : âge en chiffres (23 à 35 ans), allure, vêtements simples, lieu (rue française, voiture à l'arrêt, cuisine, atelier, bureau partagé), lumière du jour. Peau réelle, un peu imparfaite, sourire franc.
- `broll` : une recherche vidéo en anglais par phrase dite (accroche, ligne 1, ligne 2), séparées par « | », 2 à 6 mots : `closed shop window morning | hands scrolling smartphone daylight | hands opening shop door`.

## Habillage
- Sous-titres : une ligne de 1 à 3 mots en casse naturelle. Seuls les mots forts passent en or.
- Si la voix témoin est méconnaissable, reprendre la prise.
- Voix continue vers −15 LUFS. Écouter l’appel jusqu’à la dernière syllabe.

## Variantes par marché
- **Une agence vers un métier** : la personne observe le concurrent qui remplit son agenda. Vouvoiement.
- **Client vers ses acheteurs** : la personne parle pour la boutique (« ici, on vous reçoit sur rendez-vous »). L'agence n'est jamais nommée.
- **Anglais** (jets, marchés étrangers) : même structure, 2,4 mots par seconde, voix anglaise du catalogue.
- **Santé, audition, laser** : aucune promesse de résultat sur le corps, aucun appareil montré ni nommé, pas de liste de symptômes.

## Interdits et conformité
- Jamais un faux client, un faux avis, un faux expert. Jamais « je » qui raconte un achat.
- Jamais le visage ou la voix d'une personne réelle, d'un associé ou d'une célébrité.
- Aucun chiffre hors des faits. Aucune marque tierce à l'image.
- Personne photoréaliste générée : cocher le libellé IA de Meta à la mise en ligne (voir `SPEC.md`, conformité). Rien n'est incrusté dans l'image.

## Contrôle qualité
1. Regarder la vidéo en entier **avec le son** : lèvres, mots mal dits, fin de phrase coupée.
2. L'accroche tient en 4 s et se comprend sans le son, par les sous-titres.
3. Mains et dents nettes ; même tenue et même lieu du début à la fin.
4. Chaque sous-titre tombe sur le mot dit.
5. Sous-titres dans la zone sûre (rien dans les 14 % du haut ni les 20 % du bas en 9:16).
6. Les chiffres dits sont ceux des faits, mot pour mot.

## Qui écrit quoi
Le rédacteur écrit les textes et les scènes ci-dessus, rien d'autre. La consigne finale du film, les réglages du moteur, l'habillage et la carte sont écrits par le template (`src/lib/usine/templates-video.ts`).

Sans banque, le montage illustre les objets nommés ou revient au visage. Ne rien inventer.

Voix finale ElevenLabs. Respecter les mots et la langue du brief. Une voix par rôle.
