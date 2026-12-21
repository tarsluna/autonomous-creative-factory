# Le mot au bon endroit

## L'idée
Un mot écrit à la main, collé exactement là où le problème vit. On s'arrête sur l'écriture, puis on cherche qui l'a collé.

## Pourquoi ça marche
16,5 % de gagnantes pour le post-it dans la maison, 17 % pour un texte posé à un endroit inattendu (Motion, 578 750 créatives). Quatre annonceurs repérés, jusqu'à 375 jours.

## Quand s'en servir
Tous les métiers. Excellent en deuxième rideau, quand la cible sait déjà qu'elle a un problème.

## La composition
L'objet de près, un seul post-it jaune, coin relevé. Deux mains : le feutre noir de celui qui se plaint, le bille bleu de celui qui répond. Aucun autre texte.

## Les textes
- **Le mot** : deux à quatre lignes. Ce qu'un conjoint, un associé ou le patron lui-même écrirait. Ironie tendre. Une parenthèse fait souvent la blague.
- **La réponse** : trois à cinq mots, calmes. Elle montre que c'est réglé.

## La scène
L'objet du problème, vieux, vide ou débordant : la chaudière, la pile de devis, le répondeur, la baie vitrée qui ne ferme plus. L'objet doit nommer le métier tout seul.

## Deux exemples du bon ton
**Une agence parle à un patron.** Sur une pile de devis : « Rappeler / les ateliers / (encore) », et dessous : « On prend le relais. »

**Un client parle à ses clients.** Sur un vieux four : « Penser à / refaire / la cuisine / (un jour) », et dessous : « C'est parti. Lundi. »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Plusieurs post-it, une police d'ordinateur.
- Un reproche, une tristesse.
- Le nom de la marque sur le mot.
- Un post-it qui flotte sans rien toucher.

## Le dernier contrôle
Cache le post-it : l'objet dit-il encore de quel métier on parle ? Chaque lettre est-elle juste ?

## Application dans l’Usine

**Rôle** Montrer une friction à l’endroit où elle se produit.

**Entrées** Objet du métier, irritant observable et remarques du client sur les fausses conversations ou promesses à éviter.

**Étapes** Coller un seul mot sur l’objet concerné. Dire d’abord ce qui coince. Ajouter la réponse d’une seconde main uniquement si elle apporte une solution concrète.

**Sortie** Dans la création JSON, `textes` avec `mot` (2 à 4 lignes, 18 signes), `reponse` (chaîne, 32 signes, facultatif). 24 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucun chiffre ou nom de prospect, même fictif. Sans réponse plausible, supprimer la ligne optionnelle et garder le problème seul.

**Bon exemple** Sur une porte trop basse, « Penser à / se baisser » puis « Ou revoir la porte ».

**Mauvais exemple** « Rappelez Paul au 06… » avec une date et une remise.

**Contrôle** Vérifier l’absence de coordonnées, de chiffres et d’argument de vente sur le papier.
