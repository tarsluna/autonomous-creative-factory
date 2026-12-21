# L'idée reçue barrée

## L'idée
Une phrase que tout le monde croit, imprimée en gros, barrée au feutre rouge. La vraie est écrite dessous, à la main. On lit pour savoir si on avait tort.

## Pourquoi ça marche
Le « mythe contre réalité » tient jusqu'à 221 jours en France (énergie, avantages salariés) et l'opinion tranchée tourne chez 6 annonceurs. Corriger une croyance est le chemin le plus court vers l'attention.

## Quand s'en servir
Tout métier où la cible croit quelque chose de faux qui la freine : prix, délais, aides, entretien, saison. Pour un patron : « Les bons clients viennent tout seuls ».

## La composition
Une feuille blanche punaisée au mur du métier, plein cadre. La phrase imprimée en grosse grotesque noire, chaque ligne barrée d'un trait rouge, encore lisible dessous. La correction écrite au gros feutre noir.

## Les textes
- **Idée reçue** (`idee_recue`) : la croyance, avec les mots de la cible, en deux ou trois lignes.
- **Correction** (`correction`) : la vérité, courte, vérifiable, une ou deux lignes. Elle mène à l'offre.
- **Signature** (`signature`, facultatif) : le nom de la marque, en petit.

## La scène
Dire le mur et un détail du métier autour : « the cork board of a joinery workshop, wood shavings on the bench below ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « Les bons clients / viennent / tout seuls. » / « Il faut aller / les chercher. »

**Un client parle à ses clients.** « Une piscine, / ça se commande / au printemps. » / « Les meilleures / se dessinent l'hiver. »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Une idée reçue sur la santé, le corps, l'âge ou un groupe de personnes.
- Une correction qui promet un chiffre absent des faits.
- Un concurrent visé.
- Deux idées sur la même feuille.

## Le dernier contrôle
La phrase barrée se lit-elle encore sous le trait ? La correction est-elle vraie, sans faute, écrite à la main ?

## Application dans l’Usine

**Rôle** Corriger une objection grâce à un fait précis.

**Entrées** Objection fréquente, contre-exemple documenté, offre et retours du client sur les formulations ambiguës.

**Étapes** Isoler la croyance dans ses mots naturels. La barrer intégralement. Écrire dessous une réponse autonome qui précise dans quelles conditions une autre solution existe.

**Sortie** Dans la création JSON, `textes` avec `idee_recue` (2 à 3 lignes, 22 signes), `correction` (1 à 2 lignes, 26 signes), `signature` (chaîne, 30 signes, facultatif). 26 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Éviter toute affirmation sensible même barrée. Si les faits ne tranchent pas, remplacer la certitude par une question vérifiable.

**Bon exemple** « Un îlot doit / être fixe » puis « Un modèle mobile / peut convenir » si la gamme le permet.

**Mauvais exemple** « Tout est possible dans toutes les cuisines » sans tenir compte de l’espace.

**Contrôle** Lire la correction seule puis avec la phrase barrée, sans inversion de sens.
