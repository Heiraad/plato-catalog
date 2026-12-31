# PlatoDex Quality Engine

Real browser evidence, no invented scores. The site ships zero
dependencies; everything here is dev-only tooling (`package.json`).

## What runs

| Gate | Command | What it proves |
|---|---|---|
| Playwright E2E | `npm run test:e2e` | Catalog boot/search/drawer, desktop hide-show + mobile filter sheet, Profile Builder (incl. hotspot current-value labels), Events, cart add/remove, shop shell, RTL (fa) — desktop 1280, mobile 390, rtl-desktop projects |
| axe a11y | `npm run test:a11y` | No critical/serious WCAG 2 A/AA violations on catalog/profile/events; moderate/minor findings attached to the report, never dropped |
| Lighthouse budgets | `npm run test:lighthouse` | `budget.json` timings/resource sizes (incl. first-party total split from third-party CDN bytes; cold timings reported, repeat-visit timings gated) against a local server, Chromium auto-detected from the Playwright install when CHROME_BIN is unset; exits non-zero on any budget breach |
| CDP soak | `npm run test:soak` | Heap/listener/detached/node growth + long tasks over scroll, drawer, profile/events/cart/search/language cycles (growth vs after-warm baseline; click-to-paint interaction latency is a lab proxy, not field INP) vs `tools/soak-budget.json` |
| Report | `npm run quality:report` | Aggregates `quality-report/` into `quality-report/QUALITY-REPORT.md` (+ JSON), UNVERIFIED for any gate that did not run |

`npm run quality` runs all of it. External hosts are blocked in E2E
specs so results assert the app, not CDN/network weather; local
data loads for real.

## Setup

```sh
npm ci
npx playwright install --with-deps chromium   # or set CHROME_BIN to a system Chromium
npm run quality
```

`BASE_URL=https://heiraad.github.io/plato-catalog/ npm run test:e2e`
tests a deployed copy instead of the local server.

## CI wiring (owner action, one paste)

The automation token has `repo` scope but not `workflow` scope, so
it cannot create `.github/workflows/*` files (GitHub rejects the
push). `docs/github-workflow-quality.yml` is the exact workflow:
copy it to `.github/workflows/quality.yml` in the GitHub web UI
(or any clone with workflow scope) and it runs on push/PR/manual,
uploads `quality-report/` as a build artifact, and fails the run
on any gate breach. Until that paste lands, CI still runs the
existing unit suite + headless-Chrome smoke; the Quality Engine
gates are local/manual and their absence is reported as
UNVERIFIED, never as a pass.

## Honesty rules

- No SonarQube, no composite "100" score: each gate reports its
  own measured numbers against its own budget.
- A gate that did not run is UNVERIFIED in the report, with the
  reason (missing browser, missing dependency, offline).
- Budgets ratchet: tighten `budget.json` / `tools/soak-budget.json`
  only from measured runs, never from targets alone.

## Measured baseline (2026-12-31, local headless shell, v694)

- Playwright: 36 passed / 9 skipped across desktop+mobile+rtl
  (axe tab-contrast false positive documented in the spec; rendered
  blend contrast asserted separately).
- Lighthouse: mobile-cold perf 79-82, resource total 464.5 KB vs
  700 KB budget (gzip serving mirrored from GitHub Pages);
  repeat-visit LCP 41-73 ms mobile / 70-123 ms desktop vs 1,200 ms
  budget; INP UNVERIFIED (field metric).
- Soak: heap 7.38 MB, detached 0, listeners flat over drawer
  cycles, DOM elements 1206->1215, long-task max 225 ms vs
  500 ms ceiling. (CDP Nodes swings thousands on identical DOMs
  after heap snapshots, so elements are the budgeted count.)
- Existing headless-Chrome smoke (`tests/e2e_smoke.py`) locally:
  routes render, animation check timed out under the headless
  shell; CI (full Chrome) is the authority for that check.
