# Les trois formules

## L'idée
Trois cartes debout côte à côte sur le comptoir : trois façons d'acheter. Le cerveau compare avant d'avoir décidé s'il achète.

## Pourquoi ça marche
Onze annonceurs en France, jusqu'à 1 267 jours (épilation, crédit, services) ; la grille de prix tient aussi aux États-Unis chez 6 ou 7 annonceurs. Trois choix font comparer au lieu d'hésiter.

## Quand s'en servir
Seulement pour un client qui vend au grand public avec de vraies formules : conciergerie, location, entretien de jardin ou de piscine, ramonage, épilation, détatouage. Jamais pour une marque qui n'a qu'une offre.

## La composition
Trois cartes blanches épaisses debout sur de petits supports en bois, sur le comptoir du showroom ; celle du milieu un peu plus haute et plus proche. En story, les trois cartes sont posées l'une sous l'autre. Le titre au-dessus, sur le décor.

## Les textes
- **Titre** (`titre`) : ce qu'on achète, en une ligne : « Votre jardin, trois façons ».
- **Noms** (`noms`) : le nom des trois formules, mot pour mot des faits.
- **Contenus** (`contenus`) : ce que contient chacune, une ligne.
- **Prix** (`prix`) : le prix des faits, mot pour mot. Sans prix : « Sur devis » ou ce qui est compris.

## La scène
Dire le comptoir et le décor flou derrière : « a pale stone counter in a garden centre, plants softly out of focus ».

## Deux exemples du bon ton
**Une agence parle à un patron.** Ne s'en sert pas si elle vend une seule offre.

**Un client parle à ses clients.** « Votre jardin, trois façons » / « Entretien » · « Saison » · « Sur mesure » / « Tonte et taille » · « Plus les massifs » · « Tout, toute l'année » / « Sur devis »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un prix, une remise ou un « le plus choisi » absents des faits.
- Quatre formules ou plus.
- Des boutons radio, des cases à cocher, un « choisir » : fausse interface.
- Une peau, un corps, un avant/après (épilation, détatouage).

## Le dernier contrôle
Chaque prix est-il dans les faits, mot pour mot ? Les trois cartes se lisent-elles à 375 pixels de large ? Aucune coche, aucun bouton ?

## Application dans l’Usine

**Rôle** Comparer trois offres grand public sur les mêmes bases.

**Entrées** Catalogue du client, noms commerciaux, inclusions, unité de facturation, prix publics et préférences confirmées en relecture.

**Étapes** Constituer chaque triplet nom, contenu, prix à partir d’une seule ligne tarifaire. Placer la recommandation documentée au centre. Répartir les trois triplets en tableaux de même ordre.

**Sortie** Dans la création JSON, `textes` avec `titre` (chaîne, 34 signes), `noms` (3 lignes, 16 signes), `contenus` (3 lignes, 30 signes), `prix` (3 lignes, 18 signes). 40 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucune quatrième formule, formule inventée ou mensualité comparée à un prix annuel. Sans tarif public, reprendre une inclusion documentée. Ne jamais inventer un classement.

**Bon exemple** « Saison / Tonte et taille / Sur devis » si ces éléments appartiennent tous à la formule Saison.

**Mauvais exemple** Le nom de la formule de base avec les prestations supérieures et leur tarif mensuel.

**Contrôle** Relire chaque carte verticalement, puis comparer les trois montants à durée et périmètre identiques.
