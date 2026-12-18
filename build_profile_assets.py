#!/usr/bin/env python3
"""Build data/profile-assets.json from Platopedia profile-options.

Catalog previews are flat 350x250 marketing images. The profile builder needs
the real in-game assets: transparent 350x350 frames (with over/under layer),
150x105 9-slice chat bubbles (with text colour), transparent badges and
light banner previews. Those live in profile-options.json, keyed by name;
this script joins them to catalog ids by exact (type, name) so prices and
flags stay attached. Run after update_catalog.py + build_data.py.

Usage:
  python3 build_profile_assets.py              # fetch + write
  python3 build_profile_assets.py --src FILE   # use a local copy
"""
import argparse, json, os, sys, urllib.request

SOURCES = [
    "https://platopedia.com/docs/assets/data/profile-options.json",
    "https://raw.githubusercontent.com/Platopedia/platopedia.github.io/main/docs/assets/data/profile-options.json",
]
HERE = os.path.dirname(os.path.abspath(__file__))
ITEMS = os.path.join(HERE, "data", "items.json")
OUT = os.path.join(HERE, "data", "profile-assets.json")
UA = {"User-Agent": "plato-catalog-updater (fan-made; +https://github.com/Heiraad/plato-catalog)"}
SLOTS = [("banner", "banner", "Banner"), ("frame", "frame", "Frame"),
         ("bubble", "chat", "Chat"), ("badge", "badge", "Badge")]


def fetch(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", help="local profile-options.json instead of fetching")
    args = ap.parse_args()

    if args.src:
        with open(args.src, encoding='utf-8') as f: po = json.load(f)
    else:
        po = None
        for url in SOURCES:
            try:
                po = json.loads(fetch(url))
                print(f"source: {url}")
                break
            except Exception as e:  # noqa: BLE001
                print(f"source failed: {url} ({e})", file=sys.stderr)
        if po is None:
            sys.exit("all profile-options sources failed; nothing changed")

    with open(ITEMS, encoding='utf-8') as f: data = json.load(f)
    types = data["types"]
    by_name = {}
    for it in data["items"]:
        by_name[(types[it[2]], it[1].strip())] = it[0]

    out = {}
    for slot, src_key, type_name in SLOTS:
        rows = po.get(src_key) or []
        assert len(rows) > 100, f"suspiciously few {src_key} rows: {len(rows)}"
        joined = {}
        for r in rows:
            assert len(r) >= 6 and r[0] and r[1], f"bad {src_key} row: {r!r}"
            item_id = by_name.get((type_name, r[0].strip()))
            if not item_id:
                continue
            preview = r[3] if r[3] and r[3] != r[1] else ""
            entry = [r[1], preview]
            if slot == "frame":
                entry.append(r[5] if r[5] in ("over", "under") else "over")
            elif slot == "bubble":
                entry.append(r[5] if isinstance(r[5], str) and r[5].startswith("#") else "#ffffff")
            joined[item_id] = entry
        rate = len(joined) / len(rows)
        print(f"{slot}: {len(joined)}/{len(rows)} matched ({rate:.1%})")
        assert rate > 0.98, f"{slot} match rate too low: {rate:.1%}"
        out[slot] = joined

    # Gold Star (450) is missing from profile-options; its transparent
    # in-game asset follows the standard badge naming on the Plato CDN.
    out["badge"]["450"] = ["badges/iap_badge_goldstarsparkle.webp",
                           "badges/iap_badge_goldstarsparkle_54x54.webp"]

    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"), ensure_ascii=False)
    json.load(open(tmp, encoding='utf-8'))
    os.replace(tmp, OUT)
    print(f"wrote {OUT} size={os.path.getsize(OUT)} bytes")


if __name__ == "__main__":
    main()
