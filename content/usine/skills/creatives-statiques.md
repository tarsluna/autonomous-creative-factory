---
name: creatives-statiques
description: "Écrire le brief de N variations de publicités statiques Meta : matrice à une seule variable de test, familles de concepts, banque de concepts natifs avec leur niveau de conscience, choix de la référence concurrente, textes exacts et règles de composition."
steps: [brief]
---

# Brief des variations statiques

## Application dans l’Usine

**Rôle** Concevoir des variations que l’équipe pourra réellement comparer. Appliquer le brief aux seuls rangs commandés. Le moteur assemble la consigne d’image.

**Entrées** Marque, niche ou offre, acheteur final, langue, résultat, objections, preuves autorisées et refus. Relever dans l’historique disponible un angle déjà exploité et le motif précis de la dernière correction. Un avis de relecture oriente le ton, jamais le contenu d’une promesse.

**Étapes** Distinguer qui parle (la marque) de qui l’on vise (ses acheteurs). Choisir une objection et le détail concret qui y répond. Fixer la version témoin, isoler la différence recherchée et vérifier que chaque rang garde le même sens commercial. Si le lot impose plusieurs fois le même template, varier l’entrée dans le sujet sans modifier le contrat.

**Sortie** Uniquement le tableau `creations` dans l’objet JSON demandé. Un objet par `rang`, avec `titre`, `textes` aux seules clés du template, `scenes` en anglais ou objet vide, et `annonce` contenant `texte`, `titre` et `description`. Conserver l’analyse des différences en interne.

**Garde-fous** Respecter la langue, les limites et les champs de chaque création avant les repères généraux. Ne jamais compléter avec un chiffre issu d’une autre niche, un exemple de cette fiche ou une campagne passée. Omettre les options absentes et laisser vide tout verbatim obligatoire introuvable. Aucun appel de service ni publication.

**Bon exemple** Pour tester l’accroche d’un cuisiniste, garder le même îlot et la même proposition d’étude. Comparer « Cuisiner face au jardin » à « Voir le jardin en cuisinant ».

**Mauvais exemple** Remplacer l’îlot par une terrasse, ajouter une remise et attribuer l’écart à l’accroche.

**Contrôle** Compter les rangs et relire le premier mot de chaque titre. Comparer les prestations, les unités et les échéances entre créations. Écarter les doublons et les motifs déjà refusés par ce client.

Utiliser les données de l’offre actuelle et les documents autorisés. Une référence publicitaire fournie peut inspirer le cadrage. Son texte et ses résultats ne constituent jamais des preuves.

## Si le template présente une offre à une cible prête à agir
1. **Arrêter le bon regard** : la cible se reconnaît en une demi-seconde (son nom en haut, ou un objet, un lieu, un écran de son quotidien).
2. **Poser l'offre** : le volume ou le résultat est l'élément le plus gros.
3. **Lever le risque** : la garantie courte, mot pour mot.
4. **Donner le délai** : en pastille.
5. **Appeler à l'action** : CTA en majuscules sous le titre.

Garder seulement les blocs prévus par le template et étayés par les faits. Pour une première rencontre, montrer une situation reconnaissable. Au moment du choix, expliquer un mécanisme ou lever une objection. Ne jamais ajouter une pastille, une garantie ou une action à une image qui n’en attend aucune.

## La matrice : une seule variable par variation
L'offre, la promesse et les faits restent **constants** dans tout le pack. Chaque variation déclare **une** variable testée et la variation à laquelle elle se compare.

| Variable | Ce qui change, le reste constant | Question |
|---|---|---|
| concept | le format natif (note contre carte typographique) | quelle forme arrête le pouce ? |
| accroche | le titre seul, même visuel | quels mots arrêtent ? |
| angle | l'entrée (douleur, désir, preuve…) au même niveau | quelle raison d'acheter ? |
| preuve | chiffre fourni, avis fourni ou garantie | quelle preuve crédibilise ? |
| CTA | le libellé seul | quelle friction convertit ? |
| couleur | l'accent ou l'archétype, même mise en page | quel registre ? |
| visuel | photo contre graphique, même texte | quel univers ? |
| format | 4:5 contre 9:16, même concept | quel placement ? |

- **Variation 1 = témoin** : la plus forte et la plus simple (en BOFU, carte typographique ou aplat à chiffre géant).
- Premier pack (exploration) : la variable est surtout `concept`. Chaque variation change de concept, l'offre reste identique. Les autres variables servent aux paires A/B demandées et aux packs suivants.
- Jamais deux variables à la fois, jamais deux variations identiques.
- **Diversité** : N ≤ 4, familles toutes différentes ; 5 à 8, au moins 4 familles ; 9 et plus, au moins 6 familles et un même concept deux fois au plus. **Jamais 12 fois le même style éditorial** : c'est l'erreur la plus fréquente, et ce qui dure ressemble à du contenu natif plus qu'à du beau branding.

## Familles de concepts
- **Natif écran** : note, conversation, écran verrouillé, post.
- **Typographique** : carte typographique, aplat à chiffre géant, question frontale.
- **Photo du métier** : photo avec carte d'offre, objet porteur du texte, point de vue.
- **Objet imprimé** : carton d'invitation, certificat, reçu, agenda, post-it, tableau blanc.
- **Comparaison et preuve** : deux colonnes, avant/après, dataviz, témoignage.
- **Éditorial** : advertorial, listicle, infographie.
- **Produit** : mockup, packshot avec offre, illustration au trait.

## Banque de concepts
Issue de l'analyse de 281 publicités durables. Niveau = là où le concept marche le mieux (B = BOFU, M = MOFU, T = TOFU).

| Concept | Ce qu'on voit | Ce qu'il porte | Niv. | Piège |
|---|---|---|---|---|
| Carte typographique | fond clair uni, tout aligné à gauche, chiffre géant en accent | la promesse entière, un point focal | B | trop de lignes |
| Aplat de couleur à chiffre géant | fond plein de la couleur d'accent, texte clair centré | volume + garantie ; arrête le pouce le plus fort | B | contraste du texte |
| Photo du métier + carte d'offre | scène du métier en plein jour, carte blanche d'offre posée dessus | l'unité promise, montrée | B | photo de banque d'images |
| Objet du métier porteur du texte | chevalet, panneau, vitrine, véhicule floqué, étiquette, emballage, vu de face, 70 à 75 % de la largeur | l'offre écrite là où le métier affiche ses prix | B | texte tordu par la perspective |
| Note de téléphone | application de notes, très gros caractères, liste cochée | l'offre complète en 4 ou 5 lignes | B, T | interface reconnaissable d'une marque |
| Conversation par messages | 4 à 6 bulles courtes, deux couleurs | question → réponse, objection → réponse | M, T | faux témoignage déguisé |
| Écran verrouillé avec notifications | 2 notifications illustratives du quotidien de la cible (« Nouvelle réservation ») | le résultat tel qu'il le vivra | B | valeurs flatteuses : « Exemple » en petit |
| Agenda rempli | semaine pleine, un créneau mis en avant | le résultat sous la forme où il le vit | B | noms et dates réels |
| Comparatif deux colonnes | gauche grise (l'alternative connue), droite accent (l'offre) | pourquoi vous plutôt qu'autre chose | B, M | concurrent nommé |
| Carton d'invitation | carton adressé à la cible, sur sa table de travail, vue de dessus, objets du métier autour | l'offre comme une invitation personnelle | B | objets qui couvrent le texte |
| Certificat de garantie | document avec sceau, garantie écrite en entier | l'engagement écrit | B | garantie non fournie |
| Reçu détaillé | ticket qui liste ce qui est inclus et finit par la garantie | le contenu de l'offre | B | montant faux ou trompeur |
| Avant/après | même sujet, même cadrage, deux états | la transformation | M | corps humain, résultat garanti |
| Post natif | carte de post social : avatar, nom, texte | une opinion, une annonce | T, M | nom ou logo de réseau social |
| Advertorial | page éditoriale : grande photo, titre, chapô, mention « Publireportage » | un sujet expliqué | M, T | faux article, nom de média |
| Listicle | « 3 erreurs qui… », liste numérotée | curiosité, éducation | T | 5 points ou plus |
| Infographie 3 étapes | trois blocs reliés, une icône chacun | le mécanisme | M | texte trop petit |
| Dataviz | un grand chiffre fourni, courbe ou barres | une preuve chiffrée | M | chiffre sans source |
| Témoignage | citation réelle, prénom, contexte | la confiance | M | avis inventé : interdit |
| Question frontale | une question en très gros (« Fleuristes : combien de bouquets invendus lundi ? ») | l'interruption, le tri | T, B | attribut personnel |
| Post-it ou tableau blanc | écriture manuscrite nette | une idée, une liste courte | T, M | manuscrit illisible |
| Mockup | le livrable ou l'application sur un écran | l'offre rendue tangible | M, B | interface d'une marque tierce |
| Packshot + offre | produit en studio, offre en bandeau | produit et condition d'achat | B | produit différent du vrai |
| Point de vue (POV) | scène vue à la première personne | « Vous, lundi matin » | T | trop de texte |
| Illustration au trait | dessin élégant, une scène, peu de couleurs | désir, métaphore | T, M | style enfantin |

## Règles de composition
- **Bord à bord** : l'image remplit tout le cadre ; aucune bande blanche réservée en haut ou en bas, aucun cadre autour.
- **Une idée par image**, un seul point focal, une seule couleur d'accent.
- **25 mots au plus** par défaut si le template ne précise aucune limite. Écran de téléphone, note, conversation, agenda, certificat, reçu : 45 mots au plus, en lignes très courtes.
- **CTA en majuscules** si le template en demande un, 2 à 4 mots, une seule fois, **aligné sous le titre dans la même colonne** : le regard descend en un seul balayage.
- **Ce qui dure ressemble à du contenu natif** : entre deux concepts, prends celui qui ressemble le moins à une publicité.
- **Aucun faux bouton** : le CTA est une étiquette d'action (capitales, éventuellement sur une pastille pleine). Interdits : bouton lecture, curseur, croix de fermeture, barre « Envoyer », bouton « J'aime », case à cocher, flèche « cliquez ici », imitation du bouton de Meta, texte qui demande de glisser ou de faire défiler.
- **Hiérarchie BOFU** : étiquette de cible → chiffre géant (environ 30 % de la hauteur) → unité sur 2 ou 3 lignes → barre de garantie → pastille de délai → CTA → zone calme pour le logo.
- **Direction par défaut** : lumineuse et simple. Fonds clairs (blanc, blanc cassé chaud) ou aplat de l'accent ; photos en plein jour, couleurs franches ; registre de marque premium : marge stricte, ombres douces, coins arrondis. Jamais l'esthétique promo (éclairs, flèches rouges, dégradés criards, pictogrammes en rafale). Fond sombre seulement si la marque l'est ou pour contraster, une image sur quatre au plus.
- **Palette** : celle du client si elle est connue (hex) ; sinon une couleur d'accent choisie pour le métier et tenue sur tout le pack, une encre presque noire, un surligneur pour la garantie.
- **Personnes** : crédibles, non retouchées, sans sourire forcé, de dos ou floues de préférence ; aucune personnalité, aucun mineur ; aucun robot, cerveau ou circuit pour illustrer la technologie.

## Choisir la référence concurrente
- Filtre sur le niveau de conscience choisi, puis sur le concept de la variation. Priorité aux plus anciennes (evergreen, hero) et à celles qui ont des signaux de renfort.
- Elle donne la **mise en page** : grille, hiérarchie, proportions, cadrage, lumière. Jamais son texte, sa marque, son logo, ses visages, ses chiffres, ses promesses.
- Une référence par variation ; la même deux fois au plus dans un pack.
- Sans référence pertinente, partir directement de l’objet et de la scène du métier.

## Textes exacts
- Chaque ligne de texte de l'image est écrite une fois, telle qu'elle sera rendue, avec ses coupures de ligne.
- Étiquette de cible : 1 à 4 mots, capitales. Titre : 3 à 8 mots par ligne, 3 lignes au plus. Garantie courte : 2 à 6 mots. Délai : 2 à 5 mots. CTA : 2 à 4 mots, capitales.
- Compte les mots. Au-delà de la limite, coupe : ce qui ne tient pas va dans le texte de l'annonce.
- Accents, apostrophes, chiffres et unités exacts ; tutoiement ou vouvoiement constant, celui du client.
- Aucun emoji, point d'exclamation, hashtag, nom de marque tierce ; ni « gratuit » ni « offert » si l'offre ne le dit pas.
- Valeurs fictives (notification, agenda, reçu) : plausibles et sobres, jamais flatteuses ; « Exemple » en petit si elles évoquent un résultat.
- Un montant de remboursement ou un chiffre sensible : sur un tiers des images au plus.

## Textes de l'annonce (hors image)
- **Texte principal** : la première ligne (environ 125 caractères, avant « Voir plus ») reprend l'accroche ou la promesse ; puis la garantie en phrase complète avec ses conditions ; puis l'action. Deux à quatre phrases au total.
- **Titre** : 40 caractères au plus, comptés. **Description** : 30 caractères au plus.
- Même promesse, mêmes chiffres, même CTA que l'image.

## Repères internes pour relire chaque variation
Identifiant stable ; concept et famille ; niveau de conscience ; angle ; variable testée et variation de comparaison ; référence (identifiant et ce qu'on lui emprunte) ; textes exacts de l'image, ligne par ligne, avec le nombre de mots ; texte principal, titre, description ; format (4:5 par défaut, 9:16, 1:1) ; scène en anglais et raison de l’essai. Ne rien ajouter au JSON.

## Avant de rendre le brief
- N variations, règle de diversité respectée, une variable chacune.
- Chaque texte d'image tracé au positionnement ; aucun fait nouveau.
- Cible nommée ou montrée sur chaque image ; en BOFU, offre lisible en vignette.
- Chaque consigne d'image cite exactement les textes de sa variation : mêmes mots, mêmes coupures.
