# PlatoDex performance evidence

Measured, not estimated. Numbers below come from the full audit of
2026-12-25 (v524) and the staged fixes that followed it (v525–v566;
the scorecard itself is the v533 measurement, with the v538 lazy
profile split measured separately below — no newer full scorecard has
been run, so treat the table as dated evidence, not a current
guarantee),
run in headless Chrome with mobile emulation (390 px viewport,
Slow 4G + 4× CPU throttling where stated) against the live site and a
local copy. Cold-load timings taken from the audit machine carry
roughly 1–1.25 s of extra network latency from its egress proxy, so
cold LCP is reported with that caveat and repeat-visit numbers are
the honest CPU-side truth. Re-measure cold LCP with PageSpeed
Insights before quoting it publicly. Since v618 the repo carries
`budget.json` (repeat LCP ≤1,200 ms, CLS ≤0.05, INP ≤200 ms) and
`tools/perf_soak.mjs` (Playwright+CDP heap/listener soak) so the
next scorecard can be measured in CI where Chromium exists;
until that run lands, the v533 table above stays dated evidence.
Since v619 the Arabic font is subset to U+0600–06FF
(165,960 → 67,544 B; rarer glyphs fall back to system fonts).

## Scorecard (v533)

| Metric | Measured | Target | Status |
|---|---|---|---|
| LCP, repeat visit (service worker) | 1,092 ms | ≤ 2,500 ms | ✅ |
| FCP, repeat visit | 284 ms | — | ✅ |
| Transfer, repeat visit | 0 KB (cached core) | — | ✅ |
| CLS, page load / filter / scroll | 0.0000 | ≤ 0.1 | ✅ |
| CLS, search typing | 0.2235 → 0.0000 (v525) | ≤ 0.1 | ✅ |
| Worst long task, first render | ~740 ms → ~127 ms (v526) | < 200 ms | ✅ |
| INP proxy, throttled interactions | max 120–200 ms | ≤ 200 ms | ⚠️ borderline |
| JS heap, idle | 7–10 MB | ≤ 50 MB | ✅ |
| DOM elements after deep scroll | ~1,993 | ≤ 1,500 | ⚠️ accepted (see below) |
| Mobile cold transfer | ~869 KB → ~29% less (v528) | — | ✅ |
| JS download start | 1,750 ms → 238 ms (v527) | — | ✅ |
| LCP, cold mobile (proxy-inflated) | 8,648 ms median | ≤ 2,500 ms | ❌ re-check on PageSpeed |

## What was fixed, stage by stage

- **v525 — search layout shift.** Hiding the New-items rail pulled
  the page up 252 px. It now slides away; search CLS is 0.0000.
- **v526 — first-render long task.** Rendering is chunked; the worst
  task fell from ~740 ms to ~127 ms.
- **v527 — earlier JS.** Scripts download in parallel sooner; first
  card arrives ~250–320 ms earlier. Splitting the profile stylesheet
  out of the catalog path was deliberately not done: the styles are
  interleaved and the regression risk outweighed the gain.
- **v538 — lazy profile split.** Profile Builder JS/CSS (~76 KB gz
  combined) left the catalog cold path; catalog encoded transfer
  521,418 → 457,834 B (−12.2%), FCP 2,276 → 1,708 ms in the same
  throttled local setup (single runs). Since v607 idle warm is byte-only (code never executes at idle)
  and keeps the first profile switch instant; Data Saver skips it.
- **v528 — duplicate images.** Duplicate and excess preloads removed;
  mobile cold transfer dropped ~29%.
- **v529–v533 — audit remainder.** Filter sort chevron restored,
  back-to-top no longer overlaps Apply, nested-interactive profile
  controls separated, template escaping hardened, catalog data fully
  validated before use, bidi/control characters stripped from names
  and bios, confirm-dialog re-entrancy and two listener leaks fixed.

## Known accepted trade-off

DOM size after deep scrolling (~1,993 elements) is above the 1,500
guideline. Scrolled cards are retained so scrolling back up never
shows black gaps or jumps — the phone-verified v443 scroll baseline.
Heap stays at ~10 MB, so the benefit of trimming is small and the
scroll-regression risk is real. This is revisited only if heap or
scroll jank measurably worsens on a real phone.

## Architecture review (2026-12-26, exact KiB file sizes refreshed 2026-12-31 at v659)

| File | Lines | Size | Role |
|---|---|---|---|
| `app.js` | 2,348 | 237.7 KiB | Catalog, search, filters, cart, i18n core |
| `assets/app-views.js` | 1,679 | 123.1 KiB | Events, drawer, toasts, lazy-profile loader |
| `assets/app-profile.js` | 2,218 | 142.7 KiB | Profile Builder (lazy, v538) |
| `styles.css` | 1,421 | 94.0 KiB | Base + catalog styles |
| `assets/styles-views.css` | 1,800 | 119.0 KiB | Events/drawer styles |
| `assets/styles-profile.css` | 2,110 | 135.5 KiB | Profile Builder styles (lazy, v538) |
| `index.html` | 294 | 41.9 KiB | Shell, CSP, preloads |
| `sw.js` | 719 | 41.1 KiB | Service worker, offline core |

Findings:

- The JS files share one global scope and must ship together under a
  single `?v=` version; eager load order is fixed in `index.html`,
  and the lazy profile pair is loaded by `assets/app-views.js`. That
  coupling is the main complexity cost, not raw size. The v538 split
  moved the builder off the catalog cold path (measured above), but
  lazy loading adds cache/version-matching risk: v543–v545 fixed
  exactly that (profile files are never copied from an older cache),
  and `--verify-live` fingerprints the lazy pair too. Since v573
  (audit B1) the pair is not install-precached either (~70 KB gzip
  speculative download removed from every version bump); the page
  byte-warms it after the catalog is ready (never Data Saver), an
  immediate tap loads it on demand, and the service worker
  runtime-caches the exact versioned pair, trim-protected. Accepted
  trade-off: a first-ever visit that goes offline before idle warm
  or first profile open cannot open the builder until back online.
- Listener leaks found by the audit were fixed in v533.
- Windowed rendering, sharded item details (32 shards, max 4 in
  memory), lazy thumbnails and capped animated previews keep heap
  and DOM bounded — these are strengths, do not regress them.
- Verdict: **no refactor for size alone.** Split a file only when a
  concrete change is blocked or repeatedly breaks neighbours, and
  then extract one self-contained concern (for example toasts or the
  avatar editor) behind the same global contract, with before/after
  tests. A framework or TypeScript migration is not justified:
  runtime speed would be unchanged and conversion risk is high.
