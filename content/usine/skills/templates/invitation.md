# L'invitation gravée

## L'idée
Un carton d'invitation gravé, posé sur son enveloppe. On n'est pas sollicité, on est invité.

## Pourquoi ça marche
Le carton gravé est le registre des maisons de mariage et de luxe ; en publicité locale, il est presque absent, donc il se remarque. À l'écran, il se lit comme une invitation personnelle, pas comme une annonce.

## Quand s'en servir
Une vraie occasion de l'offre : visite du showroom, essayage, essai d'une voiture, rendez-vous de conception, étude de secteur. Luxe et mariage d'abord.

## La composition
Photo prise d'en haut, lumière de fenêtre. Un carton crème épais, bords frangés, impression en creux, sur son enveloppe ouverte. L'hôte en petites capitales, l'objet en grande calligraphie, les détails en serif fin.

## Les textes
- **Hôte** (`hote`) : « … a le plaisir de vous convier ».
- **Objet** (`objet`) : à quoi, en grand, une ou deux lignes.
- **Détails** (`details`) : quand et où, seulement d'après les faits ; sinon le déroulé.
- **Réponse** (`reponse`, facultatif) : « Sur rendez-vous » ou l'équivalent.

## La scène
Dire la table et un objet du métier au bord : « a pale linen tablecloth, a silk ribbon and a small ring box at the edge ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « L'agence a le plaisir de vous convier » / « à votre étude / de secteur » / « Une heure, en visio, / sur votre zone » / « Sur rendez-vous »

**Un client parle à ses clients.** « La Maison a le plaisir de vous convier » / « à un essayage / privé » / « Le samedi, au salon, / avec une coupe » / « Sur rendez-vous »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Une date, une heure ou une adresse inventées.
- Un monogramme ou un logo inventé.
- « Gratuit » sur le carton.
- Une calligraphie trop ornée pour être lue.

## Le dernier contrôle
La calligraphie se lit-elle sans effort, accents compris ? Chaque détail est-il dans les faits ?

## Application dans l’Usine

**Rôle** Inviter à une étape réelle de l’offre.

**Entrées** Hôte public, objet du rendez-vous, lieu ou modalité confirmée et questions d’accès relevées par le client.

**Étapes** Nommer l’hôte et le moment proposé. Ajouter un détail utile d’organisation. Sans créneau public confirmé, indiquer « sur rendez-vous » uniquement si ce mode existe.

**Sortie** Dans la création JSON, `textes` avec `hote` (chaîne, 40 signes), `objet` (1 à 2 lignes, 26 signes), `details` (1 à 2 lignes, 36 signes), `reponse` (chaîne, 30 signes, facultatif). 34 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Ne jamais inventer une date, un quota, une place réservée, une entrée gratuite ou un événement exceptionnel.

**Bon exemple** « L’atelier vous convie / à un essayage / sur rendez-vous » lorsque ce service est proposé.

**Mauvais exemple** « Votre invitation privée pour ce soir, dernière place » à partir d’horaires d’ouverture.

**Contrôle** Vérifier dans le dossier ce qui est proposé, par qui, et comment demander une place.
