#!/bin/bash
set -euo pipefail
fonts=node_modules/@fontsource/noto-sans-jp
mkdir -p app/noto/files
cp "$fonts/400.css" "$fonts/LICENSE" app/noto/
cp "$fonts"/files/*-400-normal.woff2 app/noto/files/
node_modules/.bin/esbuild studio.js --bundle --format=esm --outfile=app/bundle.js
if [[ ! -d mac/Electron.app ]]; then
  grep ' mac.zip$' binaries.sha256 | shasum -a 256 -c -
  ditto -xk mac.zip mac
fi
mac/Electron.app/Contents/MacOS/Electron app --plume-test
