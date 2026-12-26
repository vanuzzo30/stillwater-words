#!/bin/sh
# All matches side by side.
cd "$(dirname "$0")/.." && for i in 0 1 2 3 4 5 6 7 8 9 10; do node test/sim.test.mjs "${1:-35}" $i > "${TMPDIR:-/tmp}/hm$i.log" 2>&1 || echo "match $i FAILED" >> "${TMPDIR:-/tmp}/hm$i.log" & done; wait; node test/missions.mjs || exit 1
cat "${TMPDIR:-/tmp}"/hm?*.log; ! grep -q FAILED "${TMPDIR:-/tmp}"/hm?*.log
