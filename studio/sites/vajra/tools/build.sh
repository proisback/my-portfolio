#!/bin/bash
# Prerender, run the model tests, then build this site alone. The server in tools/serve.mjs serves the result.
set -e
cd "$(dirname "$0")/.."
node tools/prerender.mjs
node tools/check-model.mjs | tail -1
cd ../..
STUDIO_ONLY=vajra npx vite build --outDir /tmp/studio-build/vajra --emptyOutDir 2>&1 | grep -E "gzip|rror|warn" || true
