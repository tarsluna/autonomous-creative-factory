# Le métier en personnage 3D

## L'idée
Un personnage de film d'animation, du métier, regarde la caméra et tient un petit panneau en bois. Dans un fil de photos, on s'arrête comme devant un dessin animé.

## Pourquoi ça marche
Un fabricant de clôtures décline un personnage 3D avec le nom de la ville, dans deux villes, 144 et 177 jours en ligne. Le dessin animé arrête le pouce et donne de la sympathie à un métier peu glamour.

## Quand s'en servir
Métiers populaires et locaux : clôture, portail, paysagiste, ramonage, alarme, douche, vétérinaire (l'animal peut être le personnage). Pour un patron : un artisan dessiné qui tient son panneau. Pas pour le luxe.

## La composition
Le personnage en pied, regard caméra, demi-sourire, tient un panneau à hauteur de poitrine. Le décor du métier derrière, flou, même style. Le titre en très grosses lettres blanches cernées en haut.

## Les textes
- **Titre** (`titre`) : deux lignes, le métier, la ville si les faits la donnent, ou le gain.
- **Panneau** (`panneau`) : une ou deux lignes, une seule idée, avec humour.

## La scène
Deux scènes : `personnage` (âge, tenue de travail, expression, ce qu'il tient) et `decor` (le lieu du métier, même style).

## Deux exemples du bon ton
**Une agence parle à un patron.** « Votre agenda / va changer » / panneau : « Bientôt / complet »

**Un client parle à ses clients.** « Votre clôture, / posée par ici » / panneau : « Les voisins / vont demander »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un personnage de film existant, une mascotte connue, le visage d'une vraie personne.
- Présenter le personnage comme le patron ou un client.
- Un enfant seul au premier plan.
- Se moquer du client.

## Le dernier contrôle
Le personnage est-il original ? Le panneau se lit-il ? Les mains ont-elles cinq doigts ?

## Application dans l’Usine

**Rôle** Donner un visage imaginaire à un métier.

**Entrées** Métier du client, outil distinctif, lieu d’exercice et retours sur les codes de marque à éviter.

**Étapes** Créer une silhouette originale, lui attribuer une posture liée au métier et décrire séparément le lieu. Réserver la plaisanterie au panneau.

**Sortie** Dans la création JSON, `textes` avec `titre` (2 lignes, 24 signes), `panneau` (1 à 2 lignes, 18 signes). 20 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `personnage`, `decor` en anglais.

**Garde-fous** Aucune célébrité, mascotte existante, personne identifiable ou faux témoignage. Sans ville confirmée, garder le métier seul.

**Bon exemple** Un personnage de jardinier en bottes terreuses devant une serre, panneau « On sème / quand ? ».

**Mauvais exemple** Copier un héros de dessin animé et le présenter comme fondateur de l’entreprise.

**Contrôle** Vérifier que silhouette et décor sont décrits séparément et que le métier se comprend sans emprunt visuel.
