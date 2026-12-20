# Changelog

Notable releases of Plato Catalog. The live site version is the `?v=`
number in `index.html`, matched by the service worker cache name.

## v289 — 2026-12-20

- External audit verified claim by claim; verified bugs fixed at root:
  category-page animated-image freeze loop, raw HTML in item
  descriptions, wrong numeric type selectors, service-worker cache
  loss and stale manifest, pipeline validation and live shard checks,
  hue selection, sort menu, PNG export, Events timezone note.
- Performance: fit/prepend layout work batched, cart DOM freed on
  close, similar/new-week scans cached, weserv circuit breaker,
  animated avatar stored as Blob with object URL.
- Tests made version-dynamic and UTF-8 safe; 93 Python tests.

## v274 — 2026-12-20

- Smart adaptive filter sheet with auto-reveal scrolling, finalized.
- See all no longer ghosts or jumps: the grid stays put from the first
  frame and the New this week strip clips away; card thumbnails never
  fade through black.
- Exhaustive audit fixes: focus management, filter chips, translations
  in all five languages, RTL name handling, shared profile and cart
  isolation, pipeline data guards, lighter category images.
- Workflow hardening: version consistency checks, asset syntax checks,
  and full live verification fingerprints in the weekly refresh.
- 78 Python tests, CI, Deploy Pages, and CodeQL green.

## v170 — 2026-12-19

- Sharded item details, release-gate live verification, lighter offline
  cache, faster price sort and exact-ID search, localized category
  labels, and the CodeQL DOM XSS alert fixed.
