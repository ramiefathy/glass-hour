#!/usr/bin/env bash
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

printf '\n[1/7] Static delivery paths\n'
python3 tests/static_delivery_audit.py

printf '\n[2/7] JavaScript syntax\n'
node --check core.js
node --check game.js

printf '\n[3/7] Core branch tests\n'
node tests/core.test.mjs

printf '\n[4/7] Solution-graph audit\n'
node tests/solution_graph_audit.mjs

printf '\n[5/7] Contrast audit\n'
python3 tests/contrast_audit.py

printf '\n[6/7] Browser UI smoke test\n'
python3 tests/browser_smoke.py

printf '\n[7/7] Real WebGL smoke test\n'
if command -v xvfb-run >/dev/null 2>&1; then
  xvfb-run -a python3 tests/browser_webgl_smoke.py
elif [[ "$(uname -s)" == "Darwin" ]]; then
  python3 tests/browser_webgl_smoke.py
else
  printf 'SKIP: xvfb-run is not available. Run browser_webgl_smoke.py in a graphical session or install Xvfb.\n'
fi

printf '\nAll available verification stages completed.\n'
