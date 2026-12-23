# Changelog

Notable releases of PlatoDex. The live site version is the `?v=`
number in `index.html`, matched by the service worker cache name.

- v454: Astra v453 review fixes: old tabs can load exact versioned JS/CSS from the previous core cache offline (never a substituted version), stale animated-preload completion can no longer delete a newer preload handle, and OPTIONAL network warming moved out of service-worker activate into the idle WARM_OPTIONAL message (activate only copies old files, no network; Data Saver preserved). Behavioral Node lifecycle/race tests fail on v453 code and pass now; design unchanged, real-phone RAM UNVERIFIED.
- v453: stage 5 safe fixes: README architecture corrected to the v443 baseline + v444/v446 limited preload, v445 comment drift renamed, Profile Builder tab/tabpanel semantics, href fallbacks, layout-button label, audio focus rings and invisible 44px touch expansion (painted geometry unchanged). CSS dead-code deletion REJECTED this stage: naive duplicate detection cannot prove media-query safety, so nothing was deleted blindly.
- v452: stage 4 safe fixes: secondary JSON fetches (profile assets, ID colors, events, detail shard/fallback) time out at 12s so stalled networks cannot poison cached promises; service worker claims clients before optional warming and keeps the previous core cache for already-open old tabs (older caches deleted). Same-length data revalidation already treated missing validators as changed. Design unchanged.
- v451: stage 3 safe fixes: nested topbar backdrop blur removed (topbar keeps the one blur, language/cart/Filters keep gradient/border/shadow, no geometry change) and a final guard block re-asserts reduced-transparency/reduced-data/data-saver/reduced-motion after later glass blocks that had outranked them. Screenshot/GPU effect UNVERIFIED on real phone.
- v450: stage 2 safe fixes: fast-fling text-fit queue cleared so detached cards cannot retain DOM/decoded images (body requeue after settle refits current cards) and animated-image preloads are cancellable handles cancelled on ungrant/unwatch/hidden, so superseded multi-MB downloads stop instead of running past the 6/12 cap. Design, cap and v443 baseline unchanged; real-phone RAM UNVERIFIED.
- v449: stage 1 safe fixes: mobile scroll-anchor rule moved global (was desktop-only inside min-width:861px, so one huge mobile scroll could recursively append thousands of items; retested against current footer) and cancelled catalog/Profile Builder preloads release their seen URL so they can retry (bounds unchanged: 3 rows, max 12, concurrency 2, static only). Design and v443 baseline unchanged; real-phone RAM/FPS still owner gate.
- v448: Profile Builder empty gap and forced downward pull fixed in every tab (Identity, Banner, Frame, Chat Bubble, Badge, Your set) from owner v447 phone retest: the compact bar compensation margin (expanded tabs 89px minus compact 56px = 33px, plus the 13px editor gap = 46px empty area under the tab bar) is removed so only the normal 13px section spacing remains; compact toggle anchor/settle scrollBy, keyboard-close restore to the pre-keyboard pixel, and downward field align are all removed, so focus, resize, tab switch, keyboard open/close and typing never pull manual scroll down in any tab. Design, preview apply, compact scroll-hide scope, v443 baseline and v444/v446 preload unchanged.
- v447: Identity keyboard empty-space/forced-scroll fix from owner phone screenshots: Username/Bio no longer add the full keyboard-height --pb-kb-pad under Profile Builder (the giant black area under the form/Default White and footer pulled up after close), Identity align only fixes real clipping and never pin-to-bottom forces the page down, and a manual scroll while typing survives Username/Bio switching and visualViewport resize. Keyboard close restores the active Identity panel in flow. Textareas, preview, tabs, compact bar, v443 scroll/image baseline and v444/v446 preload experiments unchanged.
- v446: Profile Builder preview apply priority on top of v445 picker preload experiment: selecting any Banner/Frame/Chat Bubble/Badge item (including shuffle and deselect) cancels picker preload first, so preload never blocks or delays preview apply; expensive animated banner poster-first behavior preserved. E2E now measures per-slot preview apply latency, summary/set-value correctness, rapid item switching, and animated banner poster presence.
- v445: EXPERIMENTAL conservative Profile Builder picker image preload at owner request, same safety limits as v444: static Banner/Frame/Chat Bubble/Badge thumbs for only the next 3 unrendered rows (max 12) preload at low priority with max 2 concurrent, paused/cancelled during a fast fling and resumed after velocity settles, generation-cancelled on picker tab/search/sort/view change, skipped under Data Saver/reduced data. Prices are local text and need no preload. Tiles stay lazy, weserv path and animated behavior unchanged, DOM cap/document height/design/compact bar unchanged. Rollback is removing the picker preload block and its call sites to return to exact v444 behavior; Brave phone verdict pending owner test.
- v444: EXPERIMENTAL conservative catalog image preload ahead on top of the phone-verified v443 baseline, owner approved: static thumbs for only the next 3 unrendered rows (max 12, mobile 6) preload at low priority with max 2 concurrent, paused/stopped during a fast fling and resumed after velocity settles, generation-cancelled on filter/search/tab change, skipped under Data Saver/reduced data. Catalog thumbs stay lazy, weserv path and 200px animated-poster preload unchanged, DOM cap/document height/footer-hidden behavior unchanged. Rollback is removing the preload block and its call sites to return to exact v443 behavior; Brave phone verdict pending owner test.
- v443: v435 phone-safe baseline restored after owner reported v442 still went black on Brave/Android fast scroll (v436/v438/v442 REJECTED on real phone, v435 did not): bisect reverted every v436 scroll/image suspect, exact spacers/jump window/long rendered runway/bounded spacer recycling, eager catalog thumbs, direct-CDN thumb bypass, 900px animated-poster preload, next-24 image warm-up, no-fade thumb paint and two-badge fit; v435 incremental window (900px append, -500px prepend, page-batch trimming, weserv lazy thumbs, 200px poster preload) is back exactly. Footer/Load more now stay hidden until the true catalog end by visibility only. Kept from v436: exact badge/price row geometry and near-opaque moving filter sheet; fling fit/animation deferral kept. Design/Hide filters/mobile sheet unchanged.
- v442: hard DOM cap enforcement after append/prepend trims from the side farther from the viewport; bounded-height architecture otherwise unchanged, v439-v441 never deployed because CI caught cap overflow.
- v441: append/prepend pause while the bounded window is full and rendered runway is enough, so the 72/96 DOM cap holds during flings; v439/v440 architecture otherwise unchanged, neither deployed because CI caught cap overflow.
- v440: DOM cap hard limit in the bounded catalog window (trim buffers fall back when the 72/96 cap would be exceeded); v439 bounded-height architecture otherwise unchanged, never deployed because CI caught the cap overflow.
- v439: bounded-height catalog window restored from the v435 baseline after the owner reported v438 still went black on Brave/Android fast scroll (v435 did not): the v436/v438 exact-spacer architecture (~1.86Mpx document, jump/synchronous window rebuild) is removed; no bottom spacer, top spacer capped at 16000px and recycled with scroll compensation, incremental append/prepend with 6000px/2400px rendered runway keeps Load more/footer below the fling until the true end, DOM cap and design/Hide filters/mobile sheet unchanged. Direct small-preview CDN thumbs, eager near-viewport thumbs, exact badge/price rows and near-opaque moving filter sheet from v436 are kept.
- v438: black fast-fling viewport fixed from the owner Brave video: unrendered catalog rows now use spacer elements outside the grid instead of ~1.86Mpx of padding inside it, so the grid layer stays window-sized; fling velocity is tracked synchronously and a fast scroll rebuilds the bounded window in the scroll event before paint instead of in a rAF queued behind card/image/fit work; exact text fit, animation-cap scan and image warm-up wait out the fling, and eager thumbs are capped around the viewport. Footer still only after the last row, DOM cap unchanged, design/Hide filters/mobile sheet unchanged.
- v437: Persian label orthography fixed at owner correction: footer/category labels now use standard ZWNJ forms (بنر‌ها، قاب‌ها، تم‌چت‌ها، نشان‌ها، رویداد‌ها), with the same joined-ها fix applied to visible filter, search, sort, and keyboard labels. Design and layout unchanged. GEMINI.md now states its Gemini-only scope explicitly so its review context is not mistaken for instructions to other agents.
- v436: fast-scroll catalog root fix from the owner phone video: the windowed grid now carries exact top and bottom spacers for unrendered rows, so total scroll height is the real catalog height and Load more/footer only appear after the last row instead of mid-scroll; a fling landing outside the rendered window rebuilds one bounded window at the scroll position, append keeps a 1600px runway, and row-sized trimming keeps the DOM cap during fast scroll. Small 350x250 previews load direct from the Plato CDN instead of paying a weserv proxy hop (large banner/table/theme art still resized), catalog-window thumbs load eagerly at low priority, animated posters preload 900px ahead with the 6/12 visible-animation cap unchanged, and the next 24 thumbs warm the HTTP cache at low priority. Grid thumbs paint on decode without the opacity fade, badge/price rows are exact-height single-line so async text fit cannot grow into the next row, and the moving filter sheet is near-opaque so the changing grid cannot ghost through Apply/close. Design, Hide filters, mobile sheet and deterministic closing unchanged.
- v435: desktop Hide/Show filters finalized as a permanent feature at owner request; design and behavior unchanged from the v427-v431 result (cards take the full width when hidden, selected filters stay active with the small red count badge, choice remembered on the device, no refresh ghost/jump, mobile bottom sheet unchanged, deterministic Opera-safe closing kept).
- v434: report center no-account path: Share report (Web Share, send to Heiraad on Discord) and Copy report are the main actions, GitHub issue is secondary and labelled as needing a GitHub account, clear debug data is a quiet text action, singular/plural error and action counts, sticky modal head so close stays visible, and no keyboard autofocus on touch so the buttons are not covered on open.
- v433: hybrid report center: footer Report a bug opens a modal with a Report ID; the user describes the problem and version, browser, viewport, sanitised page, recent generic actions and recent JS/rejection/resource/console errors are attached automatically from a local-only 20+20 session ring buffer. Nothing is sent until the user copies the report or opens the prefilled GitHub bug form; search text, username, bio, avatar, cart contents and profile parameters are never recorded or included, and debug data can be cleared in the modal. All five languages, focus trap/inert/Escape, shortcuts blocked behind the modal.
- v432: Cloudflare Web Analytics installed on the main page and category pages (lightweight deferred beacon, no cookies) so daily/weekly/monthly visits and countries can be measured; CSP opened only for static.cloudflareinsights.com and cloudflareinsights.com.
- v431: Opera filter close fixed: desktop Hide filters now collapses the column with inline final geometry instead of relying only on the grid-track/visibility transition Opera could leave painted, and the mobile filter sheet closes immediately on X/Apply/scrim/Escape/swipe instead of waiting for history.back() + popstate, with a guard so a fast reopen is not closed by the late traversal. Inline geometry is catalog-only and cleared on Show/mobile, so Profile, Events, and the bottom sheet are untouched.
- v430: refresh ghost double page fixed (catalog layout paints once, complete: no skeleton/half-sidebar shell, filters built before first paint, data-ready after first render) plus external v426 audit proven bugs: scroll-anchor P0 that could build all 12,320 cards in one long task, search debounce lost on quick tab switch, removed #type= filter resurrecting on refresh, GIF color-table skip formula, avatar blob URL revoked under undo history, global shortcuts active behind the avatar editor, shared-cart preview building both 200-row lists and merge lost on storage-quota failure, duplicate monolith details fallback, profile-assets retry after invalid JSON, static images entering the animation queue, Events depending on catalog load, language-button accessible name, star semantics, real upload button.
- v429: refresh ghost fixed: the desktop Hide/Show filters button no longer paints alone on the blank loading page, and the remembered hidden state is applied by the boot script before first paint with no layout/sidebar transition before data is ready, so nothing flashes, slides, or jumps on refresh.
- v428: desktop Hide/Show filters active-count badge no longer stretches into a full-width red bar over the button (the .ghost.small hit-area ::after in styles-views.css overrode the pseudo badge at equal specificity); the count is now a real element, a small red pill at the button corner with its number visible, and the count is in the button accessible name.
- v427: experimental desktop filter hide/show toggle in the catalog result bar (the same button reverts it, filter state is kept, choice remembered on the device, mobile bottom sheet unchanged).
- v426: audio player time no longer ghosts: the label is current / total for the whole life of the player (it used to flash the total in on metadata, then timeupdate dropped it back to current only), with the full-width placeholder from first paint so nothing jumps.
- v425: exhaustive audit fixes with no design change: redo cleared on shared/cross-tab profile paths, avatar editor detects real animation from file bytes (static WebP/GIF crop, APNG keeps motion) and resize preserves the edit, profile hash no longer overwrites cart/drawer entries, filter-clear undo restores currency/reverse/sort note, cart save failures roll back and undo respects the cap and concurrent tabs, PNG export fails loudly without profile assets and image loads time out, stopword-only search and leading-zero IDs work, username/bio grapheme caps no longer cut emoji, same-day events stay live, keyboard can reveal the scroll-hidden topbar, language menu Escape/ArrowUp, 44px hit areas, preconnect crossorigin, cart thumbs lazy past 20, smaller runtime image cache (200/40MiB), verify_live covers category pages/sitemap/manifest/404/robots and health seo, CDN check covers image-changed items and fails on unchecked images, category OG version derives from the site version, sitemap lastmod advances when category pages change, blank issues disabled.
- v424: social banner reverted to the old blue Plato Catalog banner on the site, category pages, and README at owner request; full repo audit fixes: favicon now uses the Q PlatoDex icon instead of the official blue Plato logo, broken manifest screenshots removed, issue chooser routes security reports privately, profile health counts renamed to stored_counts, and version-bump instructions completed.
- v423: PlatoDex header wordmark bigger (26px to 29px; 17px to 20px in the 861-1100px desktop-mode range), Dex stays gold.
- v422: original owner-selected PlatoDex social banner (without the FAN-MADE CATALOG top line) now used by the site, category pages, and README, matching the GitHub social preview; preview URLs cache-busted so shares fetch the original banner.
- v421: PlatoDex header wordmark slightly bigger (24px to 26px).
- v420: header icon black square finally gone on phones still holding the old cached image: the transparent dice-and-cards artwork ships under a new filename so no stale black-square copy can be served.
- v419: header icon black padding removed (transparent background, dice and cards float on the header) and the PlatoDex wordmark slightly bigger; also fixes the v418 CI test dependency so the centered app icon deploys.
- v418: phone app icon optically centered and balanced; the dice-and-cards artwork sat left and low, now centered with a slight optical lift for the heavy white dice.
- v417: header wordmark now reads PlatoDex in exact mixed case, with Plato in white and Dex in gold.
- v416: header icon uses a tighter crop, removing the black padding so the dice and catalog cards appear larger in the same header space.
- v415: improved PlatoDex social banner applied and header DEX set in gold; install prompt can be swiped down to dismiss and never reappears in the same browser session.
- v414: project rebranded to PlatoDex across the site header, page titles, manifest, category pages, offline page, PNG credit, and docs. The repository and site URL are unchanged.
- v413: installed app name and short name set to PlatoDex.
- v412: owner-selected Q app icon (white Plato dice holding black-and-gold catalog cards) applied to the 512px, 192px, and maskable icons, distinct from the official Plato app.
- v411: app icons optimized at the same size and appearance (owner approved the preview): 512px icon about 104KB to 24KB, 192px about 25KB to 8KB, maskable 512px about 106KB to 24KB.
- v410: exhaustive audit fixes with no design change: Your set remove buttons work from keyboard, confirm and avatar editor are complete modals, language menu has keyboard support and current state, hidden profile banner no longer starts its expensive animation, redo avatar blobs survive pruning, editor bitmap released on close, toast action stays reachable, set-value pill contrast and announcements fixed, focus rings and touch targets strengthened, Events semantics, 404 keeps query, health profile and source fingerprint backfilled.
- v409: expensive animated banners apply to the profile preview poster-first (static frame instantly, multi-MB animation preloads behind it and swaps in decoded), lower animated banners no longer blank grey while the light-animation cap holds them on their poster, and windowed scroll compensation no longer double-jumps with native scroll anchoring.
- v408: closed compact toolbar matches the dark black Liquid Glass of the search bar, so colourful banner cards no longer bleed through it as a ghost while scrolling.
- v407: Your set Star Skin remove button is the same transparent circle as the other rows; it previously rendered as a grey rectangle.
- v406: open compact search docks at the very top instead of under the sticky preview, so with the keyboard up it no longer sits in the middle/bottom of the screen.
- v405: expanded compact search bar is dark Liquid Glass; tapping search holds the exact pre-tap scroll position through the keyboard slide, so the bar no longer drops to the middle/bottom or ghosts.
- v383: compact search keeps sort beside X; keyboard Back closes only the keyboard, with no scroll restore, jump, or ghost.
- v382: compact search restored to the previous no-side-circles model, keeping the v381 dock fix.
- v379: reverted the v378 experimental lab completely at the owner request, restoring v377 behavior.
## v377 — 2026-12-20

- Profile Builder opens on Identity by default; the currency filter
  shows its selected All pill correctly on first open.
- Plato-matched profile proportions: avatar/frame size and overlap,
  username and chat-bubble position, fixed bubble size, Roboto bubble
  text, and exact optical centering.
- Avatar editor with circular crop, drag, zoom percentage, rotate,
  flip, reset, re-edit, animated-image preservation, and cropped PNG
  download. Username is capped at 12 characters and Bio at 150.
- Cart and menu closing animations no longer ghost; quick-add,
  language, focus-ring, toast, and selected-state polish.
- 349 Python tests, CI, Deploy Pages, and CodeQL green.

## v306 — 2026-12-20

- Two external audits verified claim by claim (v292-v304 in between:
  keyboard ghost/autofill fixes, Liquid Glass filter sheet, pinch
  zoom; v305 was reverted at owner order and is not included).
- Verified fixes: animation detached cleanup, weserv timed breaker,
  drawer freeze, shared-profile boot leak, CSP inline hashes,
  category animation cap, badge hue, service-worker trim/cache
  guards, pipeline parallelism and atomic writes.

## v291 — 2026-12-20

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
