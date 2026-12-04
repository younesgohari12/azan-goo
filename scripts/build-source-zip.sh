#!/bin/sh
# Splits the single-file viewer into separate HTML/CSS/JS files and packages them as a ZIP
# served at /download/GodUpload-Online-Viewer.zip.
#
#   ./scripts/build-source-zip.sh
#
# Outputs:
#   source/index.html   (viewable at /source/)
#   source/styles.css
#   source/app.js
#   download/GodUpload-Online-Viewer.zip
set -eu
cd "$(dirname "$0")/.."

SRC="GodUpload-Online-Viewer.html"
OUT="source"
ZIP="download/GodUpload-Online-Viewer.zip"

rm -rf "$OUT"
mkdir -p "$OUT" "$(dirname "$ZIP")"

# Every <style> block becomes styles.css, the single <script> block becomes app.js.
awk -v css="$OUT/styles.css" -v js="$OUT/app.js" '
  $0 == "<style>" {
    if (cssOpen == 0 && jsOpen == 0 && !linked) {
      print "<link rel=\"stylesheet\" href=\"styles.css\">"
      linked = 1
    }
    cssOpen = 1; next
  }
  $0 == "</style>" { cssOpen = 0; next }
  $0 == "<script>" { jsOpen = 1; print "<script src=\"app.js\"></script>"; next }
  $0 == "</script>" { jsOpen = 0; next }
  cssOpen { print > css; next }
  jsOpen  { print > js;  next }
  { print }
' "$SRC" > "$OUT/index.html"

python3 - "$OUT" "$ZIP" <<'PY'
import os, sys, zipfile

src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as z:
    for name in ("index.html", "styles.css", "app.js"):
        z.write(os.path.join(src, name), "GodUpload-Online-Viewer/" + name)
PY

echo "built $ZIP"
