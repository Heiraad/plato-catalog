#!/usr/bin/env python3
"""Build data/profile-assets.json from Platopedia profile-options.

Catalog previews are flat 350x250 marketing images. The profile builder needs
the real in-game assets: transparent 350x350 frames (with over/under layer),
150x105 9-slice chat bubbles (with text colour), transparent badges and
light banner previews. Those live in profile-options.json, keyed by name;
this script joins them to catalog ids by exact (type, name) so prices and
flags stay attached. Run after update_catalog.py + build_data.py.

Compact output format (app.js pbAsset must normalise these):
  banner: entry OMITTED when its asset uri equals the catalog image
          (items.json it[6]); app.js falls back to the catalog image.
          Only differing banners are stored, as a plain "uri" string.
  frame:  "uri" for the common over layer, [uri, "u"] for under.
  bubble: [uri, preview, textColour] (unchanged).
  badge:  entry OMITTED when uri == catalog it[6] with "_preview."
          removed (app.js derives it); exceptions stored as "uri".

Usage:
  python3 build_profile_assets.py              # fetch + write
  python3 build_profile_assets.py --src FILE   # use a local copy
"""
import argparse, json, os, re, sys, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import atomic_write_json, safe_uri

SOURCES = [
    "https://platopedia.com/docs/assets/data/profile-options.json",
    "https://raw.githubusercontent.com/Platopedia/platopedia.github.io/main/docs/assets/data/profile-options.json",
]
HERE = os.path.dirname(os.path.abspath(__file__))
ITEMS = os.path.join(HERE, "data", "items.json")
OUT = os.path.join(HERE, "data", "profile-assets.json")
UA = {"User-Agent": "plato-catalog-updater (fan-made; +https://github.com/Heiraad/plato-catalog)",
      "Cache-Control": "no-cache"}
SLOTS = [("banner", "banner", "Banner"), ("frame", "frame", "Frame"),
         ("bubble", "chat", "Chat"), ("badge", "badge", "Badge")]


class BuildError(ValueError):
    pass


MAX_FETCH_BYTES = 25 * 1024 * 1024


def fetch(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        if not r.geturl().startswith("https://"):
            raise BuildError(f"non-https redirect from {url}: {r.geturl()}")
        body = r.read(MAX_FETCH_BYTES + 1)
        if len(body) > MAX_FETCH_BYTES:
            raise BuildError(f"response too large: {url}")
        return body


def build(po, data):
    """Validate + join one profile-options payload. Raises BuildError
    on any schema/shrink problem so the caller can try the mirror."""
    if not isinstance(po, dict):
        raise BuildError(f"profile-options is {type(po).__name__}, not an object")
    if not isinstance(data, dict) or not isinstance(data.get("types"), list) \
            or not isinstance(data.get("items"), list):
        raise BuildError("items data must be {types: [...], items: [...]}")
    types = data["types"]
    by_name = {}
    type_counts = {}
    for it in data["items"]:
        if not (isinstance(it, list) and len(it) >= 7
                and type(it[2]) is int and 0 <= it[2] < len(types)
                and isinstance(it[1], str) and isinstance(it[0], str)
                and isinstance(it[6], str)):
            raise BuildError(f"bad catalog item tuple: {it!r}")
        key = (types[it[2]], it[1].strip())
        type_counts[key[0]] = type_counts.get(key[0], 0) + 1
        if key in by_name and key[0] in ("Banner", "Frame", "Chat", "Badge"):
            # Ambiguous join target: never silently last-win.
            by_name[key] = None
        else:
            by_name.setdefault(key, it)

    out = {}
    for slot, src_key, type_name in SLOTS:
        rows = po.get(src_key)
        if not isinstance(rows, list):
            raise BuildError(f"{src_key} rows missing/not a list")
        catalog_n = type_counts.get(type_name, 0)
        # Shrink guard: source must cover essentially the whole catalog
        # type, not merely >100 rows (badges collapsing 4176 -> 101
        # used to pass).
        if len(rows) < max(100, int(catalog_n * 0.95)):
            raise BuildError(
                f"suspiciously few {src_key} rows: {len(rows)} "
                f"(catalog {type_name} has {catalog_n})")
        joined = {}
        matched_ids = set()
        for r in rows:
            if not (isinstance(r, list) and len(r) >= 6
                    and isinstance(r[0], str) and 0 < len(r[0]) <= 200
                    and safe_uri(r[1])
                    and (r[3] in (None, "") or safe_uri(r[3]))):
                raise BuildError(f"bad {src_key} row: {r!r}")
            it = by_name.get((type_name, r[0].strip()))
            if not it:
                continue
            if it[0] in matched_ids:
                raise BuildError(f"duplicate {src_key} row for id {it[0]}")
            matched_ids.add(it[0])
            preview = r[3] if isinstance(r[3], str) and r[3] and r[3] != r[1] else ""
            if slot == "banner":
                if r[1] == it[6]:
                    continue  # identical to catalog image; app.js falls back
                entry = r[1]  # app.js never reads a banner preview (baked VIDEO label)
            elif slot == "frame":
                if r[5] not in ("under", "over", None, ""):
                    raise BuildError(f"bad frame layer for id {it[0]}: {r[5]!r}")
                entry = [r[1], "u"] if r[5] == "under" else r[1]
            elif slot == "bubble":
                colour = r[5] if isinstance(r[5], str) and re.fullmatch(
                    r"#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})", r[5]) else "#ffffff"
                entry = [r[1], preview, colour]
            else:  # badge: omit when derivable from catalog preview uri
                if r[1] == it[6].replace("_preview.", "."):
                    continue
                entry = r[1]
            if it[0] in joined and joined[it[0]] != entry:
                raise BuildError(f"duplicate {src_key} join for id {it[0]}")
            joined[it[0]] = entry
        matched = len(matched_ids)
        rate = matched / len(rows) if rows else 0
        print(f"{slot}: {matched}/{len(rows)} matched ({rate:.1%}), {len(joined)} stored")
        if rate <= 0.98:
            raise BuildError(f"{slot} match rate too low: {rate:.1%}")
        if matched < catalog_n * 0.98:
            raise BuildError(
                f"{slot} covers {matched} of {catalog_n} catalog items")
        out[slot] = joined

    # Gold Star (450) is missing from profile-options; its transparent
    # in-game asset follows the standard badge naming on the Plato CDN.
    if any(it[0] == "450" and types[it[2]] == "Badge"
           for it in data["items"]):
        out["badge"].setdefault("450", "badges/iap_badge_goldstarsparkle.webp")
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", help="local profile-options.json instead of fetching")
    args = ap.parse_args()

    try:
        with open(ITEMS, encoding='utf-8') as f:
            data = json.load(f)
    except (OSError, ValueError) as e:
        sys.exit(f"profile-assets build failed, nothing changed: {e}")

    if args.src:
        try:
            with open(args.src, encoding='utf-8') as f:
                po = json.load(f)
            out = build(po, data)
        except (OSError, ValueError) as e:
            sys.exit(f"profile-assets build failed, nothing changed: {e}")
    else:
        out = None
        for url in SOURCES:
            try:
                po = json.loads(fetch(url))
                out = build(po, data)  # validation inside the failover loop
                print(f"source: {url}")
                break
            except Exception as e:  # noqa: BLE001
                print(f"source failed: {url} ({type(e).__name__}: {e})",
                      file=sys.stderr)
        if out is None:
            sys.exit("all profile-options sources failed; nothing changed")

    atomic_write_json(OUT, out)
    print(f"wrote {OUT} size={os.path.getsize(OUT)} bytes")


if __name__ == "__main__":
    main()
