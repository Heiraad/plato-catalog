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
locally computed `visual` metadata per item id, refuses a suspicious shrink
(>5% fewer rows) unless --force, and never touches the site files.
After --write, run:  python3 build_data.py

Usage:
  python3 update_catalog.py              # dry-run: fetch, validate, diff
  python3 update_catalog.py --write      # write catalog (with backup)
  python3 update_catalog.py --check-cdn  # also HEAD-check new items' images on platocdn
"""
import argparse, datetime, html, json, os, re, shutil, sys, urllib.request

SOURCES = [
    "https://platopedia.com/docs/assets/data/items.json",
    "https://raw.githubusercontent.com/Platopedia/platopedia.github.io/main/docs/assets/data/items.json",
]
CATALOG = os.path.expanduser("~/workspace/plato-items-catalog.json")
IMAGE_BASE = "https://profile.platocdn.com/"
UA = {"User-Agent": "plato-catalog-updater (fan-made; +https://github.com/Heiraad/plato-catalog)"}
EVENTS_URL = "https://platoapp.com/en/in-app/calendar"  # official Plato calendar (Platopedia embeds this)
EVENTS_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "events.json")
# Plato announces event dates only; weekly drops land ~17:00 UTC (20:30 Tehran),
# so the site countdown targets that usual release time and converts to local.
EVENTS_RELEASE_HOUR_UTC = 17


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
    assert isinstance(live, dict) and "rows" in live and "media" in live, "unexpected schema: no rows/media"
    rows = live["rows"]
    assert len(rows) > 10000, f"suspiciously few rows: {len(rows)}"
    ids = [r[0] for r in rows]
    assert len(set(ids)) == len(ids), "duplicate item ids"
    for r in rows:
        assert len(r) >= 11, f"short row: {r!r}"
        assert isinstance(r[0], str) and r[0].isdigit(), f"bad id: {r[0]!r}"
        assert r[1] and r[2], f"missing type/name: {r[0]}"
        parsed = parse_row(r)
        assert isinstance(parsed["price"], int) and parsed["price"] >= 0, f"bad price: {r[0]}"
        assert parsed["currency"] in ("Coins", "Pips"), f"bad currency: {r[0]}"
        assert all(int(r[i]) in (0, 1) for i in range(5, 11)), f"bad flags: {r[0]}"
    return rows


def fetch_events():
    """Parse the official Plato calendar page (SSR HTML, date + title rows)."""
    page = fetch(EVENTS_URL).decode("utf-8", "ignore")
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


def update_events(write):
    """Refresh data/events.json; failure keeps the old file, never breaks catalog."""
    try:
        events = fetch_events()
    except Exception as e:  # noqa: BLE001 - events must not block the catalog update
        print(f"WARNING: events fetch failed ({e}); keeping existing data/events.json",
              file=sys.stderr)
        return
    old = []
    if os.path.exists(EVENTS_OUT):
        try:
            with open(EVENTS_OUT, encoding="utf-8") as f:
                old = json.load(f).get("events", [])
        except Exception:  # noqa: BLE001
            old = []
    print(f"events: {len(old)} -> {len(events)}"
          + (f"  next: {events[0]['date']} {events[0]['title']}" if events else ""))
    if not write:
        return
    payload = {
        "source": EVENTS_URL,
        "updated": datetime.datetime.now(
            datetime.timezone(datetime.timedelta(hours=3, minutes=30))).strftime("%Y-%m-%d"),
        "releaseHourUtc": EVENTS_RELEASE_HOUR_UTC,
        "events": events,
    }
    tmp = EVENTS_OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=1, ensure_ascii=False)
        f.write("\n")
    with open(tmp, encoding="utf-8") as f:
        json.load(f)  # validate before replacing
    os.replace(tmp, EVENTS_OUT)
    print(f"wrote {EVENTS_OUT} ({len(events)} events)")


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--write", action="store_true", help="write catalog (default: dry-run)")
    ap.add_argument("--force", action="store_true", help="allow >5%% row shrink")
    ap.add_argument("--check-cdn", action="store_true", help="HEAD-check new items' images on profile.platocdn.com")
    ap.add_argument("--out", default=CATALOG, help="output catalog path")
    ap.add_argument("--events-only", action="store_true",
                    help="only refresh data/events.json from the official Plato calendar")
    args = ap.parse_args()
    if args.events_only:
        update_events(args.write)
        if not args.write:
            print("dry-run only; re-run with --write to update events")
        return

    live, used, rows_raw = None, None, None
    for url in SOURCES:
        try:
            candidate = json.loads(fetch(url))
            rows_raw = validate(candidate)
            live, used = candidate, url; break
        except Exception as e:  # noqa: BLE001 - report and fall through to mirror
            print(f"source failed: {url} ({e})", file=sys.stderr)
    if live is None:
        sys.exit("all catalog sources failed; nothing changed")
    media = live["media"]
    rows = []
    for r in rows_raw:
        row = parse_row(r)
        m = media.get(row["id"], {}).get("med", {})
        row["images"] = [im["uri"] for im in m.get("images", [])]
        row["audios"] = [[a["type"], a["uri"]] for a in m.get("audios", [])]
        rows.append(row)

    if os.path.exists(args.out):
        with open(args.out, encoding="utf-8") as f:
            old = json.load(f)
    else:
        old = {"meta": {}, "rows": []}
    if not old["rows"] and os.path.exists(CATALOG):  # --out elsewhere: still preserve visual from real catalog
        with open(CATALOG, encoding="utf-8") as f:
            old = json.load(f)
    old_by_id = {r["id"]: r for r in old["rows"]}
    for row in rows:  # preserve locally computed visual metadata
        if old_by_id.get(row["id"], {}).get("visual") is not None:
            row["visual"] = old_by_id[row["id"]]["visual"]

    new_ids = [r["id"] for r in rows if r["id"] not in old_by_id]
    new_id_set = {r["id"] for r in rows}
    gone_ids = [i for i in old_by_id if i not in new_id_set]
    changed = sum(1 for r in rows if r["id"] in old_by_id and
                  any(r[k] != old_by_id[r["id"]].get(k) for k in ("name", "type", "price", "price_pips", "currency", "flags", "images", "info", "audios")))
    print(f"source: {used}")
    print(f"rows: {len(old['rows'])} -> {len(rows)}  new={len(new_ids)} removed={len(gone_ids)} changed={changed}")
    print(f"media entries: {len(media)}  visual preserved: {sum(1 for r in rows if 'visual' in r)}")
    no_visual = sum(1 for r in rows if 'visual' not in r)
    dual = sum(1 for r in rows if r.get("price_pips") is not None)
    no_image = sum(1 for r in rows if not r["images"])
    if no_visual: print(f"WARNING: {no_visual} items without visual metadata (hue/animated unknown until enrichment)")
    if dual: print(f"WARNING: {dual} dual-currency items; build_data.py keeps the primary price and drops price_pips until UI supports it")
    if no_image: print(f"WARNING: {no_image} items without images")

    if args.check_cdn and new_ids:
        by_id = {r["id"]: r for r in rows}
        bad = 0
        for i in new_ids[:50]:
            uri = (by_id[i]["images"] or [""])[0]
            if not uri:
                continue
            try:
                req = urllib.request.Request(IMAGE_BASE + uri, headers=UA, method="HEAD")
                with urllib.request.urlopen(req, timeout=15) as resp:
                    ok = resp.status == 200
            except Exception:
                ok = False
            if not ok:
                bad += 1; print(f"  CDN miss: {i} {uri}")
        print(f"CDN check: {min(len(new_ids),50)-bad}/{min(len(new_ids),50)} new-item images live on profile.platocdn.com")

    if old["rows"] and len(rows) < 0.95 * len(old["rows"]) and not args.force:
        sys.exit("refusing: row count shrank >5% (use --force if this is real)")
    update_events(args.write)
    if not args.write:
        print("dry-run only; re-run with --write to update, then: python3 build_data.py")
        return

    if os.path.exists(args.out):
        stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
        shutil.copy2(args.out, f"{args.out}.bak-{stamp}")
    meta = dict(old.get("meta", {}))
    # preserve dataset_version/site_last_updated: build_data.py reads them;
    # refresh site_last_updated to the fetch date instead of nulling it
    meta["site_last_updated"] = datetime.datetime.now(
        datetime.timezone(datetime.timedelta(hours=3, minutes=30))).strftime("%Y-%m-%d %H:%M Tehran (fetched)")
    meta.update({
        "source": used,
        "source_mirror": SOURCES[1],
        "fetched": datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=3, minutes=30))).isoformat(),
        "fetcher": "update_catalog.py (platopedia primary, GitHub mirror fallback; see DATA-SOURCE.md)",
        "rows": len(rows), "media_entries": len(media),
        "media_only_ids": sorted(set(media) - {r["id"] for r in rows},
                                 key=lambda x: int(x) if x.isdigit() else 10**9),
    })
    tmp = args.out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"meta": meta, "rows": rows}, f, indent=1, ensure_ascii=False)
    with open(tmp, encoding='utf-8') as f: json.load(f)  # validate before replacing
    os.replace(tmp, args.out)
    print(f"wrote {args.out} ({len(rows)} rows). Next: python3 build_data.py")


if __name__ == "__main__":
    main()
