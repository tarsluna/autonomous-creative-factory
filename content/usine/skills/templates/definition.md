# La définition

## L'idée
Une page de dictionnaire, une seule entrée nette : le mot du métier redéfini. On lit une définition, on comprend une offre.

## Pourquoi ça marche
La fausse définition de dictionnaire est un classique des réseaux et des marques ; on la lit comme une vérité. Aucun annonceur de nos niches ne l'utilise : concept neuf, à tester.

## Quand s'en servir
Tous métiers, avec un mot que la cible emploie : prospection, véranda, dressing, mariage, courtier, ramonage. Pour un patron : « Prospection ».

## La composition
Gros plan d'un dictionnaire ouvert, la page remplit l'image. Une seule entrée nette au centre, les autres floues. Le mot en gras, la nature en italique, la définition, l'exemple en italique ; un trait de crayon sous le mot.

## Les textes
- **Mot** (`mot`) : le mot défini, celui de la cible.
- **Nature** (`nature`) : « n. m. », « n. f. », « v. »…
- **Définition** (`definition`) : deux ou trois lignes, avec un sourire.
- **Exemple** (`exemple`) : une phrase de la vie de la cible, en italique.

## La scène
Dire où est ouvert le dictionnaire : « an oak desk with reading glasses and a pencil ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « Prospection » / « n. f. » / « Ce que le patron faisait le soir, / avant de déléguer. » / « Depuis le printemps, il n'en fait plus. »

**Un client parle à ses clients.** « Dressing » / « n. m. » / « Endroit où l'on trouve enfin / ce qu'on cherchait le matin. » / « Elle a retrouvé son pull bleu du premier coup. »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Le nom d'un vrai dictionnaire.
- Une définition méchante.
- Un mot anglais.
- Plusieurs entrées lisibles.

## Le dernier contrôle
L'entrée est-elle la seule lisible ? La définition fait-elle sourire ? Sans faute ?

## Application dans l’Usine

**Rôle** Redéfinir un terme courant dans la langue du métier.

**Entrées** Mot utilisé par la cible, contexte d’usage, terme corrigé en relecture et promesse réellement couverte.

**Étapes** Vérifier le genre et la classe du mot. Écrire une définition détournée en peu de lignes. Donner une phrase d’usage qui contient le mot et éclaire le projet.

**Sortie** Dans la création JSON, `textes` avec `mot` (chaîne, 20 signes), `nature` (chaîne, 12 signes), `definition` (2 à 3 lignes, 38 signes), `exemple` (chaîne, 50 signes). 34 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucun dictionnaire cité, définition technique inventée, affirmation juridique ou jargon d’agence. Sans terme métier précis, partir d’un objet du dossier.

**Bon exemple** « Îlot / n. m. / Point de rencontre / entre la soupe et les devoirs. / On se retrouve autour de l’îlot. »

**Mauvais exemple** « Synergie, n. m., solution globale et innovante. »

**Contrôle** Comparer la nature grammaticale au mot et lire l’exemple en contexte à voix haute.
