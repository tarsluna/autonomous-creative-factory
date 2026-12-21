# « Oui, c'est plus cher »

## L'idée
On dit l'objection avant le client, puis ce qui disparaîtrait à moitié prix. Une marque qui assume son prix, on lit la suite.

## Pourquoi ça marche
L'objection assumée tient aux États-Unis chez 3 annonceurs (un électricien, la santé, le mobilier), et « une adresse qui n'est pas pour tout le monde » sur fond sombre tourne en France dans le haut de gamme. Répondre avant le client rassure ceux qui comparent et trie ceux qui veulent le moins cher.

## Quand s'en servir
Haut de gamme et sur mesure : joaillier, costume, robe, cuisine, piscine, portail, jet, voiture, conciergerie, conseil en patrimoine. Pour un patron : une agence qui coûte plus qu'une liste de contacts.

## La composition
Fond anthracite mat. Un seul objet du métier en bas à droite, sous un projecteur doux. Le texte aligné à gauche, couleur ivoire : l'aveu énorme en serif, trois lignes en sans-serif, la conclusion en italique, la signature en petites capitales.

## Les textes
- **Aveu** (`aveu`) : « Oui, c'est / plus cher. » ou très proche, quatre mots.
- **Ce qu'on perdrait** (`sinon`) : trois lignes qui commencent pareil (« Moins cher, … »), des faits du métier, vrais pour cette marque.
- **Conclusion** (`conclusion`) : calme, courte. « On préfère ne pas. »
- **Signature** (`signature`) : le nom de la marque.

## La scène
Un seul objet, posé comme un bijou : « a single solid brass hinge on a scrap of dark oak ».

## Deux exemples du bon ton
**Une agence parle à un patron.** « Oui, c'est / plus cher. » / « Moins cher, on revend vos contacts. » / « Moins cher, on vise tout le monde. » / « Moins cher, on ne suit rien. » / « On préfère ne pas. »

**Un client parle à ses clients.** « Oui, c'est / plus cher. » / « Moins cher, le chêne serait plaqué. » / « Moins cher, la pose serait sous-traitée. » / « Moins cher, on ne reviendrait pas. » / « On préfère ne pas. »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Un prix ou un écart chiffré absent des faits.
- Un concurrent nommé ou reconnaissable.
- « Luxe », « exceptionnel », « unique ».
- Un deuxième objet, une remise.

## Le dernier contrôle
Les trois lignes sont-elles vraies pour cette marque ? L'aveu se lit-il en une seconde ? Le ton reste-t-il calme ?

## Application dans l’Usine

**Rôle** Expliquer le coût de choix de fabrication vérifiables.

**Entrées** Positionnement confirmé, trois prestations documentées, objection de prix et points déjà contestés par le client.

**Étapes** N’admettre un écart de prix que s’il est établi. Décrire ce qu’il faudrait retirer de la propre offre de la marque pour réduire ce coût. Conclure par une décision sobre.

**Sortie** Dans la création JSON, `textes` avec `aveu` (1 à 2 lignes, 16 signes), `sinon` (3 lignes, 38 signes), `conclusion` (chaîne, 34 signes), `signature` (chaîne, 30 signes). 36 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucune affirmation sur la qualité d’un concurrent. Sans écart confirmé, parler des choix de fabrication plutôt que prétendre que le prix est supérieur.

**Bon exemple** « Pour réduire le prix, retirer l’essayage. » si cet essayage est inclus, puis décliner deux autres postes.

**Mauvais exemple** « Les autres utilisent des matériaux bas de gamme. »

**Contrôle** Associer chacune des trois économies hypothétiques à une prestation réelle sans dénigrer un tiers.
