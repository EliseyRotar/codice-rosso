#!/usr/bin/env bash
# Pubblica su Cloudflare Pages (progetto codice-rosso) con l'API di deployment.
# Uso: CLOUDFLARE_ACCOUNT_ID=... [CLOUDFLARE_API_TOKEN=...] scripts/deploy.sh [branch]
set -euo pipefail
cd "$(dirname "$0")/.."
BRANCH="${1:-main}"
node scripts/build-data.mjs
node scripts/bundle.mjs
AUTH=(); [ -n "${CLOUDFLARE_API_TOKEN:-}" ] && AUTH=(-H "Authorization: Bearer $CLOUDFLARE_API_TOKEN")
curl -sS -X POST "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/codice-rosso/deployments" \
  "${AUTH[@]}" --form-string 'manifest={}' --form-string "branch=$BRANCH" \
  -F '_worker.js=@dist/_worker.js;filename=_worker.js;type=application/javascript+module' \
  | python3 -c "import sys,json;d=json.load(sys.stdin);print('ok' if d['success'] else d['errors'], (d.get('result') or {}).get('url',''))"
