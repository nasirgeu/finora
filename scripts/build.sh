#!/usr/bin/env bash
# Rebuilds index.html (the installable app) from src/. Run from the repo root: bash scripts/build.sh
set -e
cd "$(dirname "$0")/.."
mkdir -p build
{ cat src/head.html; echo '<script>'; echo '(()=>{'; cat src/icons.js src/data.js src/calc.js src/ui.js src/s_home.js src/s_inv.js src/s_money.js src/s_an.js src/s_plan.js src/s_auto.js src/s_more.js src/s_v2.js src/main.js; echo '})();'; echo '</script>'; echo '</body></html>'; } > build/app.html
python3 scripts/make_pwa.py build/app.html index.html
# bump the service-worker cache so phones pick up the new version
python3 - <<'PY'
import re,time
s=open('sw.js').read();s=re.sub(r"finora-v[\w-]+","finora-v"+str(int(time.time())),s,1);open('sw.js','w').write(s)
PY
echo "Built index.html"
