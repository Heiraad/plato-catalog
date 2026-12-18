#!/usr/bin/env python3
"""Generate static category SEO pages + sitemap.xml from data/items.json.

One page per catalog type (33 today) under categories/<slug>.html --
deliberately NOT one page per item (12,320 thin pages would be spammy
and unmaintainable). Each page has a canonical URL, Open Graph/Twitter
tags, JSON-LD (CollectionPage + ItemList + BreadcrumbList), the item
count and price summary, and the top items (new first, then rare, then
highest price with 1 Pip ~= 250 Coins for ordering only) linking into
the app at ../#item=<id>. sitemap.xml lists the home page + categories.

Generation is all-or-nothing: every page is built and validated in
memory, written to a staging directory, then swapped into place, so a
failed run keeps the previous categories/ and sitemap.xml. Stale pages
for removed types disappear with the swap.

Usage: python3 build_seo.py [--items data/items.json] [--out-dir .]
"""
import argparse
import collections
import html
import json
import os
import re
import shutil
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import HEALTH_PATH, atomic_write_many, iso_now, update_health

HERE = os.path.dirname(os.path.abspath(__file__))
BASE_URL = "https://heiraad.github.io/plato-catalog/"
TOP_ITEMS = 24
PIP_IN_COINS = 250  # ordering only; totals elsewhere stay separate

CSS = """
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
background:#0a0a0c;color:#f2f0e6;line-height:1.55}
a{color:#d8c690;text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:1100px;margin:0 auto;padding:24px 18px 56px}
header nav{font-size:.9rem;color:#b9b4a3;margin-bottom:18px}
h1{font-size:clamp(1.7rem,4vw,2.6rem);margin:.1em 0 .3em;line-height:1.15}
.lede{color:#cfc9b8;max-width:70ch}
.stats{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0 6px}
.stat{background:#16161c;border:1px solid #2a2a33;border-radius:12px;
padding:10px 16px}
.stat b{display:block;font-size:1.25rem;color:#d8c690}
.stat span{font-size:.82rem;color:#b9b4a3}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));
gap:14px;margin:22px 0}
.card{background:#16161c;border:1px solid #2a2a33;border-radius:14px;
padding:12px;color:#f2f0e6;display:block}
.card:hover{border-color:#d8c690;text-decoration:none}
.card img{width:100%;aspect-ratio:7/5;object-fit:contain;background:#0d0d10;
border-radius:9px}
.card .name{display:block;margin-top:9px;font-weight:600;font-size:.95rem}
.card .price{display:block;color:#d8c690;font-size:.88rem;margin-top:2px}
.card .price.pips{color:#4db2ff}
.grid.wide{grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}
.grid.wide .card img{aspect-ratio:750/330;object-fit:cover}
.card .tag{display:inline-block;font-size:.7rem;letter-spacing:.04em;
text-transform:uppercase;background:#2a2a33;border-radius:99px;
padding:1px 8px;margin-top:6px;color:#cfc9b8}
.cats{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.cats a{background:#16161c;border:1px solid #2a2a33;border-radius:99px;
padding:5px 13px;font-size:.88rem;color:#f2f0e6}
.cats a[aria-current]{border-color:#d8c690;color:#d8c690}
footer{color:#8f8a7a;font-size:.86rem;border-top:1px solid #2a2a33;
margin-top:36px;padding-top:18px}
.cta{display:inline-block;background:#d8c690;color:#171307;font-weight:700;
border-radius:12px;padding:11px 20px;margin:14px 0 4px}
.cta:hover{text-decoration:none;filter:brightness(1.07)}
a:focus-visible{outline:2px solid #d8c690;outline-offset:2px}
""".strip()


def slugify(type_name):
    slug = re.sub(r"[^a-z0-9]+", "-", type_name.lower()).strip("-")
    return slug or "category"


def is_placeholder(item):
    """99999/999999 Coins and 999 Pips mean not-for-sale in the app."""
    return item[3] in (99999, 999999) or (item[4] == 1 and item[3] == 999)


def _unit(n, singular, plural):
    return f"{n:,} {singular if n == 1 else plural}"


def price_label(item):
    if is_placeholder(item):
        return "Not for sale"
    if item[4] == 1:
        return _unit(item[3], "Pip", "Pips")
    if len(item) > 9:
        return f"{_unit(item[3], 'Coin', 'Coins')} / {_unit(item[9], 'Pip', 'Pips')}"
    return _unit(item[3], "Coin", "Coins")


def _sort_value(item):
    if is_placeholder(item):
        return -1  # never "top" by fake price
    coins = item[3] if item[4] == 0 else item[3] * PIP_IN_COINS
    return coins


def top_items(items, limit=TOP_ITEMS):
    """New first, then rare, then highest price, then name (stable)."""
    return sorted(items, key=lambda i: (
        0 if i[5] & 1 else 1,
        1 if is_placeholder(i) else 0,
        0 if i[5] & 4 else 1,
        -_sort_value(i),
        i[1].lower()))[:limit]


def category_stats(items):
    coins = [i[3] for i in items if i[4] == 0 and not is_placeholder(i)]
    pips = [i[3] for i in items if i[4] == 1 and not is_placeholder(i)]
    return {
        "count": len(items),
        "coins": len(coins),
        "pips": len(pips),
        "not_for_sale": sum(1 for i in items if is_placeholder(i)),
        "dual": sum(1 for i in items if len(i) > 9),
        "animated": sum(i[8] for i in items),
        "new": sum(1 for i in items if i[5] & 1),
        "rare": sum(1 for i in items if i[5] & 4),
        "min_coins": min(coins) if coins else None,
        "max_coins": max(coins) if coins else None,
        "min_pips": min(pips) if pips else None,
        "max_pips": max(pips) if pips else None,
    }


def _json_ld(obj):
    text = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    return text.replace("<", "\\u003c")  # no </script>, no <!-- double-escape


PROFILE_TYPES = {"Banner", "Frame", "Chat", "Badge", "Star Skins"}


def display_type(type_name):
    return type_name[7:] if type_name.startswith("Game - ") else type_name


def render_category(type_name, items, all_types, image_base, total_count):
    slug = slugify(type_name)
    disp = display_type(type_name)
    url = f"{BASE_URL}categories/{slug}.html"
    stats = category_stats(items)
    top = top_items(items)
    title = f"{disp} items ({stats['count']:,}) | Plato Catalog"
    price_bits = []
    if stats["min_coins"] is not None:
        lo, hi = stats["min_coins"], stats["max_coins"]
        price_bits.append(f"{lo:,} Coins" if lo == hi else f"{lo:,}-{hi:,} Coins")
    if stats["min_pips"] is not None:
        lo, hi = stats["min_pips"], stats["max_pips"]
        price_bits.append(f"{lo:,} Pips" if lo == hi else f"{lo:,}-{hi:,} Pips")
    description = (
        f"Browse all {stats['count']:,} Plato {disp} items with prices"
        + (f" ({'; '.join(price_bits)})" if price_bits else "")
        + (", colors and animated previews. " if stats["animated"]
           else ", colors and details. ")
        + f"Part of the fan-made Plato Catalog of {total_count:,} items.")
    og_item = next((i for i in top if i[6] and not i[8]), None) or next((i for i in items if i[6] and not i[8]), None)
    og_image = (image_base + og_item[6]) if og_item \
        else BASE_URL + "assets/social-preview.png"
    item_list = {
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": url + "#page", "url": url,
             "name": title, "description": description,
             "isPartOf": {"@id": BASE_URL + "#website"}},
            {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Plato Catalog",
                 "item": BASE_URL},
                {"@type": "ListItem", "position": 2, "name": disp,
                 "item": url}]},
            {"@type": "ItemList", "name": f"Top {disp} items",
             "numberOfItems": stats["count"],
             "itemListElement": [
                 {"@type": "ListItem", "position": n + 1,
                  "name": i[1], "url": f"{BASE_URL}#item={i[0]}"}
                 for n, i in enumerate(top)]},
        ],
    }
    cards = []
    for pos, i in enumerate(top):
        tags = "".join(f'<span class="tag">{t}</span> '
                       for t, bit in (("New", 1), ("Rare", 4),
                                      ("Animated", None))
                       if (i[8] if bit is None else i[5] & bit))
        prio = ' fetchpriority="high"' if pos == 0 else ''
        lazy = '' if pos < 4 else ' loading="lazy"'
        anim = (f' data-anim="{html.escape(image_base + i[6], quote=True)}"'
                if i[8] else '')
        cards.append(
            f'<a class="card" href="../#item={html.escape(i[0], quote=True)}">'
            f'<img{lazy}{prio} decoding="async"{anim} '
            f'alt="{html.escape(i[1], quote=True)}" '
            f'src="{html.escape(image_base + i[6], quote=True)}">'
            f'<span class="name"><bdi>{html.escape(i[1])}</bdi></span>'
            f'<span class="price{" pips" if i[4] == 1 and not is_placeholder(i) else ""}">{html.escape(price_label(i))}</span>'
            f'{tags}</a>')
    nav = "".join(
        f'<a href="{slugify(t)}.html"'
        f'{" aria-current=\"page\"" if t == type_name else ""}>'
        f'{html.escape(display_type(t))}</a>' for t in all_types)
    stat_cells = [(f"{stats['count']:,}", "items")]
    for key, label in (("coins", "priced in Coins"),
                       ("pips", "priced in Pips"),
                       ("not_for_sale", "not for sale"),
                       ("animated", "animated"), ("rare", "rare"),
                       ("dual", "dual-currency")):
        if stats.get(key):
            stat_cells.append((f"{stats[key]:,}", label))
    stats_html = "".join(
        f'<div class="stat"><b>{v}</b><span>{label}</span></div>'
        for v, label in stat_cells)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(description, quote=True)}">
<link rel="canonical" href="{url}">
<link rel="preconnect" href="https://profile.platocdn.com">
<link rel="icon" href="../assets/logo.jpg">
<meta name="theme-color" content="#0a0a0c">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Plato Catalog">
<meta property="og:title" content="{html.escape(title, quote=True)}">
<meta property="og:description" content="{html.escape(description, quote=True)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{html.escape(og_image, quote=True)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{html.escape(title, quote=True)}">
<meta name="twitter:description" content="{html.escape(description, quote=True)}">
<meta name="twitter:image" content="{html.escape(og_image, quote=True)}">
<script type="application/ld+json">{_json_ld(item_list)}</script>
<style>{CSS}</style>
</head>
<body>
<div class="wrap">
<header><nav aria-label="Breadcrumb"><a href="../">Plato Catalog</a> / {html.escape(disp)}</nav></header>
<main>
<h1>Plato {html.escape(disp)} items</h1>
<p class="lede">{html.escape(description)} Search, filter by color and
price, and save items to a cart{", or try them in the profile builder" if type_name in PROFILE_TYPES else ""}.</p>
<a class="cta" href="../#type={slug}">Open in the catalog</a>
<div class="stats">{stats_html}</div>
<h2>Top {html.escape(disp)} items</h2>
<div class="grid{" wide" if type_name == "Banner" else ""}">
{''.join(cards)}
</div>
<h2>All categories</h2>
<nav class="cats" aria-label="All categories">{nav}</nav>
</main>
<footer>Plato Catalog is an independent, fan-made project, not affiliated
with Plato or Platopedia. Item data via Platopedia; images from Plato's
CDN. Prices can change in game.</footer>
</div>
<script>
(()=>{{const imgs=[...document.querySelectorAll('img[data-anim]')];
if(!imgs.length||!('IntersectionObserver' in window))return;
const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const sd=!!(navigator.connection&&navigator.connection.saveData);
const io=new IntersectionObserver(es=>{{for(const e of es){{const im=e.target;
if(e.isIntersecting&&!document.hidden){{
 if(!im.getAttribute('src'))im.src=im.dataset.anim;
 if(rm||sd){{im.crossOrigin='anonymous';im.onload=()=>{{try{{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);im.src=c.toDataURL();io.unobserve(im)}}catch(_e){{}}}}}}
}}else if(!e.isIntersecting&&im.getAttribute('src'))im.removeAttribute('src');
}}}} ,{{rootMargin:'100px 0px'}});
imgs.forEach(im=>{{im.removeAttribute('src');io.observe(im)}});
document.addEventListener('visibilitychange',()=>{{imgs.forEach(im=>{{if(document.hidden)im.removeAttribute('src');else{{io.unobserve(im);io.observe(im)}}}})}});
}})();
</script>
</body>
</html>
"""


def render_sitemap(slugs, lastmod):
    urls = [(BASE_URL, "1.0")] + [
        (f"{BASE_URL}categories/{slug}.html", "0.8") for slug in slugs]
    body = "\n".join(
        f"  <url>\n    <loc>{url}</loc>\n    <lastmod>{lastmod}</lastmod>\n"
        f"    <changefreq>weekly</changefreq>\n"
        f"    <priority>{priority}</priority>\n  </url>"
        for url, priority in urls)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            f"{body}\n</urlset>\n")


def sync_hardcoded_counts(out_dir, count):
    """Keep the marketing count in index.html/manifest in step with data,
    so the weekly refresh never leaves a stale item count behind."""
    pretty = f"{count:,}"
    for name in ("index.html", "manifest.webmanifest", "README.md"):
        path = os.path.join(out_dir, name)
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8") as f:
            text = f.read()
        new = re.sub(r"(?<![\d,])[\d,]+( Plato items)",
                     rf"{pretty}\g<1>", text)
        new = re.sub(r"(Search )[\d,]+( items)",
                     rf"\g<1>{pretty}\g<2>", new)
        new = re.sub(r"(badge/items-)[\d%2C]+(-informational)",
                     rf"\g<1>{pretty.replace(',', '%2C')}\g<2>", new)
        if new != text:
            atomic_write_many([(path, new, None)])


def build_seo(items_path, out_dir, health_path=HEALTH_PATH):
    with open(items_path, encoding="utf-8") as f:
        data = json.load(f)
    types, items, meta = data["types"], data["items"], data["meta"]
    by_type = collections.defaultdict(list)
    for item in items:
        by_type[types[item[2]]].append(item)
    slugs = [slugify(t) for t in types]
    if len(set(slugs)) != len(slugs):
        raise ValueError(f"category slug collision: {slugs}")
    if set(by_type) != set(types):
        raise ValueError("types list and items disagree")

    pages = {}
    for type_name in types:
        page = render_category(type_name, by_type[type_name], types,
                               meta["image_base"], meta["count"])
        slug = slugify(type_name)
        canonical = f'<link rel="canonical" href="{BASE_URL}categories/{slug}.html">'
        if canonical not in page or "application/ld+json" not in page:
            raise ValueError(f"SEO page validation failed: {type_name}")
        pages[slug + ".html"] = page
    match = re.match(r"(\d{4}-\d{2}-\d{2})",
                     str(meta.get("site_last_updated") or ""))
    lastmod = match.group(1) if match else iso_now()[:10]
    sitemap = render_sitemap(slugs, lastmod)
    if sitemap.count("<url>") != len(types) + 1:
        raise ValueError("sitemap URL count mismatch")

    categories_dir = os.path.join(out_dir, "categories")
    staging = tempfile.mkdtemp(prefix=".categories-", dir=out_dir)
    backup = None
    try:
        for name, page in pages.items():
            with open(os.path.join(staging, name), "w",
                      encoding="utf-8") as f:
                f.write(page)
        if os.path.isdir(categories_dir):
            backup = tempfile.mkdtemp(prefix=".categories-old-", dir=out_dir)
            os.rmdir(backup)
            os.replace(categories_dir, backup)
        try:
            os.replace(staging, categories_dir)
            staging = None
            atomic_write_many([(os.path.join(out_dir, "sitemap.xml"),
                                sitemap, None)])
        except BaseException:
            if backup and os.path.isdir(backup):
                shutil.rmtree(categories_dir, ignore_errors=True)
                os.replace(backup, categories_dir)
                backup = None
            raise
    finally:
        if staging and os.path.isdir(staging):
            shutil.rmtree(staging, ignore_errors=True)
        if backup and os.path.isdir(backup):
            shutil.rmtree(backup, ignore_errors=True)

    sync_hardcoded_counts(out_dir, meta["count"])
    if health_path:
        update_health("seo", {
            "status": "ok", "built_at": iso_now(),
            "categories": len(types), "sitemap_urls": len(types) + 1,
            "items": meta["count"],
            "catalog_fingerprint": meta.get("catalog_fingerprint"),
        }, path=health_path)
    return {"categories": len(types), "slugs": slugs,
            "sitemap_urls": len(types) + 1, "lastmod": lastmod}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--items", default=os.path.join(HERE, "data", "items.json"))
    ap.add_argument("--out-dir", default=HERE)
    ap.add_argument("--health", default=None)
    ap.add_argument("--no-health", action="store_true")
    args = ap.parse_args(argv)
    health = None if args.no_health else (
        args.health or (HEALTH_PATH
                        if os.path.abspath(args.out_dir) == HERE else None))
    try:
        result = build_seo(args.items, args.out_dir, health_path=health)
    except (OSError, ValueError, KeyError) as e:
        print(f"ERROR: SEO build failed, previous pages kept: {e}",
              file=sys.stderr)
        return 1
    print(f"wrote {result['categories']} category pages under "
          f"{os.path.join(args.out_dir, 'categories')}/ and sitemap.xml "
          f"({result['sitemap_urls']} urls, lastmod {result['lastmod']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
