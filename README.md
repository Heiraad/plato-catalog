![PlatoDex — Explore 12,313 items. Build your profile.](docs/images/banner.png)

[![Live site](https://img.shields.io/badge/live-heiraad.github.io%2Fplato--catalog-gold)](https://heiraad.github.io/plato-catalog/)
[![CI](https://github.com/Heiraad/plato-catalog/actions/workflows/ci.yml/badge.svg)](https://github.com/Heiraad/plato-catalog/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/Heiraad/plato-catalog)](https://github.com/Heiraad/plato-catalog/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Items](https://img.shields.io/badge/items-12%2C313-informational)](#what-you-can-do)
[![Languages](https://img.shields.io/badge/languages-5-informational)](#supported-languages)
[![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8)](#what-you-can-do)

**Every Plato item, its price, and a profile builder — in one fast,
free, installable web app.**

PlatoDex is an independent, fan-made catalog for Plato. Browse all
12,313 items with animated previews, check Coins and Pips prices
(including discounts and not-for-sale items), design your profile
with real banners, frames, bubbles and badges, share it with a link,
and see upcoming events with a live countdown. No account, no
install required — and it keeps working offline once loaded.

### ▶ [Open PlatoDex](https://heiraad.github.io/plato-catalog/)

| Catalog | Profile Builder | Events |
|---|---|---|
| ![Catalog on mobile](docs/images/catalog-mobile.jpg) | ![Profile Builder on mobile](docs/images/profile-mobile.jpg) | ![Events on mobile](docs/images/events-mobile.jpg) |

## What you can do

- **Browse & search** — 12,313 items by name or ID (Persian and
  Arabic digits work too), filtered by category, price, currency,
  color, rarity and more, sorted by new, price, name, or raw source
  price.
- **See honest prices** — current price, previous price and discount
  percent, bundle-exclusive and not-for-sale labels, and the raw
  Platopedia listing kept visible for items that cannot be bought.
- **Build your profile** — real in-game banners, transparent frames,
  chat bubbles, badges, star skins and ID colors, with a live
  set-value total, an avatar editor (crop, zoom, rotate, flip), PNG
  export and shareable links.
- **Plan with a cart** — separate Coins and Pips totals, shareable
  cart links, and a preview before anything merges or replaces.
- **Track events** — upcoming Plato events with a live countdown in
  your timezone (Persian shows Tehran time and Shamsi dates).
- **Use your language** — English, Persian, Arabic, Spanish and
  French, with full right-to-left support.
- **Install it** — add it to your home screen; the cached core keeps
  working offline.

## Performance, measured

Audited 2026-12-25 and fixed in stages (v525–v533): search layout
shift 0.2235 → **0.0000**, worst first-render task ~740 ms →
**~127 ms**, repeat-visit LCP **1,092 ms** with **0 KB** transfer
from the service-worker cache, idle JS heap **7–10 MB**. Full
scorecard, method and caveats: [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

## Supported Languages

English · فارسی (Persian) · العربية (Arabic) · Español (Spanish) ·
Français (French)

The interface follows your browser language by default and can be
switched at any time. Persian and Arabic render right-to-left, and
Persian event dates use the Shamsi (Jalali) calendar.

---

## For developers

Vanilla JavaScript, no framework, no backend, no build step.
Releases are published for important changes only; every version is
listed in [CHANGELOG.md](CHANGELOG.md). On desktop, Hide/Show filters collapses
the filter column so cards take the full width.

![PlatoDex social preview](assets/social-preview.png?h=a55b5eb3d348a3b4)

### Getting Started

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Opening `index.html` via `file://` will not load the JSON data
(fetch CORS); always use a local server.

## Architecture

- `index.html` + `styles.css` + `assets/styles-views.css` + `app.js` +
  `assets/app-views.js`: single-page app, no framework. Since v538 the
  Profile Builder lives in `assets/app-profile.js` +
  `assets/styles-profile.css`, lazy-loaded on first profile open (or
  idle-prefetched after the catalog is ready; Data Saver skips the
  prefetch) so catalog visitors do not pay for it. All parts must ship
  together as one matched set under per-file `?h=` content hashes
  (v609, `stamp_assets.py`): eager files are referenced from
  `index.html`, the lazy profile pair from `assets/app-views.js`, and
  unchanged files copy forward in the service worker with zero network.
  Windowed rendering keeps DOM and RAM bounded while scrolling the full
  catalog (v443 phone-verified incremental window: lazy weserv thumbs,
  footer/Load more hidden until the true end), animated items only
  play near the viewport, and a conservative limited preload (v444
  catalog / v446 Profile Builder: static thumbs, next 3 rows, max 12,
  max 2 concurrent, cancelled on fast fling) warms upcoming rows.
- `data/items.json`: compact tuple catalog
  `[id, name, typeIdx, price, currency, flagsMask, imageUri, hueIdx,
  animated]`, plus index 9 (secondary Pips amount) only on
  dual-currency items whose primary price is Coins.
  Item details are sharded into `data/details/00.json` … `31.json`
  (`int(id) % 32`); opening an item lazy-loads only its shard
  (~28 KB, at most 4 shards kept in memory): `"info"` with no audio,
  or `["info", [[type, uri], ...]]` with every audio.
  `data/details.json` remains only as a legacy fallback.
  `data/profile-assets.json` lazy-loads only when the profile builder
  opens. `data/id-colors.json`: 210 Plato ID colors — 211 choices in
  the UI including Default White. `data/events.json`: official Plato
  event calendar with source, fetch time, fingerprint, and the next
  future event. `data/visual.json`: committed color/animated sidecar
  (fingerprint-checked against each image URI, so a clean rebuild
  cannot lose hues; un-enriched items are explicitly `unknown`, never
  silently grey). `data/health.json`: refresh status per pipeline
  section (catalog/events/build/seo/profile).
- `categories/*.html`: one static SEO page per item category (33),
  generated by `build_seo.py` with canonical/OG/JSON-LD and top items;
  `sitemap.xml` lists them plus the home page.
- `build_data.py`, `build_profile_assets.py`, `build_seo.py`,
  `update_catalog.py`, `catalog_common.py`: data pipeline. The updater
  is dry-run by default, validates schema, row counts, image coverage
  and dual-currency rows, refuses large shrink without `--force`,
  keeps backups, and writes atomically (a failed build leaves the
  previous data byte-identical). See `DATA-SOURCE.md`.
- Item images live at `https://profile.platocdn.com/<uri>`. Catalog
  thumbs load lazily through the weserv resize proxy
  (`images.weserv.nl`, WebP, never upscaled; animated thumbs use a
  static first frame until granted) with the original Plato CDN URL
  in `data-orig` as the fallback if the proxy fails; only first-screen
  cards are eager. The v444/v446 limited preload above is the only
  ahead-of-viewport warming.
- Not-for-sale placeholder prices are labelled and excluded from
  totals. The 1 Pip ≈ 250 Coins rate is used for price sorting only;
  Coins and Pips totals are always kept separate.

## Updating the Catalog

```bash
python3 update_catalog.py --check-cdn   # dry run, shows the diff + CDN counts
python3 update_catalog.py --write --check-cdn
python3 build_data.py                   # items + details (visual sidecar)
python3 build_profile_assets.py
python3 build_seo.py                    # category pages + sitemap
python3 update_catalog.py --check-stale # nonzero if refresh data is stale
```

After visual enrichment of new items, merge them into the sidecar with
`python3 build_data.py --write-visual-sidecar` (merging can never wipe
existing entries). Then commit and push; GitHub Pages redeploys via the
Actions deploy workflow (`deploy.yml`). When shipping code changes, run
`python3 stamp_assets.py --version <next>` (per-file content hashes plus
release version in `sw.js`/index meta); CI and Deploy fail closed on
`stamp_assets.py --check` if stamps are stale.

GitHub Actions: `ci.yml` runs syntax checks over every shipped JS
file (`*.js` + `assets/*.js`, so the lazy profile builder is included),
the data tests, and a headless-Chrome E2E smoke on push and pull
requests. The test suite also asserts the runtime file list, version
references, item-count sync and security guards, and
`update_catalog.py --verify-live` fingerprints every runtime JS/CSS
file (eager and lazy profile pair) against the deployed site. `deploy.yml`
publishes the tested tree to GitHub Pages on push to `main`. `refresh.yml` runs the weekly refresh Thu 18:30 UTC (22:00 Tehran),
commits refreshed data, and opens/updates a GitHub issue on failure
(including an events-only failure, which exits nonzero). Note: pushing
workflow files may be rejected for tokens without the `workflow`
scope; commit `.github/workflows/` with an account/token that has it.

## Development Checks

```bash
for f in *.js assets/*.js; do node --check "$f"; done  # incl. lazy assets/app-profile.js
python3 -m py_compile *.py tests/*.py
python3 -m unittest discover -s tests -v
python3 tests/e2e_smoke.py
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Bug reports and ideas are
welcome in [Issues](https://github.com/Heiraad/plato-catalog/issues).

## Credits

Created and maintained by [Heiraad](https://github.com/Heiraad).

Catalog data sourced from [Platopedia](https://platopedia.com). All
Plato item names, images, audio, and other game assets belong to their
respective owners.

## Disclaimer

PlatoDex is an independent, fan-made project. It is not affiliated
with, endorsed by, or sponsored by Plato or Platopedia.

## License

The source code is available under the [MIT License](LICENSE).
Copyright (c) 2026 Heiraad. Third-party assets and catalog data are
excluded from this license.
