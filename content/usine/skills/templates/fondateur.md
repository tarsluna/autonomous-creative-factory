# La tête du fondateur

## L'idée
Le vrai visage du patron, regard caméra, et une phrase qu'il assume. On n'achète pas à une marque : on achète à quelqu'un.

## Pourquoi ça marche
18 annonceurs en France, 12 aux États-Unis. Le face caméra du fondateur est souvent le format le moins cher par demande.

## Quand s'en servir
Dès qu'une personne accepte de se montrer : artisan, gérant, médecin, conseiller. C'est le meilleur format quand la confiance fait la vente.

## La composition
Portrait au téléphone, dans le lieu de travail, visage dans la moitié haute. La phrase en gros, lettres blanches sur rectangles noirs, sous le visage. Une signature petite. Rien d'autre.

## Les textes
- **Phrase** : une conviction, à la première personne ou adressée au lecteur. Ce qu'il refuse de faire, ce qu'il a vu cent fois, ce qu'il promet en face. Pas un slogan.
- **Signature** : prénom, rôle, entreprise, tels que donnés. Sans prénom connu, le nom de la marque.

## La scène
Seulement le lieu : bureau, atelier, showroom, chantier, voiture. Ne jamais décrire le visage, l'âge, les vêtements : la photo les donne.

## Deux exemples du bon ton
**Une agence parle à un patron.** « Je refuse / un client sur deux. / Voici pourquoi. » : Claire, fondatrice. (Seulement si c'est vrai.)

**Un client parle à ses clients.** « Je viens mesurer / moi-même. / Toujours. » : Vincent, cuisiniste à Chambéry.

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un visage généré ou une photo de banque d'images. Sans vraie photo, ce template ne sort pas.
- Costume, bras croisés, fond blanc.
- Une blouse sur quelqu'un qui n'est pas soignant.
- Une phrase que personne ne dirait à voix haute.

## Le dernier contrôle
Lire la phrase à voix haute en regardant la photo : est-ce que cette personne la dirait ? Le visage est-il bien le sien ?

## Application dans l’Usine

**Rôle** Faire porter une conviction concrète au vrai fondateur.

**Entrées** Portrait autorisé, marque publique, rôle confirmé, pratique décrite par la personne et corrections de voix ou d’attribution.

**Étapes** Choisir une décision que la personne prend elle-même. La dire à la première personne. Décrire le lieu de travail sans redécrire la personne. Sans prénom, signer de la marque.

**Sortie** Dans la création JSON, `textes` avec `phrase` (2 à 3 lignes, 24 signes), `signature` (chaîne, 36 signes). 28 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Ne jamais dériver un visage d’une description ou fabriquer une citation client. Sans photo exploitable, ne proposer aucun portrait de substitution.

**Bon exemple** Si le dirigeant se déplace lui-même, « Je mesure sur place / avant de dessiner. »

**Mauvais exemple** « Je suis le meilleur artisan de la région » sur le portrait d’un tiers.

**Contrôle** Rattacher la signature et la décision à la même personne et conserver le visage de référence sans retouche.
