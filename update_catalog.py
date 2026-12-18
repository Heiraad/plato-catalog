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

Events: data/events.json carries source, fetched_at, a content
fingerprint, and the computed next future event (date at 17:00 UTC).
--events-only exits NONZERO when the fetch/parse fails or no future
event remains, so cron/CI can alert; in a full catalog run an events
failure only warns + marks health, never blocks the catalog.
--check-stale exits nonzero when health/events data is too old, has an
error status, or has no future event.

Usage:
  python3 update_catalog.py              # dry-run: fetch, validate, diff
  python3 update_catalog.py --write      # write catalog (with backup)
  python3 update_catalog.py --check-cdn  # also HEAD-check new items' images
  python3 update_catalog.py --events-only --write
  python3 update_catalog.py --check-stale
"""
import argparse
import datetime
import html
import json
import os
import re
import shutil
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import (HEALTH_PATH, TEHRAN, atomic_write_many,
                            fingerprint_of, iso_now, read_json, sha256_hex,
                            update_health)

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
# Plato announces event dates only; weekly drops land ~17:00 UTC (20:30 Tehran),
# so the site countdown targets that usual release time and converts to local.
EVENTS_RELEASE_HOUR_UTC = 17
MAX_MISSING_IMAGE_FRACTION = 0.005
DEFAULT_CDN_LIMIT = 50


def fetch(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def parse_row(r):
    price = r[3] or {}
    disp, order = price.get("display", ""), str(price.get("@data-order", ""))
    price_val = price_pips = None
    if "." in order:
        a, b = order.split(".", 1)
        price_val = int(a) if a.lstrip("-").isdigit() else None
        price_pips = int(b) if b.isdigit() else None
    elif order.lstrip("-").isdigit():
        price_val = int(order)
    return {
        "id": r[0], "type": r[1], "name": html.unescape(r[2]),
        "price": price_val, "price_pips": price_pips,
        "currency": "Coins" if 'class="c"' in disp else ("Pips" if 'class="p"' in disp else None),
        "info": html.unescape(r[4] or ""),
        "flags": {"new": int(r[5]), "discounted": int(r[6]), "rare": int(r[7]),
                  "tournament": int(r[8]), "ranked": int(r[9]), "event": int(r[10])},
    }


def validate(live):
    assert isinstance(live, dict) and "rows" in live and "media" in live, \
        "unexpected schema: no rows/media"
    rows = live["rows"]
    assert len(rows) > 10000, f"suspiciously few rows: {len(rows)}"
    ids = [r[0] for r in rows]
    assert len(set(ids)) == len(ids), "duplicate item ids"
    for r in rows:
        assert len(r) >= 11, f"short row: {r!r}"
        assert isinstance(r[0], str) and r[0].isdigit(), f"bad id: {r[0]!r}"
        assert r[1] and r[2], f"missing type/name: {r[0]}"
        parsed = parse_row(r)
        assert isinstance(parsed["price"], int) and parsed["price"] >= 0, \
            f"bad price: {r[0]}"
        assert parsed["currency"] in ("Coins", "Pips"), f"bad currency: {r[0]}"
        # Dual currency is defined as primary Coins + secondary Pips
        # (build_data tuple index 9). Primary Pips + price_pips is
        # ambiguous source data: fail loudly, never guess.
        assert parsed["price_pips"] is None or (
            parsed["currency"] == "Coins" and parsed["price_pips"] >= 0), \
            f"ambiguous dual price (primary {parsed['currency']}): {r[0]}"
        assert all(int(r[i]) in (0, 1) for i in range(5, 11)), \
            f"bad flags: {r[0]}"
    return rows


# ----------------------------------------------------------------- events
def parse_events_page(page):
    rows = re.findall(
        r'<div class="fade date">([^<]+)</div>\s*<strong>([^<]+)</strong>', page)
    events, seen = [], set()
    for date_text, title in rows:
        title = html.unescape(title).strip()
        try:
            day = datetime.datetime.strptime(date_text.strip(), "%b %d, %Y").date()
        except ValueError:
            continue
        key = (day.isoformat(), title)
        if title and key not in seen:
            seen.add(key)
            events.append({"date": day.isoformat(), "title": title})
    events.sort(key=lambda e: (e["date"], e["title"]))
    assert events, "no events parsed from official calendar"
    return events


def fetch_events():
    """Parse the official Plato calendar page (SSR HTML, date + title rows)."""
    return parse_events_page(fetch(EVENTS_URL).decode("utf-8", "ignore"))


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


def events_payload(events, now=None):
    nxt = next_future_event(events, now=now)
    return {
        "source": EVENTS_URL,
        "fetched_at": iso_now(),
        "updated": datetime.datetime.now(TEHRAN).strftime("%Y-%m-%d"),
        "releaseHourUtc": EVENTS_RELEASE_HOUR_UTC,
        "fingerprint": fingerprint_of(events),
        "next": nxt,
        "events": events,
    }


def update_events(write, events_out=EVENTS_OUT, health_path=HEALTH_PATH,
                  fetcher=None, now=None):
    """Refresh data/events.json. Returns a result dict; caller decides
    the exit code (events-only: failure is nonzero; full run: warn)."""
    fetcher = fetcher or fetch_events
    try:
        events = fetcher()
    except Exception as e:  # noqa: BLE001 - reported via result/health
        print(f"WARNING: events fetch failed ({e}); "
              "keeping existing data/events.json", file=sys.stderr)
        if write and health_path:
            update_health("events", {"status": "error", "source": EVENTS_URL,
                                     "error": str(e)}, path=health_path)
        return {"ok": False, "error": str(e), "events": [], "next": None}
    payload = events_payload(events, now=now)
    nxt = payload["next"]
    old = read_json(events_out, default={}).get("events", [])
    print(f"events: {len(old)} -> {len(events)}"
          + (f"  next: {nxt['date']} {nxt['title']}" if nxt
             else "  next: NONE (all events in the past)"))
    if not write:
        return {"ok": nxt is not None, "events": events, "next": nxt,
                "payload": payload,
                "error": None if nxt else "no future event"}
    text = json.dumps(payload, indent=1, ensure_ascii=False) + "\n"
    atomic_write_many([(events_out, text, lambda t: json.loads(t))])
    print(f"wrote {events_out} ({len(events)} events, "
          f"fingerprint={payload['fingerprint']})")
    if health_path:
        update_health("events", {
            "status": "ok" if nxt else "stale",
            "source": EVENTS_URL,
            "fetched_at": payload["fetched_at"],
            "fingerprint": payload["fingerprint"],
            "count": len(events),
            "next_event": nxt,
            **({} if nxt else {"error": "no future event"}),
        }, path=health_path)
    return {"ok": nxt is not None, "events": events, "next": nxt,
            "payload": payload,
            "error": None if nxt else "no future event"}


# -------------------------------------------------------------------- cdn
def _head_ok(uri):
    try:
        req = urllib.request.Request(IMAGE_BASE + uri, headers=UA,
                                     method="HEAD")
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status == 200
    except Exception:  # noqa: BLE001 - any failure is a CDN miss
        return False


def check_cdn(new_rows, limit=DEFAULT_CDN_LIMIT, head=None):
    """HEAD-check new items' images, with explicit checked/skipped counts.

    checked: new rows actually HEAD-requested (first `limit` new rows
    that have an image uri). skipped: every other new row (beyond the
    limit, or no image uri to check). Nothing is silently capped.
    """
    head = head or _head_ok
    checked = failed = 0
    misses = []
    for row in new_rows[:limit]:
        uri = (row.get("images") or [""])[0]
        if not uri:
            continue
        checked += 1
        if not head(uri):
            failed += 1
            misses.append({"id": row["id"], "uri": uri})
    return {"total_new": len(new_rows), "limit": limit, "checked": checked,
            "skipped": len(new_rows) - checked, "failed": failed,
            "misses": misses}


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
    health = health or {}
    for section in ("catalog", "events", "build"):
        status = (health.get(section) or {}).get("status")
        if status and status != "ok":
            problems.append(f"health.{section} status={status}")
    catalog = health.get("catalog") or {}
    fetched = _parse_time(catalog.get("fetched_at")
                          or catalog.get("checked_at"))
    if fetched is None and items_meta:
        fetched = _parse_time(items_meta.get("source_fetched")
                              or items_meta.get("site_last_updated"))
    if fetched is None:
        problems.append("catalog: no fetched_at in health or items meta")
    elif (now - fetched).total_seconds() > max_age_days * 86400:
        problems.append(
            f"catalog stale: fetched {fetched.isoformat()} "
            f"(> {max_age_days} days ago)")
    events = (events_data or {}).get("events", [])
    if not events:
        problems.append("events: no events data")
    elif next_future_event(events, now=now) is None:
        problems.append("events stale: no future event "
                        f"(last: {events[-1]['date']} {events[-1]['title']})")
    events_fetched = _parse_time((events_data or {}).get("fetched_at")
                                 or (events_data or {}).get("updated"))
    if events_fetched is not None and \
            (now - events_fetched).total_seconds() > max_age_days * 86400:
        problems.append(
            f"events stale: fetched {events_fetched.isoformat()} "
            f"(> {max_age_days} days ago)")
    return problems


# ------------------------------------------------------------------- main
def _fail_health(args, error):
    if getattr(args, "write", False):
        try:
            update_health("catalog", {"status": "error", "error": str(error)},
                          path=args.health)
        except OSError:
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
    ap.add_argument("--events-only", action="store_true",
                    help="only refresh data/events.json (nonzero on failure)")
    ap.add_argument("--events-out", default=EVENTS_OUT)
    ap.add_argument("--health", default=HEALTH_PATH)
    ap.add_argument("--check-stale", action="store_true",
                    help="exit nonzero if catalog/events health is stale")
    ap.add_argument("--max-age-days", type=float, default=8)
    ap.add_argument("--now", default=None,
                    help="ISO timestamp override (testing --check-stale)")
    args = ap.parse_args(argv)
    now = _parse_time(args.now) if args.now else None

    if args.check_stale:
        problems = check_stale(
            read_json(args.health, default={}),
            read_json(args.events_out, default={}),
            items_meta=read_json(ITEMS_OUT, default={}).get("meta", {}),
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

    live, used, rows_raw, raw = None, None, None, None
    for url in SOURCES:
        try:
            candidate_raw = fetch(url)
            candidate = json.loads(candidate_raw)
            rows_raw = validate(candidate)
            live, used, raw = candidate, url, candidate_raw
            break
        except Exception as e:  # noqa: BLE001 - fall through to mirror
            print(f"source failed: {url} ({e})", file=sys.stderr)
    if live is None:
        _fail_health(args, "all catalog sources failed")
        print("ERROR: all catalog sources failed; nothing changed",
              file=sys.stderr)
        return 1
    source_fingerprint = sha256_hex(raw)
    media = live["media"]
    rows = []
    for r in rows_raw:
        row = parse_row(r)
        m = media.get(row["id"], {}).get("med", {})
        row["images"] = [im["uri"] for im in m.get("images", [])]
        row["audios"] = [[a["type"], a["uri"]] for a in m.get("audios", [])]
        rows.append(row)

    old = read_json(args.out, default=None)
    if not old or not old.get("rows"):
        # --out elsewhere (e.g. CI temp file): still diff/preserve visual
        # against the real local catalog when it exists.
        old = read_json(CATALOG, default={"meta": {}, "rows": []})
    old_by_id = {r["id"]: r for r in old.get("rows", [])}
    visual_preserved = visual_dropped = 0
    for row in rows:
        old_row = old_by_id.get(row["id"], {})
        if old_row.get("visual") is not None:
            if (old_row.get("images") or [""])[0] == \
                    (row.get("images") or [""])[0]:
                row["visual"] = old_row["visual"]
                visual_preserved += 1
            else:
                visual_dropped += 1  # image changed: colors/animated stale

    new_rows = [r for r in rows if r["id"] not in old_by_id]
    new_id_set = {r["id"] for r in rows}
    gone_ids = [i for i in old_by_id if i not in new_id_set]
    changed = sum(1 for r in rows if r["id"] in old_by_id and
                  any(r[k] != old_by_id[r["id"]].get(k) for k in
                      ("name", "type", "price", "price_pips", "currency",
                       "flags", "images", "info", "audios")))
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
        cdn = check_cdn(new_rows, limit=args.cdn_limit)
        for miss in cdn["misses"]:
            print(f"  CDN miss: {miss['id']} {miss['uri']}")
        print(f"CDN check: checked={cdn['checked']} skipped={cdn['skipped']} "
              f"failed={cdn['failed']} total_new={cdn['total_new']} "
              f"limit={cdn['limit']}")
        if cdn["failed"]:
            _fail_health(args, f"CDN check failed: {cdn['failed']} misses")
            print("ERROR: CDN image check failed; nothing written",
                  file=sys.stderr)
            return 1

    if old.get("rows") and len(rows) < 0.95 * len(old["rows"]) \
            and not args.force:
        _fail_health(args, "row count shrank >5%")
        print("ERROR: refusing: row count shrank >5% "
              "(use --force if this is real)", file=sys.stderr)
        return 1
    if not args.write:
        update_events(False, events_out=args.events_out,
                      health_path=args.health, now=now)
        print("dry-run only; re-run with --write to update, "
              "then: python3 build_data.py")
        return 0

    if os.path.exists(args.out):
        stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
        shutil.copy2(args.out, f"{args.out}.bak-{stamp}")
    meta = dict(old.get("meta", {}))
    # Preserve dataset_version (build_data.py reads it); the raw-source
    # fingerprint below is the version signal that actually changes.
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
        "images_present": len(rows) - len(no_image),
        "images_missing": len(no_image),
        "visual_preserved": visual_preserved,
        "visual_dropped_image_changed": visual_dropped,
        "visual_missing": no_visual,
        "cdn": ({k: cdn[k] for k in
                 ("total_new", "limit", "checked", "skipped", "failed")}
                if cdn else {"checked": 0, "skipped": len(new_rows),
                             "failed": 0, "total_new": len(new_rows),
                             "note": "not run"}),
    }, path=args.health)
    # Events after the catalog write: a failure here warns + marks health
    # but does not undo or block the catalog update.
    update_events(True, events_out=args.events_out,
                  health_path=args.health, now=now)
    return 0


if __name__ == "__main__":
    sys.exit(main())
