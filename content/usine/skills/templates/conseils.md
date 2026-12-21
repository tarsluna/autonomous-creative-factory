# Le conseil en story

## L'idée
Une photo prise vite sur place, et trois conseils collés dessus. La story d'un pro qui partage ce qu'il sait, sans rien vendre.

## Pourquoi ça marche
La story légendée tient jusqu'à 945 jours chez un annonceur américain, plus de 200 jours chez deux annonceurs européens. Le conseil donne une raison d'enregistrer l'annonce.

## Quand s'en servir
Story et reels d'abord. Métiers où l'on voit le travail : travaux, déco, jardin, mariage, beauté, formation. Pour un patron : les conseils d'un confrère.

## La composition
Photo plein cadre, un peu penchée. Des étiquettes blanches à texte noir, décalées, chacune à côté de ce qu'elle désigne. Aucune icône d'application.

## Les textes
- **Ouverture** : ce dont on parle (« avant de choisir votre cuisine »).
- **Conseils** : trois, utiles tout de suite. Le premier surprend, le dernier fait sourire. Sans numéro. Conserver le vouvoiement de l’annonce.
- L'offre n'apparaît pas : elle est dans le texte de l'annonce.

## La scène
Un vrai endroit, tel quel : chantier en cours, pièce à moitié vide, table d'atelier. Les conseils doivent désigner ce qu'on voit.

## Deux exemples du bon ton
**Une agence parle à un patron.** « avant de refaire votre vitrine » / « retirez les objets en trop » / « éclairez le prix, pas le plafond » / « et souriez au facteur »

**Un client parle à ses clients.** « ce que je regarde en entrant » / « d'abord le plafond » / « ensuite les prises » / « la couleur, en dernier »

Ce sont des modèles de ton et de longueur : ne recopier ni leurs faits ni leurs mots.

## À ne jamais faire
- Une belle photo, centrée, éclairée : elle redevient une pub.
- Des conseils que tout le monde connaît.
- Faux pseudo, heure, cœur, barre de réponse.
- Vendre dans l'image.

## Le dernier contrôle
Enregistrerait-on cette image ? Les étiquettes couvrent-elles un visage ?

## Application dans l’Usine

**Rôle** Donner trois gestes immédiatement applicables.

**Entrées** Question fréquente, lieu, objets visibles et conseils déjà écartés par le client pour imprécision.

**Étapes** Partir du détail le moins évident de la photo. Choisir ensuite deux gestes complémentaires. Employer le vouvoiement et un verbe d’action par ligne.

**Sortie** Dans la création JSON, `textes` avec `titre` (1 à 2 lignes, 28 signes), `conseils` (3 lignes, 38 signes). 34 mots maximum à l’image, limites de signes par chaîne. `scenes` avec `principale` en anglais.

**Garde-fous** Aucune injonction sensible, astuce technique risquée, numérotation ou obligation d’achat. Si un conseil suppose un matériel absent, choisir une autre observation.

**Bon exemple** « Avant le plan de cuisine / Ouvrez le lave-vaisselle / Vérifiez le passage / Imaginez le panier à la main ».

**Mauvais exemple** « Faites confiance aux experts / Achetez maintenant / Contactez-nous ».

**Contrôle** Retrouver dans le cadre un objet précis pour chaque geste et vérifier que les trois restent utiles sans acheter.
