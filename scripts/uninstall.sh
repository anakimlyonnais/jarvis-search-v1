#!/usr/bin/env bash
# Remove the files installed by install.sh from the static folder.
set -euo pipefail
dest="${1:?Usage : uninstall.sh <dossier-statique>}"
rm -f "$dest/search-engine.js" "$dest/search-ui.js" "$dest/search-ui.css" "$dest/providers/documents-http.js"
rmdir "$dest/providers" 2>/dev/null || true
echo "JARVIS Search retiré de $dest."
