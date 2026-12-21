# La question à l’assistant

## Application dans l’Usine

**Rôle** Montrer les limites concrètes d’une suggestion automatisée.

**Entrées** Question du prospect, deux options réellement possibles, prestation humaine et erreurs signalées lors des essais précédents.

**Étapes** Décrire l’existant dans la première photo. Garder deux repères fixes dans les autres. Varier un choix de conception. Relier la limite de l’assistant à un geste du professionnel.

**Sortie** Dans la création JSON, `textes` avec `question` (chaîne, 90 signes), `reponse` (chaîne, 30 signes), `aveu` (chaîne, 90 signes), `chute` (chaîne, 40 signes). 45 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `photo1`, `photo2`, `photo3` en anglais.

**Garde-fous** Aucune application nommée, certification simulée ou décision réglementée. Si les dimensions sont inconnues, demander une vérification sur place.

**Bon exemple** « Cuisine en L ou en ligne ? / Voici deux pistes. / Un cuisiniste doit vérifier le passage. / Prenons les mesures. »

**Mauvais exemple** « Ce plan est certifié conforme et la pose garantie. »

**Contrôle** Vérifier trois photos du même lieu, deux solutions différentes et une limite que le professionnel peut réellement lever.
