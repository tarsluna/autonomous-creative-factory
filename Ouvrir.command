#!/bin/zsh
set -eu
cd "${0:A:h}"
umask 077
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
export PORT_USINE=${PORT_USINE:-4870}
url="http://127.0.0.1:$PORT_USINE"
usine_active() {
 /usr/bin/curl --noproxy '*' -sf --max-time 2 "$url/etat-local" | /usr/bin/grep -q '"usine":"locale"'
}
base_active() {
 node local/verifier-base.mjs >/dev/null 2>&1
}
mkdir -p donnees
if ! command -v node > /dev/null; then print -u2 "Installe Node.js sur ce Mac pour ouvrir l’usine."; exit 1; fi
if ! base_active; then
 /usr/bin/nohup "$(command -v node)" local/postgres.mjs < /dev/null >> donnees/base.log 2>&1 &!
 for i in {1..100}; do if base_active; then break; fi; sleep 0.2; done
 if ! base_active; then print -u2 "Base locale indisponible. Consulte donnees/base.log."; exit 1; fi
fi
if ! usine_active; then
 /usr/bin/nohup "$(command -v node)" --import tsx serveur.mjs < /dev/null >> donnees/usine.log 2>&1 &!
 for i in {1..70}; do if usine_active; then break; fi; sleep 0.2; done
fi
if ! usine_active; then print -u2 "Usine indisponible. Consulte donnees/usine.log."; exit 1; fi
if [[ "${1:-}" != "--sans-navigateur" ]]; then /usr/bin/open "$url/admin/usine?vue=templates"; fi
