set -e
node_modules/.bin/esbuild studio.js --bundle --format=esm --outfile=app/bundle.js
if [[ -d mac/Electron.app ]];then mac/Electron.app/Contents/MacOS/Electron app --plume-test;else "mac/Plume Studio.app/Contents/MacOS/Electron" --plume-test;fi
