#!/bin/zsh
# Installe l'usine créative sur ce Mac. À relancer sans risque : ce qui est déjà là n'est pas refait.
set -u
cd "${0:A:h}"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
B="$HOME/.local/bin"; mkdir -p "$B"
dire() { print -P "%B$1%b"; }
a_faire=()

dire "1/6  Node.js"
noeud() { command -v node >/dev/null && (( $(node -p 'process.versions.node.split(".")[0]') >= 22 )); }
if ! noeud; then
  print "Node.js manque : je le pose dans ~/.local, avec ~/.local/bin ajouté au PATH (~/.zprofile) et comme dossier des programmes npm."
  A=$([[ "$(uname -m)" == "arm64" ]] && print arm64 || print x64); U="https://nodejs.org/dist/latest-v24.x"
  N=$(curl -fsSL "$U/SHASUMS256.txt" | grep -o "node-v[0-9.]*-darwin-$A.tar.gz" | head -1)
  mkdir -p "$HOME/.local/opt/node" && curl -fL --progress-bar "$U/$N" | tar xz --strip-components 1 -C "$HOME/.local/opt/node" && for o in node npm npx; do ln -sf "$HOME/.local/opt/node/bin/$o" "$B/$o"; done
  # Les programmes posés ensuite par npm (Claude Code, Codex) vont au même endroit, que l'usine connaît.
  "$B/npm" config set prefix "$HOME/.local" >/dev/null 2>&1
  grep -qs '.local/bin' "$HOME/.zprofile" "$HOME/.zshrc" || print 'export PATH="$HOME/.local/bin:$PATH"' >> "$HOME/.zprofile"
  rehash; noeud || { print "Node.js ne s'est pas installé. Prends-le sur https://nodejs.org, puis relance ce fichier."; exit 1; }
fi
print "Node $(node --version)"

dire "2/6  Modules de l'app"
PUPPETEER_SKIP_DOWNLOAD=1 npm ci --no-audit --no-fund --loglevel=error || { print "L'installation des modules a échoué."; exit 1; }
# La base embarquée a besoin de ses liens ; les versions récentes de npm ne lancent plus ce script d'elles-mêmes.
for d in node_modules/@embedded-postgres/*(N/); do (cd "$d" && [[ -f scripts/hydrate-symlinks.js ]] && node scripts/hydrate-symlinks.js >/dev/null 2>&1); done

dire "3/6  Vidéo, son et écoute"
manque=()
for o in ffmpeg ffprobe whisper-cli; do command -v $o >/dev/null && print "$o : déjà là" || manque+=($o); done
if (( ${#manque} )) && command -v brew >/dev/null; then brew install ffmpeg whisper-cpp; rehash; fi
for o in $manque; do command -v $o >/dev/null && print "$o : installé" || a_faire+=("$o manque : installe Homebrew (https://brew.sh), puis « brew install ffmpeg whisper-cpp », et relance ce fichier."); done
M="$HOME/.cache/whisper-cpp/ggml-large-v3-turbo-q5_0.bin"
if [[ ! -s "$M" ]]; then
  print "Modèle d'écoute (574 Mo), une seule fois"
  mkdir -p "${M:h}"; curl -L --fail --progress-bar -o "$M.part" "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin" && mv "$M.part" "$M" || a_faire+=("Le modèle d'écoute ne s'est pas téléchargé : relance ce fichier.")
fi

dire "4/6  Navigateur de rendu"
if [[ ! -d "/Applications/Google Chrome.app" ]]; then npx --yes puppeteer browsers install chrome-headless-shell || a_faire+=("Installe Google Chrome."); else print "Google Chrome : déjà là"; fi

dire "5/6  Tes agents"
command -v claude >/dev/null && print "Claude Code : $(claude --version 2>/dev/null | head -1)" || a_faire+=("Claude Code : « npm install -g @anthropic-ai/claude-code », puis tape « claude » pour te connecter. Il écrit, relit et contrôle.")
command -v codex >/dev/null && print "Codex : $(codex --version 2>/dev/null | head -1)" || a_faire+=("Codex : « npm install -g @openai/codex », puis tape « codex » pour te connecter. Il dessine les images à 0 crédit.")

dire "6/6  Construction"
node local/build.mjs && chmod +x Ouvrir.command redemarrer.sh

print ""
if (( ${#a_faire} )); then dire "Il reste à faire :"; for x in $a_faire; do print "  - $x"; done; else dire "Tout est prêt."; fi
print "Ouvre « Ouvrir.command ». La première fois, va dans Connexions (en bas du volet) et colle ta clé VidLab ou Kie. Puis crée ta marque dans « Marques »."
./Ouvrir.command ${SANS_NAVIGATEUR:+--sans-navigateur} || true
