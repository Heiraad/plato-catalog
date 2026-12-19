# Contributing

Thanks for helping improve Plato Catalog.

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
2. Check syntax: `node --check app.js && node --check assets/app-views.js && node --check sw.js`
3. Run the tests:
   `python3 -m py_compile *.py tests/*.py`
   and `python3 -m unittest discover -s tests -v`
   (the browser smoke test in `tests/e2e_smoke.py` runs in CI).
4. If you change `app.js`, `assets/app-views.js`, `styles.css`, or
   `assets/styles-views.css`, bump the `?v=` versions in
   `index.html` and the cache name in `sw.js` together, or visitors
   will keep the old cached build.
5. Open a pull request describing what changed and how you tested it,
   ideally with a mobile screenshot for UI changes.
