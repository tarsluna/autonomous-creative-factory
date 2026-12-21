---
name: motion-notifications
description: "Écrire trois notifications fictives du métier, illustrées sur un téléphone puis reliées à une offre de suivi."
steps: [brief, production, qa]
---

# Les demandes du soir (`motion-notifications`)

**Rôle** Montrer la succession de demandes que le professionnel aimerait pouvoir traiter, dans une simulation clairement signalée.

**Entrées** Niche, offre et étapes du parcours client, contenu autorisé des messages et remarques de relecture sur les demandes pertinentes.

**Étapes** Choisir une heure du soir, situer la boutique fermée et faire apparaître trois intentions distinctes. Sur la carte, indiquer qui répond seulement si la prise en charge est documentée.

**Sortie** JSON de la création avec `heure` dans `textes` au format HH:MM, `date` de 20 signes et `notifs` de trois paires `titre`, `texte` de 46 signes maximum par chaîne. Puis `titre` en deux ou trois lignes de 24 signes, `offre` en une ou deux lignes de 46 signes, `appel` de 34 signes. Maximum 45 mots. Dans `scenes`, une `principale` en anglais montre uniquement le fond du lieu à la tombée du jour.

**Garde-fous** Le moteur ajoute « Exemple ». Ne jamais livrer des notifications réelles, un nom, des coordonnées, un motif médical ou une estimation du revenu. Aucune promesse de réponse immédiate hors horaires sans preuve.

**Bon exemple** « Projet de cuisine » puis « Souhaite voir les façades en chêne » fait comprendre le besoin sans identifier la personne.

**Mauvais exemple** « Paiement reçu » puis « Client confirmé, vente assurée » attribue une vente à une simple demande.

**Contrôle** Vérifier l’heure, l’absence de doublons et la progression des intentions. Le téléphone et ses éléments d’interface doivent être absents de la scène de fond.
