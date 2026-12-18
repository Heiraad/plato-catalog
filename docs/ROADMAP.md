> **Archived initial planning note (2026-12-17).** The shipped site is vanilla JS with no build step; see README.md.

# Plato Catalog Rebuild Roadmap
Date 2026-12-17. Data: 12,320 items, 33 types, Coins 10,968 Pips 1,352, visual tags all rows, images CDN profile.platocdn.com, local images 1.7GB do not host, hotlink CDN thumbnails.

## Goal
Best catalog showcase, mobile desktop web, free hosting GitHub Pages, no backend, no cost.

## Stack decision
SvelteKit static or plain Svelte+Vite prerender. Orama/MiniSearch client search index. Virtual grid. WebP CDN lazy images with width params if supported else CSS size. PWA offline shell, data cached. No Rust/WASM, bottleneck network/images not CPU.

## Data pipeline
Weekly intel refresh already fetches Platopedia dataset. Build script converts catalog JSON to compact shards: items.min.json.gz, search index, type shards. Keep id name type price currency flags info images visual hue motifs animated. Price history append weekly diff. Release first-seen date from our diffs going forward, backfill unknown.

## UX fixes
Grid gallery default, photos visible no click. Filters: type, currency Coins/Pips, price range, flags new/discounted/rare/event/tournament/ranked, color hue, animated, dark/gold. Sort price, name, newest first-seen, discount. Fuzzy search typo tolerant, suggestions. Item drawer with large image, price history, similar items by visual cluster/name tokens, set siblings, copy link, try on profile. Profile builder integrated: banner frame bubble badge slots, save set, share URL state. Collection owned/wishlist localStorage, total value coins/pips, export/import JSON, share link. Compare tray 2-4 items. Mobile bottom filter sheet, desktop sidebar. Keyboard shortcuts. Dark luxury UI, Plato-like.

## Performance budget
First load under 300KB JS+CSS gzip, data shard lazy, LCP under 1.5s mobile, search under 50ms, virtual scroll 60fps, images lazy decode async, CLS zero fixed aspect ratios.

## Phases
1 Data pipeline + compact shards + tests counts/prices.
2 Shell grid search filters sort item drawer.
3 Profile builder integrated + collection + compare.
4 PWA, share links, OG previews static per type/new drop.
5 GitHub Pages deploy, weekly auto update via existing intel refresh diff, rollback snapshot.
6 Polish: animations, empty states, accessibility, Persian/English UI toggle maybe.

## Risks
CDN hotlink policy, image size, dataset format change, trademark: fan-made disclaimer, no Plato logo misuse, data source credit Platopedia.
