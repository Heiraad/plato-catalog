#!/usr/bin/env python3
"""v271 audit regression tests (static UI contracts + pipeline guards)."""
import json
import os
import re
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import build_data
import build_seo
import update_catalog


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as f:
        s=f.read()
    if name=='assets/app-views.js':
        with open(os.path.join(ROOT,'assets/app-profile.js'),encoding='utf-8') as f:s+=f.read()
    if name=='assets/styles-views.css':
        with open(os.path.join(ROOT,'assets/styles-profile.css'),encoding='utf-8') as f:s+=f.read()
    return s


class UiContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = read("index.html")
        cls.app = read("app.js")
        cls.views = read("assets/app-views.js")
        cls.css = read("assets/styles-views.css")
        cls.sw = read("sw.js")

    def test_version_refs_match(self):
        # Dynamic: every ?v= in index.html equals the sw.js VERSION,
        # whatever the current release number is (no hardcoded bump).
        m = re.search(r"const VERSION='v(\d+)';", self.sw)
        self.assertIsNotNone(m, "sw.js VERSION missing")
        self.assertIn(f'platodex-version" content="v{m.group(1)}"', self.index)
        self.assertLessEqual(set(re.findall(r"[?&]v=(\d+)", self.index)), {m.group(1)})

    def test_inert_has_one_owner(self):
        self.assertIn("function syncDialogInert()", self.app)
        self.assertIn("top.classList.contains('hide')", self.app)
        self.assertIn("syncDialogInert();", self.views)
        self.assertNotIn("topbarEl.removeAttribute('inert')", self.views)

    def test_mobile_sheet_dialog_semantics(self):
        self.assertIn("side.setAttribute('role','dialog')", self.views)
        self.assertIn("side.setAttribute('aria-modal','true')", self.views)
        self.assertIn('aria-labelledby="filtersTitle"', self.index)

    def test_focus_and_chips(self):
        self.assertIn("overflow-x:auto", self.css)
        self.assertIn("$('#resultCount')?.focus", self.views)
        self.assertIn("chips[Math.min(chipIndex", self.app)
        self.assertIn('id="emptyClear"', self.index)

    def test_localization_and_bidi(self):
        for key in ("catBanners", "video", "removeCart", "updateReady"):
            self.assertEqual(self.app.count(key + ":"), 5, key)
        self.assertIn("lang==='ar'?HUE_AR", self.app)
        self.assertIn("esc(t('video'))", self.views)
        self.assertIn('class="pb2-name-row" dir="ltr"', self.index)
        self.assertIn("[dir=\"rtl\"] .badge", self.css)

    def test_toggle_and_radio_semantics(self):
        self.assertIn("btn.removeAttribute('aria-pressed')", self.app)
        self.assertIn("rb.removeAttribute('aria-pressed')", self.views)
        self.assertIn('[role="radiogroup"] [role="radio"]', self.views)
        self.assertIn("tabindex=\"${n===stars?0:-1}\"", self.views)

    def test_shared_and_multitab_guards(self):
        self.assertIn("if(!pbSharedView)try{store.set('plato-pb-preview-art'",
                      self.views)
        self.assertIn("if(!pbSharedView)pbOwnBackup=pbSnapshot()", self.views)
        self.assertIn("cart=beforeRemove.filter", self.views)
        self.assertIn("const deb={};", self.views)
        self.assertIn("snapProfile", self.views)
        self.assertIn("['en','fa','es','fr','ar'].includes(v)", self.views)


class PipelineGuardTests(unittest.TestCase):
    def test_verify_live_malformed_health_and_ids(self):
        rows = [[["bad"], "Item", 0, 1, 0, 0, "x.webp", 0, 0]]
        payloads = {
            "data/items.json": {"meta": {"catalog_fingerprint": "x",
                                         "count": 1},
                                "items": rows, "types": [], "hues": []},
            "data/details.json": {},
            "data/health.json": {"build": [], "catalog": "bad",
                                 "events": {}},
            "data/events.json": {"fingerprint": "ev"},
        }

        def fetch(url):
            path = url.split("?")[0]
            for name, payload in payloads.items():
                if path.endswith(name):
                    return json.dumps(payload).encode()
            return b"asset"

        result = update_catalog.verify_live(
            "https://example.test/",
            expected={"catalog_fingerprint": "x", "count": 1,
                      "events_fingerprint": "ev"},
            attempts=1, delay=0, fetcher=fetch, sleeper=lambda _s: None)
        self.assertFalse(result["ok"])
        self.assertTrue(any("health.build" in m
                            for m in result["mismatches"]))

    def test_update_events_rejects_malformed_fetcher(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "events.json")
            result = update_catalog.update_events(
                False, events_out=out, health_path=None,
                fetcher=lambda: [{"date": "not-a-date", "title": "X"}])
            self.assertFalse(result["ok"])

    def test_validate_payload_malformed_tuple_is_value_error(self):
        payload = {"meta": {"count": 1}, "types": ["Frame"],
                   "hues": build_data.KNOWN_HUES, "items": ["bad"]}
        with self.assertRaises(ValueError):
            build_data.validate_payload(payload, {})

    def test_price_and_id_caps(self):
        with self.assertRaises(ValueError):
            build_data.build(
                [{"id": "1" * 13, "type": "Badge", "name": "X",
                  "price": 100_000_001, "currency": "Coins",
                  "images": ["x.webp"], "audios": [], "flags": {}}],
                {}, None, min_items=0)

    def test_category_images_use_weserv_with_fallback(self):
        item = ["1", "Banner One", 0, 10, 0, 0, "banners/one.webp",
                0, 1]
        page = build_seo.render_category(
            "Banner", [item], ["Banner"],
            "https://profile.platocdn.com/", 1)
        self.assertIn("https://images.weserv.nl/?url=", page)
        self.assertIn("data-orig=\"https://profile.platocdn.com/", page)
        self.assertIn("https://images.weserv.nl", page.split(
            "Content-Security-Policy")[1].split(">")[0])


if __name__ == "__main__":
    unittest.main()
