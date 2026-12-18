# Catalog data source investigation (2026-12-18)

Question: can we get the item catalog directly from Plato instead of
depending on Platopedia?

## Answer: no public direct source exists

- **platoapp.com** is marketing/news/help only (robots.txt disallows
  `/profiles/`, `/in-app/`, `/help/`). No shop, no items API in its pages.
  Its only data-ish hosts are image CDNs (`image.platoapp.com/games/...`,
  `game-meta-prod.platocdn.com/<sha1>` game art).
- **api.platoapp.com** does not connect (no public API host).
- **platocdn.com** hosts (from certificate transparency): `profile`,
  `profile-prod/-stage/-dev`, `game-assets-prod/-stage/-dev`,
  `games-prod/-stage/-dev`, `blob-prod/-stage/-dev`, `game-meta-prod`.
  All serve media files only; roots return 403, no directory listing,
  no metadata JSON. Images: `profile.platocdn.com/<uri>`.
  Audio: `game-assets-prod.platocdn.com/<hash>`.
- The shop catalog itself (names, prices, flags) lives in the
  authenticated Plato app backend. Getting it directly would require
  running an account/bot against that private backend, which is how
  Platopedia's data is evidently produced: its GitHub repo
  (Platopedia/platopedia.github.io) contains no generator, only the
  prebuilt `docs/assets/data/items.json` + `profile-options.json`,
  committed weekly (Thu ~17:05 GMT, e.g. 2026-12-17, 12-09, 12-02)
  by "Platopedia"/Fear. We do not replicate that extraction.

## What we do instead (`update_catalog.py`)

1. Primary: `https://platopedia.com/docs/assets/data/items.json`
2. Fallback mirror (same file):
   `https://raw.githubusercontent.com/Platopedia/platopedia.github.io/main/docs/assets/data/items.json`
3. Validate schema, row count, unique ids; refuse a >5% shrink.
4. Preserve locally computed `visual` metadata; back up before writing.
5. Optional `--check-cdn`: HEAD-verify new items' images directly on
   Plato's own `profile.platocdn.com` (the one direct-from-Plato check).
6. Then `python3 build_data.py` rebuilds `data/items.json` for the site.
7. `python3 build_profile_assets.py` rebuilds `data/profile-assets.json`
   from `profile-options.json` (same primary/mirror chain), joined to
   catalog ids by exact type+name for the profile builder.

Dry-run by default; `--write` to apply. Verified 2026-12-18:
12,320 rows, 0 new / 0 removed / 0 changed vs current catalog,
visual preserved for all 12,320.

## Events (`data/events.json`)

- Source: official Plato calendar `https://platoapp.com/en/in-app/calendar`
  (the same page Platopedia embeds at `/bulletins/platonews`).
- `update_catalog.py` refreshes it on every weekly `--write` run, and alone via
  `python3 update_catalog.py --events-only --write`. A fetch failure keeps the
  old file and never blocks the catalog update.
- Plato announces dates only. Weekly drops land around 17:00 UTC (20:30
  Tehran), so the site countdown targets 17:00 UTC on the announced date and
  converts to each visitor's local timezone automatically.
