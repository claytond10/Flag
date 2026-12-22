#!/usr/bin/env bash
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${ROOT_DIR}/state-flags"
JSON_OUT="${ROOT_DIR}/states.json"

mkdir -p "$OUT_DIR"

python3 - "$OUT_DIR" "$JSON_OUT" <<'PY'
import json
import os
import sys
import time
import urllib.parse
import urllib.request

out_dir, json_out = sys.argv[1], sys.argv[2]

STATES = [
    ("al", "Alabama", "Montgomery", "Flag_of_Alabama.svg"),
    ("ak", "Alaska", "Juneau", "Flag_of_Alaska.svg"),
    ("az", "Arizona", "Phoenix", "Flag_of_Arizona.svg"),
    ("ar", "Arkansas", "Little Rock", "Flag_of_Arkansas.svg"),
    ("ca", "California", "Sacramento", "Flag_of_California.svg"),
    ("co", "Colorado", "Denver", "Flag_of_Colorado.svg"),
    ("ct", "Connecticut", "Hartford", "Flag_of_Connecticut.svg"),
    ("de", "Delaware", "Dover", "Flag_of_Delaware.svg"),
    ("fl", "Florida", "Tallahassee", "Flag_of_Florida.svg"),
    ("ga", "Georgia", "Atlanta", "Flag_of_Georgia_(U.S._state).svg"),
    ("hi", "Hawaii", "Honolulu", "Flag_of_Hawaii.svg"),
    ("id", "Idaho", "Boise", "Flag_of_Idaho.svg"),
    ("il", "Illinois", "Springfield", "Flag_of_Illinois.svg"),
    ("in", "Indiana", "Indianapolis", "Flag_of_Indiana.svg"),
    ("ia", "Iowa", "Des Moines", "Flag_of_Iowa.svg"),
    ("ks", "Kansas", "Topeka", "Flag_of_Kansas.svg"),
    ("ky", "Kentucky", "Frankfort", "Flag_of_Kentucky.svg"),
    ("la", "Louisiana", "Baton Rouge", "Flag_of_Louisiana.svg"),
    ("me", "Maine", "Augusta", "Flag_of_Maine.svg"),
    ("md", "Maryland", "Annapolis", "Flag_of_Maryland.svg"),
    ("ma", "Massachusetts", "Boston", "Flag_of_Massachusetts.svg"),
    ("mi", "Michigan", "Lansing", "Flag_of_Michigan.svg"),
    ("mn", "Minnesota", "Saint Paul", "Flag_of_Minnesota.svg"),
    ("ms", "Mississippi", "Jackson", "Flag_of_Mississippi.svg"),
    ("mo", "Missouri", "Jefferson City", "Flag_of_Missouri.svg"),
    ("mt", "Montana", "Helena", "Flag_of_Montana.svg"),
    ("ne", "Nebraska", "Lincoln", "Flag_of_Nebraska.svg"),
    ("nv", "Nevada", "Carson City", "Flag_of_Nevada.svg"),
    ("nh", "New Hampshire", "Concord", "Flag_of_New_Hampshire.svg"),
    ("nj", "New Jersey", "Trenton", "Flag_of_New_Jersey.svg"),
    ("nm", "New Mexico", "Santa Fe", "Flag_of_New_Mexico.svg"),
    ("ny", "New York", "Albany", "Flag_of_New_York.svg"),
    ("nc", "North Carolina", "Raleigh", "Flag_of_North_Carolina.svg"),
    ("nd", "North Dakota", "Bismarck", "Flag_of_North_Dakota.svg"),
    ("oh", "Ohio", "Columbus", "Flag_of_Ohio.svg"),
    ("ok", "Oklahoma", "Oklahoma City", "Flag_of_Oklahoma.svg"),
    ("or", "Oregon", "Salem", "Flag_of_Oregon.svg"),
    ("pa", "Pennsylvania", "Harrisburg", "Flag_of_Pennsylvania.svg"),
    ("ri", "Rhode Island", "Providence", "Flag_of_Rhode_Island.svg"),
    ("sc", "South Carolina", "Columbia", "Flag_of_South_Carolina.svg"),
    ("sd", "South Dakota", "Pierre", "Flag_of_South_Dakota.svg"),
    ("tn", "Tennessee", "Nashville", "Flag_of_Tennessee.svg"),
    ("tx", "Texas", "Austin", "Flag_of_Texas.svg"),
    ("ut", "Utah", "Salt Lake City", "Flag_of_Utah.svg"),
    ("vt", "Vermont", "Montpelier", "Flag_of_Vermont.svg"),
    ("va", "Virginia", "Richmond", "Flag_of_Virginia.svg"),
    ("wa", "Washington", "Olympia", "Flag_of_Washington.svg"),
    ("wv", "West Virginia", "Charleston", "Flag_of_West_Virginia.svg"),
    ("wi", "Wisconsin", "Madison", "Flag_of_Wisconsin.svg"),
    ("wy", "Wyoming", "Cheyenne", "Flag_of_Wyoming.svg"),
]

HEADERS = {
    "User-Agent": "LocalFlagStudyApp/1.0 (contact@example.local) python-urllib",
    "Accept": "application/json,*/*;q=0.8",
}

def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read()

def get_svg_url(commons_file: str) -> str:
    params = urllib.parse.urlencode({
        "action": "query",
        "titles": f"File:{commons_file}",
        "prop": "imageinfo",
        "iiprop": "url",
        "format": "json",
    })
    api_url = f"https://commons.wikimedia.org/w/api.php?{params}"
    data = json.loads(fetch_bytes(api_url).decode("utf-8"))
    pages = data.get("query", {}).get("pages", {})
    for page in pages.values():
        infos = page.get("imageinfo") or []
        if infos and infos[0].get("url"):
            return infos[0]["url"]
    raise RuntimeError(f"No imageinfo URL returned for {commons_file}")

records = []
downloaded = 0
failed = []

for abbr, name, capital, commons_file in STATES:
    svg_rel = f"./state-flags/{abbr}.svg"
    svg_dest = os.path.join(out_dir, f"{abbr}.svg")
    records.append({
        "id": abbr,
        "state": name,
        "name": name,
        "capital": capital,
        "flagSvg": svg_rel,
    })

    try:
        img_url = get_svg_url(commons_file)
        content = fetch_bytes(img_url)
        head = content.lstrip()[:256].lower()
        if b"<svg" not in head and b"<?xml" not in head:
            raise RuntimeError("Response did not contain SVG/XML markup")
        with open(svg_dest, "wb") as f:
            f.write(content)
        downloaded += 1
        print(f"[OK] {abbr}.svg -> {name} ({capital})")
    except Exception as exc:
        failed.append((abbr, name, str(exc)))
        print(f"[ERR] {abbr}.svg ({name}): {exc}", file=sys.stderr)

    time.sleep(0.15)

with open(json_out, "w", encoding="utf-8") as f:
    json.dump(records, f, indent=2)
    f.write("\n")

print(f"\nWrote {len(records)} states to {json_out}")
print(f"Downloaded {downloaded}/{len(STATES)} SVG files to {out_dir}")
if failed:
    print("Failed downloads:", file=sys.stderr)
    for abbr, name, reason in failed:
        print(f"  - {abbr} ({name}): {reason}", file=sys.stderr)
PY