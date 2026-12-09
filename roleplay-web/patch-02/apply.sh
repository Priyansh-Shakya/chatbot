#!/usr/bin/env bash
# Copies this patch's files into your project. Run it from the PROJECT ROOT (the folder with package.json):
#   bash path/to/patch-02/apply.sh
# Files that already exist and differ are saved first as <name>.bak.
set -euo pipefail
SRC="$(cd "$(dirname "$0")/files" && pwd)"
[ -f package.json ] || { echo "Run this from the project root (package.json not found)."; exit 1; }

new=0; changed=0; same=0
while IFS= read -r -d '' f; do
  rel="${f#"$SRC"/}"
  mkdir -p "$(dirname "$rel")"
  if [ ! -e "$rel" ]; then new=$((new+1))
  elif cmp -s "$f" "$rel"; then same=$((same+1)); continue
  else cp "$rel" "$rel.bak"; changed=$((changed+1)); fi
  cp "$f" "$rel"
done < <(find "$SRC" -type f -print0)

echo "Done: $new new, $changed replaced (old copies saved as .bak), $same unchanged."
echo "Next: restart npm run dev. Delete the .bak files when you are happy."
