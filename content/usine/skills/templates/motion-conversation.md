---
name: motion-conversation
description: "Préparer quatre à cinq bulles fictives pour traiter une hésitation précise avant de proposer la suite."
steps: [brief, production, qa]
---

# La conversation qui s’écrit (`motion-conversation`)

**Rôle** Faire avancer un échange fictif du premier doute jusqu’à une prochaine étape réaliste.

**Entrées** Nom public de l’établissement, niche, offre du client, objection récurrente et formulations jugées naturelles en relecture.

**Étapes** Ouvrir par une question du visiteur. Répondre par un fait vérifiable, laisser une relance puis proposer une action. Réserver la dernière bulle à une phrase qui se lit vite.

**Sortie** Dans le JSON, `scenes` vide. `textes` contient `contact` de 24 signes, `messages` de quatre ou cinq objets avec `de` parmi `eux` et `nous`, et `texte` de 64 signes. Puis `titre` de deux lignes de 26 signes, `offre` en une ou deux lignes de 46 signes et `appel` de 34 signes. Maximum 50 mots.

**Garde-fous** Aucun nom de personne, identifiant, adresse, capture réelle, logo de messagerie ou avis joué. Le visiteur peut dire « je ». L’établissement vouvoie et répond au nom de la marque.

**Bon exemple** « Je dois apporter les plans ? » puis « Un croquis suffit pour préparer la visite. » si le client l’a confirmé.

**Mauvais exemple** « Merci pour le résultat garanti » accompagné d’un nom de client transforme une simulation en faux avis.

**Contrôle** Lire seulement les messages de chaque interlocuteur. Le visiteur ouvre et l’établissement répond. Vérifier que la carte poursuit l’échange sans introduire une autre offre.
