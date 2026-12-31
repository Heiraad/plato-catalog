# PlatoDex Quality Engine

Real browser evidence, no invented scores. The site ships zero
dependencies; everything here is dev-only tooling (`package.json`).

## What runs

| Gate | Command | What it proves |
|---|---|---|
| Playwright E2E | `npm run test:e2e` | Catalog boot/search/drawer, desktop hide-show + mobile filter sheet, Profile Builder (incl. hotspot current-value labels), Events, cart add/remove, shop shell, RTL (fa) — desktop 1280, mobile 390, rtl-desktop projects |
| axe a11y | `npm run test:a11y` | No critical/serious WCAG 2 A/AA violations on catalog/profile/events; moderate/minor findings attached to the report, never dropped |
| Lighthouse budgets | `npm run test:lighthouse` | `budget.json` timings/resource sizes against a local server; exits non-zero on any budget breach |
| CDP soak | `npm run test:soak` | Heap/listener/detached/node growth + long tasks over scroll + drawer cycles vs `tools/soak-budget.json` |
| Report | `npm run quality:report` | Aggregates `quality-report/` into `quality-report/QUALITY-REPORT.md` (+ JSON), UNVERIFIED for any gate that did not run |

Stage A (this commit) lands Playwright E2E + axe; Lighthouse, the
CDP soak extension, the report aggregator and the workflow patch
follow in stage B. `npm run quality` runs all of it once stage B
lands. External hosts are blocked in E2E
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
