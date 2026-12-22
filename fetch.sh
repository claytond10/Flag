#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="/home/clayton/Projects/Flags"
DEST="${ROOT_DIR}/country-outlines/va.svg"
BROWSER_UA="Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0"

TITLE="Vatican on the globe (Europe centered).svg"
ENCODED="$(node -e "process.stdout.write(encodeURIComponent(process.argv[1]))" "$TITLE")"
API_URL="https://commons.wikimedia.org/w/api.php?action=query&titles=File:${ENCODED}&prop=imageinfo&iiprop=url&format=json"

SVG_URL="$(
  curl -fsSL \
    -A "$BROWSER_UA" \
    -H "Accept: application/json,text/plain,*/*" \
    -H "Accept-Language: en-US,en;q=0.9" \
    -H "Referer: https://commons.wikimedia.org/" \
    -H "DNT: 1" \
    "$API_URL" \
    | node -e "
      const d = JSON.parse(require('fs').readFileSync(0, 'utf8'));
      const p = d.query?.pages ? Object.values(d.query.pages)[0] : null;
      process.stdout.write(p?.imageinfo?.[0]?.url ?? '');
    "
)"

if [[ -z "$SVG_URL" ]]; then
  echo "Error: Could not resolve URL for File:${TITLE}" >&2
  exit 1
fi

curl -fsSL \
  -A "$BROWSER_UA" \
  -H "Accept: image/svg+xml,image/*,*/*;q=0.8" \
  -H "Accept-Language: en-US,en;q=0.9" \
  -H "Referer: https://commons.wikimedia.org/" \
  -H "DNT: 1" \
  -o "$DEST" \
  "$SVG_URL"

node -e "
  const fs = require('fs');
  const raw = fs.readFileSync(process.argv[1], 'utf8').trim();
  if (!/<svg[\s>]/i.test(raw) || !/<\/svg\s*>\s*$/i.test(raw)) {
    throw new Error('Downloaded file does not contain a valid <svg> document');
  }
" "$DEST"

echo "Downloaded real locator map to ${DEST}"