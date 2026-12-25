#!/bin/bash
# dev/play.sh a b c : runs playtest parts side by side
cd "$(dirname "$0")/.."; S="$PWD/dev/out"; mkdir -p "$S"
npx esbuild src/index.js --bundle --format=iife --sourcemap=inline --outfile=app/bundle.js --log-level=warning || exit 1
for p in "$@"; do ( PART=$p timeout 75 ./node_modules/electron/dist/electron.exe dev/shot.js app/index.html dev/p.js "$S/play_$p" > "$S/play_$p.log" 2>&1; echo "== $p"; grep -v "GPU\|Gpu\|gpu\|cache" "$S/play_$p.log" | cut -c1-900 | head -${LINES_MAX:-60} ) & done; wait
