#!/bin/sh
# Populates muaalem-test/ with the upstream files it needs.
# Everything here comes from obadx/quran-muaalem (QML 1.1) and its demo data.
set -e
B=https://raw.githubusercontent.com/obadx/quran-muaalem/main/web
D=https://obadx.github.io/quran-muaalem/data
mkdir -p vendor/litert data
for f in inference.js audio.js pcm-worklet.js quran.js coi-serviceworker.js; do
  [ -f "$f" ] || curl -fsS -O "$B/$f"
done
for f in litert_wasm_compat_internal.js litert_wasm_compat_internal.wasm \
         litert_wasm_internal.js litert_wasm_internal.wasm \
         litert_wasm_jspi_internal.js litert_wasm_jspi_internal.wasm \
         litert_wasm_threaded_internal.js litert_wasm_threaded_internal.wasm; do
  [ -f "vendor/litert/$f" ] || curl -fsS -o "vendor/litert/$f" "$B/vendor/litert/$f"
done
for f in Levenshtein.py attrs-26.1.0-py3-none-any.whl fuzzysearch-0.8.1-py3-none-any.whl \
         xmltodict-1.0.6-py3-none-any.whl manifest.json moshaf_schema.json vocab.json; do
  [ -f "data/$f" ] || curl -fsS -o "data/$f" "$B/data/$f"
done
[ -f data/quran_transcript-0.12.0-py3-none-any.whl ] || \
  curl -fsS -o data/quran_transcript-0.12.0-py3-none-any.whl "$D/quran_transcript-0.12.0-py3-none-any.whl"
echo "muaalem-test ready: $(du -sh . | cut -f1)"
