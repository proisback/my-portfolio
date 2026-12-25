#!/usr/bin/env bash
# Builds this site on its own, serves the build on a private port, then runs
# the screenshot and verification scripts against the production output.
# (The shared dev server reloads every page when any builder saves a file,
# which breaks multi-step browser scripts.)
set -euo pipefail
cd "$(dirname "$0")/../../.."
node sites/studio-mitti/tools/build.mjs
STUDIO_ONLY=studio-mitti npx vite build --outDir /tmp/studio-build/studio-mitti --emptyOutDir >/tmp/studio-build/mitti-build.log 2>&1
PORT=${MITTI_PORT:-5873}
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory /tmp/studio-build/studio-mitti >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
sleep 1
export MITTI_URL="http://127.0.0.1:$PORT/sites/studio-mitti/"
for step in "$@"; do
  case "$step" in
    shots) node sites/studio-mitti/tools/shots.cjs ;;
    look) node sites/studio-mitti/tools/look.cjs ;;
    look2) node sites/studio-mitti/tools/look2.cjs ;;
    real) node sites/studio-mitti/tools/real.cjs ;;
    video) node sites/studio-mitti/tools/video.cjs ;;
    verify) node sites/studio-mitti/tools/verify.cjs ;;
  esac
done
