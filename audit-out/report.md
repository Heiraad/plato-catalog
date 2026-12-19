# Web Chess Engine Audit

URL: http://127.0.0.1:8137/
When: 2026-12-19T05:24:52.630Z
Result: 1 fail, 5 warn
Categories: general 1p/0w/0f · security 1p/1w/1f · privacy 2p/0w/0f · seo 1p/0w/0f · pwa 3p/0w/0f · compat 0p/1w/0f · perf 2p/1w/0f · a11y 0p/1w/0f · visual 0p/1w/0f

- 390px dir=ltr lang=en DOM=1401 heap=9.5MB imgs=88/119 overflowX=false smallTargets=46 LCP=640ms CLS=0 longTasks=372ms net=40req/1563KB axe=- kbStops=12 shot=/home/hatch/workspace/plato-catalog-rebuild/audit-out/shot-390.png



- pwa: SW=http://127.0.0.1:8137/ caches=2 storage=2.8MB

## Verdicts
- [PASS] (general) Cache versions in sync at v214
- [WARN] (security) Security headers missing: CSP, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, COOP, frame protection (host may not allow setting them; meta CSP/referrer cover part)
- [PASS] (privacy) Third-party origins in HTML: https://profile.platocdn.com, https://heiraad.github.io
- [PASS] (seo) Sitemap 34 URLs, sample all 200
- [PASS] (pwa) PWA manifest installable shape: Plato Catalog, display=standalone, 3 icons
- [WARN] (compat) Cross-engine risk features used: :has(), color-mix/oklch, backdrop-filter, dynamic viewport units, text-wrap balance, 100vh (iOS Safari toolbar jump, prefer dvh), standard scrollbar styling (WebKit lag) (@supports fallbacks present) — verify in real Safari/Firefox, Chromium-only audit cannot prove these
- [PASS] (privacy) No known tracker/analytics origins
- [PASS] (security) No eval/Function/document.write; innerHTML assignments=45 (escape audit + XSS canary decide)
- [FAIL] (security) Exposed file served: .git/config
- [PASS] (perf) Third-party requests 27 (0KB), largest resource 1074KB
- [WARN] (a11y) 390px: 92 controls under 44px design target
- [WARN] (perf) 390px: 63 images served >2.5x display size (wasted bytes)
- [PASS] (perf) 390px: LCP element IMG fetchpriority=high
- [WARN] (visual) 390px: visual baseline missing, created at /tmp/v214vis3/shot-390.png
- [PASS] (pwa) SW registered scope=/ state=activated controlled=true, 2 caches/22 entries
- [PASS] (pwa) Chrome installability: no errors
