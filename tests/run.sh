#!/usr/bin/env bash
# Avvia server di sync + sito in locale ed esegue i test end-to-end.
# Uso: tests/run.sh   (serve "npm ci" e un Chromium per Playwright)
set -euo pipefail
cd "$(dirname "$0")/.."
export DATA_FILE="${DATA_FILE:-$(mktemp -d)/teams.json}"
npm run build >/dev/null
PORT=8790 node server/index.mjs > tests/sync.log 2>&1 &
npx wrangler pages dev --port 8788 --binding SYNC_URL=http://localhost:8790 > tests/pages.log 2>&1 &
PAGES=$!
cleanup() { pkill -f 'node server/[i]ndex.mjs' || true; kill $PAGES 2>/dev/null || true; pkill -f 'wrangler pages [d]ev' || true; }
trap cleanup EXIT
for i in $(seq 1 60); do curl -sf localhost:8788/api/health | grep -q '"sync":true' && break; sleep 1; done
node tests/game.mjs
node tests/features.mjs
# simulazioni: 25 squadre di robot sul server, poi una classe intera nel browser
SYNC=http://localhost:8790 TEAMS=25 node tests/stress.mjs
TEAMS=${CLASS_TEAMS:-4} node tests/classe.mjs
