# Changelog

Notable releases of Plato Catalog. The live site version is the `?v=`
number in `index.html`, matched by the service worker cache name.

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
