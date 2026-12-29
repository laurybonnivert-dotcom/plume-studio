#!/bin/bash
set -euo pipefail
mkdir -p dist
node update-test.cjs
base=https://github.com/electron/electron/releases/download/v40.10.6
for item in darwin-arm64 win32-x64; do
 if [[ ! -f $item ]]; then
 curl -fsSL "https://github.com/eugeneware/ffmpeg-static/releases/download/b6.0/ffmpeg-$item.gz" -o "$item.gz"
 gunzip "$item.gz"
 fi
 if [[ $item == darwin* ]];then key=mac; else key=win;fi
 [[ -f $key.zip ]] || curl -fsSL "$base/electron-v40.10.6-$item.zip" -o "$key.zip"
done
shasum -a 256 -c binaries.sha256
ditto -xk mac.zip mac
unzip -qo win.zip -d win
chmod +x darwin-arm64
cp darwin-arm64 app/ffmpeg
cp node_modules/@embedpdf/pdfium/dist/pdfium.wasm app/
cp node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs app/
cp -R node_modules/pdfjs-dist/{standard_fonts,wasm,cmaps} app/
cp node_modules/tesseract.js/dist/worker.min.js node_modules/tesseract.js-core/*-lstm.wasm.js node_modules/@tesseract.js-data/{fra,eng}/4.0.0_best_int/*.gz app/
cp node_modules/@fontsource/inter/files/inter-latin-{400,700}-normal.woff2 app/
node logo.cjs
iconutil -c icns Logo.iconset
bash test.sh
node video-test.cjs
mkdir -p win/resources/app
cp -R app/ win/resources/app/
rm -f win/resources/app/ffmpeg win/resources/default_app.asar
cp win32-x64 win/resources/app/ffmpeg.exe
mv -f win/electron.exe 'win/Plume Studio.exe'
cp plume.ico win/
python3 - <<'PY'
from pathlib import Path
with open('remove-files.nsh','w') as f:
 for p in sorted(Path('win').rglob('*'),reverse=True):
  print(('RMDir' if p.is_dir() else 'Delete')+' "$INSTDIR\\'+str(p.relative_to('win')).replace('/','\\')+'"',file=f)
PY
makensis -V2 setup.nsi &
pid=$!
dest='mac/Plume Studio.app'
if [[ -d "$dest" ]]; then mv "$dest" "mac/previous-$(date +%s).app"; fi
mv mac/Electron.app "$dest"
r="$dest/Contents/Resources"
rm -f "$r/default_app.asar"
cp -R app "$r/"
cp mac/LICENSE* "$r/"
clang -arch arm64 -mmacosx-version-min=12.0 -Wall -Werror swap.c -o swap
cp swap "$dest/Contents/MacOS/PlumeUpdate"
cp Logo.icns "$r/electron.icns"
pl="$dest/Contents/Info.plist"
for field in CFBundleName CFBundleDisplayName; do plutil -replace $field -string "Plume Studio" "$pl";done
mv "$dest/Contents/MacOS/Electron" "$dest/Contents/MacOS/Plume Studio"
plutil -replace CFBundleExecutable -string "Plume Studio" "$pl"
plutil -replace CFBundleIdentifier -string studio.plume.desktop "$pl"
plutil -replace CFBundleShortVersionString -string 1.4.6 "$pl"
plutil -replace CFBundleVersion -string 1.4.6 "$pl"
plutil -replace NSCameraUsageDescription -string 'Créer un PDF à partir de la photo prise.' "$pl"
codesign --force --deep --sign - "$dest"
codesign --verify --deep --strict "$dest"
pkgbuild --component "$dest" --install-location /Applications --identifier studio.plume.desktop --version 1.4.6 dist/Plume-Studio-Mac-arm64.pkg
wait $pid
(cd dist && shasum -a 256 Plume-Studio-Mac-arm64.pkg Plume-Studio-Windows-x64.exe >SHA256SUMS.txt)
