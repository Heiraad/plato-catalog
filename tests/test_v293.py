#!/usr/bin/env python3
"""v293: ASTRA audit fixes (string flags, retry visibility, sort
reverse, currency scroll, saver+reduce animation, Escape layers,
shared profile refresh, avatar CSP migration, light animations)."""
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import update_catalog


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as f:
        s=f.read()
    if name=='assets/app-views.js':
        with open(os.path.join(ROOT,'assets/app-profile.js'),encoding='utf-8') as f:s+=f.read()
    if name=='assets/styles-views.css':
        with open(os.path.join(ROOT,'assets/styles-profile.css'),encoding='utf-8') as f:s+=f.read()
    return s


def row(i, flags):
    return [str(61457 + i), "Badge", "Item %d" % i,
            {"display": '<span class="c"></span>', "@data-order": "100"},
            "info"] + flags


class StringFlagsTests(unittest.TestCase):
    def test_string_flags_parse(self):
        parsed = update_catalog.parse_row(row(0, ["0", "1", "0", "1", "0", "1"]))
        self.assertEqual(list(parsed["flags"].values()), [0, 1, 0, 1, 0, 1])

    def test_int_flags_still_parse(self):
        parsed = update_catalog.parse_row(row(0, [1, 0, 1, 0, 1, 0]))
        self.assertEqual(list(parsed["flags"].values()), [1, 0, 1, 0, 1, 0])

    def test_invalid_flags_rejected(self):
        for bad in ("2", "", " 1", "true", 2, -1, True, None, 1.0):
            parsed = update_catalog.parse_row(row(0, [bad, 0, 0, 0, 0, 0]))
            self.assertIsNone(parsed["flags"]["new"], repr(bad))

    def test_validate_accepts_string_flag_feed(self):
        rows = [row(i, ["0", "1", "0", "0", "0", "0"]) for i in range(5)]
        update_catalog.validate({"rows": rows, "media": {}}, min_rows=1)

    def test_validate_rejects_bad_flag_feed(self):
        rows = [row(i, ["0", "1", "0", "0", "0", "0"]) for i in range(5)]
        rows[2][5] = "yes"
        with self.assertRaises(ValueError):
            update_catalog.validate({"rows": rows, "media": {}}, min_rows=1)


class UiFixSourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = read("index.html")
        cls.app = read("app.js")
        cls.views = read("assets/app-views.js")
        cls.sw = read("sw.js")
        cls.css = read("assets/styles-views.css")

    def test_retry_outside_catalog_section(self):
        self.assertLess(self.index.index('id="loadRetry"'),
                        self.index.index('id="view-catalog"'))
        self.assertIn("id=\"eventsRetry\"", self.views)
        self.assertIn("id=\"pbAssetsRetry\"", self.views)

    def test_explicit_sort_clears_reverse(self):
        self.assertIn("state.sort=e.target.value;state.sortRev=false",
                      self.views)
        self.assertIn("state.sort=pair[state.sort];state.sortRev=false",
                      self.views)

    def test_currency_fade_cancelled_by_filter(self):
        self.assertIn("if(!fromCurrency", self.app)
        self.assertIn("cancelCurrencyGrid()", self.app)
        self.assertIn("applyFiltersChunked(true,true)", self.app)  # v695 chunked fade rebuild

    def test_saver_and_reduce_never_download_animation(self):
        self.assertIn("if(animStill())", self.app) # v685 pause joins saver/reduced
        self.assertNotIn("saveData()&&!reduceMotion.matches", self.app)

    def test_escape_closes_topmost_only(self):
        self.assertIn("e.stopPropagation();close(true)", self.views)

    def test_shared_profile_keeps_share_param(self):
        self.assertIn("const q=pbParams(pbSharedView)", self.views)

    def test_avatar_migration_no_fetch_data_url(self):
        self.assertIn("function dataUrlToBlob", self.app)
        self.assertNotIn("await fetch(v)", self.app)

    def test_light_animation_cap_and_toggle(self):
        self.assertIn("innerWidth<=700?6:12", self.app)
        self.assertNotIn('id="lightAnim"', self.index)  # v398 finalized always on, toggle removed
        self.assertIn("plato-light-anim", self.app)
        self.assertNotIn("plato-light-anim", self.views)

    def test_sw_no_reload_refetch(self):
        self.assertNotIn("cache:'reload'", self.sw)
        self.assertIn("await preserveOptional(cache,u);", self.sw)

    def test_compact_keyboard_search_unsticks_preview(self):
        self.assertIn("pb-compact:has(.pb2-search:focus)", self.css)


if __name__ == "__main__":
    unittest.main()
