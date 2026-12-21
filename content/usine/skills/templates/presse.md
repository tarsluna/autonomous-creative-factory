# L'article de journal

## L'idée
Notre argument raconté comme un sujet d'actualité locale, imprimé dans un journal posé sur la table. On lit l'information, on saute la pub.

## Pourquoi ça marche
17 annonceurs en France, jusqu'à 500 jours : assurance, finance, immobilier, bâtiment. C'est la native ad qui dure, à condition d'être honnête.

## Quand s'en servir
Patrons, finance, immobilier, rénovation, formation. Quand l'offre a un vrai changement derrière elle : un usage, une règle, une saison.

## La composition
Un journal vu du dessus, légèrement penché. Un titre gras, un chapô, une photo tramée en noir et blanc. La mention « Publicité » encadrée, en haut à droite.

## Les textes
- **Rubrique** : « VIE LOCALE », « ENTREPRISES », « MAISON ».
- **Titre** : une information, au présent, sans adjectif. Ce qui change pour la cible.
- **Chapô** : une phrase, entièrement vraie d'après les faits.
- **Mention** : « Publicité » et le nom de la marque, toujours.

## La scène
La table : zinc de café, comptoir, établi. La photo de presse : la cible au travail, reportage, grain, noir et blanc.

## Deux exemples du bon ton
**Une agence parle à un patron.** « ENTREPRISES / Les artisans / ne rappellent plus / les curieux » / « Ils reçoivent des gens qui ont un projet, une date et un budget. »

**Un client parle à ses clients.** « MAISON / Les toits se vérifient / avant l'hiver » / « Une visite d'une heure évite la plupart des fuites, rappellent les couvreurs. »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un vrai titre de presse, un faux journaliste, une fausse étude.
- « Les médecins sont stupéfaits ».
- Un titre qui vend.
- Oublier « Publicité ».

## Le dernier contrôle
Un rédacteur en chef garderait-il ce titre ? « Publicité » se lit-il sans chercher ?

## Application dans l’Usine

**Rôle** Présenter un fait local avec une mention publicitaire explicite.

**Entrées** Changement concret, nom public de la marque, contexte local et retours du client sur les formulations journalistiques ambiguës.

**Étapes** Choisir une rubrique, écrire ce qui change et pour qui, préciser la modalité en une phrase. Séparer la table réelle de la photo imprimée. En tête, réserver la mention « Publicité » suivie de la marque ou son équivalent anglais.

**Sortie** Dans la création JSON, `textes` avec `rubrique` (chaîne, 24 signes), `titre` (2 à 3 lignes, 30 signes), `chapo` (chaîne, 130 signes), `mention` (chaîne, 34 signes). 48 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `table`, `photo` en anglais.

**Garde-fous** Aucune signature de journaliste, étude inventée, copie de la une d’un journal ou caution de média. Sans nouveauté datée, décrire une pratique actuelle sans annoncer un lancement.

**Bon exemple** Pour l’Atelier Rivage, « Les plans se dessinent / au showroom » avec « Publicité Atelier Rivage » si ce service est proposé.

**Mauvais exemple** « Les experts recommandent cet artisan » avec une rubrique imitant un quotidien.

**Contrôle** Vérifier la présence de la mention et du nom public entier, puis retrouver dans le dossier chaque fait du chapô.
