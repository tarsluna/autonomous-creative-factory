---
name: micro-trottoir
description: "Écrire et produire un micro-trottoir de fiction de 12 à 15 s : une question posée dans la rue, une réponse courte et vraie d'un passant inventé, une chute sur la carte finale. Personnages générés, mise en scène déclarée."
steps: [brief, production, qa]
---

# Le micro-trottoir (`micro-trottoir`)

**Rôle** Mettre en scène un choix d’acheteur dans un dialogue fictif.
**Entrées** Niche, offre client et comportements observés. Reprendre les termes validés en relecture.
**Étapes** Poser une question neutre, montrer le premier réflexe puis sa conséquence. Retourner la question au lecteur sur la carte.
**Sortie** JSON avec `question`, `reponse`, `relance` de 12, 18 et 9 mots maximum. Trois requêtes dans `broll`.
**Garde-fous** Le passant seul peut dire « je ». Aucun avis, nom de marque, chiffre ni propos présenté comme une enquête.
**Bon exemple** « Vous choisiriez comment ? » « Je demande à voir un chantier terminé. » « Les plans seuls, ça reste abstrait. »
**Mauvais exemple** « Vous aussi, vous adorez notre agence ? »
**Contrôle** Vérifier que le passant décrit un geste possible et que rien ne l’identifie à un vrai client.

## Quand l'utiliser
- Quand la cible sous-estime un comportement de ses acheteurs (ils choisissent sur leur téléphone, ils ne rappellent pas, ils comparent trois devis).
- Pour un métier de proximité : la rue est son terrain.
- Pas pour porter un avis sur la marque : ce serait un faux avis, interdit.

## Découpage
| Temps | Image | Son |
|---|---|---|
| 0 à 3,5 s | Plan épaule sur le passant, en pleine rue. Une main tend un micro mousse depuis le bord du cadre | Voix hors champ : la question |
| 3,5 à 9 s | Même plan, le passant réfléchit une demi-seconde puis répond en regardant l'intervieweur | La réponse |
| 9 à 12 s | Plan plus serré (coupe franche), le passant ajoute une courte relance, sourit | La relance |
| 12 à 15 s | Carte finale : la question retournée vers la cible | Fin de la musique |

L'intervieweur n'apparaît jamais : seule sa main et le micro. Il n'y a donc qu'une bouche à synchroniser. Au montage, le b-roll couvre le milieu : le passant se voit au début et pour la relance.

## B-roll : au moins la moitié du film
**Face caméra IA : au moins 50 % de b-roll, Pexels d'abord si connecté.** Sinon, utiliser Wikimedia Commons en CC0 sans clé. Garder un sujet distinctif dans chaque recherche, sans marque ni nom de client. Le visage ouvre et conclut. La voix continue sur les gestes. Si la réponse laisse le temps, revenir brièvement au visage entre deux gestes. Reprendre l’objet nommé, la lumière et le lieu. Aucun autre visage, aucune caution client. Sans plan adapté, le visage reste à l’image et le montage le signale. Sous-titres courts, bouche dégagée et aucun titre de contexte. Fond musical local discret dès le premier insert.

## Les textes, champ par champ
| Clé | Type, longueur | Ce qu'il faut écrire |
|---|---|---|
| `etiquette` | texte, 34 signes | La cible en capitales |
| `question` | texte, 70 signes | Une question qu'on poserait vraiment à un inconnu. 12 mots au plus |
| `reponse` | texte, 120 signes | Ce que répond le passant : son comportement d'acheteur, en mots de tous les jours. 18 mots au plus |
| `relance` | texte, 60 signes | Une phrase de plus, la plus honnête. 9 mots au plus |
| `titre` | lignes, 2, 26 signes | Carte finale : la question retournée vers la cible |
| `offre` | lignes, 1 ou 2, 46 signes | Résultat des faits, garantie des faits |
| `appel` | texte, 34 signes | L'action |

## Les scènes à décrire (en anglais)
- `passant` : âge, allure, vêtements de saison, ce qu'il porte (sac de courses, casque de vélo). Un adulte ordinaire, jamais un mannequin.
- `rue` : une rue commerçante française ordinaire, un marché, une sortie de gare. Lumière du jour. Aucune enseigne lisible, aucun monument reconnaissable.
- `broll` : une recherche vidéo en anglais par phrase dite (question, réponse, relance), séparées par « | », 2 à 6 mots : `busy shopping street in daylight | hand scrolling a smartphone | phone ringing on a table`.

## Variantes par marché
- **Une agence vers un métier** : le passant est l'acheteur du métier ; la carte retourne la question au patron.
- **Client vers ses acheteurs** : le passant dit l'hésitation que tout le monde a (« Je ne sais jamais à qui faire confiance ») ; la carte donne la réponse de la boutique. Jamais un avis sur la boutique.
- **Anglais** : même structure ; rue d'une ville européenne sans signe distinctif.
- **Santé, audition, laser** : le passant ne parle jamais de son corps ni d'un trouble. Parler de la démarche (« je repousse toujours le rendez-vous »).

## Interdits et conformité
- Jamais un avis, une note ou une recommandation de la marque par le passant (pratique trompeuse, code de la consommation, article L121-4).
- Jamais une vraie vidéo de rue d'un tiers rejouée : droits et vraies personnes.
- Aucune chaîne, aucun média, aucun logo sur le micro.
- Personnes photoréalistes générées : libellé IA de Meta, et la ligne « Mise en scène. Personnages générés par IA. » dans le texte de l'annonce (décision du propriétaire attendue sur sa place exacte, voir `SPEC.md`).

## Contrôle qualité
1. Écouter : le français est naturel, sans accent étranger ni mot avalé. Sinon, passer au repli.
2. La bouche suit la réponse du premier au dernier mot.
3. Le micro reste dans le cadre et la main a cinq doigts.
4. Aucune enseigne lisible, aucun texte parasite.
5. La carte finale s'adresse à la cible, pas au passant.
6. La réponse ne contient ni marque, ni chiffre, ni avis.

## Qui écrit quoi
Le rédacteur écrit les textes et les scènes ci-dessus, rien d'autre. La consigne finale du film, les réglages du moteur, l'habillage et la carte sont écrits par le template (`src/lib/usine/templates-video.ts`).

Sans banque, le montage illustre les objets nommés ou revient au visage. Ne rien inventer.

Voix finale ElevenLabs. Respecter les mots et la langue du brief. Une voix par rôle.
