#!/usr/bin/env python3
"""v292: detail fallback race, heap retention, events verify gate."""
import json
import os
import shutil,subprocess
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import catalog_common
import update_catalog


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as f:
        s=f.read()
    if name=='assets/app-views.js':
        with open(os.path.join(ROOT,'assets/app-profile.js'),encoding='utf-8') as f:s=f.read()+s
    if name=='assets/styles-views.css':
        with open(os.path.join(ROOT,'assets/styles-profile.css'),encoding='utf-8') as f:s=f.read()+s
    return s


class DetailFallbackTests(unittest.TestCase):
    def test_simultaneous_items_and_retry_after_failure(self):
        views = read("assets/app-views.js")
        helper = views[views.index("function fetchJsonTimeout"):views.index("/* ---------- Events")]
        seg = helper + views[views.index("function applyDetail"):
                    views.index("function applyHash")]
        harness = """
const detailShardCache=new Map(),detailShardPromises=new Map();
const detailCache=new Map();
function detailFor(it){const d=detailCache.get(it[0]);
  if(d){detailCache.delete(it[0]);detailCache.set(it[0],d)}return d||null}
let current=null;
const $=()=>({hidden:true,innerHTML:''});
const renderInfoHtml=x=>x||'';
const renderDrawerAudio=()=>{};
let mode='fallback';
global.fetch=async url=>{
  if(mode==='fail')return{ok:false,json:async()=>({})};
  if(url.includes('details/'))return{ok:false,json:async()=>({})};
  return{ok:true,json:async()=>({'9007':'Monster info',
    '9039':'Second info','1234':'Retry info'})};
};
""" + seg + """
(async()=>{
  const a=['9007'],b=['9039'];
  await Promise.all([ensureDetails(a),ensureDetails(b)]);
  if(detailFor(a)?.info!=='Monster info')throw new Error('first empty');
  if(detailFor(b)?.info!=='Second info')
    throw new Error('second simultaneous item empty: '+JSON.stringify(detailFor(b)));
  if(a[10]!==undefined||b[10]!==undefined)
    throw new Error('detail copied onto permanent item record');
  if(detailShardCache.size)throw new Error('monolith retained as shard');
  mode='fail';
  const c=['1234'];
  await ensureDetails(c);
  if(detailCache.has('1234'))throw new Error('failure marked loaded');
  mode='fallback';
  await ensureDetails(c);
  if(detailFor(c)?.info!=='Retry info')throw new Error('retry failed');
  console.log('detail-ok');
})().catch(e=>{console.error(e.message);process.exit(1)});
"""
        if not shutil.which("node"): self.skipTest("node unavailable")
        r = subprocess.run(["node", "-e", harness], capture_output=True,
                           text=True, timeout=30)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("detail-ok", r.stdout)

    def test_similar_does_not_retain_all_name_tokens(self):
        app = read("app.js")
        self.assertNotIn("NORM_TOKS", app)
        self.assertIn("BY_TYPE[it[2]]", app)


class EventsGateTests(unittest.TestCase):
    ROWS = [[str(i), "Item", 0, 1, 0, 0, "x.webp", 0, 0]
            for i in range(3)]
    DETAILS = {"0": "info"}
    EVENTS = [{"date": "2027-01-06", "title": "Brawlbot"}]

    def _run(self, events_payload, health_events=None, expected_ev=None):
        fp = catalog_common.fingerprint_of(self.EVENTS)
        expected = {
            "catalog_fingerprint": catalog_common.fingerprint_of({
                "items": self.ROWS, "details": self.DETAILS,
                "discounts": {}, "types": ["Frame"], "hues": ["black"]}),
            "count": len(self.ROWS),
            "events_fingerprint": expected_ev or fp,
        }
        payloads = {
            "data/items.json": {"meta": {
                "catalog_fingerprint": expected["catalog_fingerprint"],
                "count": len(self.ROWS)},
                "items": self.ROWS, "types": ["Frame"],
                "hues": ["black"]},
            "data/details.json": self.DETAILS,
            "data/health.json": {
                "build": {"catalog_fingerprint":
                          expected["catalog_fingerprint"]},
                "catalog": {},
                "events": health_events if health_events is not None
                else {"fingerprint": fp, "count": 1}},
            "data/events.json": events_payload,
        }

        def fetch(url):
            path = url.split("?")[0]
            for name, payload in payloads.items():
                if path.endswith(name):
                    return json.dumps(payload).encode()
            return b"asset"

        return update_catalog.verify_live(
            "https://example.test/", expected=expected, attempts=1,
            delay=0, fetcher=fetch, sleeper=lambda _s: None)

    def test_valid_events_pass(self):
        fp = catalog_common.fingerprint_of(self.EVENTS)
        result = self._run({"fingerprint": fp, "events": self.EVENTS})
        self.assertTrue(result["ok"], result["mismatches"])

    def test_empty_events_with_declared_fingerprint_rejected(self):
        empty_fp = catalog_common.fingerprint_of([])
        result = self._run(
            {"fingerprint": empty_fp, "events": []},
            health_events={"fingerprint": empty_fp, "count": 0},
            expected_ev=empty_fp)
        self.assertFalse(result["ok"])
        self.assertTrue(any("events.events" in m
                            for m in result["mismatches"]))

    def test_malformed_events_rejected(self):
        result = self._run({"fingerprint": "x",
                            "events": [{"date": "nope", "title": "X"}]})
        self.assertFalse(result["ok"])

    def test_declared_fingerprint_must_match_rows(self):
        result = self._run({"fingerprint": "declared-lie",
                            "events": self.EVENTS})
        self.assertFalse(result["ok"])
        self.assertTrue(any("recomputed" in m
                            for m in result["mismatches"]))


if __name__ == "__main__":
    unittest.main()
