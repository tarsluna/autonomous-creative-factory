#!/bin/zsh
# Reconstruit l'écran et relance le serveur. « --base » relance aussi la base (après une nouvelle migration).
# Ne coupe qu'un serveur lancé depuis ce dossier : un autre programme sur le même port n'est jamais touché.
set -eu
cd "${0:A:h}"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
export PORT_USINE=${PORT_USINE:-4870}
ici() { [[ "$(/usr/sbin/lsof -a -p "$1" -d cwd -Fn 2>/dev/null | tail -1)" == "n$PWD" ]] }
node local/build.mjs
for p in $(/usr/sbin/lsof -tiTCP:$PORT_USINE -sTCP:LISTEN || true); do
 if ici $p; then kill $p; sleep 1; else print -u2 "Le port $PORT_USINE est pris par un autre programme (pid $p). Choisis-en un autre : PORT_USINE=4871 ./redemarrer.sh"; exit 1; fi
done
if [[ "${1:-}" == "--base" ]]; then
 for x in $(pgrep -f "node local/postgres.mjs" || true); do if ici $x; then kill $x; sleep 3; fi; done
fi
./Ouvrir.command --sans-navigateur
