---
name: direction-artistique-gpt-image
description: "Écrire et vérifier une consigne GPT Image 2.6 qui rend le texte français sans faute : anglais, textes cités, description de haut en bas en %, gabarit en 7 blocs, blocs RULES, FOOT, BAR, FONT et REFERENCE, logo du client, images de référence en image vers image, formats 4:5, 9:16 et 1:1."
steps: [brief, qa]
---

# Direction artistique : la consigne GPT Image

## Application dans l’Usine

**Rôle** Composer une scène exploitable par la consigne fixe de chaque image et repérer ce qui risque de masquer un mot.

**Entrées** Format commandé, scènes attendues, langue de l’annonce, palette du client, objets de la niche, droits sur les photos fournies et défauts de cadrage relevés sur les essais précédents.

**Étapes** Placer mentalement les blocs de texte avant de décrire le fond. Réserver une zone calme, placer le geste hors des lettres et nommer une matière qui signe le métier. Pour plusieurs vues, reprendre deux repères fixes et expliciter l’unique changement. Après une relecture, modifier le détail incriminé avant de changer le concept.

**Sortie** Dans le JSON de la création, `scenes` contient uniquement les clés demandées, chacune avec une description anglaise de 25 à 60 mots. Sans scène, rendre `{}`. Garder chaque ligne visible dans `textes` dans la langue commandée. Les sept blocs ci-dessous servent à la vérification du prompt assemblé par le moteur.

**Garde-fous** Aucun mot à imprimer, ordre au modèle, URL, logo ou code couleur dans une scène. Ne pas inventer d’image jointe. Pour le portrait du fondateur, utiliser seulement la référence consentie. Pour une photo documentaire simulée, ne jamais affirmer qu’elle provient d’un projet réel.

**Bon exemple** « A joiner holds a worn oak offcut against a partially fitted cabinet door. Daylight enters through a workshop window on the left. The upper third is a plain limewashed wall. »

**Mauvais exemple** « Premium quality, add BIG SALE and the logo above the artisan. » Cette scène impose des mots non demandés et ne situe aucun geste.

**Contrôle** Suivre le trajet du regard à taille mobile. Contrôler sujet, matière, source lumineuse et zone de lecture. En story, garder le texte des natifs entre 14 et 64 % de la hauteur et appliquer les limites propres aux autres formats.

Citer les textes réduit les erreurs de copie. Une vérification visuelle après rendu reste nécessaire. Les exemples ci-dessous décrivent une création en français. Le moteur adapte son bloc de règles à la langue demandée.

## Principes
1. Consigne **en anglais** ; chaque texte à rendre **dans la langue demandée, entre guillemets doubles**, exactement comme il doit apparaître.
2. **Interdire tout autre mot** : aucun texte, chiffre, logo ou slogan non cité (bloc RULES).
3. Commencer par la **nature de l'image**, puis le fond et les couleurs, puis les éléments **de haut en bas**, numérotés, avec leur position en % et leur taille relative.
4. **Chaque couleur en hexadécimal**, et interdire d'écrire les codes ou les noms de police sur l'image.
5. Dire **sur combien de lignes** va chaque texte et **où il se coupe**.
6. Aucun nom de marque dans la consigne : ni application, ni réseau social, ni téléphone, ni média. Une police se cite « dans l'esprit de ».
7. Le texte demandé et le texte contrôlé ne divergent jamais : copie les chaînes du brief, ne les retape pas.

## Le gabarit en 7 blocs
```
[1 NATURE AND FORMAT]  What the image is, in one sentence. Canvas ratio. Edge-to-edge.
[2 REFERENCES]         Role of each attached image (layout reference, client logo, client photos).
[3 COLOURS AND TYPE]   Background hex, ink hex, accent hex, highlight hex. FONT block.
[4 SCENE OR SURFACE]   Photo: subject, place, light, objects of the trade. Graphic: the surface.
[5 LAYOUT TOP TO BOTTOM] Numbered elements, position in % of canvas height, left margin in % of width,
                       each quoted text with its line breaks and relative size.
[6 HIERARCHY]          Biggest element, reading order, one focal point, where the accent appears.
[7 RULES]              RULES block, then FOOT or LOGO block, then quality negatives.
```

### Bloc 1 : une phrase qui tranche le type d'image
- `Flat graphic design, premium typographic poster, no photograph, no illustration, no icon.`
- `Photorealistic top-down flat-lay photograph, bright soft daylight, high-key, true colours.`
- `Photorealistic daylight photograph of <scene>, documentary style, natural colours, not staged.`
- `Full-frame digital note on white paper, no app interface or controls.`

Puis toujours : `Edge-to-edge composition filling the whole frame. No white margins, no header or footer bar, no border.`

### Bloc 5 : de haut en bas
- Numérote : `1. At 8% of the canvas height, …`, `2. From 15% to 45% of the canvas height, …`.
- Marge : `everything left-aligned on one strict left margin at 9% of the canvas width`.
- Coupures : `on 2 lines: "nouveaux adhérents dans" / "votre club en 60 jours."`
- Taille relative : `a gigantic numeral "12" in the accent colour, about 30% of the canvas height, by far the biggest element`.
- Étiquette : `small letter-spaced capitals "CLUBS DE TENNIS"`.
- Garantie : bloc BAR. Délai : `a rounded pill filled #<accent> holding "<texte>" in white`.
- CTA : `directly below, in the same left column, the call to action "<CTA>" in bold capitals`, sur une pastille pleine si voulu, jamais un bouton d'interface.

## Cas particuliers
- **Écran de téléphone** : `Realistic full-frame screenshot …, light mode, French interface, no phone bezel, no hand, no carrier name`, heure `09:41`. Écris « a notes app », « a messaging app with blue and light grey bubbles », jamais le nom d'une application. Notifications : nom d'application générique ou aucun, texte cité, heure.
- **Objet imprimé** (carton, certificat, panneau, étiquette) : vu de face ou de dessus, `perfectly flat and straight`, 70 à 75 % de la largeur ; objets autour `never covering its text`.
- **Écriture manuscrite** : `large, neat, perfectly legible handwriting`, encre foncée, une ligne par phrase.
- **Deux colonnes** : `two columns of exactly the same size`, `natural letter proportions, never condensed and never squeezed` ; la colonne de l'offre en accent, l'autre en gris.
- **Texte sur photo** : `a soft gradient scrim rising from the bottom up to 40% of the height, about 85% opaque #<dark> at the bottom edge; all text sits on it`.
- **Avant/après** : `one single subject photographed once from one fixed tripod position, shown in two states`, coupe droite à 50 %, mêmes lignes de part et d'autre. Jamais un corps humain.
- **Chiffre géant** : le chiffre seul entre guillemets, sa taille en % de la hauteur, la couleur d'accent ; l'unité dessous, plus petite.
- **Personnes** : `credible professional, unretouched, natural expression, seen from behind or slightly out of focus, no recognisable real person`. Pas de mains qui tiennent du texte.

## Blocs réutilisables
Remplace les valeurs entre chevrons, garde le reste mot pour mot.

```
FONT = "a very bold geometric sans-serif (the spirit of Jost Bold or Futura Bold), tight line spacing"

BAR = "a highlighter-yellow (#FFE14D) bar with slightly rounded corners, like one clean marker stroke, only as
wide as its text plus padding, holding one single line of large bold ink-black (#100F0D) text, clearly larger
than the pill text"

RULES = "TEXT RULES: render the French text EXACTLY as written between the double quotation marks: same words,
same accents (é, è, ê, à, â, ç, î, ô, ù), same apostrophes and punctuation, each sentence complete, sharp and
fully legible, never cropped. Do not render the quotation marks themselves. Do not add any other word, number,
slogan, logo, brand name, watermark, emoji, exclamation mark, hashtag, sticker or fake button. Do not render
colour codes or font names as text. Keep every piece of text at least 7% away from each edge of the canvas.
FORMAT: static advertisement for the Meta feed, <portrait 4:5 | vertical 9:16 | square 1:1>, bright, clean,
premium, high-impact, <French> market."

FOOT = "Leave the bottom 10% of the canvas completely empty: plain background, no text, no line, no shape."
```
- **FONT** : adapte la famille à la marque (`a refined high-contrast serif`, `a rounded friendly sans-serif`), toujours « dans l'esprit de ».
- **BAR** : change le jaune et l'encre si la palette du client l'exige ; un seul surligneur par image.
- **RULES** : dernier bloc de texte de la consigne ; adapte le ratio et le marché. Si le logo du client doit apparaître, ajoute après « logo » : `(other than the client logo supplied as image 2)`.
- **FOOT** : quand le logo est posé après génération en pied d'image, ou pour garder un pied calme.

## Les images de référence (image vers image)
Ordre fixe : **image 1** = annonce de référence (mise en page) ; **image 2** = logo du client, s'il est fourni ; **images suivantes** = photos du client (produit, lieu, réalisations).

```
REFERENCE IMAGES: Image 1 is a layout and style reference only: reuse its composition, grid, hierarchy,
proportions, framing and lighting mood. Never reproduce its text, words, numbers, brand, logo, product,
people or faces; never copy any recognisable element from it. Every text, colour and brand element comes
from this prompt.
```

Logo du client, un seul des trois cas :
- **Logo posé après génération** (l'étape le précise) : `LOGO AREA: the rectangle from the left edge to 38% of the width, between 3% and 13% of the height, stays empty and visually quiet: plain <surface> only, no text, no shape, no sharp edge. Do not draw any logo, company name or monogram anywhere.` (ou FOOT si le logo va en pied).
- **Logo fourni en image 2, à reproduire** : `Image 2 is the client logo. Reproduce it faithfully and unchanged: same shapes, same letters, same colours, same proportions, no added effect, no redrawing. Small, about 18% of the canvas width, at <position>, on a calm plain area with nothing behind it. It appears once.`
- **Pas de logo** : rien à ajouter ; RULES interdit tout logo. Ne jamais faire dessiner un logo de mémoire.

Photos du client : `Images 3 and following are real photos of the client's <product>: keep the product identical (shape, colour, label, proportions); only the setting and light may change.` Pour des réalisations à ne pas reproduire : `borrow only their materials, colours and light; never reproduce their layout or any recognisable piece`.

## Formats

| Ratio | Pixels | Usage | Zones libres de texte |
|---|---|---|---|
| 4:5 | 1080 × 1350 | fil d'actualité, format par défaut | 7 % de chaque bord |
| 9:16 | 1080 × 1920 | stories, reels | 14 % en haut, 20 % en bas |
| 1:1 | 1080 × 1080 | fil, carrousel | 7 % de chaque bord |

- En 9:16, écris : `keep the top 14% and the bottom 20% free of any text (platform interface)`.
- Générateur sans 4:5 : générer en 3:4 puis recadrer, et écrire `the image will be cropped to 4:5: the top 3% and the bottom 3% will be cut off, keep them free of text and important detail`.
- Texte selon le plafond propre à la fiche, chaque ligne citée courte (6 mots idéalement, 10 au plus). Chaque bloc de texte en plus augmente le risque de faute.

## Exemple complet (fictif)
```
Flat graphic design, premium typographic poster, no photograph, no illustration, no icon. Canvas portrait 4:5.
Edge-to-edge composition filling the whole frame. No white margins, no header or footer bar, no border.
<REFERENCE IMAGES block>
Background warm off-white #F6F2EA, ink #100F0D, single accent deep green #2E7D5B. Type: <FONT>.
Everything left-aligned on one strict left margin at 9% of the canvas width:
1. At 8% of the canvas height, small letter-spaced capitals "CLUBS DE TENNIS" in ink.
2. From 15% to 45% of the canvas height, a gigantic numeral "12" in the accent colour, about 30% of the
   canvas height, by far the biggest element.
3. Below it, on 2 lines, large bold ink text: "nouveaux adhérents dans" / "votre club en 60 jours."
4. Below, <BAR> holding "Ou nous continuons sans frais."
5. Below, a rounded pill filled #2E7D5B holding "Mise en place en 7 jours" in white.
6. Directly below, in the same left column, bold capitals "RÉSERVER MON APPEL" in the accent colour.
One focal point: the numeral. The accent appears only on the numeral, the pill and the call to action.
<RULES with portrait 4:5 and French market>
<FOOT>
```

## À vérifier sur chaque consigne (étape qa)
- Nature de l'image en première phrase ; ratio dit ; bord à bord.
- Chaque texte du brief présent une fois, entre guillemets doubles, identique caractère pour caractère (accents, apostrophes, majuscules, ponctuation, coupures) ; aucun mot français hors guillemets ; aucun texte cité absent du brief.
- Couleurs en hex ; positions en % ; coupures de lignes ; taille relative du plus gros élément.
- RULES présent et adapté (ratio, marché, exception du logo) ; un seul traitement du logo, cohérent avec FOOT ou LOGO AREA.
- Bloc REFERENCE présent dès qu'une image 1 est jointe ; aucune phrase qui demande de reprendre le texte, la marque ou les visages de la référence.
- Aucun nom de marque, d'application, de réseau social ou de média.
- Zones libres du format respectées, surtout en 9:16.

## Régénérer après un défaut
Garde la consigne entière et ajoute à la fin :
```
CORRECTIONS REQUIRED (a previous render had these defects; fix them precisely, keep everything else):
- <defect, precise: "the word "adhérents" was rendered "adhérants"", "an extra line of text appeared at the
  bottom", "the logo area contained a shape">
```
Si le même défaut revient, simplifie : moins de blocs de texte, lignes plus courtes, chiffre plus gros, objet plus frontal.
