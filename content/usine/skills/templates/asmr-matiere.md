---
name: asmr-matiere
description: "Écrire et produire une pub « satisfaisante » de 8 à 10 s : un geste du métier filmé de très près, lent, avec son seul bruit, puis la carte d'offre. Variante « verre » pour un registre plus surprenant."
steps: [brief, production, qa]
---

# Le geste qui apaise (`asmr-matiere`)

**Rôle** Faire reconnaître le métier à partir du son d’un seul geste.
**Entrées** Matière, outil, offre du client, détails propres à la niche et bruits rejetés en relecture.
**Étapes** Choisir le contact caractéristique, garder un mouvement régulier puis donner une fin nette. Lier cette fin à la carte.
**Sortie** JSON avec carte finale, `scenes.plan` en anglais et `scenes.registre` limité à `real` ou `glass`.
**Garde-fous** Aucune démonstration dangereuse ni confusion entre l’effet verre et la vraie matière vendue. Par défaut, retenir `real`.
**Bon exemple** Une raclette lisse le film posé sur la vitre et le frottement cesse exactement au bord.
**Mauvais exemple** Une séquence de marteau, de perceuse puis de ponçage accompagnée d’une voix.
**Contrôle** Masquer la carte. L’outil, son contact et son point d’arrêt doivent expliquer le son à eux seuls.

## Quand l'utiliser
- Pour un métier de matière et de précision : pierre, bois, métal, tissu, verre, cuir.
- En accroche d'un lot : c'est la vidéo qui arrête le pouce quand les autres parlent.
- Pas seule pour vendre : elle arrête, la carte finale et le texte de l'annonce vendent.

## Découpage
| Temps | Image | Son |
|---|---|---|
| 0 à 1 s | Le geste a déjà commencé à la première image (la lame est posée, le chiffon touche le métal) | Le bruit du contact, dès 0 s |
| 1 à 6 s | Le geste avance, lent, régulier, sans à-coup. La caméra glisse à la même vitesse | Un seul son continu, proche |
| 6 à 8 s | Le geste se termine entièrement : la pièce se détache, la surface brille, le tiroir se ferme seul | La petite note de fin (clic, tintement) |
| 8 à 11 s | Carte finale | Silence |

## Les textes, champ par champ
Pas de texte pendant le film. Seule la carte finale parle.

| Clé | Type, longueur | Ce qu'il faut écrire |
|---|---|---|
| `etiquette` | texte, 34 signes | La cible en capitales |
| `titre` | lignes, 2 ou 3, 26 signes | Le lien entre le geste et l'offre : « Vous faites ce geste, nous amenons ceux qui le cherchent. » |
| `offre` | lignes, 1 ou 2, 46 signes | Résultat des faits, garantie des faits |
| `appel` | texte, 34 signes | L'action |

Bons exemples (`titre`)
- « Votre métier, / c'est ce geste. » puis offre.
- « Le reste, / on s'en occupe. »

Mauvais exemples
- « Satisfaisant, non ? » : parle du format, pas de la cible.
- Un titre sans lien avec le geste montré.
- Trois lignes de 30 signes : la carte dure 3 s.

## Les scènes à décrire (en anglais)
- `plan` : la matière, l'outil, le geste du début à la fin, la lumière, le son attendu. Un seul geste. Dire ce qui marque la fin.
- `registre` : `real` (photoréaliste, par défaut) ou `glass` (l'objet du métier en verre coloré translucide, tranché net par un couteau : registre plus étonnant, assumé comme image de synthèse).

Idées par métier : polir une alliance au tour ; passer la main sur un plan de travail en quartz ; décoller d'un trait le film d'une façade laquée ; refermer un tiroir qui ralentit seul ; ranger une à une des pierres dans un plateau ; essuyer une vitre de vitrine en un seul passage ; tendre un tissu sur un patron.

## Variantes par marché
- **Une agence vers un métier** : le geste du patron, celui dont il est fier. La carte dit qu'on s'occupe de remplir l'agenda pendant qu'il le fait.
- **Client vers ses acheteurs** : le geste de l'artisan sur l'objet que l'acheteur désire (sa future bague, son plan de travail).
- **Anglais** : rien ne change dans le film.
- **Santé, audition, laser** : aucun geste sur la peau ou dans l'oreille. Montrer le soin du lieu (draps tendus, verre d'eau posé, instruments rangés sans les nommer).

## Interdits et conformité
- Aucun geste dangereux montré sans protection, aucune blessure, aucune nourriture gâchée.
- Aucune marque sur l'outil ou la machine.
- Registre `glass` : objet seul, jamais une partie du corps, jamais un animal.
- Pas de personne identifiable. Libellé IA de Meta conseillé en registre `real`.

## Contrôle qualité
1. Avec un casque : un seul son, propre, sans musique ni voix fantôme.
2. Le geste est fini avant la carte ; rien ne se déforme en cours de route.
3. Les doigts, s'ils sont visibles, sont justes.
4. On reconnaît le métier sans lire le texte.
5. La première image contient déjà du mouvement.

## Qui écrit quoi
Le rédacteur écrit les textes et les scènes ci-dessus, rien d'autre. La consigne finale du film, les réglages du moteur, l'habillage et la carte sont écrits par le template (`src/lib/usine/templates-video.ts`).
