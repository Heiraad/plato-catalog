# Plato Catalog

[![Live site](https://img.shields.io/badge/live-heiraad.github.io%2Fplato--catalog-gold)](https://heiraad.github.io/plato-catalog/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Items](https://img.shields.io/badge/items-12%2C320-informational)](#features)
[![Languages](https://img.shields.io/badge/languages-5-informational)](#supported-languages)
[![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8)](#features)

**Explore items. Build your profile. Plan your collection.**

An independent, fan-made catalog and profile builder for Plato.
Browse items, check prices, customize your profile, and keep track of
upcoming events — all in one place.

Built with vanilla JavaScript. No backend or build step required.

[**Explore the catalog**](https://heiraad.github.io/plato-catalog/) ·
[Report an issue](https://github.com/Heiraad/plato-catalog/issues) ·
[Contribute](CONTRIBUTING.md)

![Plato Catalog preview](assets/social-preview.png)

## Features

- **Item Catalog** — Browse 12,320 Plato items in a responsive gallery
  with animated previews; every item photo is visible without clicking.
- **Advanced Search** — Find items by name or ID (including Persian and
  Arabic digits) and filter by category, price, currency, color, and
  more, with faceted counts and sorting by new, price, or name.
- **Profile Builder** — Customize your profile with real in-game
  banners, transparent frames, chat bubbles, badges, star skins, and
  ID colors, with a live set-value total. On mobile the slot tabs and
  picker tools collapse into one slim glass bar while scrolling.
- **Smart Set Assistant** — Chat with the in-site assistant (header
  sparkle button, Profile Builder, or `#assistant`): describe a theme,
  colors and a Coins/Pips budget in Persian, English, Arabic, Spanish
  or French and it builds three complete Banner + Frame + Chat Bubble
  + Badge sets within budget, with reasons. Refine by chatting
  (cheaper, more premium, change the frame), lock items, mark items
  you already own so they are never suggested, save favorite sets,
  apply a set to the Profile Builder or copy its share link. It can
  also take colors from a profile photo and find the closest catalog
  items to an uploaded item photo by visual fingerprint
  (`data/fingerprints.bin`, built by `build_fingerprints.py`, lazy-loaded
  only for photo search). Negation, comparisons and conversation
  memory are understood. An optional Cloudflare Worker AI proxy
  (`worker/`) can add real Gemini chat with the key held server-side;
  the client validates every AI-suggested id, price and budget and
  falls back to the in-site engine offline. Photos never leave the
  device, and the assistant code lazy-loads only when first opened.
- **Profile Sharing** — Share your design with a link or export it as a
  PNG image. Autosave and undo are built in.
- **Collection Planner** — Add items to a cart with separate totals for
  Coins and Pips, and share collections with a link. Opening a shared
  collection shows a preview first; nothing changes until you choose to
  merge or replace.
- **Event Calendar** — Explore upcoming Plato events with a live
  countdown. Times are shown in your local timezone (the Persian
  interface shows Tehran time), and countdowns are estimates based on
  the usual release time, since Plato announces only the date.
- **Multilingual Support** — Available in English, Persian, Arabic,
  Spanish, and French, with full RTL support.
- **Installable Web App** — Install it on your device; the cached core
  keeps working offline.

## Supported Languages

English · فارسی (Persian) · العربية (Arabic) · Español (Spanish) ·
Français (French)

The interface follows your browser language by default and can be
switched at any time. Persian and Arabic render right-to-left, and
Persian event dates use the Shamsi (Jalali) calendar.

## Getting Started

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Opening `index.html` via `file://` will not load the JSON data
(fetch CORS); always use a local server.

## Architecture

- `index.html` + `styles.css` + `app.js`: single-page app, no framework.
  `assets/assistant.js` + `assets/assistant.css`: smart set assistant, lazy-loaded on
  first open; its pure engine is unit-tested in `tests/test_assistant.mjs`.
  Windowed rendering keeps DOM and RAM bounded while scrolling the full
  catalog, and animated items only play near the viewport.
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
  section (catalog/events/build/seo).
- `categories/*.html`: one static SEO page per item category (33),
  generated by `build_seo.py` with canonical/OG/JSON-LD and top items;
  `sitemap.xml` lists them plus the home page.
- `build_data.py`, `build_profile_assets.py`, `build_seo.py`,
  `update_catalog.py`, `catalog_common.py`: data pipeline. The updater
  is dry-run by default, validates schema, row counts, image coverage
  and dual-currency rows, refuses large shrink without `--force`,
  keeps backups, and writes atomically (a failed build leaves the
  previous data byte-identical). See `DATA-SOURCE.md`.
- Images hotlink `https://profile.platocdn.com/<uri>`, lazy loaded.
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
Actions deploy workflow (`deploy.yml`). When shipping code changes, bump the `?v=` versions in
`index.html` and the cache name in `sw.js` together.

GitHub Actions: `ci.yml` runs syntax checks, the data tests, and a
headless-Chrome E2E smoke on push and pull requests. `deploy.yml`
publishes the tested tree to GitHub Pages on push to `main`. `refresh.yml` runs the weekly refresh Thu 18:30 UTC (22:00 Tehran),
commits refreshed data, and opens/updates a GitHub issue on failure
(including an events-only failure, which exits nonzero). Note: pushing
workflow files may be rejected for tokens without the `workflow`
scope; commit `.github/workflows/` with an account/token that has it.

## Development Checks

```bash
node --check app.js && node --check sw.js && node --check assets/assistant.js
node tests/test_assistant.mjs
python3 -m py_compile build_data.py build_profile_assets.py build_seo.py catalog_common.py update_catalog.py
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

Plato Catalog is an independent, fan-made project. It is not affiliated
with, endorsed by, or sponsored by Plato or Platopedia.

## License

The source code is available under the [MIT License](LICENSE).
Copyright (c) 2026 Heiraad. Third-party assets and catalog data are
excluded from this license.
