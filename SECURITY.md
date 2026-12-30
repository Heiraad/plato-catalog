# Security Policy

This is a static, fan-made site: no backend, no accounts, no database,
and no secrets in the repository. User data (cart, profile set, avatar)
stays in the visitor's own browser storage (localStorage, plus
IndexedDB for a large avatar). Clearing site data deletes it; the app
treats stored and shared-link values as untrusted and re-validates
them on load, and storage failures degrade to in-memory state instead
of breaking the page.

External services the page talks to (all pinned by the CSP in
`index.html`): Plato's image/audio CDNs (`profile.platocdn.com`,
`game-assets-prod.platocdn.com`), the weserv image-resize proxy
(`images.weserv.nl`, thumbnails only, with the Plato CDN URL as
fallback), and Cloudflare Web Analytics
(`static.cloudflareinsights.com` beacon, reporting to
`cloudflareinsights.com`). The analytics beacon is Cloudflare's
standard privacy-focused script: it sends page-view/performance
timings for aggregate statistics; PlatoDex sends it no cart, profile,
username, bio, avatar or search data, and there are no accounts to
attach it to. Verified 2026-12-29 against the then-current beacon
script (JS 2026.10.1): before sending, it strips the fragment, query
string and any credentials from the page location and referrer it
reports, so a shared-profile or shared-cart hash (username, bio, set
or cart ids) is not included in those fields. That is a property of
Cloudflare's current script, not a PlatoDex guarantee: the script
still runs in page context under the CSP origin above, and a future
Cloudflare change could alter what it sends, so this should be
rechecked if the beacon changes. If any of these services is
unreachable, the catalog core still loads from cache; thumbnails
fall back to the Plato CDN.

Defences in place: a strict CSP (no inline script execution beyond
hash-pinned boot snippets, `object-src 'none'`), HTML-escaping of all
catalog/user text before it reaches `innerHTML`, validated share
links (profile/cart/item hashes are length-capped and every id,
colour and text field is checked against the catalog and format
rules), and schema validation of the catalog data before use. This
is careful design plus regression tests, not a penetration test, and
it does not prove the absence of vulnerabilities.

If you find a security issue (for example XSS through item data or a
shared link), please report it privately through GitHub Security
Advisories:
<https://github.com/Heiraad/plato-catalog/security/advisories/new>
Do not open a public issue for a sensitive report, and do not include
anyone's personal data or credentials in a report.

Only the latest deployed version on GitHub Pages is supported.

Profile picture/video downloads carry an invisible watermark encoding only
the PlatoDex marker and creation minute. It contains no username or personal
data. The avatar-editor crop download is not watermarked.
