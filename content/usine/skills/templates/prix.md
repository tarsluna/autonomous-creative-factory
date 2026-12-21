# « Combien ça coûte ? »

## L'idée
La question que tout le monde tape, écrite en énorme sur une bâche au milieu du chantier. Le prix est ce que le secteur cache : le dire suffit à arrêter.

## Pourquoi ça marche
La reprise la plus large de toute l'étude : 26 annonceurs dans 6 pays, jusqu'à 686 jours. Un annonceur américain a décliné la même image sur deux métiers.

## Quand s'en servir
Grand public surtout : travaux, dentaire, mariage, piscine, formation. Pour un patron : « Combien coûte vraiment un nouveau client ? » Pas pour le très haut de gamme.

## La composition
Une bâche tendue dans le lieu vrai, question peinte en lettres noires. Dessous, la vie continue : quelqu'un travaille. Un carton porte la réponse.

## Les textes
- **Question** : mot pour mot celle que le client pose, avec « vraiment ».
- **Réponse** : la fourchette des faits. Sans prix connu : « On vous le dit, sans détour. » Jamais un montant inventé.

## La scène
Le chantier, l'atelier, le cabinet, en plein jour. Une personne de profil, occupée. La bâche doit être attachée à quelque chose de vrai : échafaudage, poutre, portail.

## Deux exemples du bon ton
**Une agence parle à un patron.** « Combien coûte vraiment un bon client ? » / « On vous le dit, sans détour. »

**Un client parle à ses clients.** « Combien coûte vraiment une véranda ? » / « De 25 000 à 45 000 €. On vous montre pourquoi. » (seulement avec la vraie fourchette)

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Poser la question et ne pas y répondre dans l'annonce : c'est un appât, le prospect le paie.
- « Cliquez ici », flèches, faux tableau de prix.
- Un prix d'appel que personne ne paiera.

## Le dernier contrôle
La page ou le texte de l'annonce répond-il vraiment à la question ?

## Application dans l’Usine

**Rôle** Répondre honnêtement à une question de coût.

**Entrées** Prix public affichable du client, périmètre, inclusions, modalités de devis et réserves signalées lors des anciennes campagnes.

**Étapes** Poser la question avec « vraiment ». Citer les deux bornes dans la même unité pour la même prestation. Si le prix manque, nommer dans l’annonce les paramètres connus et la façon de demander le chiffrage.

**Sortie** Dans la création JSON, `textes` avec `question` (2 à 3 lignes, 20 signes), `reponse` (chaîne, 46 signes). 24 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Le panier moyen ou le plancher interne ne constitue pas un tarif. Ne publier ni montant confidentiel, ni prix d’appel inaccessible, ni tarif interne.

**Bon exemple** « Combien coûte / vraiment / un dressing ? » puis « La largeur et les portes font le prix. » si ces facteurs sont fournis.

**Mauvais exemple** « Dès 99 € » obtenu en divisant le panier moyen par douze.

**Contrôle** Rapprocher prix, unité, périmètre et autorisation d’affichage, puis lire dans l’annonce la réponse à la question.
