#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="/home/clayton/Projects/Flags"
FLAGS_DIR="${ROOT_DIR}/country-flags"
OUTLINES_DIR="${ROOT_DIR}/country-outlines"
COUNTRIES_JSON="${ROOT_DIR}/countries.json"

echo "=== Total files in country-flags ==="
find "$FLAGS_DIR" -maxdepth 1 -type f | wc -l
find "$FLAGS_DIR" -maxdepth 1 -type f | sed 's/.*\.//' | tr '[:upper:]' '[:lower:]' | sort | uniq -c

echo "=== Total files in country-outlines ==="
find "$OUTLINES_DIR" -maxdepth 1 -type f | wc -l
find "$OUTLINES_DIR" -maxdepth 1 -type f | sed 's/.*\.//' | tr '[:upper:]' '[:lower:]' | sort | uniq -c

echo "=== Non-.svg files in either directory ==="
find "$FLAGS_DIR" "$OUTLINES_DIR" -maxdepth 1 -type f ! -iname '*.svg'

if [[ -f "$COUNTRIES_JSON" ]]; then
  echo "=== Extra .svg files in country-flags NOT in countries.json ==="
  node -e "
    const fs = require('fs');
    const data = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
    const jsonIds = new Set(data.map((r) => String(r.id ?? '').trim().toLowerCase()).filter(Boolean));
    const flagFiles = fs.readdirSync(process.argv[2])
      .filter((f) => f.toLowerCase().endsWith('.svg'))
      .map((f) => f.replace(/\.svg$/i, '').toLowerCase());
    for (const id of flagFiles.sort()) {
      if (!jsonIds.has(id)) console.log('Extra flag SVG:', id + '.svg');
    }
    console.log('countries.json entry count:', data.length, '| unique IDs:', jsonIds.size);
  " "$COUNTRIES_JSON" "$FLAGS_DIR"
fi