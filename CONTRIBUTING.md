# Contributing

Thanks for helping improve PlatoDex.

## Ground rules

- Static site, vanilla JS, no build step, no backend, no paid services.
- Keep it fast and light on mobile: bounded DOM, lazy images, animated
  items only near the viewport, transform/opacity animations.
- All five languages (FA, EN, AR, ES, FR) and RTL must keep working.
- Prices: Coins and Pips stay separate; 1 Pip is about 250 Coins for
  sorting only. Not-for-sale placeholder prices never enter totals.
- Plato assets and names belong to Plato; catalog data is credited to
  Platopedia. This project is fan-made and not affiliated with either.

## Making a change

1. Run a local server: `python3 -m http.server 8000`
2. Check syntax for every shipped JS file, including the lazy
   Profile Builder (`assets/app-profile.js` +
   `assets/styles-profile.css`, lazy-loaded since v538):
   `for f in *.js assets/*.js; do node --check "$f"; done`
3. Run the tests:
   `python3 -m py_compile *.py tests/*.py`
   and `python3 -m unittest discover -s tests -v`
   (the browser smoke test in `tests/e2e_smoke.py` runs in CI).
4. If you change shipped code or preview assets, do not hand-edit
   `?v=`/`?h=` stamps. Run the stamp flow instead:
   `python3 stamp_assets.py --version <next>` recomputes the
   per-file content hashes (`?h=sha256[:16]`) and rewrites every
   stamped URL together (`index.html`, the lazy profile references
   in `assets/app-views.js`, category pages, README preview), the
   version meta, and the `sw.js` `VERSION`/`ASSET_H` map. Verify
   with `python3 stamp_assets.py --check` (also enforced in tests)
   before committing, or visitors and share previews will keep the
   old cached build.
5. Open a pull request describing what changed and how you tested it,
   ideally with a mobile screenshot for UI changes.
