---
name: motion-chiffre
description: "Écrire un compteur animé de neuf secondes quand la niche dispose d’une unité, d’un volume garanti et d’une garantie documentés."
steps: [brief, production, qa]
---

# Le chiffre qui monte (`motion-chiffre`)

**Rôle** Faire comprendre une promesse chiffrée de la marque à sa cible sans en modifier la portée.

**Entrées** Cible, entier `chiffre`, unité, période et garantie courte de l’offre. Comparer les retours de relecture aux anciens intitulés de la même niche.

**Étapes** Choisir une conséquence observable du manque. À la coupe vers la couleur, associer immédiatement le nombre à l’unité. Terminer sur la condition et l’action.

**Sortie** Dans le JSON de la création, `scenes` vide et seulement ces champs dans `textes`. `etiquette` en capitales, 34 signes. `manque` en une ou deux lignes de 26 signes, `chiffre` en chaîne de huit signes au plus, `unite` en une ou deux lignes de 28 signes incluant la période, `garantie` en 44 signes, `appel` en 34. Viser 25 mots visibles au plus.

**Garde-fous** Le compteur affiche un entier. Ne pas arrondir un décimal ni transformer une demande en vente. L’unité et la garantie se recopient mot pour mot ; si elles sont trop longues, prendre un extrait exact et continu de la fiche (« avis Google » pour « avis Google, 4,9/5 en moyenne »), jamais une reformulation. Si une donnée indispensable manque, laisser ce champ vide pour déclencher la reprise. Ne jamais emprunter le chiffre d’une autre niche.

**Bon exemple** Avec une fiche qui indique trente demandes préqualifiées en quatre-vingt-dix jours, écrire `"chiffre":"30"` et `"unite":["demandes préqualifiées","en 90 jours"]`.

**Mauvais exemple** « 30 ventes signées par mois » change le résultat et la période.

**Contrôle** Relire à voix haute nombre, deux lignes d’unité et garantie, dans cet ordre. Comparer l’ensemble au dossier et vérifier que chaque coupure conserve des mots entiers.
