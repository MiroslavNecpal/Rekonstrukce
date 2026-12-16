#!/bin/sh
# Import fotiek súčasného stavu do podklady/fotky/ (priečinok je v .gitignore).
# Použitie: sh scripts/import-fotky.sh <priečinok s fotkami>
# - HEIC/PNG/JPG sa prevedú na JPEG (max. 2400 px) cez macOS `sips`
# - duplicity (rovnaký obsah súboru) sa preskočia: názov = prvých 12 znakov SHA-1
set -eu
SRC="${1:?Zadaj priečinok s fotkami}"
DEST="$(cd "$(dirname "$0")/.." && pwd)/podklady/fotky"
mkdir -p "$DEST"
new=0; dup=0
find "$SRC" -maxdepth 1 -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.heic' -o -iname '*.png' \) | while IFS= read -r f; do
  h=$(shasum -a 1 "$f" | cut -c1-12)
  out="$DEST/$h.jpg"
  if [ -e "$out" ]; then dup=$((dup+1)); echo "duplicita: $(basename "$f")"; continue; fi
  sips -s format jpeg -s formatOptions 82 -Z 2400 "$f" --out "$out" >/dev/null
  new=$((new+1)); echo "nová: $(basename "$f") → $h.jpg"
done
# druhé kolo: rovnaké fotky uložené s iným kódovaním – porovnanie výsledných JPEG
cd "$DEST" && shasum -a 1 *.jpg 2>/dev/null | sort | awk 'seen[$1]++ {print $2}' | while IFS= read -r d; do rm -f "$d"; echo "odstránená duplicita: $d"; done
echo "hotovo → $DEST ($(ls "$DEST" | grep -c '\.jpg$') fotiek)"
