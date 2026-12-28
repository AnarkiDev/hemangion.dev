#!/bin/sh
set -eu
mkdir -p .cache
export BLOOD_DB="${BLOOD_DB:-${TMPDIR:-/tmp}/hemangion-$(id -u)-store}"
if [ -z "${BLOOD_WASM_LD:-}" ] && ! command -v wasm-ld >/dev/null && command -v rustc >/dev/null; then
  root=$(rustc --print sysroot)
  host=$(rustc -vV | sed -n 's/^host: //p')
  export BLOOD_WASM_LD="$root/lib/rustlib/$host/bin/gcc-ld/wasm-ld"
  export DYLD_LIBRARY_PATH="$root/lib:${DYLD_LIBRARY_PATH:-}"
fi
cd engine
blood build hemangion --emit cdylib --target wasm32-unknown-unknown --release -o ../public/hemangion.wasm
cd ..
npm run bundle
npm run design:check
npm run publish:html
