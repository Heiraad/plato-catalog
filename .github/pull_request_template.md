## What changed

## How I tested it

- [ ] `node --check app.js && node --check sw.js`
- [ ] `python3 -m py_compile build_data.py build_profile_assets.py update_catalog.py`
- [ ] Checked on mobile width and desktop
- [ ] Checked FA/AR (RTL) if UI text or layout changed
- [ ] Bumped `?v=` in index.html and cache name in sw.js (if app.js/styles.css changed)
