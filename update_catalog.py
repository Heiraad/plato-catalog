#!/usr/bin/env python3
"""Refresh ~/workspace/plato-items-catalog.json, then rebuild data/items.json.

Investigation (2026-12-18, see DATA-SOURCE.md): Plato exposes NO public
item-catalog API. platoapp.com is a marketing/news site; the shop lives in
the authenticated app backend. platocdn hosts serve media files only
(profile.platocdn.com images, game-assets-prod.platocdn.com audio,
game-meta-prod.platocdn.com game art, blob/games/profile -prod/-stage/-dev),
all 403 on directory roots, no listing, no metadata JSON.

So the metadata source chain is, in order:
  1. https://platopedia.com/docs/assets/data/items.json   (primary)
  2. https://raw.githubusercontent.com/Platopedia/platopedia.github.io/main/docs/assets/data/items.json
     (GitHub mirror of the same file, fallback if platopedia.com is down)
Media itself is verified directly against Plato's CDN (profile.platocdn.com),
which is the one genuinely direct-from-Plato check available.

Safety: dry-run by default. --write backs up the old catalog, preserves the
locally computed `visual` metadata only when the item's image uri is
unchanged (a changed image drops stale visual; build_data.py's committed
data/visual.json sidecar is fingerprint-checked the same way), refuses a
suspicious shrink (>5% fewer rows) unless --force, validates image
coverage and dual-currency rows before writing anything, and records
data/health.json. After --write, run:  python3 build_data.py

Baseline: the diff/shrink/visual-preservation baseline is the --out file
if it has rows, else ~/workspace/plato-items-catalog.json, else -- the
fresh-checkout/CI case, where neither exists -- reconstructed from the
committed data/items.json + data/details.json + data/visual.json. Without
that, every item would look new and the shrink guard would be inactive.
Fetch, schema validation AND full media conversion all happen inside the
per-source loop, so a malformed primary (e.g. a media record missing its
uri) falls through to the mirror instead of crashing after validation.

Events: data/events.json carries source, fetched_at, a content
fingerprint, and the computed next future event (date at 17:00 UTC).
The calendar page is parsed structurally (html.parser), so nested markup
inside a title is kept, and a candidate row that cannot be parsed is an
error, never a silent drop. A suspicious drop vs the previous file
(net loss of 2+ events, fewer than 3 left, or the latest future event
gone) preserves the old file and marks health as error.
--events-only exits NONZERO when the fetch/parse fails, the drop guard
trips, or no future event remains, so cron/CI can alert independently;
in a full catalog run an events failure only warns + marks health,
never blocks the catalog (--skip-events skips it entirely, which is how
the weekly workflow runs events as its own alerting step).
--check-stale exits nonzero when health/events data is too old, has an
error status, or has no future event.
--verify-live polls the deployed site's data/items.json, data/health.json
and data/events.json until their fingerprints match the local (or
--expect-*) values, exiting nonzero on a persistent mismatch; the
weekly workflow runs it after the Pages deploy.

Usage:
  python3 update_catalog.py              # dry-run: fetch, validate, diff
  python3 update_catalog.py --write      # write catalog (with backup)
  python3 update_catalog.py --check-cdn  # also HEAD-check new items' images
  python3 update_catalog.py --events-only --write
  python3 update_catalog.py --check-stale
  python3 update_catalog.py --verify-live
"""
import argparse
import datetime
import html
import struct
import json
import os
import re
import shutil
import sys
import time
from concurrent.futures import ThreadPoolExecutor
import urllib.parse
import urllib.request
from html.parser import HTMLParser

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import (HEALTH_PATH, TEHRAN, atomic_write_many, merged_health,
                            fingerprint_of, image_fingerprint, iso_now, merge_hype_rows,
                            read_json, safe_uri, sha256_hex, update_health)

SOURCES = [
    "https://platopedia.com/docs/assets/data/items.json",
    "https://raw.githubusercontent.com/Platopedia/platopedia.github.io/main/docs/assets/data/items.json",
]
CATALOG = os.path.expanduser("~/workspace/plato-items-catalog.json")
IMAGE_BASE = "https://profile.platocdn.com/"
UA = {"User-Agent": "plato-catalog-updater (fan-made; +https://github.com/Heiraad/plato-catalog)"}
EVENTS_URL = "https://platoapp.com/en/in-app/calendar"  # official Plato calendar (Platopedia embeds this)
HERE = os.path.dirname(os.path.abspath(__file__))
EVENTS_OUT = os.path.join(HERE, "data", "events.json")
ITEMS_OUT = os.path.join(HERE, "data", "items.json")
DETAILS_OUT = os.path.join(HERE, "data", "details.json")
VISUAL_OUT = os.path.join(HERE, "data", "visual.json")
LIVE_BASE_URL = "https://heiraad.github.io/plato-catalog/"
# flagsMask bits in data/items.json tuples (see build_data.FLAG_BITS).
FLAG_BITS = [("new", 1), ("discounted", 2), ("rare", 4),
             ("tournament", 8), ("ranked", 16), ("event", 32)]
# Plato announces event dates only; weekly drops land ~17:00 UTC (20:30 Tehran),
# so the site countdown targets that usual release time and converts to local.
EVENTS_RELEASE_HOUR_UTC = 17
MAX_MISSING_IMAGE_FRACTION = 0.005
DEFAULT_CDN_LIMIT = 500  # v425: parallel HEAD, was 50 with silent skips
DETAIL_SHARDS = 32  # data/details/NN.json, shard = int(id) % 32 (build_data)
MAX_EVENT_TITLE = 300  # one cap for parser AND stored-payload validation
MAX_EVENTS = 200


MAX_FETCH_BYTES = 25 * 1024 * 1024


def _is_local_http(url):
    """http:// on loopback only (local test servers); never a downgrade
    path for a real host."""
    try:
        parsed = urllib.parse.urlparse(url)
    except ValueError:
        return False
    return parsed.scheme == "http" and parsed.hostname in (
        "localhost", "127.0.0.1", "::1")


def fetch(url, _attempt=0):
    headers = dict(UA, **{"Cache-Control": "no-cache"})
    req = urllib.request.Request(url, headers=headers)
    try:
        return _fetch_once(req, url)
    except Exception as e:
        code=getattr(e,"code",None)
        if _attempt<2 and (code is None or code>=500):
            import time; time.sleep(1+_attempt); return fetch(url,_attempt+1)
        raise

def _fetch_once(req, url):
    with urllib.request.urlopen(req, timeout=60) as r:
        # A redirect must never downgrade a fixed https source to http.
        # The one exception is an explicitly local http:// URL (and a
        # redirect that stays on loopback), which --verify-live allows
        # for local test servers; verify_live rejects plain http for
        # every real host, so the two checks agree.
        final = r.geturl()
        if not final.startswith("https://") and not (
                _is_local_http(url) and _is_local_http(final)):
            raise ValueError(f"non-https redirect from {url}: {final}")
        body = r.read(MAX_FETCH_BYTES + 1)
        if len(body) > MAX_FETCH_BYTES:
            raise ValueError(f"response too large: {url}")
        return body


# fullmatch below: "$" would also match before a trailing newline.
_ORDER_RE = re.compile(r"(\d+)(?:\.(\d+))?")
_CLASS_RE = re.compile(r'class="([^"]*)"')


def parse_row(r):
    """Parse one Platopedia row. Malformed price/currency/flags yield
    None values so validate() rejects the row (and the mirror is tried)
    instead of a dual price or flag being silently dropped/truncated."""
    if not isinstance(r, list) or len(r) < 11:
        raise ValueError(f"short row: {r!r}")
    price = r[3] if isinstance(r[3], dict) else {}
    disp = price.get("display", "")
    order = price.get("@data-order", "")
    price_val = price_pips = None
    if type(order) is int:
        order = str(order)
    match = _ORDER_RE.fullmatch(order) if isinstance(order, str) else None
    if match and len(order) <= 20:
        price_val = int(match.group(1))
        if match.group(2) is not None:
            price_pips = int(match.group(2))
    classes = set()
    if isinstance(disp, str):
        for attr in _CLASS_RE.findall(disp):
            classes.update(attr.split())
    currency = None
    if ("c" in classes) != ("p" in classes):
        currency = "Coins" if "c" in classes else "Pips"
    def flag(value):
        # Source sends flags as int 0/1 or string "0"/"1" (v293: the
        # string form failed validate() on both mirrors, bad flags).
        # Only those exact forms pass; anything else stays None so
        # validate() rejects the row loudly.
        if type(value) is int and value in (0, 1):
            return value
        if value == "0":
            return 0
        if value == "1":
            return 1
        return None
    return {
        "id": r[0], "type": r[1],
        "name": html.unescape(r[2]) if isinstance(r[2], str) else None,
        "price": price_val, "price_pips": price_pips,
        "currency": currency,
        "info": html.unescape(r[4]) if isinstance(r[4], str) else
                ("" if r[4] is None else None),
        "flags": {"new": flag(r[5]), "discounted": flag(r[6]),
                  "rare": flag(r[7]), "tournament": flag(r[8]),
                  "ranked": flag(r[9]), "event": flag(r[10])},
    }


def _check(condition, message="validation failed"):
    if not condition:
        raise ValueError(message)


def validate(live, min_rows=10000, parsed_out=None):
    check = _check
    check(isinstance(live, dict) and "rows" in live and "media" in live, \
        "unexpected schema: no rows/media")
    rows = live["rows"]
    check(isinstance(rows, list), "rows is not a list")
    check(len(rows) > min_rows, f"suspiciously few rows: {len(rows)}")
    ids = [r[0] for r in rows if isinstance(r, list) and r]
    check(len(ids) == len(rows) and len(set(ids)) == len(ids),
          "duplicate/malformed item ids")
    parsed_local = []
    for r in rows:
        check(isinstance(r, list) and len(r) >= 11, f"short row: {r!r}")
        check(isinstance(r[0], str) and r[0].isdigit() and len(r[0]) <= 12, f"bad id: {r[0]!r}")
        check(isinstance(r[1], str) and r[1].strip()
              and isinstance(r[2], str) and r[2].strip(),
              f"missing type/name: {r[0]}")
        check(len(r[1]) <= 80 and len(r[2]) <= 200, \
            f"type/name too long: {r[0]}")
        check(r[4] is None or (isinstance(r[4], str) and len(r[4]) <= 4000),
              f"bad info: {r[0]}")
        parsed = parse_row(r)
        parsed_local.append(parsed)
        check(isinstance(parsed["price"], int) and 0 <= parsed["price"] <= 100_000_000, \
            f"bad price: {r[0]}")
        check(parsed["currency"] in ("Coins", "Pips"), f"bad currency: {r[0]}")
        # Dual currency is defined as primary Coins + secondary Pips
        # (build_data tuple index 9). Primary Pips + price_pips is
        # ambiguous source data: fail loudly, never guess.
        check(parsed["price_pips"] is None or (
            parsed["currency"] == "Coins" and 0 <= parsed["price_pips"] <= 100_000_000), \
            f"ambiguous dual price (primary {parsed['currency']}): {r[0]}")
        check(all(v in (0, 1) for v in parsed["flags"].values()), \
            f"bad flags: {r[0]}")
    if parsed_out is not None:
        parsed_out[:] = parsed_local
    return rows


def convert_live(live, min_rows=10000):
    """Validate + convert one source payload to catalog rows.

    Media conversion is part of validation: a media record missing its
    uri (or with a non-list images/audios) raises here, inside the
    per-source loop, so the mirror gets tried instead of the run dying
    with a KeyError after the primary was already accepted.
    Returns (rows, media).
    """
    parsed_rows = []
    validate(live, min_rows=min_rows, parsed_out=parsed_rows)
    media = live["media"]
    if not isinstance(media, dict):
        raise ValueError(f"media is not an object: {type(media).__name__}")
    rows = []
    for row in parsed_rows:
        entry = media.get(row["id"], {})
        if not isinstance(entry, dict):
            raise ValueError(f"media {row['id']}: entry is not an object")
        med = entry.get("med", {})
        if not isinstance(med, dict):
            raise ValueError(f"media {row['id']}: med is not an object")
        images = med.get("images", [])
        if not isinstance(images, list) or len(images) > 20:
            raise ValueError(f"media {row['id']}: images is not a list")
        row["images"] = []
        for im in images:
            if not isinstance(im, dict) or not safe_uri(im.get("uri")):
                raise ValueError(
                    f"media {row['id']}: image record missing uri: {im!r}")
            row["images"].append(im["uri"])
        audios = med.get("audios", [])
        if not isinstance(audios, list) or len(audios) > 40:
            raise ValueError(f"media {row['id']}: audios is not a list")
        row["audios"] = []
        for audio in audios:
            if not isinstance(audio, dict) \
                    or not isinstance(audio.get("type"), str) \
                    or not 0 < len(audio.get("type", "")) <= 40 \
                    or not safe_uri(audio.get("uri")):
                raise ValueError(
                    f"media {row['id']}: audio record missing type/uri: "
                    f"{audio!r}")
            row["audios"].append([audio["type"], audio["uri"]])
        rows.append(row)
    return merge_hype_rows(rows), media


class CatalogFetchError(RuntimeError):
    """All catalog sources failed; .errors records each attempt."""

    def __init__(self, errors):
        self.errors = errors
        summary = "; ".join(
            f"{e['url']} ({e['error_type']}: {e['error']})" for e in errors)
        super().__init__(f"all catalog sources failed: {summary}")


def fetch_catalog(sources=None, fetcher=None, min_rows=10000):
    """Fetch + validate + convert, falling through to the mirror on ANY
    failure (network, JSON, schema, media conversion). Returns a dict
    with rows/media/used/raw/errors (errors = failed attempts before
    the successful source, each with its exception type)."""
    fetcher = fetcher or fetch
    errors = []
    for url in sources or SOURCES:
        try:
            raw = fetcher(url)
            live = json.loads(raw)
            rows, media = convert_live(live, min_rows=min_rows)
            return {"rows": rows, "media": media, "used": url,
                    "raw": raw, "errors": errors}
        except Exception as e:  # noqa: BLE001 - fall through to mirror
            errors.append({"url": url, "error_type": type(e).__name__,
                           "error": str(e)})
            print(f"source failed: {url} ({type(e).__name__}: {e})",
                  file=sys.stderr)
    raise CatalogFetchError(errors)


# --------------------------------------------------------------- baseline
def _visual_dict(entry, hues, uri):
    """Rebuild a row `visual` dict from a data/visual.json sidecar entry.

    Entry: [imageFingerprint, animated0/1, [[hueIdx, pctTenths], ...],
    hueFamilyIdx]. Returns None when the entry is absent or its
    fingerprint does not match the item's current image (stale visual
    must never be resurrected). The original dominant-color hex values
    are not stored in the sidecar and cannot be recovered; build_data.py
    only reads family/pct/hue_family/animated, so nothing downstream
    needs them. Malformed entries raise ValueError (fail loudly, the
    sidecar is committed data the build depends on too).
    """
    if entry is None:
        return None
    if not (isinstance(entry, list) and len(entry) == 4
            and isinstance(entry[0], str)
            and type(entry[1]) is int and entry[1] in (0, 1)
            and isinstance(entry[2], list)
            and type(entry[3]) is int):
        raise ValueError(f"visual sidecar: bad entry {entry!r}")
    if entry[0] != image_fingerprint(uri):
        return None
    dominant = []
    for pair in entry[2]:
        if not (isinstance(pair, list) and len(pair) == 2
                and type(pair[0]) is int and type(pair[1]) is int
                and 0 <= pair[0] < len(hues) and 0 <= pair[1] <= 1000):
            raise ValueError(f"visual sidecar: bad dominant color {pair!r}")
        dominant.append({"pct": pair[1] / 10, "family": hues[pair[0]]})
    if not 0 <= entry[3] < len(hues):
        raise ValueError(f"visual sidecar: hue index out of range {entry!r}")
    return {"dominant_colors": dominant, "hue_family": hues[entry[3]],
            "animated": bool(entry[1])}


def baseline_from_committed(items_data, details=None, visual=None):
    """Reconstruct catalog rows from committed data/items.json (+details
    +visual sidecar). This is the fresh-checkout baseline: ids, names,
    types, prices (incl. dual price_pips), currencies, flags, first
    image, info/audios and visual all round-trip, so re-fetching the
    same source diffs as new=0/removed=0/changed=0 and the shrink guard
    compares against the real previous count. Raises ValueError on
    malformed committed data rather than silently diffing against
    nothing."""
    if not isinstance(items_data, dict) \
            or not isinstance(items_data.get("items"), list) \
            or not isinstance(items_data.get("types"), list):
        raise ValueError("data/items.json: missing items/types lists")
    types = items_data["types"]
    details = details or {}
    if not isinstance(details, dict):
        raise ValueError("data/details.json: not an object")
    visual = visual or {}
    hues = visual.get("hues") or []
    visual_items = visual.get("items") or {}
    if not isinstance(visual_items, dict):
        raise ValueError("data/visual.json: items is not an object")
    rows = []
    seen = set()
    for item in items_data["items"]:
        if not (isinstance(item, list) and len(item) in (9, 10)):
            raise ValueError(f"data/items.json: bad item tuple {item!r}")
        item_id, name, type_idx, price, currency_idx, mask, uri = item[:7]
        if not isinstance(item_id, str) or not item_id.isdigit() or len(item_id) > 12 \
                or item_id in seen:
            raise ValueError(f"data/items.json: bad/duplicate id {item_id!r}")
        seen.add(item_id)
        if not (type(type_idx) is int and 0 <= type_idx < len(types)):
            raise ValueError(f"data/items.json: typeIdx out of range "
                             f"for {item_id}")
        if type(currency_idx) is not int or currency_idx not in (0, 1) \
                or type(price) is not int or not 0 <= price <= 100_000_000 \
                or type(mask) is not int or not 0 <= mask < 64 \
                or not isinstance(name, str) or not name \
                or not (uri == "" or safe_uri(uri)) \
                or type(item[8]) is not int or item[8] not in (0, 1) \
                or (len(item) == 10 and (currency_idx != 0
                                         or type(item[9]) is not int
                                         or not 0 <= item[9] <= 100_000_000)):
            raise ValueError(f"data/items.json: bad price/currency/flags "
                             f"for {item_id}")
        entry = details.get(item_id)
        if entry is None:
            info, audios = "", []
        elif isinstance(entry, str):
            info, audios = entry, []
        elif isinstance(entry, list) and len(entry) == 2 \
                and isinstance(entry[0], str) \
                and isinstance(entry[1], list):
            info = entry[0]
            audios = []
            for audio in entry[1]:
                if not (isinstance(audio, list) and len(audio) == 2):
                    raise ValueError(f"data/details.json: bad audio for "
                                     f"{item_id}: {audio!r}")
                audios.append([audio[0], audio[1]])
        else:
            raise ValueError(f"data/details.json: bad entry for {item_id}")
        row = {
            "id": item_id, "type": types[type_idx], "name": name,
            "price": price,
            "price_pips": item[9] if len(item) == 10 else None,
            "currency": "Pips" if currency_idx == 1 else "Coins",
            "info": info,
            "flags": {key: 1 if mask & bit else 0
                      for key, bit in FLAG_BITS},
            "images": [uri] if uri else [],
            "audios": audios,
        }
        visual_dict = _visual_dict(visual_items.get(item_id), hues, uri)
        if visual_dict is not None:
            row["visual"] = visual_dict
        rows.append(row)
    meta = items_data.get("meta") or {}
    return {"meta": {"dataset_version": meta.get("dataset_version"),
                     "site_last_updated": meta.get("site_last_updated")},
            "rows": rows}


def _baseline_label(path):
    """Repo-relative (or ~-relative) label; health.json is committed, so
    absolute runner/home paths must not land in it."""
    rel = os.path.relpath(path, HERE)
    if not rel.startswith(".."):
        return rel
    home = os.path.expanduser("~")
    if path.startswith(home + os.sep):
        return "~" + path[len(home):]
    return os.path.basename(path)


def _read_json_strict(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def load_baseline(items_path=ITEMS_OUT, details_path=DETAILS_OUT,
                  visual_path=VISUAL_OUT):
    """Baseline from committed data files. Returns (catalog, label);
    catalog rows are empty only when data/items.json does not exist at
    all (true first run). A present-but-malformed file raises."""
    if not os.path.exists(items_path):
        return {"meta": {}, "rows": []}, "none (no committed data/items.json)"
    try:
        items_data = _read_json_strict(items_path)
        details = _read_json_strict(details_path) \
            if os.path.exists(details_path) else {}
        visual = _read_json_strict(visual_path) \
            if os.path.exists(visual_path) else {}
    except (OSError, ValueError) as e:
        raise ValueError(f"committed baseline unreadable: {e}") from e
    return baseline_from_committed(items_data, details, visual), \
        f"committed {_baseline_label(items_path)}"


def load_old_catalog(out_path, local_catalog=None, items_path=ITEMS_OUT,
                     details_path=DETAILS_OUT, visual_path=VISUAL_OUT):
    """Pick the diff baseline: --out file, else the local catalog file,
    else the committed data/*.json reconstruction. Rows missing visual
    are filled from the visual sidecar (fingerprint-checked) so a
    catalog written without visual does not lose it on the next run.
    Returns (catalog, label)."""
    if local_catalog is None:
        local_catalog = CATALOG  # resolved at call time (fresh HOME/tests)
    old, label = None, None
    for path in dict.fromkeys([out_path, local_catalog]):
        if not path:
            continue
        data = read_json(path, default=None)
        rows = data.get("rows") if isinstance(data, dict) else None
        if isinstance(rows, list) and rows and all(
                isinstance(r, dict)
                and isinstance(r.get("id"), str) and r["id"].isdigit()
                and isinstance(r.get("images", []), list)
                for r in rows) \
                and len({r["id"] for r in rows}) == len(rows):
            old, label = data, _baseline_label(path)
            break
        if os.path.exists(path):
            print(f"WARNING: {path} exists but has no usable rows; "
                  "falling back for the baseline", file=sys.stderr)
    if old is None:
        old, label = load_baseline(items_path, details_path, visual_path)
    elif os.path.exists(visual_path):
        try:
            visual = _read_json_strict(visual_path)
        except (OSError, ValueError) as e:
            raise ValueError(f"visual sidecar unreadable: {e}") from e
        if not isinstance(visual, dict):
            raise ValueError("visual sidecar is not an object")
        hues = visual.get("hues") or []
        visual_items = visual.get("items") or {}
        if not isinstance(hues, list) or not isinstance(visual_items, dict):
            raise ValueError("visual sidecar hues/items have bad types")
        for row in old.get("rows", []):
            if row.get("visual") is None:
                images = row.get("images")
                uri = images[0] if isinstance(images, list) and images else ""
                if not isinstance(uri, str):
                    uri = ""
                visual_dict = _visual_dict(
                    visual_items.get(row.get("id")), hues, uri)
                if visual_dict is not None:
                    row["visual"] = visual_dict
    return old, label


def diff_catalog(old_rows, rows):
    """Diff new rows against the baseline, preserving visual metadata
    whose image uri is unchanged (mutates rows). Returns counts plus
    the new-row list (for the CDN check)."""
    old_by_id = {r["id"]: r for r in old_rows}
    visual_preserved = visual_dropped = 0
    for row in rows:
        old_row = old_by_id.get(row["id"], {})
        if old_row.get("visual") is not None:
            old_images = old_row.get("images")
            new_images = row.get("images")
            if (old_images[0] if isinstance(old_images, list)
                    and old_images else "") == \
                    (new_images[0] if isinstance(new_images, list)
                     and new_images else ""):
                row["visual"] = old_row["visual"]
                visual_preserved += 1
            else:
                visual_dropped += 1  # image changed: colors/animated stale
    new_rows = [r for r in rows if r["id"] not in old_by_id]
    # v425: an existing item whose image uri changed needs the same
    # CDN proof as a new item; before, only new rows were checked.
    def _first_image(row):
        images = row.get("images")
        return images[0] if isinstance(images, list) and images else ""
    changed_image_rows = [
        r for r in rows if r["id"] in old_by_id
        and _first_image(r) and _first_image(r) != _first_image(
            old_by_id[r["id"]])]
    new_id_set = {r["id"] for r in rows}
    gone_ids = [i for i in old_by_id if i not in new_id_set]
    changed = sum(1 for r in rows if r["id"] in old_by_id and
                  any((r.get(k)[:1] if k=="images" and isinstance(r.get(k),list) else r.get(k)) != (old_by_id[r["id"]].get(k)[:1] if k=="images" and isinstance(old_by_id[r["id"]].get(k),list) else old_by_id[r["id"]].get(k)) for k in
                      ("name", "type", "price", "price_pips", "currency",
                       "flags", "images", "info", "audios")))
    return {"new_rows": new_rows, "gone_ids": gone_ids, "changed": changed,
            "changed_image_rows": changed_image_rows,
            "visual_preserved": visual_preserved,
            "visual_dropped": visual_dropped}


def suspicious_shrink(old_count, new_count):
    """True when new_count is >5% below a nonzero baseline count."""
    return old_count > 0 and new_count < 0.95 * old_count


# ----------------------------------------------------------------- events
class _CalendarParser(HTMLParser):
    """Structural calendar parse: a <div class="fade date"> followed by a
    <strong> title. Text inside nested markup (spans, links, <b> inside
    the title or the date) is collected, where the old regex silently
    dropped any title containing a tag. A date with no following title
    is recorded as an unpaired candidate, never silently skipped."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.candidates = []      # (date_text, title) pairs, page order
        self.unpaired = []        # date texts with no following title
        self._pending_date = None
        self._capture = None      # "date" | "title"
        self._capture_tag = None
        self._capture_depth = 0
        self._buf = []
        self._stack = []

    _VOID = frozenset({"area", "base", "br", "col", "embed", "hr", "img",
                       "input", "link", "meta", "param", "source",
                       "track", "wbr"})

    def handle_starttag(self, tag, attrs):
        if tag in self._VOID:
            return  # void elements have no end tag; never push them
        self._stack.append(tag)
        if self._capture is not None:
            return  # nested markup inside the captured element
        classes = set((dict(attrs).get("class") or "").split())
        if tag == "div" and {"fade", "date"} <= classes:
            self._begin("date", tag)
        elif tag == "strong" and self._pending_date is not None:
            self._begin("title", tag)

    def handle_startendtag(self, tag, attrs):
        pass  # void elements never open a capture

    def _begin(self, kind, tag):
        self._capture = kind
        self._capture_tag = tag
        self._capture_depth = len(self._stack)
        self._buf = []

    def handle_data(self, data):
        if self._capture is not None:
            self._buf.append(data)

    def handle_endtag(self, tag):
        if self._capture is not None and tag == self._capture_tag \
                and len(self._stack) == self._capture_depth:
            text = " ".join("".join(self._buf).split())
            if self._capture == "date":
                if self._pending_date is not None:
                    self.unpaired.append(self._pending_date)
                self._pending_date = text
            else:
                self.candidates.append((self._pending_date, text))
                self._pending_date = None
            self._capture = None
            self._capture_tag = None
            self._buf = []
        # Pop through the matching open tag (tolerates unclosed inners).
        for i in range(len(self._stack) - 1, -1, -1):
            if self._stack[i] == tag:
                del self._stack[i:]
                break

    def close(self):
        super().close()
        if self._pending_date is not None:
            self.unpaired.append(self._pending_date)
            self._pending_date = None


def parse_events_page(page):
    """Parse the official calendar HTML into sorted {date, title} rows.

    Raises ValueError when a candidate row cannot be parsed (bad date,
    empty title, date without a title) instead of silently dropping it:
    a markup change must surface as an events error with the old file
    preserved, not as a quietly shorter calendar."""
    parser = _CalendarParser()
    parser.feed(page)
    parser.close()
    problems = [f"date without title: {text!r}"
                for text in parser.unpaired]
    events, seen = [], set()
    for date_text, title in parser.candidates:
        day = None
        for fmt in ("%b %d, %Y", "%B %d, %Y", "%Y-%m-%d"):
            try:
                day = datetime.datetime.strptime(date_text, fmt).date()
                break
            except ValueError:
                continue
        if day is None:
            problems.append(f"unparseable date: {date_text!r} ({title!r})")
            continue
        if not title or len(title) > MAX_EVENT_TITLE:
            problems.append(f"empty/overlong title for date: {date_text!r}")
            continue
        key = (day.isoformat(), title)
        if key not in seen:
            seen.add(key)
            events.append({"date": day.isoformat(), "title": title})
    if len(events) > MAX_EVENTS:
        problems.append(f"too many events: {len(events)} > {MAX_EVENTS}")
    if problems:
        raise ValueError(
            f"calendar parse dropped {len(problems)} candidate row(s): "
            + "; ".join(problems[:5]))
    if not events:
        raise ValueError("no events parsed from official calendar")
    events.sort(key=lambda e: (e["date"], e["title"]))
    return events


def fetch_events():
    """Parse the official Plato calendar page (SSR HTML, date + title rows)."""
    return parse_events_page(fetch(EVENTS_URL).decode("utf-8", "replace"))


def event_datetime(event):
    day = datetime.date.fromisoformat(event["date"])
    return datetime.datetime(day.year, day.month, day.day,
                             EVENTS_RELEASE_HOUR_UTC,
                             tzinfo=datetime.timezone.utc)


def next_future_event(events, now=None):
    """First event whose release moment (date 17:00 UTC) is still ahead.

    An event dated today counts until 17:00 UTC; after that it is past,
    even though its calendar date is still today in some timezones.
    """
    now = now or datetime.datetime.now(datetime.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=datetime.timezone.utc)
    for event in sorted(events, key=lambda e: (e["date"], e["title"])):
        if event_datetime(event) > now:
            return event
    return None


def events_drop_problem(old_events, new_events, now=None):
    """Suspicious-drop guard vs the previously committed calendar.

    The calendar is a rolling window, so losing one past event between
    weekly fetches is normal. Losing 2+ net, dropping below 3 events,
    or losing the latest still-future event is not: that is what a
    markup change or a truncated page looks like. Returns a problem
    string, or None when the new list is plausible. A genuine mass
    cancellation trips this too -- deliberately: the old file is kept
    and a human gets alerted instead of the site quietly losing events.
    """
    if not old_events:
        return None
    if len(new_events) < 3 <= len(old_events):
        return (f"suspicious events drop: {len(old_events)} -> "
                f"{len(new_events)} events")
    if len(old_events) - len(new_events) > 1:
        return (f"suspicious events drop: {len(old_events)} -> "
                f"{len(new_events)} events")
    now = now or datetime.datetime.now(datetime.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=datetime.timezone.utc)
    future_old = [e for e in old_events if event_datetime(e) > now]
    if future_old:
        latest_old = max(e["date"] for e in future_old)
        latest_new = max((e["date"] for e in new_events), default=None)
        if latest_new is None or latest_new < latest_old:
            return (f"suspicious events drop: latest future event "
                    f"{latest_old} missing from new calendar "
                    f"(new latest: {latest_new})")
    return None


def events_payload(events, now=None):
    nxt = next_future_event(events, now=now)
    stamp = now.astimezone(TEHRAN) if now is not None else None
    return {
        "source": EVENTS_URL,
        "fetched_at": stamp.isoformat(timespec="seconds")
                      if stamp else iso_now(),
        "updated": (stamp or datetime.datetime.now(TEHRAN)
                    ).strftime("%Y-%m-%d"),
        "releaseHourUtc": EVENTS_RELEASE_HOUR_UTC,
        "fingerprint": fingerprint_of(events),
        "next": nxt,
        "events": events,
    }


def _valid_events(events):
    # Same caps the parser enforces (MAX_EVENT_TITLE/MAX_EVENTS): a
    # 201-300 char title used to parse fine, then fail here as a
    # "malformed payload" and block the whole events refresh. Dates
    # must be plain YYYY-MM-DD (fromisoformat also accepts basic/week
    # forms, which would sort and render differently downstream).
    if not isinstance(events, list) or len(events) > MAX_EVENTS:
        return False
    for e in events:
        if not isinstance(e, dict) or not isinstance(e.get("date"), str) \
                or not isinstance(e.get("title"), str) \
                or not e["title"].strip() \
                or len(e["title"]) > MAX_EVENT_TITLE:
            return False
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", e["date"]):
            return False
        try:
            datetime.date.fromisoformat(e["date"])
        except ValueError:
            return False
    return True


def update_events(write, events_out=EVENTS_OUT, health_path=HEALTH_PATH,
                  fetcher=None, now=None):
    """Refresh data/events.json. Returns a result dict; caller decides
    the exit code (events-only: failure is nonzero; full run: warn)."""
    fetcher = fetcher or fetch_events
    old_payload = read_json(events_out, default={})
    if not isinstance(old_payload, dict):
        old_payload = {}
    old = old_payload.get("events", [])
    if not _valid_events(old):
        old = []
    try:
        events = fetcher()
        if not _valid_events(events):
            raise ValueError("events payload is malformed")
        problem = events_drop_problem(old, events, now=now)
        if problem:
            raise ValueError(problem)
    except Exception as e:  # noqa: BLE001 - reported via result/health
        print(f"WARNING: events update failed ({type(e).__name__}: {e}); "
              "keeping existing data/events.json", file=sys.stderr)
        if write and health_path:
            # Keep the preserved file's fingerprint/next in health so
            # --verify-live still matches the deployed (old) events
            # data; the events failure alerts on its own channel.
            update_health("events", {
                "status": "error", "source": EVENTS_URL,
                "error": str(e), "error_type": type(e).__name__,
                "count": len(old),
                "fingerprint": old_payload.get("fingerprint"),
                "next_event": next_future_event(old, now=now) if old
                else None,
            }, path=health_path)
        return {"ok": False, "error": str(e), "events": old,
                "next": next_future_event(old, now=now) if old else None}
    payload = events_payload(events, now=now)
    nxt = payload["next"]
    print(f"events: {len(old)} -> {len(events)}"
          + (f"  next: {nxt['date']} {nxt['title']}" if nxt
             else "  next: NONE (all events in the past)"))
    if not write:
        return {"ok": nxt is not None, "events": events, "next": nxt,
                "payload": payload,
                "error": None if nxt else "no future event"}
    text = json.dumps(payload, indent=1, ensure_ascii=False) + "\n"
    writes = [(events_out, text, lambda t: json.loads(t))]
    if health_path:
        health = merged_health("events", {
            "status": "ok" if nxt else "stale",
            "source": EVENTS_URL,
            "fetched_at": payload["fetched_at"],
            "fingerprint": payload["fingerprint"],
            "count": len(events),
            "next_event": nxt,
            **({} if nxt else {"error": "no future event"}),
        }, path=health_path)
        writes.append((health_path,
                       json.dumps(health, indent=1, ensure_ascii=False) + "\n",
                       lambda t: json.loads(t)))
    atomic_write_many(writes)  # events + health land together or not at all
    print(f"wrote {events_out} ({len(events)} events, "
          f"fingerprint={payload['fingerprint']})")
    return {"ok": nxt is not None, "events": events, "next": nxt,
            "payload": payload,
            "error": None if nxt else "no future event"}


# -------------------------------------------------------------------- cdn
def is_animated_image(data):
    """True when image bytes carry animation (WebP/GIF/PNG), stdlib only.

    v482: new items arrived without visual metadata, so animated=0 and
    catalog thumbs shipped a static weserv frame even for a 12-frame
    Fawnling (drawer used the original and animated fine). The flag is
    a property of the bytes, so read it from the bytes.
    """
    if not isinstance(data, (bytes, bytearray)):
        return False
    data = bytes(data)
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        # VP8X feature flags: bit 0x02 = animation. ANIM chunk also proves it.
        if data[12:16] == b"VP8X" and len(data) > 20 and data[20] & 0x02:
            return True
        return b"ANIM" in data[:4096]
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return data.count(b"\x21\xf9") > 1
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return b"acTL" in data[:8192]
    return False


def _fetch_image_bytes(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read(4 * 1024 * 1024)


def enrich_missing_visual(rows, fetcher=None, limit=200):
    """Set visual.animated from image bytes for rows lacking visual.

    Hue stays 'unknown' (build_data keeps it honest) until colour
    enrichment; animation must never wait for that. Bounded, failures
    leave the row untouched. Returns stats dict.
    """
    fetcher = fetcher or _fetch_image_bytes
    stats = {"checked": 0, "animated": 0, "failed": 0}
    for row in rows:
        if stats["checked"] >= limit:
            break
        if row.get("visual"):
            continue
        images = row.get("images") or []
        uri = images[0] if images else ""
        if not uri or not safe_uri(uri):
            continue
        stats["checked"] += 1
        try:
            animated = is_animated_image(fetcher(IMAGE_BASE + uri))
        except Exception:
            stats["failed"] += 1
            continue
        row["visual"] = {"animated": animated, "hue_family": "unknown",
                         "dominant_colors": []}
        if animated:
            stats["animated"] += 1
    return stats


def _head_ok(uri):
    if not safe_uri(uri):
        return False
    try:
        req = urllib.request.Request(IMAGE_BASE + uri, headers=UA,
                                     method="HEAD")
        with urllib.request.urlopen(req, timeout=10) as resp:
            final = urllib.parse.urlsplit(resp.geturl())
            return (resp.status == 200 and final.scheme == "https"
                    and final.hostname == "profile.platocdn.com")
    except Exception:  # noqa: BLE001 - any failure is a CDN miss
        return False


def check_cdn(new_rows, limit=DEFAULT_CDN_LIMIT, head=None,
              changed_rows=None):
    """HEAD-check new + image-changed items' images (v425).

    checked: rows actually HEAD-requested (first `limit` rows that
    have an image uri, new first then image-changed, deduped).
    unchecked: rows WITH an image that the limit left unproven; the
    caller fails on those instead of silently skipping past the cap.
    skipped: every row not checked (unchecked + imageless).
    """
    head = head or _head_ok
    if limit is None or limit < 0:
        raise ValueError(f"cdn limit must be >= 0, got {limit!r}")
    changed_rows = changed_rows or []
    seen = set()
    combined = []
    for row in list(new_rows) + list(changed_rows):
        uri = (row.get("images") or [""])[0]
        key = (row.get("id"), uri)
        if key in seen:
            continue
        seen.add(key)
        combined.append(row)
    with_image = [r for r in combined if (r.get("images") or [""])[0]]
    rows = with_image[:limit]
    uris = [(r.get("images") or [""])[0] for r in rows]
    if uris:
        with ThreadPoolExecutor(max_workers=16) as pool:
            results = list(pool.map(head, uris))
    else:
        results = []
    checked = len(rows)
    misses = [{"id": row["id"], "uri": uri}
              for row, uri, ok in zip(rows, uris, results) if not ok]
    failed = len(misses)
    unchecked = len(with_image) - checked
    return {"total_new": len(new_rows),
            "total_changed_images": len(changed_rows),
            "limit": limit, "checked": checked,
            "skipped": len(combined) - checked,
            "unchecked": unchecked, "failed": failed,
            "misses": misses}


# ------------------------------------------------------------ verify live
def expected_live_fingerprints(items_path=ITEMS_OUT,
                               events_path=EVENTS_OUT,
                               health_path=HEALTH_PATH):
    """Expected deployed fingerprints from the local data files."""
    items = read_json(items_path, default={})
    meta = items.get("meta", {}) if isinstance(items, dict) else {}
    if not isinstance(meta, dict):
        meta = {}
    events = read_json(events_path, default={})
    if not isinstance(events, dict):
        events = {}
    event_rows = events.get("events")
    # Recompute from the actual rows: a declared fingerprint over an
    # empty/malformed list must never become the expectation.
    events_fp = fingerprint_of(event_rows) \
        if _valid_events(event_rows) and event_rows else None
    profile = read_json(os.path.join(os.path.dirname(
        os.path.abspath(items_path)), "profile-assets.json"), default=None)
    profile_fp = fingerprint_of(profile) \
        if isinstance(profile, dict) and profile else None

    def file_sha(name):
        path = os.path.join(HERE, name)
        if not os.path.exists(path):
            return None
        with open(path, "rb") as f:
            return sha256_hex(f.read())

    # v425: verify_live also proves the SEO surface (every category
    # page, sitemap, manifest, 404, robots) and the health seo
    # section, not only data + app shell files.
    health = read_json(health_path, default={}) \
        if health_path else {}
    seo = health.get("seo") if isinstance(health, dict) else None
    if not isinstance(seo, dict):
        seo = {}
    categories_dir = os.path.join(HERE, "categories")
    category_shas = {}
    if os.path.isdir(categories_dir):
        for name in sorted(os.listdir(categories_dir)):
            if name.endswith(".html"):
                category_shas["categories/" + name] = file_sha(
                    os.path.join("categories", name))
    return {
        "catalog_fingerprint": meta.get("catalog_fingerprint"),
        "source_fingerprint": meta.get("source_fingerprint"),
        "count": meta.get("count"),
        "events_fingerprint": events_fp,
        "profile_fingerprint": profile_fp,
        "app_js_sha256": file_sha("app.js"),
        "styles_css_sha256": file_sha("styles.css"),
        "index_html_sha256": file_sha("index.html"),
        "app_views_js_sha256": file_sha("assets/app-views.js"),
        "styles_views_css_sha256": file_sha("assets/styles-views.css"),
        "app_profile_js_sha256": file_sha("assets/app-profile.js"),
        "styles_profile_css_sha256": file_sha("assets/styles-profile.css"),
        "sw_js_sha256": file_sha("sw.js"),
        "sitemap_xml_sha256": file_sha("sitemap.xml"),
        "manifest_sha256": file_sha("manifest.webmanifest"),
        "not_found_sha256": file_sha("404.html"),
        "robots_sha256": file_sha("robots.txt"),
        "category_shas": category_shas,
        "seo_categories": seo.get("categories"),
        "seo_sitemap_urls": seo.get("sitemap_urls"),
        "seo_items": seo.get("items"),
        "seo_catalog_fingerprint": seo.get("catalog_fingerprint"),
    }


def verify_live(base_url=LIVE_BASE_URL, expected=None, attempts=30,
                delay=10, fetcher=None, sleeper=None, check_shards=False):
    """Poll the deployed data files until their fingerprints match.

    Compares live data/items.json meta (catalog/source fingerprint,
    count), data/health.json (build.catalog_fingerprint,
    catalog.source_fingerprint, events.fingerprint) and
    data/events.json fingerprint against `expected` (None values are
    skipped). With check_shards (the CLI always passes it), the 32
    data/details/NN.json shards the app actually fetches must also
    match the partition of the live data/details.json -- verifying the
    monolith alone let a stale/missing shard deploy pass. When live
    health carries a profile section, data/profile-assets.json must
    match its fingerprint too. Cache-busting query + no-cache header,
    because Pages/CDN caching is exactly what this check exists to see
    through. Returns {ok, attempts, mismatches}; the caller turns
    ok=False into a nonzero exit + alert."""
    fetcher = fetcher or fetch
    sleeper = sleeper or time.sleep
    if not isinstance(expected, dict):
        return {"ok": False, "attempts": 0,
                "mismatches": ["expected fingerprints must be an object"]}
    if type(attempts) is not int or attempts < 1:
        return {"ok": False, "attempts": 0,
                "mismatches": ["verify attempts must be a positive integer"]}
    # https for every real host: plain http used to be accepted here
    # while fetch() then rejected the non-https final URL, so an http
    # base could only ever fail confusingly (and a spoofed http
    # response must never be able to pass verification). Loopback
    # http stays allowed for local test servers, matching fetch().
    parsed_base = urllib.parse.urlparse(base_url) \
        if isinstance(base_url, str) else None
    if parsed_base is None or not parsed_base.netloc \
            or parsed_base.username or parsed_base.password \
            or parsed_base.query or parsed_base.fragment \
            or not (parsed_base.scheme == "https"
                    or _is_local_http(base_url)):
        return {"ok": False, "attempts": 0,
                "mismatches": ["live base URL must be https "
                               "(http only on loopback), without "
                               "credentials/query/fragment"]}
    if not expected.get("catalog_fingerprint") or not expected.get("count") \
            or not expected.get("events_fingerprint"):
        # Never pass vacuously: without a concrete expectation there is
        # nothing to verify against.
        return {"ok": False, "attempts": 0,
                "mismatches": ["expected catalog/events fingerprint or "
                               "count missing; refusing to verify "
                               "against nothing"]}
    base = base_url.rstrip("/") + "/"
    mismatches = []
    for attempt in range(1, attempts + 1):
        mismatches = []
        bust = f"?verify={attempt}-{int(time.time())}"
        live = {}
        names = ["data/items.json", "data/details.json",
                 "data/health.json", "data/events.json",
                 "app.js", "styles.css", "index.html",
                 "assets/app-views.js", "assets/styles-views.css",
                 "assets/app-profile.js", "assets/styles-profile.css",
                 "sw.js"]
        # v425 extra surface, only when the expectation carries it
        # (the CLI always builds it from the local checkout).
        extra_names = []
        for name, key in (("sitemap.xml", "sitemap_xml_sha256"),
                          ("manifest.webmanifest", "manifest_sha256"),
                          ("404.html", "not_found_sha256"),
                          ("robots.txt", "robots_sha256")):
            if expected.get(key):
                extra_names.append(name)
        category_shas = expected.get("category_shas") or {}
        if isinstance(category_shas, dict):
            extra_names.extend(sorted(category_shas))
        names.extend(extra_names)
        def _fetch_one(name):
            raw = fetcher(base + name + bust)
            return name, raw if name in extra_names or name.endswith(
                (".js", ".css", ".html")) else json.loads(raw)
        with ThreadPoolExecutor(max_workers=8) as pool:
            futures = {pool.submit(_fetch_one, n): n for n in names}
            for fut, name in futures.items():
                try:
                    _n, value = fut.result()
                    live[name] = value
                except Exception as e:  # noqa: BLE001 - mismatch, keep polling
                    mismatches.append(
                        f"{name}: fetch failed ({type(e).__name__}: {e})")
        if not mismatches and not all(
                isinstance(live[name], dict) for name in
                ("data/items.json", "data/details.json",
                 "data/health.json", "data/events.json")):
            mismatches.append("live data payload is not a JSON object")
        if not mismatches:
            meta = live["data/items.json"].get("meta", {})
            if not isinstance(meta, dict):
                meta = {}
                mismatches.append("items.meta: not an object")
            health = live["data/health.json"]
            for section in ("build", "catalog", "events", "profile",
                            "seo"):
                if not isinstance(health.get(section, {}), dict):
                    health[section] = {}
                    mismatches.append(f"health.{section}: not an object")
            checks = [
                ("items.meta.catalog_fingerprint",
                 meta.get("catalog_fingerprint"),
                 expected.get("catalog_fingerprint")),
                ("items.meta.source_fingerprint",
                 meta.get("source_fingerprint"),
                 expected.get("source_fingerprint")),
                ("items.meta.count", meta.get("count"),
                 expected.get("count")),
                ("health.build.catalog_fingerprint",
                 (health.get("build") or {}).get("catalog_fingerprint"),
                 expected.get("catalog_fingerprint")),
                ("health.catalog.source_fingerprint",
                 (health.get("catalog") or {}).get("source_fingerprint"),
                 expected.get("source_fingerprint")),
                ("health.events.fingerprint",
                 (health.get("events") or {}).get("fingerprint"),
                 expected.get("events_fingerprint")),
                ("events.fingerprint",
                 live["data/events.json"].get("fingerprint"),
                 expected.get("events_fingerprint")),
            ]
            seo_health = health.get("seo") or {}
            checks.extend([
                ("health.seo.categories", seo_health.get("categories"),
                 expected.get("seo_categories")),
                ("health.seo.sitemap_urls",
                 seo_health.get("sitemap_urls"),
                 expected.get("seo_sitemap_urls")),
                ("health.seo.items", seo_health.get("items"),
                 expected.get("seo_items")),
                ("health.seo.catalog_fingerprint",
                 seo_health.get("catalog_fingerprint"),
                 expected.get("seo_catalog_fingerprint")),
            ])
            for label, got, want in checks:
                if want is not None and got != want:
                    mismatches.append(f"{label}: live={got!r} "
                                      f"expected={want!r}")
            # Meta fields alone can lie (count=1 with an empty items
            # array passed before): validate the actual rows and
            # recompute the catalog fingerprint from live data.
            items_payload = live["data/items.json"]
            rows = items_payload.get("items")
            if not isinstance(rows, list):
                mismatches.append("items.items: not a list")
            else:
                if len(rows) != meta.get("count"):
                    mismatches.append(
                        f"items.items length: live={len(rows)} "
                        f"meta.count={meta.get('count')!r}")
                if len(rows) != expected.get("count"):
                    mismatches.append(
                        f"items.items length: live={len(rows)} "
                        f"expected={expected.get('count')!r}")
                ids = [r[0] for r in rows
                       if isinstance(r, list) and r
                       and isinstance(r[0], str)]
                if len(ids) != len(rows) or len(set(ids)) != len(ids):
                    mismatches.append("items.items: malformed/duplicate ids")
                recomputed = fingerprint_of({
                    "items": rows,
                    "details": live["data/details.json"],
                    "discounts": (items_payload.get("meta") or {}).get("discounts", {}),
                    "types": items_payload.get("types"),
                    "hues": items_payload.get("hues")})
                if recomputed != expected.get("catalog_fingerprint"):
                    mismatches.append(
                        f"recomputed catalog_fingerprint: live={recomputed} "
                        f"expected={expected.get('catalog_fingerprint')!r}")
            # Events: declared fingerprints alone can lie (an empty
            # list with a matching declared fingerprint passed
            # before). Validate the actual rows and recompute.
            events_payload = live["data/events.json"]
            event_rows = events_payload.get("events")
            if not _valid_events(event_rows) or not event_rows:
                mismatches.append(
                    "events.events: empty or malformed event list")
            else:
                recomputed_ev = fingerprint_of(event_rows)
                for label, got in (
                        ("events.fingerprint (recomputed)",
                         events_payload.get("fingerprint")),
                        ("health.events.fingerprint (recomputed)",
                         (health.get("events") or {}).get("fingerprint"))):
                    if got != recomputed_ev:
                        mismatches.append(
                            f"{label}: declared={got!r} "
                            f"recomputed={recomputed_ev}")
                if recomputed_ev != expected.get("events_fingerprint"):
                    mismatches.append(
                        f"recomputed events_fingerprint: "
                        f"live={recomputed_ev} "
                        f"expected={expected.get('events_fingerprint')!r}")
                health_count = (health.get("events") or {}).get("count")
                if health_count is not None \
                        and health_count != len(event_rows):
                    mismatches.append(
                        f"health.events.count: live={health_count!r} "
                        f"rows={len(event_rows)}")
            for name, key in (("app.js", "app_js_sha256"),
                              ("styles.css", "styles_css_sha256"),
                              ("index.html", "index_html_sha256"),
                              ("assets/app-views.js",
                               "app_views_js_sha256"),
                              ("assets/styles-views.css",
                               "styles_views_css_sha256"),
                              ("assets/app-profile.js",
                               "app_profile_js_sha256"),
                              ("assets/styles-profile.css",
                               "styles_profile_css_sha256"),
                              ("sw.js", "sw_js_sha256")):
                want = expected.get(key)
                if want is not None:
                    got = sha256_hex(live[name])
                    if got != want:
                        mismatches.append(
                            f"{name} sha256: live={got} expected={want}")
            for name, key in (("sitemap.xml", "sitemap_xml_sha256"),
                              ("manifest.webmanifest", "manifest_sha256"),
                              ("404.html", "not_found_sha256"),
                              ("robots.txt", "robots_sha256")):
                want = expected.get(key)
                if want is not None and name in live:
                    got = sha256_hex(live[name])
                    if got != want:
                        mismatches.append(
                            f"{name} sha256: live={got} expected={want}")
            if isinstance(category_shas, dict):
                for name, want in sorted(category_shas.items()):
                    if want is not None and name in live:
                        got = sha256_hex(live[name])
                        if got != want:
                            mismatches.append(
                                f"{name} sha256: live={got} "
                                f"expected={want}")
                            break
            if check_shards and not mismatches:
                # Shards must partition the LIVE details monolith
                # (whose content the catalog fingerprint above already
                # ties to `expected`), so no separate shard expectation
                # has to be threaded through the deploy workflow.
                details = live["data/details.json"]
                shards = [dict() for _ in range(DETAIL_SHARDS)]
                bad_id = next((k for k in details
                               if not (isinstance(k, str)
                                       and k.isdigit())), None)
                if bad_id is not None:
                    mismatches.append(
                        f"details: non-digit id {bad_id!r}, cannot shard")
                else:
                    for item_id, entry in details.items():
                        shards[int(item_id) % DETAIL_SHARDS][item_id] = entry
                    def _fetch_shard(idx):
                        name = f"data/details/{idx:02d}.json"
                        return name, json.loads(fetcher(base + name + bust))
                    try:
                        with ThreadPoolExecutor(max_workers=8) as pool:
                            shard_results = list(pool.map(
                                lambda i: _fetch_shard(i), range(len(shards))))
                    except Exception as e:  # noqa: BLE001
                        mismatches.append(
                            f"data/details shard: fetch failed "
                            f"({type(e).__name__}: {e})")
                        shard_results = []
                    for idx, (name, got_shard) in enumerate(shard_results):
                        if got_shard != shards[idx]:
                            mismatches.append(
                                f"{name}: does not match live "
                                "data/details.json partition")
                            break
            profile_health = health.get("profile") or {}
            if not mismatches and (profile_health
                                   or expected.get("profile_fingerprint")):
                name = "data/profile-assets.json"
                try:
                    profile_live = json.loads(fetcher(base + name + bust))
                except Exception as e:  # noqa: BLE001
                    mismatches.append(
                        f"{name}: fetch failed ({type(e).__name__}: {e})")
                else:
                    got_fp = fingerprint_of(profile_live) \
                        if isinstance(profile_live, dict) else None
                    for label, want in (
                            ("health.profile.fingerprint",
                             profile_health.get("fingerprint")),
                            ("profile-assets fingerprint",
                             expected.get("profile_fingerprint"))):
                        if want is not None and got_fp != want:
                            mismatches.append(
                                f"{label}: live={got_fp!r} "
                                f"expected={want!r}")
                    if profile_health and not profile_health.get(
                            "fingerprint"):
                        mismatches.append(
                            "health.profile.fingerprint: missing")
        if not mismatches:
            print(f"live verification ok on attempt {attempt}: "
                  f"catalog_fingerprint="
                  f"{expected.get('catalog_fingerprint')} "
                  f"count={expected.get('count')}")
            return {"ok": True, "attempts": attempt, "mismatches": []}
        print(f"live verification attempt {attempt}/{attempts}: "
              + "; ".join(mismatches), file=sys.stderr)
        if attempt < attempts:
            sleeper(delay)
    return {"ok": False, "attempts": attempts, "mismatches": mismatches}


# ------------------------------------------------------------------ stale
def _parse_time(value):
    if not value:
        return None
    text = str(value).strip()
    try:
        parsed = datetime.datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        match = re.match(r"(\d{4}-\d{2}-\d{2})", text)
        if not match:
            return None
        parsed = datetime.datetime.fromisoformat(match.group(1))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=TEHRAN)
    return parsed


def check_stale(health, events_data, items_meta=None, now=None,
                max_age_days=8):
    """Return a list of staleness problems (empty = healthy)."""
    now = now or datetime.datetime.now(datetime.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=datetime.timezone.utc)
    problems = []
    if not isinstance(health, dict):
        health = {}
        problems.append("health: not an object")
    for section in ("catalog", "events", "build", "seo", "profile"):
        entry = health.get(section)
        if entry is not None and not isinstance(entry, dict):
            problems.append(f"health.{section}: not an object")
            continue
        status = (entry or {}).get("status")
        if status and status != "ok":
            problems.append(f"health.{section} status={status}")
    catalog = health.get("catalog")
    if not isinstance(catalog, dict):
        catalog = {}
    fetched = _parse_time(catalog.get("fetched_at")
                          or catalog.get("checked_at"))
    if fetched is None and isinstance(items_meta, dict):
        fetched = _parse_time(items_meta.get("source_fetched")
                              or items_meta.get("site_last_updated"))
    if fetched is None:
        problems.append("catalog: no fetched_at in health or items meta")
    elif (now - fetched).total_seconds() > max_age_days * 86400:
        problems.append(
            f"catalog stale: fetched {fetched.isoformat()} "
            f"(> {max_age_days} days ago)")
    if not isinstance(events_data, dict):
        events_data = {}
    events = events_data.get("events", [])
    valid_events = [e for e in events if isinstance(e, dict)
                    and isinstance(e.get("date"), str)
                    and isinstance(e.get("title"), str)] \
        if isinstance(events, list) else []
    if len(valid_events) != (len(events) if isinstance(events, list) else -1):
        problems.append("events: malformed event entries")
    events = valid_events
    if not events:
        problems.append("events: no events data")
    else:
        try:
            has_future = next_future_event(events, now=now) is not None
        except ValueError:
            has_future = False
            problems.append("events: unparseable event date")
        if not has_future and not any("unparseable" in p for p in problems):
            last = max(events, key=lambda e: str(e.get("date") or ""))
            problems.append("events stale: no future event "
                            f"(last: {last.get('date')} {last.get('title')})")
    events_fetched = _parse_time(events_data.get("fetched_at")
                                 or events_data.get("updated"))
    if events_fetched is not None and \
            (now - events_fetched).total_seconds() > max_age_days * 86400:
        problems.append(
            f"events stale: fetched {events_fetched.isoformat()} "
            f"(> {max_age_days} days ago)")
    # Profile assets rebuild in the same weekly refresh, so a present
    # profile section older than the window means that step stopped
    # running. Absent section = pre-profile-health data, not stale.
    profile = health.get("profile")
    if isinstance(profile, dict):
        profile_built = _parse_time(profile.get("built_at")
                                    or profile.get("checked_at"))
        if profile_built is None:
            problems.append("profile: no built_at in health")
        elif (now - profile_built).total_seconds() > \
                max_age_days * 86400:
            problems.append(
                f"profile stale: built {profile_built.isoformat()} "
                f"(> {max_age_days} days ago)")
    return problems


# ------------------------------------------------------------------- main
def _fail_health(args, error):
    if getattr(args, "write", False):
        try:
            update_health("catalog", {"status": "error", "error": str(error)},
                          path=args.health)
        except (OSError, ValueError):
            pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--write", action="store_true",
                    help="write catalog (default: dry-run)")
    ap.add_argument("--force", action="store_true",
                    help="allow >5%% row shrink")
    ap.add_argument("--check-cdn", action="store_true",
                    help="HEAD-check new items' images on profile.platocdn.com")
    ap.add_argument("--cdn-limit", type=int, default=DEFAULT_CDN_LIMIT,
                    help="max new-item images to HEAD-check (rest are "
                         "reported as skipped)")
    ap.add_argument("--allow-missing-images", action="store_true")
    ap.add_argument("--out", default=CATALOG, help="output catalog path")
    ap.add_argument("--items", default=ITEMS_OUT,
                    help="committed data/items.json (baseline fallback)")
    ap.add_argument("--details", default=DETAILS_OUT,
                    help="committed data/details.json (baseline fallback)")
    ap.add_argument("--visual", default=VISUAL_OUT,
                    help="committed data/visual.json (baseline fallback)")
    ap.add_argument("--events-only", action="store_true",
                    help="only refresh data/events.json (nonzero on failure)")
    ap.add_argument("--skip-events", action="store_true",
                    help="full catalog run without the events refresh "
                         "(CI runs events as its own alerting step)")
    ap.add_argument("--events-out", default=EVENTS_OUT)
    ap.add_argument("--health", default=HEALTH_PATH)
    ap.add_argument("--check-stale", action="store_true",
                    help="exit nonzero if catalog/events health is stale")
    ap.add_argument("--max-age-days", type=float, default=8)
    ap.add_argument("--verify-live", action="store_true",
                    help="poll the deployed site until its data "
                         "fingerprints match local/--expect-* values")
    ap.add_argument("--live-base", default=LIVE_BASE_URL)
    ap.add_argument("--verify-attempts", type=int, default=30)
    ap.add_argument("--verify-delay", type=float, default=10,
                    help="seconds between live-verification polls")
    ap.add_argument("--expect-catalog-fingerprint", default=None)
    ap.add_argument("--expect-source-fingerprint", default=None)
    ap.add_argument("--expect-count", type=int, default=None)
    ap.add_argument("--expect-events-fingerprint", default=None)
    ap.add_argument("--expect-profile-fingerprint", default=None)
    ap.add_argument("--expect-app-js-sha256", default=None)
    ap.add_argument("--expect-styles-css-sha256", default=None)
    ap.add_argument("--expect-index-html-sha256", default=None)
    ap.add_argument("--expect-app-views-js-sha256", default=None)
    ap.add_argument("--expect-styles-views-css-sha256", default=None)
    ap.add_argument("--expect-app-profile-js-sha256", default=None)
    ap.add_argument("--expect-styles-profile-css-sha256", default=None)
    ap.add_argument("--expect-sw-js-sha256", default=None)
    ap.add_argument("--now", default=None,
                    help="ISO timestamp override (testing --check-stale)")
    args = ap.parse_args(argv)
    if args.cdn_limit < 0 or args.max_age_days < 0 \
            or args.verify_attempts < 1 or args.verify_delay < 0:
        ap.error("limits/attempts/delay must be non-negative "
                 "(verify-attempts at least 1)")
    now = _parse_time(args.now) if args.now else None
    if args.now and now is None:
        ap.error(f"--now is not an ISO timestamp: {args.now!r}")

    if args.verify_live:
        expected = expected_live_fingerprints(
            items_path=args.items, events_path=args.events_out,
            health_path=args.health)
        for key, value in (
                ("catalog_fingerprint", args.expect_catalog_fingerprint),
                ("source_fingerprint", args.expect_source_fingerprint),
                ("count", args.expect_count),
                ("events_fingerprint", args.expect_events_fingerprint),
                ("profile_fingerprint", args.expect_profile_fingerprint),
                ("app_js_sha256", args.expect_app_js_sha256),
                ("styles_css_sha256", args.expect_styles_css_sha256),
                ("index_html_sha256", args.expect_index_html_sha256),
                ("app_views_js_sha256", args.expect_app_views_js_sha256),
                ("styles_views_css_sha256",
                 args.expect_styles_views_css_sha256),
                ("app_profile_js_sha256",
                 args.expect_app_profile_js_sha256),
                ("styles_profile_css_sha256",
                 args.expect_styles_profile_css_sha256),
                ("sw_js_sha256", args.expect_sw_js_sha256)):
            if value is not None:
                expected[key] = value
        result = verify_live(args.live_base, expected=expected,
                             attempts=max(1, args.verify_attempts),
                             delay=max(0, args.verify_delay),
                             check_shards=True)
        if not result["ok"]:
            print("ERROR: live site does not match the tested data "
                  f"after {result['attempts']} attempt(s): "
                  + "; ".join(result["mismatches"]), file=sys.stderr)
            return 1
        return 0

    if args.check_stale:
        # read_json returns whatever JSON is in the file: a list/str
        # items.json used to crash here on .get instead of reporting
        # stale. check_stale itself tolerates non-object health/events.
        items_data = read_json(args.items, default={})
        items_meta = items_data.get("meta", {}) \
            if isinstance(items_data, dict) else {}
        problems = check_stale(
            read_json(args.health, default={}),
            read_json(args.events_out, default={}),
            items_meta=items_meta,
            now=now, max_age_days=args.max_age_days)
        if problems:
            for problem in problems:
                print(f"STALE: {problem}", file=sys.stderr)
            return 1
        print(f"health ok: catalog/events fresh within "
              f"{args.max_age_days} days, future event present")
        return 0

    if args.events_only:
        result = update_events(args.write, events_out=args.events_out,
                               health_path=args.health, now=now)
        if not args.write:
            print("dry-run only; re-run with --write to update events")
        if not result["ok"]:
            print(f"ERROR: events update failed: {result['error']}",
                  file=sys.stderr)
            return 1
        return 0

    # Baseline first (fail fast on malformed committed data): --out file,
    # else the local catalog, else committed data/items.json+details+
    # visual -- the fresh-checkout case where the local catalog is absent.
    try:
        old, baseline_label = load_old_catalog(
            args.out, items_path=args.items, details_path=args.details,
            visual_path=args.visual)
    except ValueError as e:
        _fail_health(args, f"baseline failed: {e}")
        print(f"ERROR: baseline failed: {e}; nothing changed",
              file=sys.stderr)
        return 1
    print(f"baseline: {baseline_label} ({len(old.get('rows', []))} rows)")

    try:
        fetched = fetch_catalog()
    except CatalogFetchError as e:
        _fail_health(args, str(e))
        print("ERROR: all catalog sources failed; nothing changed",
              file=sys.stderr)
        return 1
    rows, media = fetched["rows"], fetched["media"]
    used, source_errors = fetched["used"], fetched["errors"]
    source_fingerprint = sha256_hex(fetched["raw"])

    diff = diff_catalog(old.get("rows", []), rows)
    new_rows, gone_ids, changed = (diff["new_rows"], diff["gone_ids"],
                                   diff["changed"])
    changed_image_rows = diff.get("changed_image_rows") or []
    visual_preserved, visual_dropped = (diff["visual_preserved"],
                                        diff["visual_dropped"])
    new_id_set = {r["id"] for r in rows}
    dual = sum(1 for r in rows if r.get("price_pips") is not None)
    no_image = [r["id"] for r in rows if not r["images"]]
    no_visual = sum(1 for r in rows if "visual" not in r)
    print(f"source: {used}")
    print(f"source fingerprint: sha256:{source_fingerprint[:16]}")
    print(f"rows: {len(old.get('rows', []))} -> {len(rows)}  "
          f"new={len(new_rows)} removed={len(gone_ids)} changed={changed}")
    print(f"media entries: {len(media)}  visual preserved={visual_preserved} "
          f"dropped_image_changed={visual_dropped} missing={no_visual}")
    print(f"image coverage: {len(rows) - len(no_image)}/{len(rows)} present, "
          f"{len(no_image)} missing")
    if no_visual:
        print(f"WARNING: {no_visual} items without visual metadata "
              "(hue unknown/animated=0 until enrichment; sidecar may cover)")
    if dual:
        print(f"dual-currency items: {dual} "
              "(primary Coins + Pips at tuple index 9)")
    if no_image:
        print(f"WARNING: {len(no_image)} items without images: {no_image[:10]}")
    if len(no_image) / len(rows) > MAX_MISSING_IMAGE_FRACTION \
            and not args.allow_missing_images:
        _fail_health(args, f"image coverage too low: {len(no_image)} missing")
        print("ERROR: image coverage too low; nothing written. "
              "Pass --allow-missing-images to override.", file=sys.stderr)
        return 1

    cdn = None
    if args.check_cdn:
        cdn = check_cdn(new_rows, limit=args.cdn_limit,
                        changed_rows=changed_image_rows)
        for miss in cdn["misses"]:
            print(f"  CDN miss: {miss['id']} {miss['uri']}")
        print(f"CDN check: checked={cdn['checked']} skipped={cdn['skipped']} "
              f"unchecked={cdn['unchecked']} "
              f"failed={cdn['failed']} total_new={cdn['total_new']} "
              f"changed_images={cdn['total_changed_images']} "
              f"limit={cdn['limit']}")
        if cdn["unchecked"]:
            _fail_health(args, f"CDN check incomplete: "
                               f"{cdn['unchecked']} images unchecked "
                               f"(limit {cdn['limit']})")
            print("ERROR: CDN images left unchecked past the limit; "
                  "nothing written. Raise --cdn-limit to prove them.",
                  file=sys.stderr)
            return 1
        if cdn["failed"]:
            _fail_health(args, f"CDN check failed: {cdn['failed']} misses")
            print("ERROR: CDN image check failed; nothing written",
                  file=sys.stderr)
            return 1

    if suspicious_shrink(len(old.get("rows", [])), len(rows)) \
            and not args.force:
        _fail_health(args, "row count shrank >5%")
        print("ERROR: refusing: row count shrank >5% vs baseline "
              f"({len(old.get('rows', []))} -> {len(rows)}; "
              "use --force if this is real)", file=sys.stderr)
        return 1
    if not args.write:
        if not args.skip_events:
            update_events(False, events_out=args.events_out,
                          health_path=args.health, now=now)
        print("dry-run only; re-run with --write to update, "
              "then: python3 build_data.py")
        return 0

    enrich = enrich_missing_visual(rows)
    if enrich["checked"]:
        print(f"visual enrichment: checked={enrich['checked']} "
              f"animated={enrich['animated']} failed={enrich['failed']}")
    if os.path.exists(args.out):
        stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
        shutil.copy2(args.out, f"{args.out}.bak-{stamp}")
    meta = dict(old.get("meta", {}))
    # Preserve dataset_version (build_data.py reads it); the raw-source
    # fingerprint below is the version signal that actually changes.
    # site_last_updated only moves when catalog content actually
    # changed, so build_seo.py's sitemap lastmod does not churn weekly
    # on a no-change refresh (health.fetched_at records the fetch).
    if not new_rows and not gone_ids and changed == 0 \
            and meta.get("site_last_updated"):
        print("catalog content unchanged; keeping site_last_updated "
              f"{meta['site_last_updated']!r}")
    else:
        meta["site_last_updated"] = datetime.datetime.now(TEHRAN).strftime(
            "%Y-%m-%d %H:%M Tehran (fetched)")
    fetched_at = iso_now()
    meta.update({
        "source": used,
        "source_mirror": SOURCES[1],
        "source_fingerprint": source_fingerprint,
        "fetched": fetched_at,
        "fetcher": "update_catalog.py (platopedia primary, GitHub mirror "
                   "fallback; see DATA-SOURCE.md)",
        "rows": len(rows), "media_entries": len(media),
        "dual": dual, "images_missing": len(no_image),
        "media_only_ids": sorted(set(media) - new_id_set,
                                 key=lambda x: int(x) if x.isdigit() else 10**9),
    })
    text = json.dumps({"meta": meta, "rows": rows}, indent=1,
                      ensure_ascii=False)
    atomic_write_many([(args.out, text, lambda t: json.loads(t))])
    print(f"wrote {args.out} ({len(rows)} rows). Next: python3 build_data.py")
    update_health("catalog", {
        "status": "ok", "source": used, "fetched_at": fetched_at,
        "source_fingerprint": source_fingerprint,
        "dataset_version": meta.get("dataset_version"),
        "rows": len(rows), "new": len(new_rows),
        "removed": len(gone_ids), "changed": changed, "dual": dual,
        "baseline": {"source": baseline_label,
                     "rows": len(old.get("rows", []))},
        "source_errors": source_errors,
        "images_present": len(rows) - len(no_image),
        "images_missing": len(no_image),
        "visual_preserved": visual_preserved,
        "visual_dropped_image_changed": visual_dropped,
        "visual_missing": no_visual,
        "cdn": ({k: cdn[k] for k in
                 ("total_new", "total_changed_images", "limit", "checked",
                  "skipped", "unchecked", "failed")}
                if cdn else {"checked": 0, "skipped": len(new_rows),
                             "unchecked": 0,
                             "failed": 0, "total_new": len(new_rows),
                             "note": "not run"}),
    }, path=args.health)
    # Events after the catalog write: a failure here warns + marks health
    # but does not undo or block the catalog update. CI passes
    # --skip-events and runs --events-only as its own alerting step.
    if not args.skip_events:
        update_events(True, events_out=args.events_out,
                      health_path=args.health, now=now)
    return 0


if __name__ == "__main__":
    sys.exit(main())
