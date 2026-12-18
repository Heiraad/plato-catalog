#!/usr/bin/env python3
"""Data-pipeline tests: build_data, update_catalog, build_seo, repo data.

Run: python3 -m unittest discover -s tests -v
Repo-data tests assert structural invariants (not exact weekly counts,
which change every drop); exact counts are verified at build time.
"""
import datetime
import json
import os
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import build_data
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
        live = {"rows": [], "media": {}}
        raw = ["1", "Badge", "X",
               {"display": '<i class="p"></i>', "@data-order": "100.5"},
               "", 0, 0, 0, 0, 0, 0]
        live["rows"] = [raw] * 10001
        with self.assertRaises(AssertionError):
            update_catalog.validate(live)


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
                with open(os.path.join(out, name), "w") as f:
                    f.write("OLD")
            src = self._write_src(
                tmp, [row("1", currency="Pips", price_pips=3)])
            with self.assertRaises(build_data.BuildError):
                build_data.run_build(src=src, out_dir=out,
                                     visual_path=os.path.join(tmp, "v.json"),
                                     health_path=None, min_items=0)
            for name in ("items.json", "details.json"):
                with open(os.path.join(out, name)) as f:
                    self.assertEqual(f.read(), "OLD")

    def test_atomic_write_many_rolls_back_on_replace_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            a, b = os.path.join(tmp, "a.txt"), os.path.join(tmp, "b.txt")
            for path in (a, b):
                with open(path, "w") as f:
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
                with open(path) as f:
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
            with open(events_out, "w") as f:
                f.write("OLD")

            def boom():
                raise OSError("network down")

            result = update_catalog.update_events(
                True, events_out=events_out, health_path=health,
                fetcher=boom)
            self.assertFalse(result["ok"])
            with open(events_out) as f:
                self.assertEqual(f.read(), "OLD")  # old file kept
            with open(health) as f:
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
            "1,000 Coins + 4 Pips")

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
            with open(items_path, "w") as f:
                json.dump(payload, f)
            os.makedirs(os.path.join(tmp, "categories"))
            with open(os.path.join(tmp, "categories", "stale.html"), "w") as f:
                f.write("stale")
            result = build_seo.build_seo(items_path, tmp, health_path=None)
            self.assertEqual(result["categories"], 2)
            pages = sorted(os.listdir(os.path.join(tmp, "categories")))
            self.assertEqual(pages, ["badge.html", "game-pool-cue.html"])
            with open(os.path.join(tmp, "categories", "badge.html")) as f:
                page = f.read()
            self.assertIn('<link rel="canonical" href="https://heiraad.'
                          'github.io/plato-catalog/categories/badge.html">',
                          page)
            self.assertIn('property="og:title"', page)
            self.assertIn("application/ld+json", page)
            ld = page.split("application/ld+json\">")[1].split("</script>")[0]
            json.loads(ld.replace("<\\/", "</"))
            self.assertIn("../#item=1", page)
            with open(os.path.join(tmp, "sitemap.xml")) as f:
                self.assertEqual(f.read().count("<url>"), 3)


class RepoDataTests(unittest.TestCase):
    """Invariants of the committed data (must hold after every refresh)."""

    @classmethod
    def setUpClass(cls):
        with open(os.path.join(ROOT, "data", "items.json")) as f:
            cls.data = json.load(f)
        with open(os.path.join(ROOT, "data", "details.json")) as f:
            cls.details = json.load(f)
        with open(os.path.join(ROOT, "data", "visual.json")) as f:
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
        with open(os.path.join(ROOT, "sitemap.xml")) as f:
            sitemap = f.read()
        self.assertEqual(sitemap.count("<url>"),
                         len(self.data["types"]) + 1)
        for type_name in self.data["types"]:
            slug = build_seo.slugify(type_name)
            self.assertIn(f"categories/{slug}.html", sitemap)
            with open(os.path.join(ROOT, "categories", slug + ".html")) as f:
                self.assertIn(f"categories/{slug}.html", f.read())

    def test_events_and_health(self):
        with open(os.path.join(ROOT, "data", "events.json")) as f:
            events = json.load(f)
        self.assertTrue(events["source"])
        self.assertTrue(events["fetched_at"])
        self.assertEqual(len(events["fingerprint"]), 16)
        fetched = update_catalog._parse_time(events["fetched_at"])
        self.assertEqual(
            events["next"],
            update_catalog.next_future_event(events["events"], now=fetched))
        with open(os.path.join(ROOT, "data", "health.json")) as f:
            health = json.load(f)
        self.assertEqual(health["version"], 1)
        for section in ("build", "events", "seo"):
            self.assertEqual(health[section]["status"], "ok", section)


if __name__ == "__main__":
    unittest.main()
