# Plato Catalog — Heiraad Edition

Fan-made rebuild of the Platopedia item catalog. Static site, no build step,
no backend, no cost. Vanilla JS for reliability.

## Architecture
- `index.html` + `styles.css` + `app.js` — single-page app, dark luxury UI,
  mobile responsive (bottom filter sheet) + desktop sidebar.
- `data/items.json` — compact catalog (1.6 MB raw, ~362 KB gzip).
  Item tuple: `[id,name,typeIdx,price,currency(0 Coins,1 Pips),flagsMask,imageUri,hueIdx,animated,info]`
  flagsMask bits: 1 new, 2 discounted, 4 rare, 8 tournament, 16 ranked, 32 event.
- `build_data.py` — data pipeline backend: converts
  `~/workspace/plato-items-catalog.json` (weekly intel refresh output) into
  `data/items.json`, prints counts, asserts nothing silently.
- Images hotlink `https://profile.platocdn.com/<uri>`, lazy loaded.
  Local image archive (1.7 GB) is never hosted.
- Features: grid gallery (photos visible, no click), fuzzy search,
  filters type/currency/price/flags/color/animated, sort price/name,
  item drawer with similar items, collection owned/wishlist in
  localStorage with coin/pip totals + export/import, profile builder
  (real in-game banner/frame/bubble/badge assets, undo, autosave,
  share link, PNG export, set price total), EN LTR / FA RTL toggle
  with `dir` switching and Persian UI strings.
- Rendering paginated 120 at a time + IntersectionObserver infinite scroll.

## Run locally
```bash
cd ~/workspace/plato-catalog-rebuild
python3 build_data.py          # regenerate data
python3 -m http.server 8000    # then open http://localhost:8000
```
Opening `index.html` via `file://` will not load `data/items.json` (fetch CORS);
always use a local server.

## Weekly auto-update
1. Existing cron `plato-intel-refresh-14d` (Thu ~20:11 Asia/Tehran) refreshes
   `~/workspace/plato-items-catalog.json` and diffs the dataset.
2. After it: `python3 build_data.py && python3 build_profile_assets.py` in this folder.
   The second joins Platopedia `profile-options.json` (transparent frames,
   9-slice bubbles, badges, light banner previews) to catalog ids for the
   profile builder; it is lazy-loaded only when that tab opens.
3. Verify counts in its output (total / coins / pips), then commit + push
   `data/items.json` (and any code changes). GitHub Pages redeploys.
4. Price history / first-seen dates: append weekly diffs going forward
   (phase 3), backfill is unknown and labelled as such.

## GitHub Pages deploy (when owner says go)
```bash
cd ~/workspace/plato-catalog-rebuild
git init && git add . && git commit -m "Plato catalog rebuild"
gh repo create plato-catalog --public --source=. --push   # or create repo in UI
# Repo Settings -> Pages -> Deploy from branch: main / (root)
```
Site appears at `https://<user>.github.io/plato-catalog/`.
Relative paths only, so it works under a subpath. No secrets, no build.

## QA
```bash
node --check app.js
python3 build_data.py
python3 -m http.server 8000 & curl -sI localhost:8000/ localhost:8000/app.js localhost:8000/styles.css localhost:8000/data/items.json
```
Data credit: Platopedia. Fan-made, not affiliated with Plato.

## Open source

This project is open source under the [MIT License](LICENSE).
Copyright (c) 2026 Heiraad. Fork it, learn from it, build on it.

The MIT license covers this project's source code only. Plato item names,
images, audio, and other game assets belong to Plato, and catalog data is
credited to Platopedia. This is a fan-made project and is not affiliated
with, endorsed by, or sponsored by Plato or Platopedia.
