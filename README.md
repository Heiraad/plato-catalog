# Plato Catalog

[![Live site](https://img.shields.io/badge/live-heiraad.github.io%2Fplato--catalog-gold)](https://heiraad.github.io/plato-catalog/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Items](https://img.shields.io/badge/items-12%2C320-informational)](#features)
[![Languages](https://img.shields.io/badge/languages-5-informational)](#supported-languages)
[![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8)](#features)

**Explore items. Build your profile. Plan your collection.**

An independent, fan-made catalog and profile builder for Plato.
Browse items, compare prices, customize your profile, and keep track of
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
  more, with faceted counts and sorting by recommended, price, or name.
- **Profile Builder** — Customize your profile with real in-game
  banners, transparent frames, chat bubbles, badges, star skins, and
  ID colors, with a live set-value total.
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
  Windowed rendering keeps DOM and RAM bounded while scrolling the full
  catalog, and animated items only play near the viewport.
- `data/items.json`: compact tuple catalog. `data/details.json`
  (info/audio) lazy-loads when an item opens.
  `data/profile-assets.json` lazy-loads only when the profile builder
  opens. `data/id-colors.json`: 210 Plato ID colors — 211 choices in
  the UI including Default White. `data/events.json`: official Plato
  event calendar.
- `build_data.py`, `build_profile_assets.py`, `update_catalog.py`:
  data pipeline. The updater is dry-run by default, validates schema
  and row counts, refuses large shrink without `--force`, keeps
  backups, and writes atomically. See `DATA-SOURCE.md`.
- Images hotlink `https://profile.platocdn.com/<uri>`, lazy loaded.
- Not-for-sale placeholder prices are labelled and excluded from
  totals. The 1 Pip ≈ 250 Coins rate is used for price sorting only;
  Coins and Pips totals are always kept separate.

## Updating the Catalog

```bash
python3 update_catalog.py            # dry run, shows the diff
python3 update_catalog.py --write    # apply after reviewing
python3 build_data.py
python3 build_profile_assets.py
```

Then commit and push; GitHub Pages redeploys from `main` root.
When shipping code changes, bump the `?v=` versions in `index.html`
and the cache name in `sw.js` together.

## Development Checks

```bash
node --check app.js && node --check sw.js
python3 -m py_compile build_data.py build_profile_assets.py update_catalog.py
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
