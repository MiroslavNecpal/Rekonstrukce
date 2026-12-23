#!/usr/bin/env bash
# Zverejní verejnú verziu (bez fotiek bytu, výhľadu z okien a adresy) do vetvy gh-pages
# → https://miroslavnecpal.github.io/Rekonstrukce/. Zdrojový kód sa necommituje ani nepushuje.
set -euo pipefail
cd "$(dirname "$0")/.."
# Hľadané súkromné výrazy (mená, adresa) sú mimo gitu, jeden na riadok; bez nich sa nezverejňuje.
VYRAZY=podklady/sukromne-vyrazy.txt
if ! grep -q "[^[:space:]]" "$VYRAZY" 2>/dev/null; then echo "Chýba $VYRAZY – kontrola súkromia sa nedá spraviť, stop." >&2; exit 1; fi
if grep -qE "^[[:space:]]*$" "$VYRAZY"; then echo "$VYRAZY obsahuje prázdny riadok – stop." >&2; exit 1; fi
npm test --silent
rm -rf dist-public
npm run build:public
if grep -rliF -f "$VYRAZY" dist-public || grep -rliE "@gmail" dist-public; then echo "Súkromné údaje vo verejnom builde – stop." >&2; exit 1; fi
if ls dist-public/assets | grep -qiE "\.(jpe?g|heic)$"; then echo "Fotky vo verejnom builde – stop." >&2; exit 1; fi
if find dist-public -iname '*.pdf' | grep -q .; then echo "Výkresy (PDF) vo verejnom builde – stop." >&2; exit 1; fi
# kópie „názov 2“, ktoré vie vytvoriť synchronizácia plochy, na web nepatria
if find dist-public -name "* [0-9]" -o -name "* [0-9].*" | grep -q .; then echo "Vo verejnom builde sú zdvojené súbory – stop." >&2; exit 1; fi
TMP=$(mktemp -d)
cp -R dist-public/. "$TMP"
touch "$TMP/.nojekyll"
cp "$TMP/index.html" "$TMP/404.html"
L=$(gh api user -q .login); I=$(gh api user -q .id)
git -C "$TMP" init -q -b gh-pages
git -C "$TMP" add -A
git -C "$TMP" -c user.name="$L" -c user.email="$I+$L@users.noreply.github.com" commit -q -m "Verejná verzia prototypu $(date +%Y-%m-%d\ %H:%M)"
git -C "$TMP" push -q -f https://github.com/MiroslavNecpal/Rekonstrukce.git gh-pages
rm -rf "$TMP"
echo "Zverejnené: https://miroslavnecpal.github.io/Rekonstrukce/ (GitHub Pages sa obnoví o 1–2 min)"
