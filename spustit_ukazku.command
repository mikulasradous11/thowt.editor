#!/bin/bash
# Dvojklik spustí ukázku THOWT editoru na http://localhost:3000
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then
  echo "Chybí Node.js. Nainstalujte ho z https://nodejs.org (verze 20 nebo novější) a spusťte znovu."
  read -n 1; exit 1
fi
[ -d node_modules ] || npm install
( sleep 8; open "http://localhost:3000/setup" ) &
npm run ukazka
