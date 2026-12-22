#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${ROOT_DIR}/state-flags"
JSON_OUT="${ROOT_DIR}/states.json"
USER_AGENT="OfflineFlagApp/1.0 (local study tool)"

mkdir -p "$OUT_DIR"

# Format: "abbr|State Name|Capital|Commons File Title"
STATES=(
  "al|Alabama|Montgomery|Flag_of_Alabama.svg"
  "ak|Alaska|Juneau|Flag_of_Alaska.svg"
  "az|Arizona|Phoenix|Flag_of_Arizona.svg"
  "ar|Arkansas|Little Rock|Flag_of_Arkansas.svg"
  "ca|California|Sacramento|Flag_of_California.svg"
  "co|Colorado|Denver|Flag_of_Colorado.svg"
  "ct|Connecticut|Hartford|Flag_of_Connecticut.svg"
  "de|Delaware|Dover|Flag_of_Delaware.svg"
  "fl|Florida|Tallahassee|Flag_of_Florida.svg"
  "ga|Georgia|Atlanta|Flag_of_Georgia_(U.S._state).svg"
  "hi|Hawaii|Honolulu|Flag_of_Hawaii.svg"
  "id|Idaho|Boise|Flag_of_Idaho.svg"
  "il|Illinois|Springfield|Flag_of_Illinois.svg"
  "in|Indiana|Indianapolis|Flag_of_Indiana.svg"
  "ia|Iowa|Des Moines|Flag_of_Iowa.svg"
  "ks|Kansas|Topeka|Flag_of_Kansas.svg"
  "ky|Kentucky|Frankfort|Flag_of_Kentucky.svg"
  "la|Louisiana|Baton Rouge|Flag_of_Louisiana.svg"
  "me|Maine|Augusta|Flag_of_Maine.svg"
  "md|Maryland|Annapolis|Flag_of_Maryland.svg"
  "ma|Massachusetts|Boston|Flag_of_Massachusetts.svg"
  "mi|Michigan|Lansing|Flag_of_Michigan.svg"
  "mn|Minnesota|Saint Paul|Flag_of_Minnesota.svg"
  "ms|Mississippi|Jackson|Flag_of_Mississippi.svg"
  "mo|Missouri|Jefferson City|Flag_of_Missouri.svg"
  "mt|Montana|Helena|Flag_of_Montana.svg"
  "ne|Nebraska|Lincoln|Flag_of_Nebraska.svg"
  "nv|Nevada|Carson City|Flag_of_Nevada.svg"
  "nh|New Hampshire|Concord|Flag_of_New_Hampshire.svg"
  "nj|New Jersey|Trenton|Flag_of_New_Jersey.svg"
  "nm|New Mexico|Santa Fe|Flag_of_New_Mexico.svg"
  "ny|New York|Albany|Flag_of_New_York.svg"
  "nc|North Carolina|Raleigh|Flag_of_North_Carolina.svg"
  "nd|North Dakota|Bismarck|Flag_of_North_Dakota.svg"
  "oh|Ohio|Columbus|Flag_of_Ohio.svg"
  "ok|Oklahoma|Oklahoma City|Flag_of_Oklahoma.svg"
  "or|Oregon|Salem|Flag_of_Oregon.svg"
  "pa|Pennsylvania|Harrisburg|Flag_of_Pennsylvania.svg"
  "ri|Rhode Island|Providence|Flag_of_Rhode_Island.svg"
  "sc|South Carolina|Columbia|Flag_of_South_Carolina.svg"
  "sd|South Dakota|Pierre|Flag_of_South_Dakota.svg"
  "tn|Tennessee|Nashville|Flag_of_Tennessee.svg"
  "tx|Texas|Austin|Flag_of_Texas.svg"
  "ut|Utah|Salt Lake City|Flag_of_Utah.svg"
  "vt|Vermont|Montpelier|Flag_of_Vermont.svg"
  "va|Virginia|Richmond|Flag_of_Virginia.svg"
  "wa|Washington|Olympia|Flag_of_Washington.svg"
  "wv|West Virginia|Charleston|Flag_of_West_Virginia.svg"
  "wi|Wisconsin|Madison|Flag_of_Wisconsin.svg"
  "wy|Wyoming|Cheyenne|Flag_of_Wyoming.svg"
)

json_escape() {
  local s="$1"
  s="${s//\\/\\\\}"
  s="${s//\"/\\\"}"
  printf '%s' "$s"
}

echo "[" > "$JSON_OUT"
total="${#STATES[@]}"
idx=0

for row in "${STATES[@]}"; do
  IFS='|' read -r abbr name capital commons_file <<< "$row"
  idx=$((idx + 1))
  dest="${OUT_DIR}/${abbr}.svg"

  api_url="https://commons.wikimedia.org/w/api.php?action=query&titles=File:${commons_file}&prop=imageinfo&iiprop=url&format=json"
  svg_url="$(curl -fsSL -A "$USER_AGENT" "$api_url" \
    | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); const p = Object.values(d.query.pages)[0]; process.stdout.write(p?.imageinfo?.[0]?.url ?? '');")"

  if [[ -z "$svg_url" ]]; then
    echo "Warning: Could not resolve URL for ${name} (${commons_file})" >&2
  else
    curl -fsSL -A "$USER_AGENT" "$svg_url" -o "$dest"
    echo "Downloaded ${abbr}.svg -> ${name}"
  fi

  comma=","
  if [[ "$idx" -eq "$total" ]]; then
    comma=""
  fi

  cat <<EOF >> "$JSON_OUT"
  {
    "id": "$(json_escape "$abbr")",
    "state": "$(json_escape "$name")",
    "name": "$(json_escape "$name")",
    "capital": "$(json_escape "$capital")",
    "flagSvg": "./state-flags/${abbr}.svg"
  }${comma}
EOF
done

echo "]" >> "$JSON_OUT"
echo "Done. Wrote ${JSON_OUT} and SVGs to ${OUT_DIR}"