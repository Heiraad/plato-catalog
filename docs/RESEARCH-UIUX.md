> **Historical baseline (v16).** Current site is far ahead; see README.md.

# UI/UX Research and Applied System

Date: 2026-12-17. Scope: Plato Catalog (catalog grid, filters, collection, profile builder), 5 languages EN/FA/ES/FR/AR.

## Findings

### 1. Visual hierarchy
- One dominant element per region: result count and profile name at the large step, section titles at base, meta at extra-small. Before, headings sat at 15/16/18/19/20/24/25/30px with no system, so nothing clearly led.
- Color is reserved for meaning: gold = selection/value, blue = Pips, muted grey = meta, item art provides the rest. NEW badge is muted grey, not red, so 42 new items do not shout over the art.
- Alignment: one axis per card (start-aligned text, logical properties so RTL mirrors cleanly), centered axis on the profile card like the game.

### 2. Golden ratio (phi = 1.618) as the spacing/type engine
- Spacing scale: 5, 8, 13, 21, 34, 55px. Each step is the previous x1.618 (Fibonacci rounding), so gaps feel related instead of arbitrary. Applied: topbar/layout padding 21, grid gap 13, card padding 13, section margin 21, profile layout gap 34.
- Type scale: 12, 13, 16, 21, 34px. Body 16, result count and brand 21, meta 12. Profile name 28 sits between 21 and 34 because it must fit long usernames.
- Proportions: profile builder split is 38.2% preview / 61.8% editor (1/phi and 1/phi^2). Banner crop is 2.618:1 (phi^2), close to the game's wide banner and to Platopedia's card. Card thumb stays 4:3 because item art is authored near that ratio; forcing phi there would crop art.
- Radius scale: 8, 13, 21px. Pills only for tags, segmented controls and primary actions.
- Honest limit: phi is a consistency tool here, not magic. It earns its place by replacing ~15 ad-hoc values with 6 related ones.

### 3. Icon system
- One size scale: 13 (inline meta), 21 (currency icons everywhere: cards, drawer, filters, totals, summary), 34 (badge art, mobile logo), 55 (desktop logo).
- Real Plato coin/pip/logo assets only; no emoji as UI icons. Removed dice emoji from Shuffle and the person emoji avatar (now the white Plato logo). Check/heart/close glyphs remain as text symbols with labels, never icon-only meaning.
- Currency icons are identical size in every context, so price scanning is one learned pattern.

### 4. Grid and skeleton
- Catalog grid: auto-fill minmax(168px,1fr) desktop, 2 columns mobile, gap 13 (8 mobile). 120 cards per page with infinite scroll keeps DOM bounded.
- Skeleton placeholders now match the real card footprint (4:3 thumb plus text block, min-height 260/220px) with shimmer, so layout does not jump when data lands. Reduced-motion disables shimmer and transitions.
- Filters sidebar 272px sticky; hidden in Profile Builder so the builder gets the full width (one job per screen).

### 5. Touch targets and contrast
- All interactive controls min-height 44px (WCAG 2.5.8 target size, Apple HIG): tabs, segmented buttons, chips, checkboxes (21px box inside a 44px row), hue and ID-color swatches 44x44, star buttons, language select.
- Contrast measured: text #ececec on card #16161a = 15.3:1; muted #a8a8b3 on bg #0a0a0c = about 8:1; gold2 #d8c690 on card = 10.7:1; pip blue #4db2ff on card = 7.8:1; badge text on grey = 8.0:1. All pass WCAG AA for small text (4.5:1).
- Focus-visible outline on every control; keyboard: / search, 1/2/3 views, Esc close.

### 6. Internationalization
- EN, ES, FR left-to-right; FA, AR right-to-left with dir switching and CSS logical properties (margin-inline, inset-inline) so layout mirrors without duplicate styles.
- Selector is a native dropdown (EN/FA/ES/FR/AR with native names), persisted in localStorage. A cycle button hides 3 of 5 languages; a dropdown shows all.
- All UI strings translated: nav, filters, sort, drawer, collection, profile builder labels/placeholders, toasts, counts with templates, flag badges, currency names. Item names/types stay official English (they are proper nouns from the game).
- Numbers use Intl locale formatting per language. Fonts: Inter (EN/ES/FR), Vazirmatn (FA), Noto Sans Arabic (AR).
- ES/FR strings run 20-30% longer than EN, so tabs and buttons wrap instead of clipping; Arabic/FA need the taller line-height already in body (1.55).

## Applied in v16
- 5-language i18n with dropdown, persistence, RTL for FA/AR, localized dynamic strings and numbers.
- Golden spacing/type/icon/radius variables; layout, grid, card and profile proportions retuned to them.
- 44px touch targets across controls and swatches.
- Muted text lightened for contrast headroom.
- Emoji icons removed from Shuffle and avatar.
- Skeleton footprint matched to cards.

## Future
- Type and hue names localized once official Plato translations are confirmed (do not invent).
- Virtualized grid if page size grows past 120; image CDN resizing for thumbs.
- Light theme only if item art legibility is tested per-slot (Platopedia offers it; dark matches the game).
- Price history sparkline in drawer when weekly snapshots accumulate.
