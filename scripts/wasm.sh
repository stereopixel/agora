#!/usr/bin/env bash
# Builds one WASM module per game: every crates/games/<g>/wasm crate becomes
# <out>/<g>/<g>_wasm.js + <g>_wasm_bg.wasm. Used by `just wasm`, CI and the web Dockerfile.
#
#   scripts/wasm.sh [release|debug] [out dir] [wasm-bindgen binary]
set -euo pipefail
cd "$(dirname "$0")/.."
profile=${1:-release}
out=${2:-web/src/lib/engine/pkg}
bindgen=${3:-${WASM_BINDGEN:-.tools/bin/wasm-bindgen}}
flag=$([ "$profile" = release ] && echo --release || true)

rm -rf "$out"
for dir in crates/games/*/wasm; do
  game=$(basename "$(dirname "$dir")")
  crate="${game}_wasm"
  cargo build -p "$crate" --target wasm32-unknown-unknown $flag
  "$bindgen" --target web --remove-name-section --remove-producers-section \
    --out-dir "$out/$game" "target/wasm32-unknown-unknown/$profile/$crate.wasm"
  echo "$game: $(du -h "$out/$game/${crate}_bg.wasm" | cut -f1)"
done
