# Le dessin d'humour

## L'idée
Un dessin d'humour d'une seule case, à l'encre, avec sa légende dessous. Le métier rit de lui-même, et la cible se reconnaît.

## Pourquoi ça marche
Un dessin simple avec une seule phrase tient 214 jours chez un annonceur de services aux entreprises ; le dessin de presse est le format le plus partagé des journaux. Une case, une chute : on rit, on se reconnaît.

## Quand s'en servir
Tous métiers, surtout les sujets lourds (crédit, patrimoine, alarme) et les patrons. Pour un patron : la pile de devis sans réponse.

## La composition
Une seule case encadrée d'un trait à la main : encre noire, lavis gris, un peu de couleur. Aucun mot dans le dessin. La légende en serif italique, centrée dessous.

## Les textes
- **Légende** (`legende`) : une phrase qui fait la chute, souvent une réplique. Sans guillemets : la légende sous un dessin se lit déjà comme une parole.

## La scène
Dire qui, où, l'objet absurde, le geste : « a kitchen showroom owner sitting by a silent phone, a pile of unanswered quote requests up to the ceiling ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « Et ça, ce sont les clients qui vont rappeler un jour. »

**Un client parle à ses clients.** « On la voulait pour l'été. Lequel ? » (devant un trou de piscine sous la neige)

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un personnage connu ou le style d'un dessinateur célèbre.
- Des mots ou des panneaux dans le dessin.
- Se moquer du client, d'un âge, d'un corps.
- Deux cases ou plus.

## Le dernier contrôle
La légende se lit-elle en entier, sans guillemets ? Le dessin se comprend-il avec la légende ?

## Application dans l’Usine

**Rôle** Faire comprendre une friction en une seule case.

**Entrées** Scène métier observée, objet qui la rend absurde et limites d’humour remontées par le client.

**Étapes** Exagérer un seul détail matériel. Décrire la scène sans mots. Écrire sous le dessin une phrase qui change la lecture au lieu de simplement décrire ce que l’on voit.

**Sortie** Dans la création JSON, `textes` avec `legende` (chaîne, 90 signes). 26 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucun personnage célèbre, bulle, caricature d’un groupe ou reproduction d’un dessin existant. En cas de doute, faire de l’objet le sujet.

**Bon exemple** Un fauteuil coincé dans une entrée, légende « La livraison s’arrête au premier virage. »

**Mauvais exemple** Une caricature insultante du propriétaire légendée « Quel idiot ».

**Contrôle** Vérifier que la case fonctionne sans dialogue intérieur et que la chute ajoute une information.
