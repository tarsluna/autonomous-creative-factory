# La photo annotée

## Application dans l’Usine

**Rôle** Faire lire le diagnostic visuel d’un professionnel.

**Entrées** Photo ou lieu type, contraintes de l’offre et objections relevées lors des relectures client.

**Étapes** Choisir trois détails espacés et les décrire dans l’ordre des annotations. Réserver la croix à ce qui gêne, le cercle à ce qui mérite de rester. Finir sur l’intervention.

**Sortie** Dans la création JSON, `textes` avec `notes` (3 à 4 lignes, 26 signes), `bande` (chaîne, 40 signes). 25 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucun défaut invisible affirmé, avis technique définitif ou mise en cause de l’installateur. Sans photo source, rester sur un cas illustratif.

**Bon exemple** Pour une entrée, « Le banc bloque / On garde le miroir / Les clés cherchent un nid ».

**Mauvais exemple** « À refaire / Pas aux normes / Dangereux » sur une pièce sans défaut visible.

**Contrôle** Pointer une cible différente pour chaque note et relier le bandeau à la correction proposée.
