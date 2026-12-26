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
3. Validate schema, row count, unique ids, image coverage (fails above
   0.5% missing), and dual-currency rows (secondary Pips is only valid
   with a primary Coins price); refuse a >5% shrink. Record the raw
   source SHA-256 fingerprint, source URL, and fetch time.
4. Preserve locally computed `visual` metadata only when the item's
   image URI is unchanged; back up before writing.
5. Optional `--check-cdn`: HEAD-verify new items' images directly on
   Plato's own `profile.platocdn.com` (the one direct-from-Plato
   check), reporting checked/skipped/failed counts explicitly
   (`--cdn-limit`, default 50; the rest are counted as skipped, never
   silently capped). A CDN miss fails the run before anything writes.
6. Then `python3 build_data.py` rebuilds `data/items.json`, the
   item details, and their browser shards for the site: details are
   sharded into `data/details/00.json` … `31.json`
   (`int(id) % 32`, one shard lazy-loaded per opened item), while
   `data/details.json` remains the pipeline/baseline/fingerprint
   source and legacy fallback. Item tuple index 9 is the
   secondary Pips amount, present only on dual-currency items
   (primary Coins). Details keep every audio:
   `["info", [[type, uri], ...]]` (plain `"info"` when none).
   Items, details, and all 32 shards are staged and validated before
   any of them is replaced, so a failed or tiny build leaves the
   previous data byte-identical.
7. `python3 build_profile_assets.py` rebuilds `data/profile-assets.json`
   from `profile-options.json` (same primary/mirror chain), joined to
   catalog ids by exact type+name for the profile builder.
8. `python3 build_seo.py` regenerates the 33 category pages under
   `categories/` and `sitemap.xml` from `data/items.json`. Category
   (and catalog card) thumbnails use the weserv resize proxy
   (`images.weserv.nl`, WebP, never upscaled, static first frame in src, animated frames only via data-anim when motion/data allow)
   with the original `profile.platocdn.com` URL in `data-orig` as
   fallback; the catalog data itself stores only Plato CDN URIs.

Dry-run by default; `--write` to apply. Verified 2026-12-18 (historical snapshot; the current displayed
count is generated from `data/items.json` `meta.count` and synced
into README/index/manifest by `build_seo.py` — 12,313 at v545,
after the v504 Hype merge; raw Platopedia rows are 12,322):
12,320 rows, 0 new / 0 removed / 0 changed vs current catalog,
visual preserved for all 12,320, source fingerprint
`ee920c851d529613...` matching the dataset version.

## Visual sidecar (`data/visual.json`)

Hue/animated metadata is computed locally from item images, so it does
not exist in a fresh source download. It is committed as a sidecar
keyed by item id, each entry bound to `sha256(imageUri)[:16]`:
`[fingerprint, animated, [[hueIdx, pctTenths], ...], hueFamilyIdx]`
over the 12 hue families. `build_data.py` uses an entry only when the
fingerprint matches the item's current image; a changed image (or a
new, un-enriched item) yields the explicit hue `unknown` with
`animated=0`, and the build fails if unknowns exceed 5% (missing or
truncated sidecar, mass image change). After enrichment, merge new
entries with `python3 build_data.py --write-visual-sidecar`; merging
never removes existing entries, so a source without visual data cannot
wipe the sidecar. A clean rebuild from a visual-stripped source was
verified byte-identical in item tuples (12,320 items, 12 hues, 936
animated).

## Health and alerting (`data/health.json`)

Each pipeline section (catalog/events/build/seo/profile) records status,
timestamps, counts, and fingerprints in the committed
`data/health.json`. `python3 update_catalog.py --check-stale` exits
nonzero when the catalog or events fetch is older than 8 days
(`--max-age-days`), a section status is not `ok`, or no future event
remains. The weekly GitHub Actions refresh
(`.github/workflows/refresh.yml`, Thu 18:30 UTC (22:00 Tehran)) runs the full
pipeline plus tests, commits refreshed data, and
opens/updates an issue on failure; `ci.yml` runs JavaScript and
Python syntax checks (`py_compile` on every root and test module),
the full unit test suite (`python3 -m unittest discover -s tests`)
and the headless-Chrome smoke test (`tests/e2e_smoke.py`) on push
and pull requests. Pushing workflow files may require a
token with the `workflow` scope.

## Events (`data/events.json`)

- Source: official Plato calendar `https://platoapp.com/en/in-app/calendar`
  (the same page Platopedia embeds at `/bulletins/platonews`).
- `update_catalog.py` refreshes it on every weekly `--write` run, and alone via
  `python3 update_catalog.py --events-only --write`. The file carries
  `source`, `fetched_at`, a content `fingerprint`, and the computed
  `next` future event (an event dated today counts until 17:00 UTC).
  In a full catalog run a fetch failure keeps the old file, marks
  health, and never blocks the catalog update; `--events-only` exits
  nonzero on failure or when no future event remains, so cron/CI can
  alert.
- Plato announces dates only. Weekly drops land around 17:00 UTC (20:30
  Tehran), so the site countdown targets 17:00 UTC on the announced date and
  converts to each visitor's local timezone automatically.
