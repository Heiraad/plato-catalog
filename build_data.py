#!/usr/bin/env python3
"""Convert ~/workspace/plato-items-catalog.json -> data/items.json + details.json.

Run after update_catalog.py --write:  python3 build_data.py

Item tuple (data/items.json "items"):
  [id, name, typeIdx, price, currency(0=Coins,1=Pips), flagsMask,
   imageUri, hueIdx, animated]                      -- normal item, len 9
  [..., pricePips]                                  -- dual-currency, len 10
  Index 9 exists ONLY for dual-currency items and is the secondary
  Pips amount; it is valid only when the primary currency is Coins
  (index 4 == 0, index 3 = Coins amount). A source row with primary
  Pips AND price_pips is ambiguous and fails the build instead of
  being silently dropped or mislabelled. meta.dual counts len-10 rows.
flagsMask bits: 1 new, 2 discounted, 4 rare, 8 tournament, 16 ranked, 32 event

Details (data/details.json), keyed by item id, omitted when empty:
  "info text"                          -- no audio
  ["info text", [[type, uri], ...]]    -- ALL audios, source order
  (legacy ["info", "uri"] is never emitted any more; app.js accepts both)

Visual metadata (hue/animated) comes from the committed sidecar
data/visual.json, NOT from the source catalog alone, so a clean rebuild
from a fresh source (which has no locally computed `visual`) cannot
lose colors/animated. Sidecar format v1:
  {"version":1, "hues":[12 families], "generated_from":{...},
   "items":{id:[sha256(imageUri)[:16], animated0/1,
                [[hueIdx, pctTenths], ...dominant], hueFamilyIdx]}}
An entry is used only when its fingerprint matches the item's current
image uri; a changed image makes the entry stale. Items with no usable
visual metadata get the explicit hue "unknown" (appended to hues, so
known hue indices never shift) and animated=0 -- never silently grey.
If unknown items exceed 5% the build fails (sidecar missing/truncated
or mass image change) unless --allow-unknown-visual is passed.
Regenerate/merge the sidecar after enrichment with --write-visual-sidecar
(it merges: a source without visual data can never wipe the sidecar).

Safety: everything is validated in memory, then both output files are
staged and re-validated on disk before either is replaced (see
catalog_common.atomic_write_many). A failed/tiny build leaves the
previous data/items.json and data/details.json byte-identical.
"""
import argparse
import collections
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import (HEALTH_PATH, atomic_write_many, fingerprint_of,
                            image_fingerprint, iso_now, merged_health, merge_hype_rows,
                            read_json, safe_uri)

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.expanduser("~/workspace/plato-items-catalog.json")
DATA_DIR = os.path.join(HERE, "data")
VISUAL_PATH = os.path.join(DATA_DIR, "visual.json")
FLAG_BITS = [("new", 1), ("discounted", 2), ("rare", 4),
             ("tournament", 8), ("ranked", 16), ("event", 32)]
# The 12 real hue families, alphabetical (stable indices). "unknown" is
# appended at build time only when needed, never part of the sidecar.
KNOWN_HUES = ["black", "blue", "cyan", "green", "grey", "orange", "pink",
              "purple", "red", "white", "yellow", "yellow-green"]
UNKNOWN_HUE = "unknown"
MAX_UNKNOWN_FRACTION = 0.05
MAX_MISSING_IMAGE_FRACTION = 0.005
IMAGE_BASE = "https://profile.platocdn.com/"
AUDIO_BASE = "https://game-assets-prod.platocdn.com/"
DETAIL_SHARDS = 32  # data/details/NN.json, shard = int(id) % 32


class BuildError(ValueError):
    pass


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


# ---------------------------------------------------------------- visual
def visual_entry_from_row(row):
    """Normalize a source row's `visual` dict to a sidecar entry, or None."""
    v = row.get("visual")
    if not v:
        return None
    if not isinstance(v, dict):
        raise BuildError(f"bad visual for {row.get('id')}: {v!r}")
    hi = {h: i for i, h in enumerate(KNOWN_HUES)}
    dominant = []
    colors = v.get("dominant_colors") or []
    if not isinstance(colors, list) or len(colors) > 16:
        raise BuildError(f"bad dominant colors for {row.get('id')}")
    for c in colors:
        if not isinstance(c, dict):
            raise BuildError(f"bad dominant color for {row.get('id')}: {c!r}")
        family, pct = c.get("family"), c.get("pct")
        if family not in hi or isinstance(pct, bool) \
                or not isinstance(pct, (int, float)) \
                or not 0 <= pct <= 100:
            raise BuildError(f"bad dominant color for {row.get('id')}: {c!r}")
        dominant.append([hi[family], round(pct * 10)])
    hue_family = v.get("hue_family")
    images = row.get("images")
    uri = images[0] if isinstance(images, list) and images else ""
    animated = 1 if v.get("animated") is True or v.get("animated") == 1 else 0
    if hue_family == UNKNOWN_HUE:
        # v482: animated flag enriched from image bytes before colour
        # enrichment; hue stays honestly unknown, never guessed white.
        return [image_fingerprint(uri if isinstance(uri, str) else ""),
                animated, [], hi["white"]]
    if hue_family not in hi:
        raise BuildError(f"bad hue_family for {row.get('id')}: {hue_family!r}")
    return [image_fingerprint(uri if isinstance(uri, str) else ""),
            animated, dominant, hi[hue_family]]


def hue_from_entry(entry, type_name=None):
    """Derive the display hue from a sidecar entry.

    White is the static-preview background, so it is skipped unless it
    covers >=85% (mostly-white art stays white: a 3.5% black outline
    must not flip a 90%-white item to black). Otherwise the winner is
    the non-white family with the LARGEST summed coverage (>=3%), not
    the first family in dominant order: dominant lists individual
    colours, so e.g. pink 24.5% used to beat orange 23.2%+15.9% even
    though orange covers 39.1% of the art. Ties keep dominant order.
    With no family at >=3%, fall back to the stored hue_family.

    Known limit, not fixable here: animated entries were enriched
    from a single frame, so a fade-from-black first frame can record
    ~100% black for colourful art (31 entries are pure black). The
    sidecar carries no later-frame colours to recover from; those
    items need re-enrichment, not a build-time guess.
    """
    totals = {}
    first_seen = {}
    for pos, (hue_idx, pct_tenths) in enumerate(entry[2]):
        family = KNOWN_HUES[hue_idx]
        totals[family] = totals.get(family, 0) + pct_tenths
        first_seen.setdefault(family, pos)
    if totals.get("white", 0) >= 850:
        # A coloured badge on a white preview background is that
        # colour, not white: Gold Star is 85.8% white + 8% yellow,
        # Female Badge 85.1% white + 8.8% red. Chromatic families
        # at >=5% win; black/grey outlines need >=10% so a thin
        # outline never flips mostly-white art.
        chrom = [(total, -first_seen[family], family)
                 for family, total in totals.items()
                 if type_name == "Badge"
                 and family not in ("white", "black", "grey", "unknown")
                 and total >= 50]
        if chrom:
            return max(chrom)[2]
        neutral = [(total, -first_seen[family], family)
                   for family, total in totals.items()
                   if family in ("black", "grey") and total >= 100]
        if neutral:
            return max(neutral)[2]
        return "white"
    candidates = [(total, -first_seen[family], family)
                  for family, total in totals.items()
                  if family != "white" and total >= 30]
    if candidates:
        return max(candidates)[2]
    return KNOWN_HUES[entry[3]]


def validate_sidecar(sidecar):
    if not isinstance(sidecar, dict) or sidecar.get("version") != 1:
        raise BuildError("visual sidecar: unsupported version")
    if sidecar.get("hues") != KNOWN_HUES:
        raise BuildError("visual sidecar: hues list mismatch")
    items = sidecar.get("items")
    if not isinstance(items, dict):
        raise BuildError("visual sidecar: items is not an object")
    for item_id, entry in items.items():
        ok = (isinstance(item_id, str) and item_id.isdigit()
              and isinstance(entry, list) and len(entry) == 4
              and isinstance(entry[0], str) and len(entry[0]) == 16
              and all(c in "0123456789abcdef" for c in entry[0])
              and _is_int(entry[1]) and entry[1] in (0, 1)
              and isinstance(entry[2], list)
              and all(isinstance(d, list) and len(d) == 2
                      and _is_int(d[0]) and 0 <= d[0] < len(KNOWN_HUES)
                      and _is_int(d[1]) and 0 <= d[1] <= 1000
                      for d in entry[2])
              # pct tenths are rounded per colour, so the sum may
              # exceed 1000 by up to one tenth per entry (real data: 1001)
              and sum(d[1] for d in entry[2]) <= 1000 + len(entry[2])
              and _is_int(entry[3]) and 0 <= entry[3] < len(KNOWN_HUES))
        if not ok:
            raise BuildError(f"visual sidecar: bad entry for {item_id}: {entry!r}")
    return sidecar


def load_sidecar(path):
    if not path or not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        return validate_sidecar(json.load(f))


def serialize_sidecar(sidecar):
    """One item per line: stable, diff-friendly despite 12k entries."""
    def sort_key(item_id):
        return (0, int(item_id), "") if str(item_id).isdigit() else (1, 0, str(item_id))
    lines = ["{"]
    lines.append(' "version": 1,')
    lines.append(' "format": "items[id]=[sha256(imageUri)[:16],animated0/1,'
                 '[[hueIdx,pctTenths],...],hueFamilyIdx]; hues[hueIdx]=family",')
    lines.append(f' "hues": {json.dumps(sidecar["hues"])},')
    lines.append(f' "generated_from": {json.dumps(sidecar.get("generated_from", {}), ensure_ascii=False)},')
    lines.append(' "items": {')
    ids = sorted(sidecar["items"], key=sort_key)
    for n, item_id in enumerate(ids):
        comma = "," if n < len(ids) - 1 else ""
        lines.append(f'  {json.dumps(item_id)}: '
                     f'{json.dumps(sidecar["items"][item_id], separators=(",", ":"))}{comma}')
    lines += [" }", "}"]
    return "\n".join(lines) + "\n"


def merge_sidecar(existing, rows, source_meta):
    """Merge source visual data into the sidecar; never shrink it.

    Returns (sidecar, stats). Rows without `visual` keep their existing
    entry; rows with `visual` refresh theirs (new fingerprint included).
    """
    if existing is not None:
        validate_sidecar(existing)
    if not isinstance(rows, list) or any(
            not isinstance(r, dict)
            or not isinstance(r.get("id"), str) or not r["id"].isdigit()
            for r in rows):
        raise BuildError("sidecar merge: rows must be objects with digit ids")
    if len({r["id"] for r in rows}) != len(rows):
        raise BuildError("sidecar merge: duplicate ids")
    items = dict((existing or {}).get("items", {}))
    current_ids = {row["id"] for row in rows}
    pruned = len(items) - len(current_ids & set(items))
    items = {k: v for k, v in items.items() if k in current_ids}
    added = updated = kept = 0
    for row in rows:
        entry = visual_entry_from_row(row)
        if entry is None:
            if row["id"] in items:
                kept += 1
            continue
        if row["id"] not in items:
            added += 1
        elif items[row["id"]] != entry:
            updated += 1
        items[row["id"]] = entry
    if not items:
        raise BuildError("no visual metadata in source and no existing "
                         "sidecar; refusing to write an empty sidecar")
    generated_from = dict((existing or {}).get("generated_from", {}))
    if added or updated or not existing:
        generated_from = {
            "dataset_version": source_meta.get("dataset_version"),
            "site_last_updated": source_meta.get("site_last_updated"),
            "source_rows": len(rows),
            "visual_entries": len(items),
            "animated": sum(e[1] for e in items.values()),
            "merged_at": iso_now(),
        }
    sidecar = {"version": 1, "hues": list(KNOWN_HUES),
               "generated_from": generated_from, "items": items}
    validate_sidecar(sidecar)
    return sidecar, {"added": added, "updated": updated, "kept": kept,
                     "pruned": pruned, "entries": len(items)}


def resolve_visual(row, sidecar):
    """Return (hue, animated, origin) for one row.

    origin: "sidecar" | "source" | "stale" | "missing".
    A sidecar entry whose fingerprint no longer matches the image uri is
    stale: the image changed, so its colors/animated must not be reused,
    and a `visual` dict the updater preserved by id is equally suspect.
    """
    images = row.get("images")
    uri = images[0] if isinstance(images, list) and images else ""
    if not isinstance(uri, str):
        uri = ""
    entry = (sidecar or {}).get("items", {}).get(row["id"])
    if entry is not None:
        if entry[0] == image_fingerprint(uri):
            if not entry[2]:
                return UNKNOWN_HUE, entry[1], "sidecar"
            return hue_from_entry(entry, row.get("type")), entry[1], "sidecar"
        return UNKNOWN_HUE, 0, "stale"
    entry = visual_entry_from_row(row)
    if entry is not None:
        if not entry[2]:
            return UNKNOWN_HUE, entry[1], "source"
        return hue_from_entry(entry, row.get("type")), entry[1], "source"
    return UNKNOWN_HUE, 0, "missing"


# ------------------------------------------------------------------ build

BUNDLE_PARENTS = {
    "Cold North": "50305",
    "Artist's Choice 2024": "50300",
    "Classique Games": "50298",
    "Classique Game": "50298",
}
BLOOD_MOON_PROFILE_TYPES = {"Banner", "Frame", "Chat", "Badge", "Star Skins"}


def bundle_parents(rows):
    """Verified parent bundle id per 999-Pips bundle-exclusive item.

    Membership comes from source info ("* X Bundle Exclusive") and is
    only emitted when the parent bundle row itself exists. Blood Moon
    splits by item kind: profile items -> Profile Bundle (50284),
    game items -> Game 1 Bundle (50287), matching each bundle's own
    exclusive count in its description. Parent price is never stored
    here; the app reads it from the bundle item's own data."""
    ids = {r.get("id") for r in rows}
    out = {}
    for r in rows:
        if r.get("currency") != "Pips" or r.get("price") != 999:
            continue
        info = r.get("info") or ""
        if "Bundle Exclusive" not in info:
            continue
        parent = None
        for name, pid in BUNDLE_PARENTS.items():
            if name in info:
                parent = pid
                break
        if parent is None and "Blood Moon Rising" in info:
            parent = ("50284" if r.get("type") in BLOOD_MOON_PROFILE_TYPES
                      else "50287")
        if parent and parent in ids:
            out[r["id"]] = parent
    return out

def build(rows, source_meta, sidecar, min_items=10000,
          allow_unknown_visual=False, allow_missing_images=False,
          previous_payload=None):
    """Validate rows and build (items_payload, details, stats) in memory."""
    if isinstance(rows, list):
        rows = merge_hype_rows(rows)
    errors = []
    if not isinstance(rows, list) or len(rows) < min_items:
        raise BuildError(
            f"refusing tiny build: "
            f"{len(rows) if isinstance(rows, list) else 'non-list'} rows "
            f"< min_items={min_items}")
    if any(not isinstance(r, dict) for r in rows):
        raise BuildError("source rows must all be objects")
    if not isinstance(source_meta, dict):
        raise BuildError("source meta must be an object")
    if sidecar is not None:
        validate_sidecar(sidecar)
    ids = [r.get("id") for r in rows
           if isinstance(r.get("id"), str)]
    if len(set(ids)) != len(ids):
        dup = [i for i, n in collections.Counter(ids).items() if n > 1]
        errors.append(f"duplicate ids: {dup[:10]}")

    dual_ids, missing_image_ids = [], []
    origins = collections.Counter()
    resolved = {}
    for r in rows:
        rid = r.get("id")
        if not isinstance(rid, str) or not rid.isdigit() or len(rid) > 12:
            errors.append(f"bad id: {rid!r}")
            continue
        if not isinstance(r.get("name"), str) or not r["name"].strip() \
                or len(r["name"]) > 200 \
                or not isinstance(r.get("type"), str) \
                or not r["type"].strip() or len(r["type"]) > 80:
            errors.append(f"missing/bad name/type: {rid}")
        if r.get("info") is not None and (
                not isinstance(r["info"], str) or len(r["info"]) > 4000):
            errors.append(f"bad info: {rid}")
        if r.get("currency") not in ("Coins", "Pips") \
                or not _is_int(r.get("price")) or not 0 <= r["price"] <= 100_000_000:
            errors.append(f"invalid price/currency: {rid}")
        price_pips = r.get("price_pips")
        if price_pips is not None:
            if not _is_int(price_pips) or not 0 <= price_pips <= 100_000_000:
                errors.append(f"invalid price_pips: {rid}={price_pips!r}")
            elif r.get("currency") != "Coins":
                errors.append(f"dual price with primary {r.get('currency')} "
                              f"is ambiguous, refusing to guess: {rid}")
            else:
                dual_ids.append(rid)
        images = r.get("images") or []
        if not isinstance(images, list) or len(images) > 20:
            errors.append(f"images not a list: {rid}")
            images = []
        if not images or not images[0]:
            missing_image_ids.append(rid)
        elif not safe_uri(images[0]):
            errors.append(f"bad image uri: {rid} {images[0]!r}")
        audios = r.get("audios") or []
        if not isinstance(audios, list) or len(audios) > 40:
            errors.append(f"audios not a list: {rid}")
            audios = []
        for audio in audios:
            if not (isinstance(audio, (list, tuple)) and len(audio) == 2
                    and isinstance(audio[0], str) and 0 < len(audio[0]) <= 40
                    and safe_uri(audio[1])):
                errors.append(f"bad audio entry: {rid} {audio!r}")
        flags = r.get("flags") or {}
        if not isinstance(flags, dict) or any(
                flags.get(k) not in (0, 1, True, False, None)
                for k, _bit in FLAG_BITS):
            errors.append(f"bad flags: {rid}")
        resolved[rid] = resolve_visual(r, sidecar)
        origins[resolved[rid][2]] += 1
    if errors:
        raise BuildError("; ".join(errors[:10])
                         + (f" (+{len(errors) - 10} more)"
                            if len(errors) > 10 else ""))

    # Animated-only enrichment (hue_family="unknown", no dominant
    # colours) resolves to UNKNOWN_HUE with origin "source"/"sidecar",
    # not stale/missing: count by resolved hue, or hues[] lacks
    # "unknown" and hi[hue] KeyErrors on the first new drop item.
    unknown = sum(1 for hue, _animated, _origin in resolved.values()
                  if hue == UNKNOWN_HUE)
    if unknown and unknown / len(rows) > MAX_UNKNOWN_FRACTION \
            and not allow_unknown_visual:
        raise BuildError(
            f"visual coverage too low: {unknown}/{len(rows)} unknown "
            f"(stale={origins['stale']} missing={origins['missing']}); "
            "sidecar missing/truncated or mass image change. "
            "Re-enrich + --write-visual-sidecar, or --allow-unknown-visual.")
    if missing_image_ids \
            and len(missing_image_ids) / len(rows) > MAX_MISSING_IMAGE_FRACTION \
            and not allow_missing_images:
        raise BuildError(
            f"image coverage too low: {len(missing_image_ids)}/{len(rows)} "
            f"items without an image uri: {missing_image_ids[:10]}; "
            "pass --allow-missing-images to build anyway.")

    counts = collections.Counter(r["type"] for r in rows)
    types = sorted(counts, key=lambda t: (-counts[t], t))
    hues = list(KNOWN_HUES) + ([UNKNOWN_HUE] if unknown else [])
    ti = {t: i for i, t in enumerate(types)}
    hi = {h: i for i, h in enumerate(hues)}

    items, details = [], {}
    audio_items = audios_total = 0
    for r in rows:
        hue, animated, _origin = resolved[r["id"]]
        mask = sum(b for k, b in FLAG_BITS if (r.get("flags") or {}).get(k))
        item = [r["id"], r["name"], ti[r["type"]], r["price"],
                1 if r["currency"] == "Pips" else 0, mask,
                (r.get("images") or [""])[0], hi[hue], animated]
        if r.get("price_pips") is not None:
            item.append(r["price_pips"])  # index 9, dual-currency only
        items.append(item)
        info = r.get("info") or ""
        audios = [[a[0], a[1]] for a in (r.get("audios") or [])]
        if audios:
            audio_items += 1
            audios_total += len(audios)
            details[r["id"]] = [info, audios]
        elif info:
            details[r["id"]] = info

    # Previous prices: Platopedia sends only current price + discounted
    # flag, never the old price. Capture it from our own previous
    # payload at the transition into discounted, then preserve it
    # while the flag stays; drop it when the discount ends. Seeded
    # Dec 2026 entries came from this repo's git history (Dec 21
    # snapshot), never invented.
    prev_items = {}
    prev_discounts = {}
    if isinstance(previous_payload, dict):
        for i in previous_payload.get("items") or []:
            if isinstance(i, list) and len(i) in (9, 10):
                prev_items[i[0]] = i
        pd = (previous_payload.get("meta") or {}).get("discounts")
        if isinstance(pd, dict):
            prev_discounts = pd
    # Previous drop: Platopedia's new flag moves to the latest drop
    # only, so the drop before it (Fawnling + Snowflake Star, Dec 23)
    # lost the flag when the 2027 set landed and vanished from the
    # rail and the top of catalog New (owner 2026-12-31). Remember the
    # rotated-out drop in meta.previous_new_ids; the app ranks it
    # right after the current drop. Seeded in data/items.json from
    # git history; rotation here keeps it current on later refreshes.
    current_new = [i[0] for i in items if i[5] & 1]
    prev_new = [i[0] for i in prev_items.values() if i[5] & 1]
    prev_recent = []
    if isinstance(previous_payload, dict):
        pr = (previous_payload.get("meta") or {}).get("previous_new_ids")
        if isinstance(pr, list):
            prev_recent = [x for x in pr if isinstance(x, str)]
    rotated = [x for x in prev_new if x not in current_new]
    previous_new_ids = rotated if rotated else [
        x for x in prev_recent
        if x not in current_new and any(i[0] == x for i in items)][:64]
    discounts = {}
    for i in items:
        if not (i[5] & 2):
            continue
        old = prev_discounts.get(i[0])
        if not (isinstance(old, list) and len(old) == 2
                and _is_int(old[0]) and old[0] > i[3] and old[1] == i[4]):
            prev = prev_items.get(i[0])
            old = [prev[3], prev[4]] if prev and prev[4] == i[4] \
                and _is_int(prev[3]) and prev[3] > i[3] else None
        if old:
            discounts[i[0]] = old
    meta = {
        "discounts": discounts,
        "previous_new_ids": previous_new_ids,
        "count": len(items),
        "coins": sum(1 for i in items
                     if (i[4] == 0 and i[3] not in (99999, 999999))),
        "pips": sum(1 for i in items
                    if (i[4] == 1 and i[3] != 999)
                    or (len(i) == 10 and i[9] != 999)),
        # 999 Pips is a placeholder, not a real single-item price.
        # Raw value stays in the tuple; bundle-exclusive ids (from
        # source info) are labelled as such, the rest price unknown.
        "price999": {r["id"]: "bundle" for r in rows
                     if r["currency"] == "Pips" and r["price"] == 999
                     and "Bundle Exclusive" in (r.get("info") or "")},
        "bundleParents": bundle_parents(rows),
        "dual": len(dual_ids),
        "animated": sum(i[8] for i in items),
        "visual_known": len(items) - unknown,
        "visual_unknown": unknown,
        "images_present": len(items) - len(missing_image_ids),
        "images_missing": len(missing_image_ids),
        "details": len(details),
        "audio_items": audio_items,
        "audios": audios_total,
        "dataset_version": source_meta.get("dataset_version"),
        "site_last_updated": source_meta.get("site_last_updated"),
        "source": source_meta.get("source"),
        "source_fetched": source_meta.get("fetched"),
        "source_fingerprint": source_meta.get("source_fingerprint"),
        "catalog_fingerprint": fingerprint_of(
            {"items": items, "details": details, "discounts": discounts,
             "types": types, "hues": hues}),
        "image_base": IMAGE_BASE,
        "audio_base": AUDIO_BASE,
    }
    payload = {"meta": meta, "types": types, "hues": hues, "items": items}
    validate_payload(payload, details)
    stats = {"origins": dict(origins), "unknown": unknown,
             "stale_ids": [r["id"] for r in rows
                           if resolved[r["id"]][2] == "stale"][:10],
             "missing_image_ids": missing_image_ids[:10],
             "dual_ids": dual_ids[:10]}
    return payload, details, stats


def _check(condition, message="validation failed"):
    if not condition:
        raise ValueError(message)


def validate_payload(payload, details):
    """Cross-check a built payload (also used on staged files pre-replace)."""
    check = _check
    check(isinstance(payload, dict) and isinstance(details, dict),
          "payload/details must be objects")
    meta, types, hues, items = (payload.get("meta"), payload.get("types"),
                                payload.get("hues"), payload.get("items"))
    check(isinstance(meta, dict) and isinstance(types, list)
          and isinstance(hues, list) and isinstance(items, list),
          "payload meta/types/hues/items have bad types")
    check(all(isinstance(t, str) and t for t in types)
          and len(set(types)) == len(types), "bad/duplicate types")
    check(meta.get("count") == len(items), "meta.count != items length")
    check(meta.get("image_base") == IMAGE_BASE
          and meta.get("audio_base") == AUDIO_BASE, "bad media base")
    check(all(isinstance(i, list) and len(i) in (9, 10) for i in items),
          "bad item tuple")
    check(len({i[0] for i in items
               if isinstance(i[0], str)}) == len(items),
          "duplicate/malformed item ids")
    check(hues[:len(KNOWN_HUES)] == KNOWN_HUES, "hue indices shifted")
    check(len(hues) in (len(KNOWN_HUES), len(KNOWN_HUES) + 1), "bad hues")
    dual = 0
    for i in items:
        check(isinstance(i, list) and len(i) in (9, 10),
              f"bad tuple {i!r}")
        check(isinstance(i[0], str) and i[0].isdigit() and len(i[0]) <= 12
              and isinstance(i[1], str) and i[1] and len(i[1]) <= 200,
              f"bad id/name {i[0]!r}")
        check(_is_int(i[2]) and 0 <= i[2] < len(types),
              f"typeIdx out of range {i[0]}")
        check(_is_int(i[7]) and 0 <= i[7] < len(hues),
              f"hueIdx out of range {i[0]}")
        check(_is_int(i[4]) and i[4] in (0, 1)
              and _is_int(i[8]) and i[8] in (0, 1), \
            f"bad currency/animated {i[0]}")
        check(_is_int(i[5]) and 0 <= i[5] < 64, f"bad flagsMask {i[0]}")
        check(i[6] == "" or safe_uri(i[6]), f"bad image uri {i[0]}")
        check(_is_int(i[3]) and 0 <= i[3] <= 100_000_000, f"bad price {i[0]}")
        if len(i) == 10:
            dual += 1
            check(i[4] == 0 and _is_int(i[9]) and 0 <= i[9] <= 100_000_000, \
                f"index9 must be Pips amount with primary Coins: {i[0]}")
    discounts = meta.get("discounts", {})
    check(isinstance(discounts, dict), "meta.discounts must be object")
    by_id = {i[0]: i for i in items}
    for did, old in discounts.items():
        i = by_id.get(did)
        check(i is not None and (i[5] & 2) and isinstance(old, list)
              and len(old) == 2 and _is_int(old[0]) and old[0] > i[3]
              and old[1] == i[4], f"bad discount entry {did}: {old!r}")
    prev_new_ids = meta.get("previous_new_ids", [])
    check(isinstance(prev_new_ids, list) and len(prev_new_ids) <= 64
          and len(set(prev_new_ids)) == len(prev_new_ids)
          and all(x in by_id and not (by_id[x][5] & 1)
                  for x in prev_new_ids),
          "meta.previous_new_ids mismatch")
    check(meta.get("dual") == dual, "meta.dual mismatch")
    check(meta.get("animated") == sum(i[8] for i in items), \
        "meta.animated mismatch")
    check(meta.get("coins") == sum(
        1 for i in items if i[4] == 0 and i[3] not in (99999, 999999)),
        "meta.coins mismatch")
    check(meta.get("pips") == sum(
        1 for i in items if (i[4] == 1 and i[3] != 999)
        or (len(i) == 10 and i[9] != 999)), "meta.pips mismatch")
    price999 = meta.get("price999", {})
    check(isinstance(price999, dict) and all(
        v == "bundle" and any(i[0] == k and i[4] == 1 and i[3] == 999
                              for i in items)
        for k, v in price999.items()), "meta.price999 mismatch")
    bundle_parents_meta = meta.get("bundleParents", {})
    check(isinstance(bundle_parents_meta, dict) and all(
        k in price999 and v in by_id
        and types[by_id[v][2]] == "Bundle"
        for k, v in bundle_parents_meta.items()),
        "meta.bundleParents mismatch")
    check(_is_int(meta.get("visual_known"))
          and _is_int(meta.get("visual_unknown"))
          and meta["visual_known"] + meta["visual_unknown"] == len(items))
    check(_is_int(meta.get("images_present"))
          and _is_int(meta.get("images_missing"))
          and meta["images_present"] + meta["images_missing"] == len(items)
          and meta["images_missing"] == sum(1 for i in items if not i[6]),
          "meta image counts mismatch")
    item_ids = {i[0] for i in items}
    audios = 0
    for item_id, entry in details.items():
        check(item_id in item_ids, f"details for unknown id {item_id}")
        if isinstance(entry, list):
            check(len(entry) == 2 and isinstance(entry[0], str)
                and len(entry[0]) <= 4000
                and isinstance(entry[1], list) and 0 < len(entry[1]) <= 40, \
                f"bad details entry {item_id}")
            for audio in entry[1]:
                check(isinstance(audio, list) and len(audio) == 2 \
                    and isinstance(audio[0], str) and audio[0]
                    and safe_uri(audio[1]), \
                    f"bad audio in details {item_id}")
            audios += len(entry[1])
        else:
            check(isinstance(entry, str) and entry and len(entry) <= 4000, f"bad details {item_id}")
    check(meta.get("audios") == audios, "meta.audios mismatch")
    check(meta.get("details") == len(details), "meta.details mismatch")
    return True


def detail_shard_index(item_id):
    return int(item_id) % DETAIL_SHARDS  # ids are digit strings (validated)


def detail_shards(details):
    shards = [dict() for _ in range(DETAIL_SHARDS)]
    for item_id, entry in details.items():
        shards[detail_shard_index(item_id)][item_id] = entry
    return shards


def run_build(src=SRC, out_dir=DATA_DIR, visual_path=VISUAL_PATH,
              health_path=HEALTH_PATH, min_items=10000, force=False,
              allow_unknown_visual=False, allow_missing_images=False,
              write_visual_sidecar=False):
    with open(src, encoding="utf-8") as f:
        source = json.load(f)
    if not isinstance(source, dict) or not isinstance(
            source.get("rows"), list) \
            or not isinstance(source.get("meta", {}), dict):
        raise BuildError("source catalog must be {meta: {...}, rows: [...]}")
    rows, source_meta = source["rows"], source.get("meta", {})

    sidecar = load_sidecar(visual_path)
    sidecar_stats = None
    writes = []
    if write_visual_sidecar:
        sidecar, sidecar_stats = merge_sidecar(sidecar, rows, source_meta)
        writes.append((visual_path, serialize_sidecar(sidecar),
                       lambda t: validate_sidecar(json.loads(t))))

    items_path = os.path.join(out_dir, "items.json")
    details_path = os.path.join(out_dir, "details.json")
    existing = read_json(items_path, default=None)
    payload, details, stats = build(
        rows, source_meta, sidecar, min_items=min_items,
        allow_unknown_visual=allow_unknown_visual,
        allow_missing_images=allow_missing_images,
        previous_payload=existing if isinstance(existing, dict) else None)

    if existing is not None and not (
            isinstance(existing, dict)
            and isinstance(existing.get("items"), list)
            and isinstance(existing.get("meta", {}), dict)):
        raise BuildError("existing items.json is malformed; refusing to "
                         "overwrite it blind (inspect or remove it first)")
    # Older source catalogs may lack source_fingerprint. Preserve the
    # recorded one only when the rebuilt catalog is byte-for-byte the
    # same content, so the fingerprint never labels different data.
    if not payload["meta"].get("source_fingerprint") and existing:
        old_meta = existing.get("meta", {})
        if old_meta.get("catalog_fingerprint") == \
                payload["meta"].get("catalog_fingerprint"):
            preserved = old_meta.get("source_fingerprint")
            if not preserved and health_path:
                health = read_json(health_path, default={}) or {}
                if isinstance(health, dict) and isinstance(
                        health.get("build"), dict) and \
                        health["build"].get("catalog_fingerprint") == \
                        payload["meta"].get("catalog_fingerprint") \
                        and isinstance(health.get("catalog"), dict):
                    preserved = health["catalog"].get("source_fingerprint")
            if preserved:
                payload["meta"]["source_fingerprint"] = preserved
    if existing and not force:
        old_items = existing.get("items", [])
        old_meta = existing.get("meta", {})
        meta_count = old_meta.get("count") if isinstance(old_meta, dict) else None
        if any(not isinstance(i, list) or len(i) not in (9, 10)
               or not isinstance(i[0], str) or not i[0].isdigit()
               for i in old_items):
            raise BuildError("existing items.json has corrupt item tuples; "
                             "refusing to bypass the shrink guard "
                             "(inspect it or pass --force)")
        old_count = max(len(old_items),
                        meta_count if type(meta_count) is int else 0)
        if old_count and payload["meta"]["count"] < 0.95 * old_count:
            raise BuildError(
                f"refusing shrink: {old_count} -> {payload['meta']['count']} "
                "items (>5% fewer); pass --force if this is real")

    items_text = json.dumps(payload, separators=(",", ":"),
                            ensure_ascii=False)
    details_text = json.dumps(details, separators=(",", ":"),
                              ensure_ascii=False)
    writes += [
        (items_path, items_text,
         lambda t: validate_payload(json.loads(t), details)),
        (details_path, details_text,
         lambda t: validate_payload(payload, json.loads(t))),
    ]
    # Sharded details for the browser: opening one item must not load
    # every item's info/audio (~888KB). details.json stays as the
    # pipeline/baseline/fingerprint source; the app fetches one shard.
    for idx, shard in enumerate(detail_shards(details)):
        shard_text = json.dumps(shard, separators=(",", ":"),
                                ensure_ascii=False)
        writes.append((
            os.path.join(out_dir, "details", f"{idx:02d}.json"),
            shard_text,
            lambda t, shard=shard: json.loads(t) == shard or
            (_ for _ in ()).throw(ValueError("detail shard mismatch"))))
    meta = payload["meta"]
    if health_path:
        health = merged_health("build", {
            "status": "ok", "built_at": iso_now(), "count": meta["count"],
            "types": len(payload["types"]), "hues": len(payload["hues"]),
            "animated": meta["animated"], "dual": meta["dual"],
            "visual_known": meta["visual_known"],
            "visual_unknown": meta["visual_unknown"],
            "images_missing": meta["images_missing"],
            "audios": meta["audios"],
            "dataset_version": meta["dataset_version"],
            "catalog_fingerprint": meta["catalog_fingerprint"],
        }, path=health_path)
        writes.append((health_path,
                       json.dumps(health, indent=1, ensure_ascii=False) + "\n",
                       lambda t: json.loads(t)))
    # Stage + validate ALL files before replacing ANY of them.
    atomic_write_many(writes)
    return {"meta": meta, "stats": stats, "sidecar": sidecar_stats,
            "items_path": items_path, "details_path": details_path,
            "items_bytes": len(items_text.encode("utf-8")),
            "details_bytes": len(details_text.encode("utf-8"))}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--src", default=SRC, help="source catalog JSON")
    ap.add_argument("--out-dir", default=DATA_DIR,
                    help="output data directory")
    ap.add_argument("--visual", default=VISUAL_PATH,
                    help="visual sidecar path (default data/visual.json)")
    ap.add_argument("--write-visual-sidecar", action="store_true",
                    help="merge source visual metadata into the sidecar first")
    ap.add_argument("--min-items", type=int, default=10000)
    ap.add_argument("--force", action="store_true",
                    help="allow >5%% shrink vs existing items.json")
    ap.add_argument("--allow-unknown-visual", action="store_true")
    ap.add_argument("--allow-missing-images", action="store_true")
    ap.add_argument("--health", default=None,
                    help="health.json path (default: data/health.json when "
                         "building into the repo data dir)")
    ap.add_argument("--no-health", action="store_true")
    args = ap.parse_args(argv)
    health = None if args.no_health else (
        args.health or (HEALTH_PATH
                        if os.path.abspath(args.out_dir) == DATA_DIR else None))
    try:
        result = run_build(
            src=args.src, out_dir=args.out_dir, visual_path=args.visual,
            health_path=health, min_items=args.min_items, force=args.force,
            allow_unknown_visual=args.allow_unknown_visual,
            allow_missing_images=args.allow_missing_images,
            write_visual_sidecar=args.write_visual_sidecar)
    except (BuildError, AssertionError, KeyError, OSError, ValueError) as e:
        print(f"ERROR: build failed, existing data untouched: {e}",
              file=sys.stderr)
        return 1
    meta, stats = result["meta"], result["stats"]
    if result["sidecar"]:
        print(f"visual sidecar: {result['sidecar']}")
    if stats["unknown"]:
        print(f"WARNING: {stats['unknown']} items with unknown visual "
              f"(origins={stats['origins']}, stale sample={stats['stale_ids']})")
    if meta["images_missing"]:
        print(f"WARNING: {meta['images_missing']} items without images: "
              f"{stats['missing_image_ids']}")
    if meta["dual"]:
        print(f"dual-currency items: {meta['dual']} (tuple index 9 = Pips)")
    print(f"wrote {result['items_path']}: count={meta['count']} "
          f"coins={meta['coins']} pips={meta['pips']} dual={meta['dual']} "
          f"animated={meta['animated']} visual_known={meta['visual_known']} "
          f"visual_unknown={meta['visual_unknown']} "
          f"images_missing={meta['images_missing']} audios={meta['audios']} "
          f"size={result['items_bytes']} bytes; "
          f"details {meta['details']} size={result['details_bytes']} bytes; "
          f"fingerprint={meta['catalog_fingerprint']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
