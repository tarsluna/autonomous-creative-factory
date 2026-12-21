# Le ticket de caisse

## L'idée
Un ticket de caisse un peu froissé : ce que contient vraiment l'offre, ligne par ligne, jusqu'au total qui fait sourire.

## Pourquoi ça marche
Trois annonceurs en France et quatre aux États-Unis font tourner un ticket ou un reçu (71 à 114 jours : adhésion, garantie de réparation, cartes, données personnelles). Un ticket se lit ligne à ligne jusqu'au total, qui fait la chute.

## Quand s'en servir
Pour montrer tout ce qui est compris dans l'offre, ou ce que coûte l'attente (seulement avec des montants des faits). Tous métiers ; pour un patron, ce que contient l'accompagnement d'une agence.

## La composition
Un long ticket thermique, bouts un peu bouclés, posé droit sur le comptoir ou le plan de travail du métier. En-tête en capitales, pointillés, lignes avec la valeur alignée à droite, total en gras, petit code-barres.

## Les textes
- **En-tête** (`entete`) : le nom de la marque, en capitales.
- **Lignes** (`lignes`) : quatre ou cinq paires. `titre` = ce qu'on reçoit, deux ou trois mots ; `texte` = « compris », ou le prix des faits mot pour mot.
- **Total** (`total`) : une phrase (« TOTAL : un agenda plein ») ou le prix des faits.
- **Pied** (`pied`, facultatif) : la petite phrase du bas (« Merci de votre confiance »).

## La scène
Dire où le ticket est posé et un objet du métier à côté : « a white quartz kitchen worktop next to a folded tape measure ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « L'AGENCE » / « Ciblage … compris » / « Créatives … compris » / « Vérification … compris » / « Suivi … compris » / « TOTAL : un agenda plein »

**Un client parle à ses clients.** « ATELIER DU JARDIN » / « Plan du jardin … compris » / « Plantes … compris » / « Arrosage … compris » / « Première taille … compris » / « TOTAL : un été dehors »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un montant inventé, une TVA, une date, une adresse, un numéro de caisse.
- Le nom d'une enseigne autre que la marque.
- Plus de cinq lignes.
- Un ticket illisible ou en biais.

## Le dernier contrôle
Chaque ligne a-t-elle sa valeur à droite ? Chaque chiffre est-il dans les faits ? Le total se lit-il en premier après l'en-tête ?

## Application dans l’Usine

**Rôle** Montrer ce qui est inclus sans imiter une facture réelle.

**Entrées** Liste des prestations, prix affichables, conditions de l’offre et corrections du client sur les options.

**Étapes** Construire chaque paire avec une prestation à gauche et sa valeur à droite. Séparer les options. Vérifier le total uniquement si les quantités et bases sont fournies, sinon conclure par l’usage.

**Sortie** Dans la création JSON, `textes` avec `entete` (chaîne, 24 signes), `lignes` (4 à 5 objets {titre, texte}, 22 signes), `total` (chaîne, 30 signes), `pied` (chaîne, 30 signes, facultatif). 40 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucun reçu de paiement, gratuité déduite, montant zéro ou cumul de prix mensuels et unitaires. Ne pas compter deux fois une même inclusion.

**Bon exemple** Une ligne « Relevé des mesures » avec « compris » si le contrat l’inclut et « Pose » avec « sur devis » si elle reste en option.

**Mauvais exemple** « Total payé 0 € » pour une offre où l’étude seule est offerte.

**Contrôle** Comparer chaque paire à l’offre et recalculer tout total chiffré sans additionner les options.
