#!/bin/bash
# renders the parts given as arguments side by side
cd "$(dirname "$0")/.."; S="$PWD/dev/out"; mkdir -p "$S"
npx esbuild dev/view.js --bundle --format=iife --sourcemap=inline --outfile=dev/view.bundle.js --log-level=error || exit 1
for p in "$@"; do PART=$p timeout 65 npx electron dev/shot.js dev/view.html dev/s2.js "$S/out$p" 2>&1 | grep -v "trace-warn\|X3595" | sed "s/^/[$p] /" & done; wait
