#!/usr/bin/env python3
"""Data-pipeline tests: build_data, update_catalog, build_seo, repo data.

Run: python3 -m unittest discover -s tests -v
Repo-data tests assert structural invariants (not exact weekly counts,
which change every drop); exact counts are verified at build time.
"""
import contextlib
import datetime
import io
import json
import os
import re
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import build_data
import build_profile_assets
import build_seo
import catalog_common
import update_catalog


def row(item_id="1", **overrides):
    base = {
        "id": item_id, "type": "Badge", "name": f"Item {item_id}",
        "price": 500, "price_pips": None, "currency": "Coins",
        "info": "hello", "flags": {"rare": 1},
        "images": [f"badges/item{item_id}.webp"], "audios": [],
        "visual": {
            "dominant_colors": [{"hex": "#ffffff", "pct": 60.0,
                                 "family": "white"},
                                {"hex": "#c8102e", "pct": 20.0,
                                 "family": "red"}],
            "hue_family": "white", "animated": True,
        },
    }
    base.update(overrides)
    return base


def sidecar_for(rows):
    sidecar, _ = build_data.merge_sidecar(None, rows, {})
    return sidecar


class DualCurrencyTests(unittest.TestCase):
    def test_tuple_index9_only_when_dual(self):
        rows = [row("1"), row("2", price=1000, price_pips=4),
                row("3", price=10, currency="Pips")]
        payload, _details, _stats = build_data.build(rows, {}, None,
                                                     min_items=0)
        by_id = {i[0]: i for i in payload["items"]}
        self.assertEqual(len(by_id["1"]), 9)
        self.assertEqual(by_id["2"][3:5], [1000, 0])
        self.assertEqual(by_id["2"][9], 4)
        self.assertEqual(len(by_id["3"]), 9)
        self.assertEqual(payload["meta"]["dual"], 1)

    def test_primary_pips_with_price_pips_is_rejected(self):
        rows = [row("1", price=10, currency="Pips", price_pips=5)]
        with self.assertRaises(build_data.BuildError):
            build_data.build(rows, {}, None, min_items=0)

    def test_updater_validate_rejects_ambiguous_dual(self):
        rows = [[str(n), "Badge", f"X{n}",
                 {"display": '<i class="c"></i>', "@data-order": "100"},
                 "", 0, 0, 0, 0, 0, 0] for n in range(1, 10002)]
        rows[-1][3] = {"display": '<i class="p"></i>', "@data-order": "100.5"}
        with self.assertRaisesRegex(ValueError, "ambiguous dual"):
            update_catalog.validate({"rows": rows, "media": {}})


class DetailsAudioTests(unittest.TestCase):
    def test_all_audios_preserved_in_order(self):
        audios = [["start1", "aaa"], ["shoot1", "bbb"], ["shoot2", "ccc"]]
        rows = [row("1", audios=audios), row("2"), row("3", info=""),
                row("4", info="", audios=[["background", "ddd"]])]
        payload, details, _ = build_data.build(rows, {}, None, min_items=0)
        self.assertEqual(details["1"], ["hello", audios])
        self.assertEqual(details["2"], "hello")       # no audio: string
        self.assertNotIn("3", details)                # empty: omitted
        self.assertEqual(details["4"], ["", [["background", "ddd"]]])
        self.assertEqual(payload["meta"]["audios"], 4)
        self.assertEqual(payload["meta"]["audio_items"], 2)


class VisualSidecarTests(unittest.TestCase):
    def test_clean_rebuild_preserves_hue_and_animated(self):
        rows = [row(str(n)) for n in range(1, 21)]
        sidecar = sidecar_for(rows)
        clean = [dict(r) for r in rows]
        for r in clean:
            r.pop("visual")
        payload, _d, stats = build_data.build(clean, {}, sidecar,
                                              min_items=0)
        self.assertEqual(payload["meta"]["visual_unknown"], 0)
        self.assertEqual(payload["meta"]["animated"], 20)
        self.assertTrue(all(payload["hues"][i[7]] == "red"
                            for i in payload["items"]))
        self.assertEqual(stats["origins"], {"sidecar": 20})

    def test_changed_image_is_unknown_not_grey(self):
        rows = [row(str(n)) for n in range(1, 21)]
        sidecar = sidecar_for(rows)
        rows[0] = row("1", images=["badges/changed.webp"])
        payload, _d, stats = build_data.build(rows, {}, sidecar,
                                              min_items=0)
        self.assertEqual(payload["hues"][-1], "unknown")
        self.assertEqual(payload["hues"][:12], build_data.KNOWN_HUES)
        changed = payload["items"][0]
        self.assertEqual(payload["hues"][changed[7]], "unknown")
        self.assertEqual(changed[8], 0)
        self.assertEqual(stats["origins"]["stale"], 1)

    def test_animated_only_unknown_hue_builds(self):
        # Regression: updater enriches new items' animated flag from
        # image bytes with hue_family="unknown" and no dominant
        # colours. That resolved to UNKNOWN_HUE but was not counted
        # as unknown, so hues[] had no "unknown" and build KeyErrored.
        rows = [row(str(n)) for n in range(1, 21)]
        rows[0] = row("1", visual={"dominant_colors": [],
                                   "hue_family": "unknown",
                                   "animated": True})
        payload, _d, stats = build_data.build(rows, {}, None,
                                              min_items=0)
        self.assertEqual(payload["hues"][-1], "unknown")
        self.assertEqual(payload["meta"]["visual_unknown"], 1)
        first = payload["items"][0]
        self.assertEqual(payload["hues"][first[7]], "unknown")
        self.assertEqual(first[8], 1)  # animated flag preserved
        self.assertEqual(stats["unknown"], 1)

    def test_mass_unknown_fails(self):
        rows = [row(str(n)) for n in range(1, 21)]
        for r in rows:
            r.pop("visual")
        with self.assertRaises(build_data.BuildError):
            build_data.build(rows, {}, None, min_items=0)
        payload, _d, _s = build_data.build(
            rows, {}, None, min_items=0, allow_unknown_visual=True)
        self.assertEqual(payload["meta"]["visual_unknown"], 20)

    def test_merge_never_wipes_sidecar(self):
        rows = [row("1"), row("2")]
        sidecar = sidecar_for(rows)
        clean = [dict(r) for r in rows]
        for r in clean:
            r.pop("visual")
        merged, stats = build_data.merge_sidecar(sidecar, clean, {})
        self.assertEqual(len(merged["items"]), 2)
        self.assertEqual(stats["kept"], 2)
        with self.assertRaises(build_data.BuildError):
            build_data.merge_sidecar(None, clean, {})

    def test_sidecar_roundtrip_serialization(self):
        sidecar = sidecar_for([row("10"), row("2")])
        parsed = json.loads(build_data.serialize_sidecar(sidecar))
        self.assertEqual(build_data.validate_sidecar(parsed), parsed)
        self.assertEqual(list(parsed["items"]), ["2", "10"])  # numeric sort


class AtomicBuildTests(unittest.TestCase):
    def _write_src(self, directory, rows):
        path = os.path.join(directory, "src.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump({"meta": {}, "rows": rows}, f)
        return path

    def test_failed_tiny_build_keeps_existing_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "data")
            os.makedirs(out)
            sentinel = {"items.json": b'{"old":"items"}',
                        "details.json": b'{"old":"details"}'}
            for name, content in sentinel.items():
                with open(os.path.join(out, name), "wb") as f:
                    f.write(content)
            src = self._write_src(tmp, [row("1")])  # tiny: min 10000
            with self.assertRaises(build_data.BuildError):
                build_data.run_build(src=src, out_dir=out,
                                     visual_path=os.path.join(tmp, "v.json"),
                                     health_path=None)
            for name, content in sentinel.items():
                with open(os.path.join(out, name), "rb") as f:
                    self.assertEqual(f.read(), content)
            self.assertEqual(sorted(os.listdir(out)),
                             ["details.json", "items.json"])  # no temp litter

    def test_invalid_row_keeps_existing_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "data")
            os.makedirs(out)
            for name in ("items.json", "details.json"):
                with open(os.path.join(out, name), "w", encoding="utf-8") as f:
                    f.write("OLD")
            src = self._write_src(
                tmp, [row("1", currency="Pips", price_pips=3)])
            with self.assertRaises(build_data.BuildError):
                build_data.run_build(src=src, out_dir=out,
                                     visual_path=os.path.join(tmp, "v.json"),
                                     health_path=None, min_items=0)
            for name in ("items.json", "details.json"):
                with open(os.path.join(out, name), encoding="utf-8") as f:
                    self.assertEqual(f.read(), "OLD")

    def test_atomic_write_many_rolls_back_on_replace_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            a, b = os.path.join(tmp, "a.txt"), os.path.join(tmp, "b.txt")
            for path in (a, b):
                with open(path, "w", encoding="utf-8") as f:
                    f.write("OLD")
            real_replace = os.replace
            calls = []

            def flaky(src, dst):
                calls.append(dst)
                if dst == b and len(calls) == 2:
                    raise OSError("simulated replace failure")
                return real_replace(src, dst)

            catalog_common.os.replace = flaky
            try:
                with self.assertRaises(OSError):
                    catalog_common.atomic_write_many(
                        [(a, "NEW-A", None), (b, "NEW-B", None)])
            finally:
                catalog_common.os.replace = real_replace
            for path in (a, b):
                with open(path, encoding="utf-8") as f:
                    self.assertEqual(f.read(), "OLD")

    def test_image_coverage_threshold(self):
        rows = [row(str(n)) for n in range(1, 21)]
        rows[0] = row("1", images=[])  # 5% missing > 0.5% limit
        with self.assertRaises(build_data.BuildError):
            build_data.build(rows, {}, None, min_items=0)
        payload, _d, _s = build_data.build(
            rows, {}, None, min_items=0, allow_missing_images=True)
        self.assertEqual(payload["meta"]["images_missing"], 1)
        self.assertEqual(payload["meta"]["images_present"], 19)


class UpdaterTests(unittest.TestCase):
    EVENTS = [{"date": "2026-12-17", "title": "Past"},
              {"date": "2026-12-22", "title": "Next"},
              {"date": "2027-01-06", "title": "Later"}]

    def test_next_future_event_skips_past(self):
        now = datetime.datetime(2026, 12, 18, 12, 0,
                                tzinfo=datetime.timezone.utc)
        self.assertEqual(update_catalog.next_future_event(self.EVENTS, now),
                         self.EVENTS[1])

    def test_event_today_counts_until_release_hour(self):
        before = datetime.datetime(2026, 12, 22, 16, 59,
                                   tzinfo=datetime.timezone.utc)
        after = datetime.datetime(2026, 12, 22, 17, 1,
                                  tzinfo=datetime.timezone.utc)
        self.assertEqual(
            update_catalog.next_future_event(self.EVENTS, before)["title"],
            "Next")
        self.assertEqual(
            update_catalog.next_future_event(self.EVENTS, after)["title"],
            "Later")

    def test_events_payload_has_source_fetched_fingerprint_next(self):
        now = datetime.datetime(2026, 12, 18, tzinfo=datetime.timezone.utc)
        payload = update_catalog.events_payload(self.EVENTS, now=now)
        self.assertEqual(payload["source"], update_catalog.EVENTS_URL)
        self.assertTrue(payload["fetched_at"])
        self.assertEqual(len(payload["fingerprint"]), 16)
        self.assertEqual(payload["next"]["title"], "Next")

    def test_events_failure_result_and_health(self):
        with tempfile.TemporaryDirectory() as tmp:
            health = os.path.join(tmp, "health.json")
            events_out = os.path.join(tmp, "events.json")
            with open(events_out, "w", encoding="utf-8") as f:
                f.write("OLD")

            def boom():
                raise OSError("network down")

            result = update_catalog.update_events(
                True, events_out=events_out, health_path=health,
                fetcher=boom)
            self.assertFalse(result["ok"])
            with open(events_out, encoding="utf-8") as f:
                self.assertEqual(f.read(), "OLD")  # old file kept
            with open(health, encoding="utf-8") as f:
                self.assertEqual(json.load(f)["events"]["status"], "error")

    def test_cdn_counts_checked_skipped_failed(self):
        new_rows = [{"id": str(n), "images": [f"img{n}.webp"]}
                    for n in range(10)]
        new_rows.append({"id": "x", "images": []})
        result = update_catalog.check_cdn(
            new_rows, limit=3, head=lambda uri: uri != "img1.webp")
        self.assertEqual(result["total_new"], 11)
        self.assertEqual(result["checked"], 3)
        self.assertEqual(result["skipped"], 8)
        self.assertEqual(result["failed"], 1)
        self.assertEqual(result["misses"][0]["id"], "1")
        # imageless rows first must not eat the check budget
        rows = [{"id": str(n), "images": []} for n in range(50)]
        rows.append({"id": "z", "images": ["z.webp"]})
        result = update_catalog.check_cdn(rows, limit=50,
                                          head=lambda uri: True)
        self.assertEqual(result["checked"], 1)
        with self.assertRaises(ValueError):
            update_catalog.check_cdn(rows, limit=-1)

    def test_check_stale(self):
        now = datetime.datetime(2026, 12, 18, tzinfo=datetime.timezone.utc)
        fresh_health = {"catalog": {"status": "ok",
                                    "fetched_at": "2026-12-17T20:00:00+03:30"},
                        "events": {"status": "ok"}, "build": {"status": "ok"}}
        events = {"fetched_at": "2026-12-18T10:00:00+03:30",
                  "events": self.EVENTS}
        self.assertEqual(update_catalog.check_stale(
            fresh_health, events, now=now), [])
        old_health = {"catalog": {"status": "ok",
                                  "fetched_at": "2026-11-01T00:00:00+03:30"}}
        problems = update_catalog.check_stale(old_health, events, now=now)
        self.assertTrue(any("catalog stale" in p for p in problems))
        no_future = {"fetched_at": "2026-12-18T10:00:00+03:30",
                     "events": [self.EVENTS[0]]}
        problems = update_catalog.check_stale(fresh_health, no_future, now=now)
        self.assertTrue(any("no future event" in p for p in problems))
        error_health = dict(fresh_health, events={"status": "error"})
        problems = update_catalog.check_stale(error_health, events, now=now)
        self.assertTrue(any("status=error" in p for p in problems))


class SeoTests(unittest.TestCase):
    def test_slugify(self):
        self.assertEqual(build_seo.slugify("Game - Pool (Cue)"),
                         "game-pool-cue")
        self.assertEqual(build_seo.slugify("Star Skins"), "star-skins")

    def test_price_label_dual(self):
        self.assertEqual(build_seo.price_label(
            ["1", "X", 0, 1000, 0, 0, "u", 0, 0, 4]),
            "1,000 Coins / 4 Pips")

    def test_placeholder_prices_not_for_sale(self):
        for item in (["1", "X", 0, 999999, 0, 0, "u", 0, 0],
                     ["2", "Y", 0, 99999, 0, 0, "u", 0, 0]):
            self.assertEqual(build_seo.price_label(item), "Not for sale")
            self.assertEqual(build_seo._sort_value(item), -1)
        # 999 Pips is a placeholder (v497): bundle-exclusive items
        # say so, unknown ones show Price unavailable, never 999.
        self.assertEqual(build_seo.price_label(
            ["3", "Z", 0, 999, 1, 0, "u", 0, 0], {"3"}),
            "Bundle exclusive")
        self.assertEqual(build_seo.price_label(
            ["3", "Z", 0, 999, 1, 0, "u", 0, 0]),
            "Price unavailable")
        self.assertEqual(build_seo._sort_value(
            ["3", "Z", 0, 999, 1, 0, "u", 0, 0]), -1)
        stats = build_seo.category_stats(
            [["1", "X", 0, 999999, 0, 0, "u", 0, 0],
             ["2", "Y", 0, 500, 0, 0, "u", 0, 0]])
        self.assertEqual(stats["max_coins"], 500)
        self.assertEqual(stats["coins"], 1)
        self.assertEqual(stats["not_for_sale"], 1)

    def test_build_seo_pages_sitemap_and_stale_removal(self):
        with tempfile.TemporaryDirectory() as tmp:
            items_path = os.path.join(tmp, "items.json")
            payload = {
                "meta": {"count": 2, "image_base": "https://cdn.example/",
                         "site_last_updated": "2026-12-17 x",
                         "catalog_fingerprint": "abc"},
                "types": ["Badge", "Game - Pool (Cue)"],
                "hues": build_data.KNOWN_HUES,
                "items": [["1", "Alpha", 0, 500, 0, 5, "a.webp", 8, 1],
                          ["2", "Beta", 1, 10, 1, 0, "b.webp", 7, 0]],
            }
            with open(items_path, "w", encoding="utf-8") as f:
                json.dump(payload, f)
            os.makedirs(os.path.join(tmp, "categories"))
            with open(os.path.join(tmp, "categories", "stale.html"), "w", encoding="utf-8") as f:
                f.write("stale")
            with open(os.path.join(tmp, "sitemap.xml"), "w", encoding="utf-8") as f:
                f.write("<lastmod>2026-12-18</lastmod>")
            result = build_seo.build_seo(items_path, tmp, health_path=None,
                                         today="2026-12-18")
            self.assertEqual(result["categories"], 2)
            pages = sorted(os.listdir(os.path.join(tmp, "categories")))
            self.assertEqual(pages, ["badge.html", "game-pool-cue.html"])
            with open(os.path.join(tmp, "categories", "badge.html"),
                          encoding="utf-8") as f:
                page = f.read()
            self.assertIn('<link rel="canonical" href="https://heiraad.'
                          'github.io/plato-catalog/categories/badge.html">',
                          page)
            self.assertIn('property="og:title"', page)
            self.assertIn('property="og:image:width" content="1280"', page)
            self.assertIn('property="og:image:height" content="640"', page)
            self.assertIn('property="og:image:alt" '
                          'content="PlatoDex: Badge items"', page)
            self.assertIn('name="twitter:image:alt" '
                          'content="PlatoDex: Badge items"', page)
            self.assertIn("application/ld+json", page)
            ld = page.split("application/ld+json\">")[1].split("</script>")[0]
            graph = json.loads(ld.replace("<\\/", "</"))["@graph"]
            item_list = next(n for n in graph if n["@type"] == "ItemList")
            self.assertEqual(item_list["numberOfItems"],
                             len(item_list["itemListElement"]))
            self.assertIn("in total", item_list["description"])
            self.assertIn("../#item=1", page)
            self.assertEqual(result["lastmod"], "2026-12-18")
            with open(os.path.join(tmp, "sitemap.xml"), encoding="utf-8") as f:
                sitemap = f.read()
            self.assertEqual(sitemap.count("<url>"), 3)
            self.assertIn("<lastmod>2026-12-18</lastmod>", sitemap)


def raw_live(specs):
    """Platopedia-format payload from (id, type, name, order, currency,
    info, flags6, images, audios) specs."""
    rows, media = [], {}
    for (item_id, type_name, name, order, currency, info, flags,
         images, audios) in specs:
        rows.append([item_id, type_name, name,
                     {"display": f'<i class="{currency}"></i>',
                      "@data-order": order}, info, *flags])
        media[item_id] = {"med": {
            "images": [{"uri": uri} for uri in images],
            "audios": [{"type": kind, "uri": uri} for kind, uri in audios]}}
    return {"rows": rows, "media": media}


class BaselineTests(unittest.TestCase):
    """Fresh-checkout baseline from committed data/items+details+visual."""

    def _committed(self):
        items = {
            "meta": {"dataset_version": "abc123", "count": 3,
                         "site_last_updated": "2026-12-18 11:12 Tehran (fetched)"},
            "types": ["Badge", "Banner"],
            "hues": build_data.KNOWN_HUES,
            "items": [
                ["1", "Alpha", 0, 500, 0, 4, "a.webp", 8, 1],
                ["2", "Beta", 1, 1000, 0, 33, "b.webp", 9, 0, 4],
                ["3", "Gamma", 0, 10, 1, 0, "c.webp", 9, 0],
            ],
        }
        details = {"1": "hello", "2": ["info2", [["start1", "aaa"]]]}
        visual = {"version": 1, "hues": build_data.KNOWN_HUES, "items": {
            "1": [catalog_common.image_fingerprint("a.webp"), 1,
                  [[8, 605], [9, 200]], 8],
            "2": [catalog_common.image_fingerprint("b.webp"), 0,
                  [[9, 900]], 9],
            "3": ["0" * 16, 0, [[9, 900]], 9],  # stale fingerprint
        }}
        return items, details, visual

    def test_reconstructs_rows_prices_flags_details_visual(self):
        items, details, visual = self._committed()
        baseline = update_catalog.baseline_from_committed(
            items, details, visual)
        self.assertEqual(baseline["meta"]["dataset_version"], "abc123")
        self.assertEqual(baseline["meta"]["site_last_updated"],
                         "2026-12-18 11:12 Tehran (fetched)")
        by_id = {r["id"]: r for r in baseline["rows"]}
        self.assertEqual(by_id["1"]["price"], 500)
        self.assertEqual(by_id["1"]["currency"], "Coins")
        self.assertEqual(by_id["1"]["flags"]["rare"], 1)
        self.assertEqual(by_id["1"]["info"], "hello")
        self.assertEqual(by_id["1"]["visual"]["hue_family"], "red")
        self.assertTrue(by_id["1"]["visual"]["animated"])
        self.assertEqual(
            by_id["1"]["visual"]["dominant_colors"][0],
            {"pct": 60.5, "family": "red"})
        self.assertEqual(by_id["2"]["price_pips"], 4)       # dual
        self.assertEqual(by_id["2"]["flags"],
                         {"new": 1, "discounted": 0, "rare": 0,
                          "tournament": 0, "ranked": 0, "event": 1})
        self.assertEqual(by_id["2"]["audios"], [["start1", "aaa"]])
        self.assertEqual(by_id["3"]["currency"], "Pips")
        self.assertEqual(by_id["3"]["info"], "")
        self.assertNotIn("visual", by_id["3"])  # stale sidecar entry

    def test_same_source_diffs_to_zero(self):
        items, details, visual = self._committed()
        baseline = update_catalog.baseline_from_committed(
            items, details, visual)
        live = raw_live([
            ("1", "Badge", "Alpha", "500", "c", "hello",
             (0, 0, 1, 0, 0, 0), ["a.webp"], []),
            ("2", "Banner", "Beta", "1000.4", "c", "info2",
             (1, 0, 0, 0, 0, 1), ["b.webp"], [("start1", "aaa")]),
            ("3", "Badge", "Gamma", "10", "p", "",
             (0, 0, 0, 0, 0, 0), ["c.webp"], []),
        ])
        rows, _media = update_catalog.convert_live(live, min_rows=0)
        diff = update_catalog.diff_catalog(baseline["rows"], rows)
        self.assertEqual(len(diff["new_rows"]), 0)
        self.assertEqual(diff["gone_ids"], [])
        self.assertEqual(diff["changed"], 0)
        self.assertEqual(diff["visual_preserved"], 2)

    def test_shrink_guard_uses_baseline_count(self):
        self.assertTrue(update_catalog.suspicious_shrink(12320, 11000))
        self.assertFalse(update_catalog.suspicious_shrink(12320, 12000))
        self.assertFalse(update_catalog.suspicious_shrink(0, 5))

    def test_load_baseline_missing_and_malformed(self):
        with tempfile.TemporaryDirectory() as tmp:
            catalog, label = update_catalog.load_baseline(
                os.path.join(tmp, "items.json"),
                os.path.join(tmp, "details.json"),
                os.path.join(tmp, "visual.json"))
            self.assertEqual(catalog["rows"], [])
            self.assertIn("none", label)
            bad = os.path.join(tmp, "items.json")
            with open(bad, "w", encoding="utf-8") as f:
                json.dump({"items": "nope", "types": []}, f)
            with self.assertRaises(ValueError):
                update_catalog.load_baseline(
                    bad, os.path.join(tmp, "details.json"),
                    os.path.join(tmp, "visual.json"))

    def test_load_old_catalog_fills_visual_from_sidecar(self):
        with tempfile.TemporaryDirectory() as tmp:
            local = os.path.join(tmp, "catalog.json")
            with open(local, "w", encoding="utf-8") as f:
                json.dump({"meta": {}, "rows": [row("1")]}, f)
            # Strip visual from the local catalog; sidecar must refill it.
            with open(local, encoding="utf-8") as f:
                data = json.load(f)
            data["rows"][0].pop("visual")
            with open(local, "w", encoding="utf-8") as f:
                json.dump(data, f)
            visual_path = os.path.join(tmp, "visual.json")
            with open(visual_path, "w", encoding="utf-8") as f:
                json.dump(sidecar_for([row("1")]), f)
            old, label = update_catalog.load_old_catalog(
                os.path.join(tmp, "absent-out.json"), local_catalog=local,
                items_path=os.path.join(tmp, "items.json"),
                details_path=os.path.join(tmp, "details.json"),
                visual_path=visual_path)
            self.assertEqual(label, "catalog.json")
            self.assertEqual(old["rows"][0]["visual"]["hue_family"],
                             "white")

    def _write_committed(self, tmp, count):
        items = {"meta": {"dataset_version": "v1", "count": count},
                 "types": ["Badge"], "hues": build_data.KNOWN_HUES,
                 "items": [[str(n), f"Item {n}", 0, 500, 0, 4,
                            f"badges/item{n}.webp", 8, 0]
                           for n in range(1, count + 1)]}
        paths = {}
        for name, payload in (("items", items), ("details", {}),
                              ("visual", {"version": 1,
                                          "hues": build_data.KNOWN_HUES,
                                          "items": {}})):
            paths[name] = os.path.join(tmp, f"{name}.json")
            with open(paths[name], "w", encoding="utf-8") as f:
                json.dump(payload, f)
        return paths

    def _live_bytes(self, count):
        live = raw_live([
            (str(n), "Badge", f"Item {n}", "500", "c", "",
             (0, 0, 1, 0, 0, 0), [f"badges/item{n}.webp"], [])
            for n in range(1, count + 1)])
        return json.dumps(live).encode()

    def _run_main_fresh(self, tmp, baseline_count, live_count):
        """main() with no local catalog anywhere (fresh checkout)."""
        paths = self._write_committed(tmp, baseline_count)
        payload = self._live_bytes(live_count)
        real_fetch, real_catalog = (update_catalog.fetch,
                                    update_catalog.CATALOG)
        update_catalog.fetch = lambda url: payload
        update_catalog.CATALOG = os.path.join(tmp, "absent-catalog.json")
        out = io.StringIO()
        try:
            with contextlib.redirect_stdout(out):
                code = update_catalog.main([
                    "--out", os.path.join(tmp, "out-catalog.json"),
                    "--items", paths["items"],
                    "--details", paths["details"],
                    "--visual", paths["visual"],
                    "--health", os.path.join(tmp, "health.json"),
                    "--skip-events"])
        finally:
            update_catalog.fetch = real_fetch
            update_catalog.CATALOG = real_catalog
        return code, out.getvalue()

    def test_fresh_checkout_same_source_new_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            code, stdout = self._run_main_fresh(tmp, 10001, 10001)
            self.assertEqual(code, 0)
            self.assertIn("baseline: committed", stdout)
            self.assertIn("new=0 removed=0 changed=0", stdout)

    def test_fresh_checkout_shrink_guard_active(self):
        with tempfile.TemporaryDirectory() as tmp:
            code, stdout = self._run_main_fresh(tmp, 12000, 11000)
            self.assertEqual(code, 1)  # >5% shrink vs committed baseline
            self.assertIn("removed=1000", stdout)


class FailoverTests(unittest.TestCase):

    def _good(self):
        return raw_live([("1", "Badge", "Alpha", "500", "c", "hello",
                          (0, 0, 1, 0, 0, 0), ["a.webp"], [])])

    def test_media_missing_uri_falls_through_to_mirror(self):
        bad = self._good()
        bad["media"]["1"]["med"]["images"] = [{}]  # no uri: used to crash
        payloads = {"https://primary.example/": json.dumps(bad).encode(),
                    "https://mirror.example/":
                        json.dumps(self._good()).encode()}
        result = update_catalog.fetch_catalog(
            sources=list(payloads), fetcher=payloads.__getitem__,
            min_rows=0)
        self.assertEqual(result["used"], "https://mirror.example/")
        self.assertEqual(len(result["rows"]), 1)
        self.assertEqual(result["errors"][0]["error_type"], "ValueError")
        self.assertIn("missing uri", result["errors"][0]["error"])

    def test_unsafe_media_uri_is_conversion_error(self):
        for uri in ("../secret.webp", "//evil.example/x.webp",
                    "bad uri.webp", "x.webp?y=1", "a" * 301,
                    "x.webp\n"):
            bad = self._good()
            bad["media"]["1"]["med"]["images"] = [{"uri": uri}]
            with self.assertRaises(ValueError, msg=uri):
                update_catalog.convert_live(bad, min_rows=0)

    def test_audio_missing_type_is_conversion_error(self):
        bad = self._good()
        bad["media"]["1"]["med"]["audios"] = [{"uri": "aaa"}]
        with self.assertRaises(ValueError):
            update_catalog.convert_live(bad, min_rows=0)

    def test_all_sources_fail_records_error_types(self):
        bad = self._good()
        bad["media"]["1"]["med"]["images"] = [{"uri": ""}]
        payloads = {"https://primary.example/": b"not json",
                    "https://mirror.example/": json.dumps(bad).encode()}
        with self.assertRaises(update_catalog.CatalogFetchError) as ctx:
            update_catalog.fetch_catalog(
                sources=list(payloads), fetcher=payloads.__getitem__,
                min_rows=0)
        types = [e["error_type"] for e in ctx.exception.errors]
        self.assertEqual(types, ["JSONDecodeError", "ValueError"])


class CalendarTests(unittest.TestCase):
    NOW = datetime.datetime(2026, 12, 18, tzinfo=datetime.timezone.utc)
    OLD = [{"date": "2026-12-17", "title": "Past"},
           {"date": "2026-12-22", "title": "Next"},
           {"date": "2026-12-23", "title": "Winter"},
           {"date": "2027-01-06", "title": "Brawlbot"},
           {"date": "2027-01-13", "title": "Evergreen"},
           {"date": "2027-01-20", "title": "Threads"}]

    def test_nested_markup_in_title_and_date(self):
        page = """
        <div class="fade date"><span>Dec</span> 22, 2026</div>
        <strong>Ranked <span>Season <b>24</b></span> Starts</strong>
        <div class="extra fade date">Dec 23, 2026</div>
        <strong>New <a href="/x">Winter &amp; Snow</a> Monster</strong>
        """
        events = update_catalog.parse_events_page(page)
        self.assertEqual(events, [
            {"date": "2026-12-22", "title": "Ranked Season 24 Starts"},
            {"date": "2026-12-23", "title": "New Winter & Snow Monster"},
        ])

    def test_unpaired_or_bad_candidate_raises_not_silent_drop(self):
        unpaired = """
        <div class="fade date">Dec 22, 2026</div>
        <div class="fade date">Dec 23, 2026</div><strong>Winter</strong>
        """
        with self.assertRaises(ValueError):
            update_catalog.parse_events_page(unpaired)
        bad_date = ('<div class="fade date">Dec 99, 2026</div>'
                    "<strong>Winter</strong>")
        with self.assertRaises(ValueError):
            update_catalog.parse_events_page(bad_date)
        with self.assertRaises(ValueError):
            update_catalog.parse_events_page("<p>no calendar here</p>")

    def test_drop_guard_thresholds(self):
        drop = update_catalog.events_drop_problem
        self.assertIsNotNone(drop(self.OLD, self.OLD[:3], now=self.NOW))
        self.assertIsNotNone(drop(self.OLD, self.OLD[:2], now=self.NOW))
        # One past event rolling off is normal.
        self.assertIsNone(drop(self.OLD, self.OLD[1:], now=self.NOW))
        # Same count but the latest future event vanished.
        replaced = self.OLD[:-1] + [{"date": "2027-01-14",
                                     "title": "Other"}]
        self.assertIsNotNone(drop(self.OLD, replaced, now=self.NOW))
        self.assertIsNone(drop([], self.OLD[:1], now=self.NOW))

    def test_suspicious_drop_preserves_old_file_and_health(self):
        with tempfile.TemporaryDirectory() as tmp:
            events_out = os.path.join(tmp, "events.json")
            health = os.path.join(tmp, "health.json")
            payload = update_catalog.events_payload(self.OLD, now=self.NOW)
            with open(events_out, "w", encoding="utf-8") as f:
                json.dump(payload, f)
            with open(events_out, "rb") as f:
                before = f.read()
            result = update_catalog.update_events(
                True, events_out=events_out, health_path=health,
                fetcher=lambda: self.OLD[:3], now=self.NOW)
            self.assertFalse(result["ok"])
            self.assertIn("suspicious events drop", result["error"])
            with open(events_out, "rb") as f:
                self.assertEqual(f.read(), before)  # old file kept
            with open(health, encoding="utf-8") as f:
                section = json.load(f)["events"]
            self.assertEqual(section["status"], "error")
            # Preserved fingerprint stays in health for --verify-live.
            self.assertEqual(section["fingerprint"],
                             payload["fingerprint"])

    def test_legit_rolloff_writes(self):
        with tempfile.TemporaryDirectory() as tmp:
            events_out = os.path.join(tmp, "events.json")
            with open(events_out, "w", encoding="utf-8") as f:
                json.dump(update_catalog.events_payload(
                    self.OLD, now=self.NOW), f)
            result = update_catalog.update_events(
                True, events_out=events_out, health_path=None,
                fetcher=lambda: self.OLD[1:], now=self.NOW)
            self.assertTrue(result["ok"])
            with open(events_out, encoding="utf-8") as f:
                self.assertEqual(len(json.load(f)["events"]), 5)


class VerifyLiveTests(unittest.TestCase):
    ROWS = [[str(i), "Item", 0, 1, 0, 0, "x.webp", 0, 0]
            for i in range(3)]
    DETAILS = {"0": "info"}
    TYPES = ["Frame"]
    HUES = ["black"]
    EVENTS = [{"date": "2027-01-06", "title": "Brawlbot"}]

    @property
    def EXPECTED(self):
        return {"catalog_fingerprint": catalog_common.fingerprint_of({
                    "items": self.ROWS, "details": self.DETAILS,
                    "discounts": {"0": 1500}, "types": self.TYPES, "hues": self.HUES}),
                "source_fingerprint": "srcfp", "count": len(self.ROWS),
                "events_fingerprint": catalog_common.fingerprint_of(self.EVENTS),
                "app_js_sha256": catalog_common.sha256_hex(b"app"),
                "styles_css_sha256": catalog_common.sha256_hex(b"css")}

    def _fetcher(self, counts, empty_rows=False):
        state = {"counts": list(counts)}
        def fetch(url):
            path = url.split("?")[0]
            if path.endswith("app.js"):
                return b"app"
            if path.endswith("styles.css"):
                return b"css"
            if path.endswith("data/details.json"):
                return json.dumps(self.DETAILS).encode()
            if path.endswith("data/items.json"):
                count = (state["counts"].pop(0) if state["counts"]
                         else len(self.ROWS))
                rows = [] if empty_rows else self.ROWS[:count] \
                    if count <= len(self.ROWS) else self.ROWS
                payload = {"meta": {
                    "catalog_fingerprint":
                        self.EXPECTED["catalog_fingerprint"],
                    "source_fingerprint": "srcfp", "count": count, "discounts": {"0": 1500}},
                    "items": rows, "types": self.TYPES,
                    "hues": self.HUES}
            elif path.endswith("data/health.json"):
                payload = {"build": {"catalog_fingerprint":
                           self.EXPECTED["catalog_fingerprint"]},
                           "catalog": {"source_fingerprint": "srcfp"},
                           "events": {"fingerprint":
                           catalog_common.fingerprint_of(self.EVENTS),
                           "count": len(self.EVENTS)}}
            else:
                payload = {"fingerprint":
                           catalog_common.fingerprint_of(self.EVENTS),
                           "events": self.EVENTS}
            return json.dumps(payload).encode()
        return fetch

    def test_polls_until_fingerprints_match(self):
        sleeps = []
        result = update_catalog.verify_live(
            "https://example.test/", expected=self.EXPECTED, attempts=5,
            delay=7, fetcher=self._fetcher([2]),
            sleeper=sleeps.append)
        self.assertTrue(result["ok"])
        self.assertEqual(result["attempts"], 2)
        self.assertEqual(sleeps, [7])

    def test_empty_items_with_meta_count_never_passes(self):
        expected = dict(self.EXPECTED, count=1)
        result = update_catalog.verify_live(
            "https://example.test/", expected=expected, attempts=1,
            delay=0, fetcher=self._fetcher([1], empty_rows=True),
            sleeper=lambda _s: None)
        self.assertFalse(result["ok"])
        self.assertTrue(any("items.items length" in m
                            for m in result["mismatches"]))

    def test_persistent_mismatch_fails_with_details(self):
        result = update_catalog.verify_live(
            "https://example.test/", expected=self.EXPECTED, attempts=2,
            delay=0, fetcher=self._fetcher([1, 1]),
            sleeper=lambda _s: None)
        self.assertFalse(result["ok"])
        self.assertTrue(any("items.meta.count" in m
                            for m in result["mismatches"]))

    def test_no_expectation_never_passes(self):
        result = update_catalog.verify_live(
            "https://example.test/", expected={}, attempts=1,
            fetcher=lambda url: b"{}", sleeper=lambda _s: None)
        self.assertFalse(result["ok"])

    def test_fetch_failure_is_mismatch_not_crash(self):
        def boom(url):
            raise OSError("connection reset")
        result = update_catalog.verify_live(
            "https://example.test/", expected=self.EXPECTED, attempts=1,
            delay=0, fetcher=boom, sleeper=lambda _s: None)
        self.assertFalse(result["ok"])
        self.assertTrue(any("fetch failed" in m
                            for m in result["mismatches"]))


class RepoDataTests(unittest.TestCase):
    """Invariants of the committed data (must hold after every refresh)."""

    @classmethod
    def setUpClass(cls):
        with open(os.path.join(ROOT, "data", "items.json"), encoding="utf-8") as f:
            cls.data = json.load(f)
        with open(os.path.join(ROOT, "data", "details.json"), encoding="utf-8") as f:
            cls.details = json.load(f)
        with open(os.path.join(ROOT, "data", "visual.json"), encoding="utf-8") as f:
            cls.visual = json.load(f)

    def test_items_invariants(self):
        meta, items = self.data["meta"], self.data["items"]
        self.assertGreater(meta["count"], 10000)
        self.assertEqual(meta["count"], len(items))
        self.assertGreaterEqual(len(self.data["types"]), 30)
        self.assertEqual(self.data["hues"][:12], build_data.KNOWN_HUES)
        self.assertIn(len(self.data["hues"]), (12, 13))
        self.assertEqual(meta["animated"], sum(i[8] for i in items))
        self.assertGreater(meta["animated"], 0)
        self.assertEqual(meta["dual"],
                         sum(1 for i in items if len(i) == 10))
        self.assertTrue(all(len(i) in (9, 10) for i in items))
        self.assertEqual(meta["visual_known"] + meta["visual_unknown"],
                         meta["count"])
        self.assertEqual(meta["images_present"] + meta["images_missing"],
                         meta["count"])
        build_data.validate_payload(self.data, self.details)

    def test_details_all_audios(self):
        audios = sum(len(v[1]) for v in self.details.values()
                     if isinstance(v, list))
        self.assertEqual(audios, self.data["meta"]["audios"])
        self.assertGreater(audios, 0)
        for entry in self.details.values():
            if isinstance(entry, list):
                self.assertIsInstance(entry[1], list)  # never legacy string

    def test_detail_shards_union_equals_details(self):
        merged = {}
        for idx in range(build_data.DETAIL_SHARDS):
            with open(os.path.join(ROOT, "data", "details",
                                   f"{idx:02d}.json"),
                      encoding="utf-8") as f:
                shard = json.load(f)
            for item_id in shard:
                self.assertEqual(
                    build_data.detail_shard_index(item_id), idx)
            merged.update(shard)
        self.assertEqual(merged, self.details)

    def test_visual_sidecar_coverage(self):
        build_data.validate_sidecar(self.visual)
        entries = self.visual["items"]
        self.assertGreaterEqual(len(entries),
                                self.data["meta"]["visual_known"])
        matched = sum(
            1 for i in self.data["items"]
            if entries.get(i[0], [None])[0]
            == catalog_common.image_fingerprint(i[6]))
        self.assertEqual(matched, self.data["meta"]["visual_known"])

    def test_categories_and_sitemap(self):
        categories = sorted(os.listdir(os.path.join(ROOT, "categories")))
        self.assertEqual(len(categories), len(self.data["types"]))
        with open(os.path.join(ROOT, "sitemap.xml"), encoding="utf-8") as f:
            sitemap = f.read()
        self.assertEqual(sitemap.count("<url>"),
                         len(self.data["types"]) + 1)
        for type_name in self.data["types"]:
            slug = build_seo.slugify(type_name)
            self.assertIn(f"categories/{slug}.html", sitemap)
            with open(os.path.join(ROOT, "categories", slug + ".html"), encoding="utf-8") as f:
                self.assertIn(f"categories/{slug}.html", f.read())

    def test_events_and_health(self):
        with open(os.path.join(ROOT, "data", "events.json"), encoding="utf-8") as f:
            events = json.load(f)
        self.assertTrue(events["source"])
        self.assertTrue(events["fetched_at"])
        self.assertEqual(len(events["fingerprint"]), 16)
        fetched = update_catalog._parse_time(events["fetched_at"])
        self.assertEqual(
            events["next"],
            update_catalog.next_future_event(events["events"], now=fetched))
        with open(os.path.join(ROOT, "data", "health.json"), encoding="utf-8") as f:
            health = json.load(f)
        self.assertEqual(health["version"], 1)
        for section in ("catalog", "build", "seo"):
            if section in health:
                self.assertEqual(health[section]["status"], "ok", section)
        # An events outage must not block the catalog commit/deploy:
        # the site keeps serving the preserved events file, health and
        # check-stale expose the failure, and the refresh alert job
        # reports it. Structure above is still asserted either way.
        self.assertIn(health["events"]["status"], ("ok", "error", "stale"))

    def test_asset_versions_in_sync(self):
        import subprocess, sys
        r = subprocess.run([sys.executable, "stamp_assets.py", "--check"],
                           cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        idx = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
        sw = open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read()
        m = re.search(r"const VERSION='v(\d+)'", sw)
        self.assertIn(f'name="platodex-version" content="v{m.group(1)}"', idx)
        for asset in ("styles.css", "assets/styles-views.css",
                      "app.js", "assets/app-views.js"):
            self.assertRegex(idx, re.escape(asset) + r"\?v=\d+&h=[0-9a-f]{16}", asset)

    def test_adaptive_layout_is_permanent(self):
        with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as f:
            idx = f.read()
        with open(os.path.join(ROOT, "app.js"), encoding="utf-8") as f:
            app = f.read()
        with open(os.path.join(ROOT, "assets/app-views.js"), encoding="utf-8") as f:
            app += f.read()
        with open(os.path.join(ROOT, "styles.css"), encoding="utf-8") as f:
            css = f.read()
        self.assertNotIn("adaptive-toggle", idx + app + css)
        self.assertNotIn("data-adaptive", idx + app + css)
        self.assertNotIn("adaptiveExp", app)
        self.assertIn("localStorage.removeItem('plato-adaptive-exp')", idx)
        self.assertIn("'plato-adaptive-exp'", app)  # one-time migration list

    def test_smart_filter_sheet_is_permanent(self):
        with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as f:
            idx = f.read()
        with open(os.path.join(ROOT, "assets", "app-views.js"),
                  encoding="utf-8") as f:
            app = f.read()
        with open(os.path.join(ROOT, "assets", "styles-views.css"),
                  encoding="utf-8") as f:
            css = f.read()
        self.assertNotIn("filterSheetToggle", idx + app + css)
        self.assertNotIn("data-filter-sheet", idx + app + css)
        self.assertNotIn("dataset.filterSheet", idx + app)
        self.assertIn(
            "localStorage.removeItem('plato-filter-sheet-exp')", idx)
        self.assertIn("smartToggle(b,rows,open)", app)
        # Games first-label margin must not collapse differently
        # while animating, or its text jumps when motion settles.
        self.assertIn(
            "#typeList .type-rows:has(>.type-sub:first-child)"
            "{margin-top:12px}", css)
        self.assertIn(
            "#typeList .type-rows>.type-sub:first-child{margin-top:0}",
            css)

    def test_profile_assets_and_id_colors(self):
        with open(os.path.join(ROOT, "data", "profile-assets.json"),
                  encoding="utf-8") as f:
            pa = json.load(f)
        for slot in ("banner", "frame", "bubble", "badge"):
            self.assertIn(slot, pa)
            self.assertIsInstance(pa[slot], dict)
        # derivable badges are omitted (app.js derives from catalog uri)
        self.assertLess(len(pa["badge"]), 500)
        with open(os.path.join(ROOT, "data", "id-colors.json"),
                  encoding="utf-8") as f:
            colors = json.load(f)
        self.assertEqual(len(colors), 210)


class ValidationHardeningTests(unittest.TestCase):
    """Malformed source/stored data must fail loudly, never be silently
    dropped, truncated or coerced into a plausible-looking catalog."""

    def test_safe_uri_contract(self):
        for good in ("badges/x.webp", "iap_badge_no1fan_preview.webp",
                     "a/b-c_d.e.webp"):
            self.assertTrue(catalog_common.safe_uri(good), good)
        for bad in ("", "../x.webp", "//evil/x", "a//b", "a/./b", "a/../b",
                    "a/x.webp?q=1", "a/x y.webp", "/a/x.webp", "a/x.webp/",
                    "https://evil.example/x.webp", 'a/"x".webp', None, 5,
                    "a/x.webp\n", "a/x.webp\r\n", "a/\nx.webp"):
            self.assertFalse(catalog_common.safe_uri(bad), repr(bad))

    def test_atomic_write_many_rejects_duplicate_destination(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "x.txt")
            with self.assertRaises(ValueError):
                catalog_common.atomic_write_many(
                    [(path, "a", None), (path, "b", None)])
            self.assertFalse(os.path.exists(path))

    def test_update_health_rejects_unknown_section(self):
        with self.assertRaises(ValueError):
            catalog_common.update_health("nope", {}, path="/dev/null")

    def test_build_rejects_bad_rows(self):
        cases = [
            row("1", name=""), row("1", type=""),
            row("1", info="x" * 4001),
            row("1", images=["../evil.webp"]),
            row("1", audios=[{"type": "hit", "uri": "https://evil/x.mp3"}]),
            row("1", audios=[{"type": "", "uri": "a/x.mp3"}]),
            row("1", flags={"rare": 2}),
            row("x", name="Bad id"),
        ]
        for bad in cases:
            with self.assertRaises(ValueError, msg=repr(bad)[:80]):
                build_data.build([bad], {}, None, min_items=0)

    def test_parse_row_never_silently_drops(self):
        def raw(order, disp, flag=1):
            return ["1", "Badge", "X",
                    {"display": disp, "@data-order": order},
                    "info", flag, 0, 0, 0, 0, 0]
        self.assertEqual(
            update_catalog.parse_row(raw("100.5", '<i class="c">'))["price_pips"], 5)
        for order in ("100.x", "100.5.2", "x", ""):
            self.assertIsNone(
                update_catalog.parse_row(raw(order, '<i class="c">'))["price"],
                order)
        both = update_catalog.parse_row(raw("100", '<i class="c p">'))
        self.assertIsNone(both["currency"])
        neither = update_catalog.parse_row(raw("100", "<i>"))
        self.assertIsNone(neither["currency"])
        floated = update_catalog.parse_row(raw("100", '<i class="c">', 1.0))
        self.assertIsNone(floated["flags"]["new"])

    def test_seo_dual_placeholder_and_page_guards(self):
        dual = ["1", "X", 0, 999999, 0, 0, "u.webp", 0, 0, 4]
        self.assertFalse(build_seo.is_placeholder(dual))
        self.assertEqual(build_seo.price_label(dual), "4 Pips")
        page = build_seo.render_category(
            "Badge", [["1", "NoImg", 0, 500, 0, 0, "", 0, 0]],
            ["Badge"], "https://cdn.example/", 1)
        self.assertIn("Content-Security-Policy", page)
        self.assertIn("sha256-", page)
        self.assertIn("../assets/logo-icon-192.png", page)
        with self.assertRaises(ValueError):
            build_seo.category_csp("http://cdn.example/")
        with self.assertRaises(ValueError):
            build_seo.category_csp("https://cdn.example")

    def _profile_payload(self, mutate=None):
        types = ["Banner", "Frame", "Chat", "Badge"]
        items, po = [], {}
        for ti, type_name in enumerate(types):
            key = {"Banner": "banner", "Frame": "frame",
                   "Chat": "chat", "Badge": "badge"}[type_name]
            po[key] = []
            for n in range(100):
                name = f"{type_name} {n}"
                items.append([str(ti * 1000 + n), name, ti, 500, 0, 0,
                              f"cat/{key}{n}.webp", 0, 0])
                layer = "over" if key == "frame" else "#123456"
                po[key].append([name, f"assets/{key}{n}.webp", None,
                                f"prev/{key}{n}.webp", None, layer])
        if mutate:
            mutate(po)
        return po, {"types": types, "items": items}

    def test_profile_assets_happy_and_colour_fallback(self):
        po, data = self._profile_payload(
            lambda po: po["chat"][0].__setitem__(5, "red;evil"))
        with contextlib.redirect_stdout(io.StringIO()):
            out = build_profile_assets.build(po, data)
        self.assertEqual(out["bubble"]["2000"][2], "#ffffff")
        self.assertEqual(len(out["frame"]), 100)

    def test_profile_assets_rejects_bad_rows(self):
        mutators = [
            lambda po: po["badge"].append(list(po["badge"][0])),
            lambda po: po["badge"][0].__setitem__(3, "../evil.webp"),
            lambda po: po["frame"][0].__setitem__(5, "sideways"),
            lambda po: po["badge"][0].__setitem__(1, "https://evil/x.webp"),
        ]
        for mutate in mutators:
            po, data = self._profile_payload(mutate)
            with contextlib.redirect_stdout(io.StringIO()):
                with self.assertRaises(build_profile_assets.BuildError):
                    build_profile_assets.build(po, data)



if __name__ == "__main__":
    unittest.main()
