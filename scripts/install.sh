#!/usr/bin/env bash
# Copy JARVIS Search into a static folder served by your site:  ./scripts/install.sh public/search
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"; dest="${1:?Usage : install.sh <dossier-statique>}"
mkdir -p "$dest/providers"
cp "$here/src/search-engine.js" "$here/web/search-ui.js" "$here/web/search-ui.css" "$dest/"
cp "$here/web/providers/documents-http.js" "$dest/providers/"
echo "JARVIS Search installé dans $dest (search-engine.js, search-ui.js, search-ui.css, providers/)."
