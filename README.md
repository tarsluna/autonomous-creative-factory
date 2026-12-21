# Usine créative

Une usine à publicités Meta qui tourne sur ton ordinateur. Tu charges une marque de A à Z (offre, cible, ton, style, documents, logo, photos du produit), tu choisis des templates, et l'usine écrit, dessine, contrôle et monte.

**60 templates** : 42 statiques, 7 vidéos, 5 motion design et 6 modèles de drama.

> *A local Meta ads creative factory: load a brand (offer, audience, tone, style, documents, logo, product photos), pick templates, and it writes, renders and quality-checks static ads, short videos, motion design and drama ads. Bring your own VidLab or Kie key, or use Claude Code and Codex subscriptions. The interface is in French; ads can be in French or English.*

## Installer

Testé sur Mac (Apple Silicon). Il faut Node 22 ou plus ; l'installateur le pose s'il manque.

```sh
git clone https://github.com/tarsluna/autonomous-creative-factory.git
cd autonomous-creative-factory
./Installer.command
```

Il installe les modules, ffmpeg et whisper (par Homebrew), un navigateur de rendu, puis dit ce qui reste à faire. Ensuite, `./Ouvrir.command` ouvre http://127.0.0.1:4870. Pour changer de port : `PORT_USINE=4871 PORT_BASE=54871 ./Ouvrir.command`.

## Commencer

1. **Connexions** (en bas du volet) : colle ta clé [VidLab](https://vidlab.ai) ou [Kie](https://kie.ai). L'usine l'essaie par un appel gratuit avant de la garder. Elle reste dans `~/.config/usine-creative/`, jamais dans le projet.
2. **Marques** → « Nouvelle marque » : ajoute la page d'accueil du site ou une étude, puis « Remplir avec l'IA ». Relis, corrige, enregistre. Ajoute le logo, les couleurs, les photos du produit.
3. **Galerie** : choisis la marque, le mode (Statique, Vidéo, Drama), les templates, puis « Générer ».

## Qui travaille

| Travail | Par défaut | Sinon |
|---|---|---|
| Textes, relecture, contrôle | Claude Code installé sur le poste (ton forfait) | Claude par VidLab, puis par Kie |
| Images | Codex installé sur le poste (ton forfait ChatGPT) | GPT Image 2.6 par VidLab (0,02 $), puis Kie ou Fal |
| Vidéos (face caméra, micro-trottoir, pâte à modeler…) | Le modèle choisi chez VidLab : Muse Video 2 d'office, Seedance, Kling, Veo… | Seedance par Kie, puis Fal |
| Plans des dramas | Le modèle choisi chez VidLab (Muse Video 2 d'office, 0,03 $ la seconde) | Kling ou Seedance par Kie |
| Motion design | Sur place, sans crédit | |
| Voix des récits | ElevenLabs, si ta clé est posée | La même voix par VidLab, puis par Kie |
| Musique | Suno par VidLab | ElevenLabs, puis Suno par Kie |
| Écoute et montage | whisper et ffmpeg, sur place | |

Les prix se lisent en crédits : 1 crédit = 0,005 $. Rien ne part avant ton clic, et un drama montre son devis avant le tournage. Une génération payée puis coupée (redémarrage, réseau) est reprise, pas repayée.

## Les templates

- Chaque template est un objet dans `src/lib/usine/templates*.ts` : son format, ses champs, ses scènes, la consigne envoyée au modèle.
- Son skill, `content/usine/skills/templates/<id>.md`, dit comment écrire pour lui. Il est relu à chaque lot : le corriger suffit.
- Son exemple, `content/usine/exemples/<id>.webp` (ou `.mp4`), se voit dans l'écran Templates.
- Les six modèles de drama sont dans `content/usine/dramas/modeles.json`.

## Où corriger quoi

| Fichier | Contenu |
|---|---|
| `content/usine/skills/copy-direct.md` | Le copywriting de toute l'usine |
| `content/usine/skills/annonce-meta.md` | Le texte d'annonce Meta |
| `content/usine/skills/videos-courtes.md` | Les règles des vidéos courtes |
| `content/usine/skills/drama/` | Scénariste, dialogues, réalisateur, contrôleurs, monteur |
| `src/lib/usine/controle.ts` | Les contrôles avant de dépenser : chiffres sourcés, longueurs, jargon |
| `src/lib/usine/entonnoir.ts` | L'étape de chaque template (TOFU, MOFU, BOFU) et ceux qu'on archive |
| `local/marques.ts` | Ce que contient une marque |
| `src/lib/usine/moteurs/` | Les moteurs : VidLab, Kie, Fal, Codex, motion |

## Tes données

Marques, créations, base Postgres et clé de signature vivent dans `donnees/`, ignoré par Git. Le serveur n'écoute que sur ton ordinateur (127.0.0.1) : ne l'expose pas sur Internet, il n'a pas de compte utilisateur.

## Développer

```sh
npm run check       # les imports, puis les types
./redemarrer.sh     # reconstruit l'écran et relance le serveur (--base relance aussi Postgres)
```

## Bon usage

Une seule règle : n'annonce que ce qui est vrai. L'usine refuse les chiffres absents de la fiche et les avis inventés, mais la relecture finale est la tienne. N'utilise le visage d'une personne qu'avec son accord.

Licence MIT.

Polices : licence OFL (`public/fonts/LICENCE-OFL.txt`). Visages : [Adventurer](https://www.dicebear.com/styles/adventurer/) de Lisa Wischofsky, CC BY 4.0, par DiceBear (MIT). Icônes : [Lucide](https://lucide.dev) (ISC).

Les exemples montrent **Atelier Ombelle**, une marque inventée. Ses visages et ses lieux sont générés par IA.
