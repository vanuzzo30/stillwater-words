#!/bin/sh
# All matches side by side.
cd "$(dirname "$0")/.." && for i in 0 1 2 3 4 5; do node test/sim.test.mjs "${1:-35}" $i > "${TMPDIR:-/tmp}/hm$i.log" 2>&1 || echo "match $i FAILED" >> "${TMPDIR:-/tmp}/hm$i.log" & done; wait
cat "${TMPDIR:-/tmp}"/hm[0-5].log; ! grep -q FAILED "${TMPDIR:-/tmp}"/hm[0-5].log
