# L'avis surligné

## L'idée
Un vrai avis de client, imprimé, une phrase passée au surligneur. La preuve vient d'un autre, et le surligneur guide l'œil.

## Pourquoi ça marche
19 annonceurs en France, jusqu'à 423 jours, surtout des artisans. Le papier imprimé évite de reproduire une interface d’avis. La vérification de la source et de l’accord reste indispensable.

## Quand s'en servir
Dès qu'un client a un avis écrit et l'accord de son auteur. Très fort en reciblage.

## La composition
Une feuille imprimée à la machine, un surligneur jaune ouvert à côté, la matière du métier dessous. Pas d'étoiles.

## Les textes
- **Avis** : recopié mot pour mot, fautes comprises. On peut couper avec « … ».
- **Phrase surlignée** : celle qui raconte un détail, pas celle qui complimente. « Ils ont rangé le chantier tous les soirs » bat « Très professionnels ».
- **Auteur** : prénom et ville, tels que donnés.

## La scène
La matière du métier sous la feuille : parquet, pierre, tissu, plan de travail. Ne jamais présenter le lieu comme celui du client.

## Deux exemples du bon ton
**Une agence parle à un patron.** « … on a arrêté les salons. [Deux vérandas signées le premier mois.] … » (un vrai avis seulement)

**Un client parle à ses clients.** « … [ils ont rangé le chantier tous les soirs.] Le chat les attend encore. »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Écrire, améliorer ou traduire un avis : un faux avis est interdit par la loi.
- Recopier l'apparence de Google ou de Trustpilot.
- Un résultat de santé ou un corps.
- Un avis sans accord de son auteur.

## Le dernier contrôle
L'avis est-il dans un document, mot pour mot ? Son auteur est-il d'accord ?

## Application dans l’Usine

**Rôle** Mettre en valeur un passage autorisé d’un seul avis.

**Entrées** Texte original, auteur et attribution autorisée du même document, accord d’utilisation et corrections de relecture concernant les citations.

**Étapes** Sélectionner un détail observable. Isoler la phrase exacte dans le champ fort. Garder l’ordre des segments et leur sens. Si une suppression est nécessaire, utiliser une ellipse sans retirer de restriction.

**Sortie** Dans la création JSON, `textes` avec `avant` (chaîne, 110 signes, facultatif), `fort` (chaîne, 70 signes), `apres` (chaîne, 90 signes, facultatif), `auteur` (chaîne, 34 signes). 52 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Sans avis, accord ou attribution exploitable, laisser vide le passage requis. Aucun collage entre auteurs, traduction, reformulation ou amplification d’une opinion.

**Bon exemple** Dans « Ils ont rangé les outils chaque soir. Le délai a été respecté. », isoler « Ils ont rangé les outils chaque soir. »

**Mauvais exemple** Couper « Je ne recommande pas la pose » pour afficher « Je … recommande … la pose ».

**Contrôle** Comparer dans l’ordre les segments, les négations et l’attribution au même original et vérifier le droit de citation.
