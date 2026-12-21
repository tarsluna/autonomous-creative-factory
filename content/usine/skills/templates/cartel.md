# Le cartel de musée

## L'idée
La réalisation exposée comme une œuvre, avec son petit cartel blanc au mur. On regarde ce que la marque fait comme on regarde un tableau.

## Pourquoi ça marche
Une grande marque de mode a déjà présenté ses vêtements comme des œuvres, cartel compris. On lit un objet connu avant de lire une marque. Aucun annonceur de nos niches ne l'utilise : concept neuf, à tester.

## Quand s'en servir
Haut de gamme : joaillier, robe de mariée, costume, cuisine, dressing, poêle design, jardin d'architecte, voiture, jet. Pour un patron : son agenda plein, exposé comme une œuvre.

## La composition
Une salle de musée blanche, projecteurs doux, sol de pierre claire, personne. L'objet sur un socle blanc ou contre le mur. Le cartel blanc, parfaitement droit, au mur à droite (au-dessus en story).

## Les textes
- **Titre de l'œuvre** (`oeuvre`) : le projet, nommé comme au musée, avec un sourire.
- **Matière** (`matiere`) : les matières, séparées par des virgules, d'après les faits.
- **Texte** (`texte`) : deux lignes, ce que l'œuvre change dans une vie.
- **Provenance** (`provenance`) : « Collection privée. » puis la marque.

## La scène
Dire l'objet exposé et sa mise en scène : « a solitaire engagement ring under a small glass dome on a white plinth ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « Agenda plein » / « Papier, encre, rendez-vous » / « Il a fallu une saison / pour le remplir. » / « Collection privée. L'agence »

**Un client parle à ses clients.** « Sans titre, mais oui » / « Or jaune, diamant, une question » / « Portée tous les jours / depuis ce soir-là. » / « Collection privée. Maison Aurèle »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un vrai musée, une vraie œuvre, un artiste.
- Une année ou une matière absente des faits.
- Du texte en anglais sur le cartel.
- Un visiteur au premier plan.

## Le dernier contrôle
Le cartel est-il droit et lisible ? Le titre fait-il sourire sans se moquer ? L'objet est-il mis en valeur ?

## Application dans l’Usine

**Rôle** Décrire une création de marque comme une œuvre.

**Entrées** Nom du projet, matière vérifiée, usage, provenance autorisée et retours du client sur le niveau de solennité.

**Étapes** Donner un nom au projet. Distinguer sa matière observable de l’effet d’usage raconté en deux lignes. Attribuer l’œuvre sans lui inventer une exposition.

**Sortie** Dans la création JSON, `textes` avec `oeuvre` (chaîne, 28 signes), `matiere` (chaîne, 34 signes), `texte` (2 lignes, 32 signes), `provenance` (chaîne, 30 signes). 34 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Ni musée réel, distinction, millésime ou matériau noble supposé. Si la matière exacte manque, décrire la forme visible sans prétendre en connaître la composition.

**Bon exemple** « Le banc du soir / Lattes de chêne / Le jardin prend / le temps de souffler » si le chêne est documenté.

**Mauvais exemple** « Collection officielle du musée, prix du jury » sans pièce justificative.

**Contrôle** Contrôler la provenance, la matière et le statut illustratif du décor de musée.
