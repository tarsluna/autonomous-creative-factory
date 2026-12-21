# L'alerte « avant de signer »

## L'idée
Une étiquette de mise en garde, comme en accrocherait un professionnel honnête sur un devis. On lit un avertissement avant de savoir que c'est une publicité.

## Pourquoi ça marche
11 annonceurs en France (jusqu'à 554 jours), 18 aux États-Unis avec les « signes d'alerte » (567 jours). C'est le « warning » qui marche : celui qui apprend quelque chose.

## Quand s'en servir
Quand la cible compare : travaux, fenêtres, chauffage, avocats, agences, mariage, formation. En haut de funnel comme en reciblage.

## La composition
Une grande étiquette cartonnée à œillet, posée sur le devis. Un bandeau orange, un titre noir énorme, trois lignes, une chute. Rien de rouge, aucun triangle.

## Les textes
- **Bandeau** : « À lire avant de signer ».
- **Titre** : le geste à retenir, deux lignes.
- **Les trois signes** : des faits que le lecteur peut vérifier ce soir sur son propre devis. Des pratiques, jamais des gens.
- **Pied** : ce que la marque fait, elle. Seulement si c'est écrit dans les faits.

## La scène
La table où l'on s'apprête à signer : cuisine, capot de camionnette, bureau. Un devis flou, un stylo, une tasse.

## Deux exemples du bon ton
**Une agence parle à un patron.** « À LIRE AVANT DE SIGNER / Ne signez pas si l'agence… / revend vos contacts / ne fixe aucun objectif / garde vos publicités / Chez nous, tout reste à vous. »

**Un client parle à ses clients.** « À LIRE AVANT DE SIGNER / Ne signez pas si le devis… / ne dit pas qui pose / ne donne aucune date / change après la visite / Le nôtre répond aux trois. »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- « ALERTE » sans rien apprendre derrière.
- Nommer ou laisser deviner un concurrent.
- Gyrophare, catastrophe, peur sur la santé, faux message officiel.
- Un pourcentage sans source.

## Le dernier contrôle
Les trois signes sont-ils vérifiables ? Sommes-nous irréprochables sur les trois ?

## Application dans l’Usine

**Rôle** Aider à relire un devis avant décision.

**Entrées** Objections à l’achat, devis type, prestations du client et points contestés lors des relectures passées.

**Étapes** Choisir une décision réelle. Extraire trois questions dont la réponse se lit directement sur le document. En pied, énoncer une pratique vérifiée ou inviter à effectuer la vérification.

**Sortie** Dans la création JSON, `textes` avec `bandeau` (chaîne, 22 signes), `titre` (2 lignes, 22 signes), `signes` (3 lignes, 34 signes), `pied` (chaîne, 36 signes). 42 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Sans preuve du processus de la marque, écarter toute affirmation de supériorité. Éviter les accusations, le danger personnel et les codes d’alerte officiels.

**Bon exemple** « Vérifiez le devis / de votre cuisine » puis « Qui mesure ? / Qui livre ? / Qui pose ? »

**Mauvais exemple** « Attention aux arnaques du quartier » sans moyen de vérifier.

**Contrôle** Tester les trois questions avec le devis sous les yeux et distinguer livraison, pose et mesure.
