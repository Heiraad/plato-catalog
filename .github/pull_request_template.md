## What changed

## How I tested it

- [ ] `node --check app.js && node --check assets/app-views.js && node --check sw.js`
- [ ] `python3 -m py_compile *.py tests/*.py`
- [ ] `python3 -m unittest discover -s tests -v`
- [ ] `python3 tests/e2e_smoke.py` (or CI runs it)
- [ ] Checked on mobile width and desktop
- [ ] Checked FA/AR (RTL) if UI text or layout changed
- [ ] Bumped every `?v=` (index.html, categories, README, build_seo.py) and cache name in sw.js if shipped code or preview assets changed
