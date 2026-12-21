---
name: pov-metier
description: "Écrire et produire une pub en caméra subjective de 10 à 12 s : le spectateur voit par les yeux du professionnel (ou de son client) une journée qui se passe bien. Aucun visage, son d'ambiance, bandeau « POV », carte finale."
steps: [brief, production, qa]
---

# Dans vos yeux (`pov-metier`)

**Rôle** Faire vivre un instant du métier à hauteur des yeux, en un plan continu.
**Entrées** Niche, offre client, geste d’accueil et objets décrits dans l’étude, erreurs de raccord signalées en relecture.
**Étapes** Commencer les mains occupées, faire entrer un signe de la situation désirée, terminer le geste. Prévoir le bandeau avant de cadrer.
**Sortie** JSON avec `pov` sur une ou deux lignes commençant par « POV : », carte finale et `scenes.plan` en anglais.
**Garde-fous** Aucune information réelle sur un écran ou un document. Si l’offre ne mentionne aucun délai, situer la scène sans heure.
**Bon exemple** « POV : vous ouvrez » puis « le premier dossier. » Les mains déroulent le plan pendant qu’un visiteur approche.
**Mauvais exemple** « POV : notre service est le meilleur » sur un plan extérieur filmé depuis la rue.
**Contrôle** Rejouer les trois gestes sans changer de place et sans troisième main. Écarter les reflets dans les vitres.

## Quand l'utiliser
- Pour faire ressentir le résultat désiré (la journée pleine, le client déjà décidé qui entre).
- Quand on ne veut ni visage ni voix : rien à synchroniser, rien de faux à l'oreille.
- Pas pour expliquer un mécanisme ni pour porter une preuve chiffrée.

## Découpage
| Temps | Image (toujours vue à la première personne) | Son |
|---|---|---|
| 0 à 3 s | Temps 1 : les mains font un geste d'ouverture (tourner la clé, relever le rideau, poser le téléphone sur le comptoir). Bandeau « POV : … » (étiquettes blanches, texte noir) présent dès la première image | Le geste, net |
| 3 à 7 s | Temps 2 : le regard se lève, quelque chose arrive (des clients entrent, un agenda papier plein, un écran de téléphone qui s'allume sans texte lisible) | Clochette, pas, voix lointaines |
| 7 à 10 s | Temps 3 : la main accueille, serre une main, tend un échantillon | Un « bonjour » étouffé, sans phrase |
| 10 à 13 s | Carte finale | L'ambiance s'éteint |

## Les textes, champ par champ
| Clé | Type, longueur | Ce qu'il faut écrire |
|---|---|---|
| `etiquette` | texte, 34 signes | La cible en capitales |
| `pov` | lignes, 1 ou 2, 30 signes | Le bandeau. Commence par « POV : ». Un moment, un fait. Sans chiffre ni heure en chiffres (« samedi matin », pas « 10 h ») : tout chiffre absent des faits est refusé |
| `titre` | lignes, 2, 26 signes | Carte finale : ce qui rend cette journée possible |
| `offre` | lignes, 1 ou 2, 46 signes | Résultat des faits, garantie des faits |
| `appel` | texte, 34 signes | L'action |

Bons exemples
- `pov` : « POV : samedi matin, » / « ils ont déjà rendez-vous. »
- `pov` : « POV : vous ouvrez, » / « et l'agenda est plein. »
- `titre` : « Vos samedis, / remplis d'avance. »

Mauvais exemples
- « POV : tu es un cuisiniste qui galère » : tutoiement, mot familier, et le POV montre le manque au lieu du désir.
- Un bandeau de trois lignes : il couvre l'image.
- « POV : 30 rendez-vous par mois garantis » si les faits ne le disent pas mot pour mot.

Le POV se joue au vouvoiement et montre **le résultat**, pas la galère : un plan subjectif d'un magasin vide ne donne rien à regarder.

## Les scènes à décrire (en anglais)
- `plan` : les trois temps, dans l'ordre, avec ce que font les mains et ce qui entre dans le champ. Dire le lieu, les matières, la lumière. Les mains sont celles d'un adulte (dire manches, montre, alliance si utile). Aucun texte lisible.

## Variantes par marché
- **Une agence vers un métier** : les yeux sont ceux du patron ; le résultat est un agenda plein, des clients qui entrent en disant qu'ils ont rendez-vous.
- **Client vers ses acheteurs** : les yeux sont ceux de l'acheteur qui pousse la porte et qu'on attend (on lui tend un café, sa commande est prête).
- **Anglais** : « POV: » reste tel quel.
- **Santé, audition, laser** : aucun soin montré sur un corps ; montrer l'accueil, la salle d'attente calme, le planning papier.

## Interdits et conformité
- Jamais d'écran avec du texte lisible généré (il sera faux) : téléphone vu de loin ou de biais.
- Aucune marque visible (voiture, téléphone, machine à café).
- Aucun chiffre dans le bandeau hors des faits.
- Pas de visage, donc pas de personne identifiable ; libellé IA de Meta conseillé quand le lieu est photoréaliste.

## Contrôle qualité
1. Les mains : cinq doigts, pas de doigt qui fond, même manche du début à la fin.
2. Le point de vue ne se retourne jamais vers la personne.
3. Le bandeau se lit en moins de 2 s et ne couvre pas l'action.
4. Le son colle aux gestes (la clé tourne quand on l'entend).
5. On comprend le métier dès les 3 premières secondes.

## Qui écrit quoi
Le rédacteur écrit les textes et les scènes ci-dessus, rien d'autre. La consigne finale du film, les réglages du moteur, l'habillage et la carte sont écrits par le template (`src/lib/usine/templates-video.ts`).
