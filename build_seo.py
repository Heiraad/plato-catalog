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
import base64
import collections
import hashlib
import html
import json
import os
import re
import shutil
import sys
import tempfile
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import (HEALTH_PATH, atomic_write_many, iso_now,
                            safe_uri, update_health)

HERE = os.path.dirname(os.path.abspath(__file__))
BASE_URL = "https://heiraad.github.io/plato-catalog/"
TOP_ITEMS = 24
PIP_IN_COINS = 250  # ordering only; totals elsewhere stay separate

CSS = """
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
background:#0a0a0c;color:#EAE8EF;line-height:1.55}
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
padding:12px;color:#EAE8EF;display:block}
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
padding:5px 13px;font-size:.88rem;color:#EAE8EF}
.cats a[aria-current]{border-color:#d8c690;color:#d8c690}
footer{color:#8f8a7a;font-size:.86rem;border-top:1px solid #2a2a33;
margin-top:36px;padding-top:18px}
.cta{display:inline-block;background:#d8c690;color:#171307;font-weight:700;
border-radius:12px;padding:11px 20px;margin:14px 0 4px}
.cta:hover{text-decoration:none;filter:brightness(1.07)}
a:focus-visible{outline:2px solid #d8c690;outline-offset:2px}
.fa-name{color:#d8c690;font-size:.62em;font-weight:600}
""".strip()


HYPE_ICON_AMOUNTS = {100, 1000, 7500, 20000, 100000, 250000, 1000000}


def hype_icon(item, type_name):
    if type_name != "Hype":
        return None
    try:
        amount = int(str(item[1]).split()[0])
    except (ValueError, IndexError):
        return None
    return f"../assets/hype/hype-{amount}.webp" if amount in HYPE_ICON_AMOUNTS else None


def slugify(type_name):
    slug = re.sub(r"[^a-z0-9]+", "-", type_name.lower()).strip("-")
    return slug or "category"


def _valid_prices(item):
    """[(price, currency)] with placeholders removed, like app.js:
    99999/999999 Coins and 999 Pips are placeholder markers, never
    a real single-item price. A dual item stays buyable through
    its other currency."""
    prices = [(item[3], item[4])]
    if len(item) > 9:
        prices.append((item[9], 1 if item[4] == 0 else 0))
    return [(price, cur) for price, cur in prices
            if not (price in (99999, 999999) if cur == 0
                    else price == 999)]


def is_placeholder(item):
    return not _valid_prices(item)


def _unit(n, singular, plural):
    return f"{n:,} {singular if n == 1 else plural}"


def price_label(item, bundle_ids=None):
    prices = _valid_prices(item)
    if not prices:
        if (item[4] == 1 and item[3] == 999) or \
                (len(item) > 9 and item[9] == 999):
            return ("Bundle exclusive" if bundle_ids
                    and item[0] in bundle_ids else "Price unavailable")
        return "Not for sale"
    return " / ".join(
        _unit(price, "Pip", "Pips") if cur == 1
        else _unit(price, "Coin", "Coins") for price, cur in prices)


def _sort_value(item):
    prices = _valid_prices(item)
    if not prices:
        return -1  # never "top" by fake price
    return min(price if cur == 0 else price * PIP_IN_COINS
               for price, cur in prices)


def top_items(items, limit=TOP_ITEMS):
    """New first, then rare, then highest price, then name (stable)."""
    return sorted(items, key=lambda i: (
        0 if i[5] & 1 else 1,
        1 if is_placeholder(i) else 0,
        0 if i[5] & 4 else 1,
        -_sort_value(i),
        i[1].lower()))[:limit]


def category_stats(items):
    coins = [price for i in items for price, cur in _valid_prices(i)
             if cur == 0]
    pips = [price for i in items for price, cur in _valid_prices(i)
            if cur == 1]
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


# v685 Persian category names (mirror TYPE_FA in app.js): category
# pages keep English SEO title/h1 and carry the Persian name beside it.
TYPE_FA = {
    "Badge": "نشان", "Banner": "بنر", "Frame": "قاب", "Chat": "تم چت",
    "Game - Pool (Cue)": "چوب بیلیارد", "Bundle": "باندل",
    "Game - Ocho": "اوچو", "Game - Bowling": "بولینگ",
    "Game - Pool (Table)": "میز بیلیارد",
    "Game - Table Soccer (Team)": "مهره فوتبال",
    "Game - Table Soccer (Stadium)": "زمین فوتبال",
    "Game - Ludo": "منچ", "Game - Match Monsters": "مچ مانستر",
    "Game - Cup Pong": "کاپ‌پونگ", "Game - Dice Party": "دایس پارتی",
    "Game - Basketball": "بسکتبال",
    "Game - 4 in a Row (Token)": "مهره دوز چهارتایی",
    "Game - Pool (Effect)": "افکت بیلیارد", "Game - Bingo": "بینگو",
    "Game - Skeeball (Ball)": "توپ اسکی‌بال",
    "Game - Carrom (Striker)": "مهره کارم",
    "Game - Dominoes (Tile)": "مهره دومینو",
    "Game - Carrom (Table)": "میز کارم",
    "Game - 4 in a Row (Theme)": "تم دوز چهارتایی",
    "Game - Skeeball (Theme)": "تم اسکی‌بال", "Game - Card": "کارت",
    "Game - Dominoes (Mat)": "زمین دومینو", "Hype": "هایپ",
    "Game - Brawlbots": "تانک", "Game - Legions": "لژیون",
    "Game - Archery": "تیراندازی با کمان", "Star Skins": "استار اسکین",
    "Game - Werewolf": "وولف",
}


def fa_name(type_name):
    fa = TYPE_FA.get(type_name)
    return (f' <span class="fa-name" lang="fa" dir="rtl">{html.escape(fa)}</span>'
            if fa else "")


# v696 audit P2-07: category pages were English-only template text
# (lede, CTA, stats, tags, prices, footer) for fa/es/fr/ar visitors
# landing from search. The static HTML stays English -- SEO title,
# meta/OG description, h1 and JSON-LD are preserved verbatim -- and
# a small inline script swaps the template strings to the visitor's
# stored plato-lang (same key the app uses) or browser language.
# Category names keep the v685 English + Persian pairing; the
# Persian name is hidden for es/fr/ar where it is just noise.
CAT_LANGS = ("en", "fa", "es", "fr", "ar")
CAT_I18N = {
    "en": {
        "breadcrumb": "Breadcrumb", "cta": "Open in the catalog",
        "statItems": "items", "statCoins": "priced in Coins",
        "statPips": "priced in Pips", "statNfs": "not for sale",
        "statAnimated": "animated", "statRare": "rare",
        "statDual": "dual-currency", "allCategories": "All categories",
        "tagNew": "New", "tagRare": "Rare", "tagAnimated": "Animated",
        "coin": "Coin", "coins": "Coins", "pip": "Pip", "pips": "Pips",
        "notForSale": "Not for sale",
        "bundleExclusive": "Bundle exclusive",
        "priceUnavailable": "Price unavailable",
        "footer": ("PlatoDex is an independent, fan-made project, not "
                   "affiliated with Plato or Platopedia. Item data via "
                   "Platopedia; images from Plato's CDN. Prices can "
                   "change in game."),
    },
    "fa": {
        "breadcrumb": "مسیر راهنما", "cta": "باز کردن در کاتالوگ",
        "statItems": "آیتم", "statCoins": "با قیمت کوین",
        "statPips": "با قیمت پیپ", "statNfs": "فروشی نیست",
        "statAnimated": "متحرک", "statRare": "کمیاب",
        "statDual": "دو ارزی", "allCategories": "همه دسته‌ها",
        "tagNew": "جدید", "tagRare": "کمیاب", "tagAnimated": "متحرک",
        "coin": "کوین", "coins": "کوین", "pip": "پیپ", "pips": "پیپ",
        "notForSale": "فروشی نیست",
        "bundleExclusive": "اختصاصی باندل",
        "priceUnavailable": "قیمت نامشخص",
        "footer": ("PlatoDex پروژه‌ای مستقل و هواداری است و وابسته به "
                   "Plato یا Platopedia نیست. داده‌های آیتم از Platopedia "
                   "و تصاویر از CDN پلاتو است. قیمت‌ها ممکن است در بازی "
                   "تغییر کنند."),
    },
    "es": {
        "breadcrumb": "Ruta de navegación", "cta": "Abrir en el catálogo",
        "statItems": "objetos", "statCoins": "con precio en monedas",
        "statPips": "con precio en Pips", "statNfs": "no está a la venta",
        "statAnimated": "animados", "statRare": "raros",
        "statDual": "doble moneda", "allCategories": "Todas las categorías",
        "tagNew": "Nuevo", "tagRare": "Raro", "tagAnimated": "Animado",
        "coin": "Moneda", "coins": "Monedas", "pip": "Pip", "pips": "Pips",
        "notForSale": "No está a la venta",
        "bundleExclusive": "Exclusivo del paquete",
        "priceUnavailable": "Precio no disponible",
        "footer": ("PlatoDex es un proyecto independiente hecho por fans, "
                   "sin afiliación con Plato ni Platopedia. Datos de "
                   "objetos vía Platopedia; imágenes del CDN de Plato. "
                   "Los precios pueden cambiar en el juego."),
    },
    "fr": {
        "breadcrumb": "Fil d'Ariane", "cta": "Ouvrir dans le catalogue",
        "statItems": "objets", "statCoins": "prix en pièces",
        "statPips": "prix en Pips", "statNfs": "non vendus",
        "statAnimated": "animés", "statRare": "rares",
        "statDual": "double monnaie", "allCategories": "Toutes les catégories",
        "tagNew": "Nouveau", "tagRare": "Rare", "tagAnimated": "Animé",
        "coin": "Pièce", "coins": "Pièces", "pip": "Pip", "pips": "Pips",
        "notForSale": "Non vendu",
        "bundleExclusive": "Exclusif au pack",
        "priceUnavailable": "Prix indisponible",
        "footer": ("PlatoDex est un projet indépendant fait par des fans, "
                   "non affilié à Plato ou Platopedia. Données des objets "
                   "via Platopedia ; images du CDN de Plato. Les prix "
                   "peuvent changer dans le jeu."),
    },
    "ar": {
        "breadcrumb": "مسار التنقل", "cta": "فتح في الكتالوج",
        "statItems": "عنصرًا", "statCoins": "مسعّرة بالعملات",
        "statPips": "مسعّرة بالنقاط", "statNfs": "غير معروض للبيع",
        "statAnimated": "متحرك", "statRare": "نادر",
        "statDual": "عملتان", "allCategories": "كل الفئات",
        "tagNew": "جديد", "tagRare": "نادر", "tagAnimated": "متحرك",
        "coin": "عملة", "coins": "عملات", "pip": "نقطة", "pips": "نقاط",
        "notForSale": "غير معروض للبيع",
        "bundleExclusive": "حصري للحزمة",
        "priceUnavailable": "السعر غير متاح",
        "footer": ("PlatoDex مشروع مستقل من صنع المعجبين، غير تابع لـ "
                   "Plato أو Platopedia. بيانات العناصر عبر Platopedia "
                   "والصور من CDN الخاص بـ Plato. قد تتغير الأسعار داخل "
                   "اللعبة."),
    },
}


def _price_bits(lang, stats):
    """Localized 'lo-hi Coins; lo-hi Pips' summary for the lede."""
    t = CAT_I18N[lang]
    bits = []
    if stats["min_coins"] is not None:
        lo, hi = stats["min_coins"], stats["max_coins"]
        bits.append(f"{lo:,} {t['coins']}" if lo == hi
                    else f"{lo:,}-{hi:,} {t['coins']}")
    if stats["min_pips"] is not None:
        lo, hi = stats["min_pips"], stats["max_pips"]
        bits.append(f"{lo:,} {t['pips']}" if lo == hi
                    else f"{lo:,}-{hi:,} {t['pips']}")
    return bits


def _lede(lang, disp, stats, total_count, profile_type):
    """Visible lede in one language. English is byte-identical to the
    pre-v696 text (it is also the meta description); the other four
    mirror it. The English type name is bidi-isolated in fa/ar."""
    count, total = f"{stats['count']:,}", f"{total_count:,}"
    bits = _price_bits(lang, stats)
    bit = f" ({'; '.join(bits)})" if bits else ""
    anim = bool(stats["animated"])
    if lang == "en":
        return (f"Browse all {count} Plato {disp} items with prices{bit}"
                + (", colors and animated previews. " if anim
                   else ", colors and details. ")
                + f"Part of the fan-made PlatoDex catalog of {total} items. "
                + "Search, filter by color and price, and save items to "
                  "a cart"
                + (", or try them in the profile builder"
                   if profile_type else "") + ".")
    if lang == "fa":
        return (f"همهٔ {count} آیتم \u2068{disp}\u2069 پلاتو با قیمت‌ها{bit}، "
                f"رنگ‌ها و {'پیش‌نمایش متحرک' if anim else 'جزئیات'}. "
                f"بخشی از کاتالوگ هواداری PlatoDex با {total} آیتم. "
                "جستجو کنید، بر اساس رنگ و قیمت فیلتر کنید و آیتم‌ها را "
                "در سبد ذخیره کنید"
                + ("، یا آن‌ها را در ساخت پروفایل امتحان کنید"
                   if profile_type else "") + ".")
    if lang == "es":
        return (f"Explora los {count} objetos {disp} de Plato con "
                f"precios{bit}, colores y "
                f"{'vistas previas animadas' if anim else 'detalles'}. "
                f"Parte del catálogo de fans PlatoDex con {total} objetos. "
                "Busca, filtra por color y precio y guarda objetos en un "
                "carrito"
                + (", o pruébalos en el creador de perfil"
                   if profile_type else "") + ".")
    if lang == "fr":
        return (f"Parcourez les {count} objets {disp} de Plato avec "
                f"prix{bit}, couleurs et "
                f"{'aperçus animés' if anim else 'détails'}. "
                f"Une partie du catalogue de fans PlatoDex de {total} "
                "objets. Recherchez, filtrez par couleur et par prix, et "
                "enregistrez des objets dans un panier"
                + (", ou essayez-les dans le créateur de profil"
                   if profile_type else "") + ".")
    return (f"تصفح كل عناصر \u2068{disp}\u2069 في Plato وعددها {count} "
            f"مع الأسعار{bit} والألوان و"
            f"{'معاينات متحركة' if anim else 'التفاصيل'}. "
            f"جزء من كتالوج PlatoDex من صنع المعجبين ويضم {total} عنصرًا. "
            "ابحث وصفِّ حسب اللون والسعر واحفظ العناصر في سلة"
            + ("، أو جرّبها في منشئ الملف" if profile_type else "") + ".")


def _top_heading(lang, disp):
    if lang == "fa":
        return f"آیتم‌های برتر \u2068{disp}\u2069"
    if lang == "es":
        return f"Objetos {disp} destacados"
    if lang == "fr":
        return f"Objets {disp} en vedette"
    if lang == "ar":
        return f"أبرز عناصر \u2068{disp}\u2069"
    return f"Top {disp} items"


def _cat_dict(disp, stats, total_count, profile_type):
    """Per-page string table embedded in the swap script: the static
    template strings plus the page-specific lede/top heading, x5."""
    out = {}
    for lang in CAT_LANGS:
        entry = dict(CAT_I18N[lang])
        entry["lede"] = _lede(lang, disp, stats, total_count, profile_type)
        entry["top"] = _top_heading(lang, disp)
        out[lang] = entry
    return out


# Swap script appended to the page's existing inline script (its CSP
# hash is computed per page in render_category). English visitors and
# no-JS keep the static text untouched.
_CAT_I18N_JS = (
    "(()=>{const D=__CAT_DICT__;let lang='en';"
    "try{const v=JSON.parse(localStorage.getItem('plato-lang'));"
    "if(D[v])lang=v;else{const ns=navigator.languages&&"
    "navigator.languages.length?navigator.languages:[navigator.language];"
    "for(const n of ns){const c=String(n||'').toLowerCase().split('-')[0];"
    "if(D[c]){lang=c;break}}}}catch(e){}"
    "if(lang==='en')return;const d=D[lang];"
    "document.documentElement.lang=lang;"
    "document.documentElement.dir=(lang==='fa'||lang==='ar')?'rtl':'ltr';"
    "const apply=()=>{"
    "document.querySelectorAll('[data-cat]').forEach(el=>{"
    "const v=d[el.dataset.cat];if(v)el.textContent=v});"
    "document.querySelectorAll('[data-cat-aria]').forEach(el=>{"
    "const v=d[el.dataset.catAria];if(v)el.setAttribute('aria-label',v)});"
    "document.querySelectorAll('[data-price]').forEach(el=>{"
    "el.textContent=el.dataset.price.split(',').map(p=>{"
    "const a=p.split(':');return (+a[0]).toLocaleString('en-US')+' '+"
    "(+a[0]===1?(a[1]==='1'?d.pip:d.coin):(a[1]==='1'?d.pips:d.coins))"
    "}).join(' / ')});"
    "document.querySelectorAll('[data-price-status]').forEach(el=>{"
    "const v=d[el.dataset.priceStatus];if(v)el.textContent=v});"
    "if(lang==='es'||lang==='fr'||lang==='ar')"
    "document.querySelectorAll('.fa-name').forEach(el=>el.hidden=true);"
    "const h=document.querySelector('.cat-all-fa');if(h)h.hidden=true};"
    "if(document.readyState==='loading')"
    "document.addEventListener('DOMContentLoaded',apply,{once:true});"
    "else apply()})();\n")


# Category-page image script. The <img> src in the HTML is always the
# STILL weserv URL (no &n=-1, so weserv flattens to one frame): no-JS,
# reduced-motion and Save-Data visitors never download every animated
# frame just to have it frozen/discarded afterwards, and there is no
# canvas freeze (hence no crossOrigin-before-src ordering and no
# onload handler re-firing on its own data: URL). With JS and motion
# allowed, data-anim (&n=-1, all frames) is swapped in only while the
# card is near the viewport and the tab is visible; offscreen/hidden
# swaps back to the still (already cached as the initial src) instead
# of removing src and leaving a blank card that re-downloads on return.
# The error fallback is registered from <head>, before any card image
# can fail, and is one-shot: a failed weserv URL falls back to the
# origin CDN once (clearing any crossorigin/onload first, so the
# fallback is a plain image load), and a failed origin does not loop.
_FALLBACK_JS = (
    "document.addEventListener('error',e=>{const im=e.target;"
    "if(!im||im.tagName!=='IMG'||!im.dataset.orig||im.dataset.fb)return;"
    # Animated card: origin is the full animation. In saver/reduced
    # modes never fall back to it; the still weserv frame failing
    # leaves the alt text instead of a multi-MB download.
    "if(im.dataset.anim&&((navigator.connection&&navigator.connection.saveData)"
    "||matchMedia('(prefers-reduced-motion: reduce)').matches"
    "||matchMedia('(prefers-reduced-data: reduce)').matches))return;"
    "im.dataset.fb='1';im.onload=null;im.removeAttribute('crossorigin');"
    "if(im.getAttribute('src')!==im.dataset.orig)im.src=im.dataset.orig"
    "},true);")
FALLBACK_SCRIPT = "(()=>{" + _FALLBACK_JS + "})();\n"
ANIM_SCRIPT = (
    "(()=>{" + _FALLBACK_JS
    + "const setup=()=>{"
      "const imgs=[...document.querySelectorAll('img[data-anim]')];"
      "if(!imgs.length||!('IntersectionObserver' in window))return;"
      "const rm=matchMedia('(prefers-reduced-motion: reduce)');"
      "const rd=matchMedia('(prefers-reduced-data: reduce)');"
      "const sd=!!(navigator.connection&&navigator.connection.saveData)"
      "||false;"
      "let vis=!document.hidden;"
      "const cap=innerWidth<=700?4:8;"
      "const apply=()=>{let used=0;for(const im of imgs){"
      "if(im.dataset.fb){if(vis&&im.dataset.in&&!rm.matches&&!rd.matches&&!sd)used++;continue}"
      "const want=vis&&im.dataset.in&&!rm.matches&&!rd.matches&&!sd&&used<cap;"
      "if(want)used++;"
      "const src=want?im.dataset.anim:im.dataset.anim.replace(/&n=-1$/,'');"
      "if(im.getAttribute('src')!==src)im.src=src}};"
      "const io=new IntersectionObserver(es=>{for(const e of es){"
      "e.target.dataset.in=e.isIntersecting?'1':''}apply()},"
      "{rootMargin:'100px 0px'});"
      "imgs.forEach(im=>io.observe(im));"
      "document.addEventListener('visibilitychange',()=>{"
      "vis=!document.hidden;apply()});"
      "if(rm.addEventListener)rm.addEventListener('change',apply);"
      "if(rd.addEventListener)rd.addEventListener('change',apply)};"
      "if(document.readyState==='loading')"
      "document.addEventListener('DOMContentLoaded',setup,{once:true});"
      "else setup()})();\n")


def _script_hash(script):
    return "sha256-" + base64.b64encode(
        hashlib.sha256(script.encode("utf-8")).digest()).decode("ascii")


ANIM_SCRIPT_HASH = _script_hash(ANIM_SCRIPT)
FALLBACK_SCRIPT_HASH = _script_hash(FALLBACK_SCRIPT)


def _image_origin(image_base):
    parsed = urllib.parse.urlparse(image_base or "")
    if parsed.scheme != "https" or not parsed.netloc \
            or parsed.username or parsed.password \
            or parsed.query or parsed.fragment \
            or not parsed.path.endswith("/"):
        raise ValueError(f"bad image_base: {image_base!r}")
    return f"https://{parsed.netloc}"


def category_csp(image_base, script_hash=None):
    origin = _image_origin(image_base)
    return (
        f"default-src 'self'; img-src 'self' {origin} https://images.weserv.nl; "
        "connect-src https://cloudflareinsights.com; "
        f"style-src 'self' '{_script_hash(CSS)}'; "
        f"script-src 'self' https://static.cloudflareinsights.com '{script_hash or ANIM_SCRIPT_HASH}'; "
        "font-src 'self'; "
        "base-uri 'self'; form-action 'self'; object-src 'none'")


def social_hash(out_dir=None):
    """v609: OG image cache-buster is the image content hash."""
    import hashlib
    root = out_dir or HERE
    with open(os.path.join(root, "assets", "social-preview.png"), "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:16]


def render_category(type_name, items, all_types, image_base, total_count,
                    version=None, bundle_ids=None):
    slug = slugify(type_name)
    disp = display_type(type_name)
    url = f"{BASE_URL}categories/{slug}.html"
    stats = category_stats(items)
    top = top_items(items)
    title = f"{disp} items ({stats['count']:,}) | PlatoDex"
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
        + f"Part of the fan-made PlatoDex catalog of {total_count:,} items.")
    # Social cards use the committed preview image, whose type and
    # 1280x640 size are known. Remote item images have varying sizes,
    # so claiming width/height for them would be a guess.
    og_image = (BASE_URL + "assets/social-preview.png?h="
                + str(version if version is not None else social_hash()))
    og_image_alt = f"PlatoDex: {disp} items"
    item_list = {
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": url + "#page", "url": url,
             "name": title, "description": description,
             "isPartOf": {"@id": BASE_URL + "#website"}},
            {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "PlatoDex",
                 "item": BASE_URL},
                {"@type": "ListItem", "position": 2, "name": disp,
                 "item": url}]},
            {"@type": "ItemList", "name": f"Top {disp} items",
             "description": (
                 f"The {_unit(len(top), 'item', 'items')} listed here, "
                 f"out of {_unit(stats['count'], disp + ' item', disp + ' items')} "
                 "in total."),
             "numberOfItems": len(top),
             "itemListElement": [
                 {"@type": "ListItem", "position": n + 1,
                  "name": i[1],
                  "url": f"{BASE_URL}#item="
                         f"{urllib.parse.quote(str(i[0]), safe='')}"}
                 for n, i in enumerate(top)]},
        ],
    }
    cards = []
    for pos, i in enumerate(top):
        tags = "".join(
            f'<span class="tag" data-cat="{key}">{label}</span> '
            for label, key, bit in (("New", "tagNew", 1),
                                    ("Rare", "tagRare", 4),
                                    ("Animated", "tagAnimated", None))
            if (i[8] if bit is None else i[5] & bit))
        prio = ' fetchpriority="high"' if pos == 0 else ''
        lazy = '' if pos < 4 else ' loading="lazy"'
        orig_src = hype_icon(i, type_name) or (image_base + i[6] if i[6] else "../assets/logo-icon-192.png")
        if i[6] and not hype_icon(i, type_name):
            width = 720 if type_name == "Banner" else 480
            # src is always the still (single-frame) URL; the animated
            # all-frames URL lives only in data-anim for the script to
            # swap in when motion/data allow it (see ANIM_SCRIPT).
            img_src = ("https://images.weserv.nl/?url="
                       + urllib.parse.quote(orig_src.removeprefix("https://"),
                                            safe="")
                       + f"&w={width}&we&output=webp&q=80")
        else:
            img_src = orig_src
        anim = (f' data-anim="{html.escape(img_src + "&n=-1", quote=True)}"'
                if i[8] and i[6] else '')
        orig = (f' data-orig="{html.escape(orig_src, quote=True)}"'
                if i[6] else '')
        prices = _valid_prices(i)
        if prices:
            price_attr = ' data-price="' + ",".join(
                f"{price}:{cur}" for price, cur in prices) + '"'
        else:
            status = ("bundleExclusive" if bundle_ids
                      and i[0] in bundle_ids else "priceUnavailable") \
                if (i[4] == 1 and i[3] == 999) or \
                (len(i) > 9 and i[9] == 999) else "notForSale"
            price_attr = f' data-price-status="{status}"'
        cards.append(
            f'<a class="card" href="../#item='
            f'{urllib.parse.quote(str(i[0]), safe="")}">'
            f'<img{lazy}{prio} decoding="async"{anim}{orig} '
            f'alt="{html.escape(i[1], quote=True)}" '
            f'src="{html.escape(img_src, quote=True)}">'
            f'<span class="name"><bdi>{html.escape(i[1])}</bdi></span>'
            f'<span class="price{" pips" if prices and all(cur == 1 for _p, cur in prices) else ""}"{price_attr}>{html.escape(price_label(i, bundle_ids))}</span>'
            f'{tags}</a>')
    nav = "".join(
        f'<a href="{slugify(t)}.html"'
        + (' aria-current="page"' if t == type_name else '')
        + f'>{html.escape(display_type(t))}{fa_name(t)}</a>' for t in all_types)
    stat_cells = [(f"{stats['count']:,}", "items", "statItems")]
    for key, label, cat_key in (
            ("coins", "priced in Coins", "statCoins"),
            ("pips", "priced in Pips", "statPips"),
            ("not_for_sale", "not for sale", "statNfs"),
            ("animated", "animated", "statAnimated"),
            ("rare", "rare", "statRare"),
            ("dual", "dual-currency", "statDual")):
        if stats.get(key):
            stat_cells.append((f"{stats[key]:,}", label, cat_key))
    stats_html = "".join(
        f'<div class="stat"><b>{v}</b>'
        f'<span data-cat="{cat_key}">{label}</span></div>'
        for v, label, cat_key in stat_cells)
    # Pages whose top items include no animated card (29 of 33 today)
    # ship only the tiny fallback script, not the animation observer;
    # the CSP hash must match whichever script the page carries.
    has_anim = any(i[8] and i[6] for i in top)
    # v696 P2-07: the i18n swap script carries this page's string
    # table, so the CSP hash is per page now.
    script = (ANIM_SCRIPT if has_anim else FALLBACK_SCRIPT) + \
        _CAT_I18N_JS.replace(
            "__CAT_DICT__",
            _json_ld(_cat_dict(disp, stats, total_count,
                               type_name in PROFILE_TYPES)))
    script_hash = _script_hash(script)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta http-equiv="Content-Security-Policy" content="{category_csp(image_base, script_hash)}">
<script>{script}</script>
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(description, quote=True)}">
<link rel="canonical" href="{url}">
<link rel="preconnect" href="https://images.weserv.nl" crossorigin>
<link rel="preconnect" href="{_image_origin(image_base)}" crossorigin>
<link rel="icon" href="../assets/logo-icon-192.png" type="image/png" sizes="192x192">
<meta name="theme-color" content="#0a0a0c">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PlatoDex">
<meta property="og:title" content="{html.escape(title, quote=True)}">
<meta property="og:description" content="{html.escape(description, quote=True)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{html.escape(og_image, quote=True)}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="640">
<meta property="og:image:alt" content="{html.escape(og_image_alt, quote=True)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{html.escape(title, quote=True)}">
<meta name="twitter:description" content="{html.escape(description, quote=True)}">
<meta name="twitter:image" content="{html.escape(og_image, quote=True)}">
<meta name="twitter:image:alt" content="{html.escape(og_image_alt, quote=True)}">
<script type="application/ld+json">{_json_ld(item_list)}</script>
<style>{CSS}</style>
</head>
<body>
<div class="wrap">
<header><nav aria-label="Breadcrumb" data-cat-aria="breadcrumb"><a href="../">PlatoDex</a> / {html.escape(disp)}{fa_name(type_name)}</nav></header>
<main>
<h1>Plato {html.escape(disp)} items{fa_name(type_name)}</h1>
<p class="lede" data-cat="lede">{html.escape(_lede("en", disp, stats, total_count, type_name in PROFILE_TYPES))}</p>
<a class="cta" href="../#type={slug}" data-cat="cta">Open in the catalog</a>
<div class="stats">{stats_html}</div>
<h2 data-cat="top">Top {html.escape(disp)} items</h2>
<div class="grid{" wide" if type_name == "Banner" else ""}">
{''.join(cards)}
</div>
<h2><span data-cat="allCategories">All categories</span> <span class="fa-name cat-all-fa" lang="fa" dir="rtl">دسته‌ها</span></h2>
<nav class="cats" aria-label="All categories" data-cat-aria="allCategories">{nav}</nav>
</main>
<footer data-cat="footer">PlatoDex is an independent, fan-made project, not affiliated
with Plato or Platopedia. Item data via Platopedia; images from Plato's
CDN. Prices can change in game.</footer>
</div>
<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{{"token": "e7b8bef5a232473592138f79833aca75"}}'></script>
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


def _count_writes(out_dir, count):
    """(path, old_text, new_text) for files carrying the marketing count."""
    if type(count) is not int or count < 0:
        raise ValueError(f"bad item count: {count!r}")
    pretty = f"{count:,}"
    writes = []
    for name in ("index.html", "manifest.webmanifest", "README.md"):
        path = os.path.join(out_dir, name)
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8") as f:
            text = f.read()
        new = re.sub(r"(?<![\d,])[\d,]+( Plato items)",
                     rf"{pretty}\g<1>", text)
        # README banner/intro/feature lines carry the same total in
        # other shapes ("Explore N items", "all\nN items", "N items
        # by name"); sync every "N items" total in these three files
        # from meta.count so docs cannot drift from the dataset.
        # (Category pages are generated separately with their own
        # per-category counts and are not touched here.)
        new = re.sub(r"(?<![\d,])[\d,]+( items\b)",
                     rf"{pretty}\g<1>", new)
        new = re.sub(r"(Search )[\d,]+( items)",
                     rf"\g<1>{pretty}\g<2>", new)
        # Only the search input carries the catalog total in
        # data-count; pbStars data-count is the profile star count
        # (0 at boot) and must never be rewritten to the item total.
        new = re.sub(r'(id="search" data-count=")\d+(")',
                     rf"\g<1>{count}\g<2>", new)
        new = re.sub(r"(badge/items-)[\d%2C]+(-informational)",
                     rf"\g<1>{pretty.replace(',', '%2C')}\g<2>", new)
        if new != text:
            writes.append((path, text, new))
    return writes


def sync_hardcoded_counts(out_dir, count):
    """Keep the marketing count in index.html/manifest/README in step
    with data, so the weekly refresh never leaves a stale count behind.
    One atomic multi-file write: all files change or none do."""
    writes = _count_writes(out_dir, count)
    if writes:
        atomic_write_many([(path, new, None)
                           for path, _old, new in writes])
    return writes


def build_seo(items_path, out_dir, health_path=HEALTH_PATH, today=None):
    with open(items_path, encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, dict) \
            or not isinstance(data.get("types"), list) \
            or not isinstance(data.get("items"), list) \
            or not isinstance(data.get("meta"), dict):
        raise ValueError("items data must be {meta, types, items}")
    types, items, meta = data["types"], data["items"], data["meta"]
    if not types or any(not isinstance(t, str) or not t for t in types) \
            or len(set(types)) != len(types):
        raise ValueError("bad/duplicate types")
    if meta.get("count") != len(items):
        raise ValueError("meta count mismatch")
    _image_origin(meta.get("image_base"))
    seen_ids = set()
    by_type = collections.defaultdict(list)
    for item in items:
        if not (isinstance(item, list) and len(item) in (9, 10)
                and isinstance(item[0], str) and item[0].isdigit() and len(item[0]) <= 12
                and item[0] not in seen_ids
                and isinstance(item[1], str) and item[1]
                and type(item[2]) is int and 0 <= item[2] < len(types)
                and type(item[3]) is int and 0 <= item[3] <= 100_000_000
                and type(item[4]) is int and item[4] in (0, 1)
                and type(item[5]) is int and 0 <= item[5] < 64
                and (item[6] == "" or safe_uri(item[6]))
                and type(item[8]) is int and item[8] in (0, 1)
                and (len(item) == 9 or (item[4] == 0
                                        and type(item[9]) is int
                                        and 0 <= item[9] <= 100_000_000))):
            raise ValueError(f"bad item tuple: {item!r}")
        seen_ids.add(item[0])
        by_type[types[item[2]]].append(item)
    slugs = [slugify(t) for t in types]
    if len(set(slugs)) != len(slugs):
        raise ValueError(f"category slug collision: {slugs}")
    if set(by_type) != set(types):
        raise ValueError("types list and items disagree")

    version = social_hash(out_dir if os.path.isfile(
        os.path.join(out_dir, "assets", "social-preview.png")) else None)
    pages = {}
    for type_name in types:
        page = render_category(
            type_name, by_type[type_name], types, meta["image_base"],
            meta["count"], version=version,
            bundle_ids=set(meta.get("price999") or {}))
        slug = slugify(type_name)
        canonical = f'<link rel="canonical" href="{BASE_URL}categories/{slug}.html">'
        if canonical not in page or "application/ld+json" not in page:
            raise ValueError(f"SEO page validation failed: {type_name}")
        pages[slug + ".html"] = page
    match = re.match(r"(\d{4}-\d{2}-\d{2})",
                     str(meta.get("site_last_updated") or ""))
    lastmod = match.group(1) if match else iso_now()[:10]
    # Never move lastmod backwards: the committed sitemap can be newer
    # than the catalog timestamp (pages changed after the data drop).
    # v425: when the generated category pages actually differ from the
    # committed ones, lastmod advances to today (deterministic via the
    # `today` parameter) instead of staying at the data-drop date.
    existing_sitemap = os.path.join(out_dir, "sitemap.xml")
    previous = []
    if os.path.isfile(existing_sitemap):
        with open(existing_sitemap, encoding="utf-8") as f:
            previous = re.findall(r"<lastmod>(\d{4}-\d{2}-\d{2})</lastmod>",
                                  f.read())
        if previous:
            lastmod = max(lastmod, max(previous))
    categories_dir0 = os.path.join(out_dir, "categories")
    pages_changed = False
    if os.path.isdir(categories_dir0):
        existing_names = {n for n in os.listdir(categories_dir0)
                          if n.endswith(".html")}
        if existing_names != set(pages):
            pages_changed = True
        else:
            for name, page in pages.items():
                with open(os.path.join(categories_dir0, name),
                          encoding="utf-8") as f:
                    if f.read() != page:
                        pages_changed = True
                        break
    elif pages:
        pages_changed = True
    if pages_changed:
        stamp = today or iso_now()[:10]
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(stamp)):
            raise ValueError(f"bad today stamp: {stamp!r}")
        lastmod = max(lastmod, str(stamp))
    sitemap = render_sitemap(slugs, lastmod)
    if sitemap.count("<url>") != len(types) + 1:
        raise ValueError("sitemap URL count mismatch")

    count_writes = _count_writes(out_dir, meta["count"])
    categories_dir = os.path.join(out_dir, "categories")
    if os.path.exists(categories_dir) and not os.path.isdir(categories_dir):
        raise ValueError("categories exists and is not a directory")
    staging = tempfile.mkdtemp(prefix=".categories-", dir=out_dir)
    os.chmod(staging, 0o755)  # mkdtemp is 0700; site files must be readable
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
            # Sitemap + count files in one atomic write with the swap:
            # a failure here rolls the category pages back too, so the
            # site never mixes new pages with a stale sitemap/count.
            atomic_write_many(
                [(os.path.join(out_dir, "sitemap.xml"), sitemap, None)]
                + [(path, new, None) for path, _old, new in count_writes])
        except BaseException:
            if backup and os.path.isdir(backup):
                shutil.rmtree(categories_dir, ignore_errors=True)
                os.replace(backup, categories_dir)
                backup = None
            elif not backup:
                shutil.rmtree(categories_dir, ignore_errors=True)
            raise
    finally:
        if staging and os.path.isdir(staging):
            shutil.rmtree(staging, ignore_errors=True)
        if backup and os.path.isdir(backup):
            shutil.rmtree(backup, ignore_errors=True)

    health_error = None
    if health_path:
        try:
            update_health("seo", {
                "status": "ok", "built_at": iso_now(),
                "categories": len(types), "sitemap_urls": len(types) + 1,
                "items": meta["count"],
                "catalog_fingerprint": meta.get("catalog_fingerprint"),
            }, path=health_path)
        except (OSError, ValueError) as e:
            health_error = str(e)
    return {"categories": len(types), "slugs": slugs,
            "sitemap_urls": len(types) + 1, "lastmod": lastmod,
            "health_error": health_error}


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
    if result.get("health_error"):
        print("WARNING: SEO pages were written, but health update failed: "
              f"{result['health_error']}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
