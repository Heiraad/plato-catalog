# Plato Catalog — Heiraad Edition

[![Live site](https://img.shields.io/badge/live-heiraad.github.io%2Fplato--catalog-gold)](https://heiraad.github.io/plato-catalog/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Items](https://img.shields.io/badge/items-12%2C320-informational)](#features)
[![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8)](#features)

Fan-made rebuild of the Platopedia item catalog, plus a full profile
builder. Static site, no build step, no backend, no cost. Vanilla JS.

**Live:** https://heiraad.github.io/plato-catalog/

## Features

- Grid gallery: every item photo visible without clicking, windowed
  rendering so scrolling all 12,320 items keeps DOM and RAM bounded.
- Fast fuzzy search (exact ID, name, Persian type names), filters for
  type / currency (Coins, Pips) / price range / flags / color / animated,
  faceted counts, sort by recommended (new items first), price, or name.
- Item drawer: similar items, audio where available, copy link,
  Platopedia link, add to cart, try on profile.
- Shopping cart with separate Coins and Pips totals (1 Pip ≈ 250 Coins
  for sorting only) and shareable `#cart=id,id` links (opening one shows a
  preview first; nothing changes until you merge or replace).
- Profile builder with real in-game assets: transparent frames
  (over/under layers), 9-slice chat bubbles with exact Platopedia
  stretching, badges, banners, star skins, 211 ID colors (210 Plato colors plus
  Default White), GIF avatar
  upload up to 10 MB, autosave, undo, share link, PNG export, and a
  live set-value total. Not-for-sale placeholder prices are labelled
  and excluded from totals.
- Events tab: official Plato calendar with a live countdown to the next
  event, times converted automatically to your local timezone, upcoming
  list and greyed-out past events. Refreshed by the weekly updater.
- Five languages (FA, EN, AR, ES, FR) with RTL support and
  browser-language default. Installable PWA with offline cache.

## Architecture

- `index.html` + `styles.css` + `app.js`: single-page app, no framework.
- `data/items.json`: compact tuple catalog. `data/details.json`
  (info/audio) lazy-loads. `data/profile-assets.json` lazy-loads only
  when the profile builder opens. `data/id-colors.json`: 210 Plato
  ID colors (211 choices in the UI with Default White). `data/events.json`: official Plato event calendar.
- `build_data.py`, `build_profile_assets.py`, `update_catalog.py`:
  data pipeline. The updater is dry-run by default, validates schema
  and row counts, refuses large shrink without `--force`, keeps
  backups, and writes atomically. See `DATA-SOURCE.md`.
- Images hotlink `https://profile.platocdn.com/<uri>`, lazy loaded;
  animated items only play near the viewport.

## Run locally

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Opening `index.html` via `file://` will not load the JSON data
(fetch CORS); always use a local server.

## Updating the catalog

```bash
python3 update_catalog.py            # dry run, shows the diff
python3 update_catalog.py --write    # apply after reviewing
python3 build_data.py
python3 build_profile_assets.py
```

Then commit and push; GitHub Pages redeploys from `main` root.
When shipping code changes, bump the `?v=` versions in `index.html`
and the cache name in `sw.js` together.

## QA

```bash
node --check app.js && node --check sw.js
python3 -m py_compile build_data.py build_profile_assets.py update_catalog.py
```


## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Bug reports and ideas are
welcome in Issues.

## Open source

This project is open source under the [MIT License](LICENSE).
Copyright (c) 2026 Heiraad. Fork it, learn from it, build on it.

The MIT license covers this project's source code only. Plato item
names, images, audio, and other game assets belong to Plato, and
catalog data is credited to Platopedia. This is a fan-made project
and is not affiliated with, endorsed by, or sponsored by Plato or
Platopedia.
