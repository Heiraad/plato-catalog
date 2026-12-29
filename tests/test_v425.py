import re
import hashlib, json, math, os, pathlib, shutil, struct, subprocess
import sys, tempfile, unittest

R = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(R))
import build_seo
import catalog_common
import update_catalog


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V425VersionTests(unittest.TestCase):
    def test_version_everywhere_and_derived_og(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for p in (R / "categories").glob("*.html"):
            text = p.read_text(encoding="utf-8")
            self.assertRegex(text,r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
            self.assertIn('rel="preconnect" href="https://images.weserv.nl" crossorigin', text)
        seo = read("build_seo.py")
        self.assertNotIn("social-preview.png?v=42", seo)
        self.assertIn("def social_hash", seo)
        self.assertRegex(build_seo.social_hash(), r"^[0-9a-f]{16}$")
        page = build_seo.render_category(
            "Badge", [["1", "X", 0, 5, 0, 0, "b/x.webp", 0, 0]],
            ["Badge"], "https://cdn.example/", 1, version="0123456789abcdef")
        self.assertIn("social-preview.png?h=0123456789abcdef", page)

    def test_maskable_safe_zone(self):
        data = (R / "assets/logo-maskable-512.png").read_bytes()
        self.assertEqual(struct.unpack(">II", data[16:24]), (512, 512))
        # Bright artwork (white dice + gold cards) must stay inside the
        # maskable safe circle: radius 40% of 512 = 204.8px.
        try:
            from PIL import Image
        except ImportError:
            self.skipTest("Pillow unavailable")
        import io
        im = Image.open(io.BytesIO(data)).convert("RGB")
        px = im.load()
        pts = [(x, y) for y in range(512) for x in range(512)
               if max(px[x, y]) > 90]
        self.assertTrue(pts)
        max_r = max(math.hypot(x - 255.5, y - 255.5) for x, y in pts)
        self.assertLessEqual(max_r, 204.8)


class V425JsRegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = read("app.js")
        cls.views = read("assets/app-views.js")
        cls.index = read("index.html")
        cls.css = read("assets/styles-views.css")

    def test_redo_cleared_on_shared_and_crosstab(self):
        # copy-edit, restore-own (cross-tab storage + shared-left), shared load
        self.assertGreaterEqual(self.views.count("pbRedoStack.length=0"), 4)

    def test_profile_hash_guard(self):
        self.assertIn("function pbSyncHash()", self.views)
        self.assertIn("location.hash.startsWith('#profile?')", self.views)
        self.assertIn("!$('#cartDrawer')?.hidden||pendingCartImport", self.views)
        # only pbSyncHash itself may replace with a profile entry
        self.assertEqual(self.views.count("history.replaceState(pbSharedView?"), 1)

    def test_search_stopword_leading_zero_alias_facets(self):
        self.assertIn("q=q.replace(/^0+(?=\\d)/,'')", self.app)
        self.assertIn("stopword-only query", self.app)
        self.assertNotIn("(state.q.trim()&&!q)?[]", self.app)
        self.assertIn("exactId:exactId||null", self.app)
        self.assertIn("if(it!==ctx.exactId)continue", self.app)
        # تم alone is Theme; the dead Chat alias is gone, چت stays
        self.assertIn("Chat:['چت']", self.app)
        self.assertNotIn("Chat:['چت','تم']", self.app)
        self.assertIn("'Theme':'تم'", self.app)

    def test_cart_save_cap_concurrent_full(self):
        self.assertIn("if(!saveCart()){cart=beforeRemove", self.views)
        self.assertIn("cart.length>=CART_MAX){toast(t('cartFull'))", self.views)
        self.assertIn("[...new Set([...concurrent,...before])].slice(0,CART_MAX)", self.views)
        self.assertIn("skippedFull?t('cartFull'):t('inCart')", self.views)
        self.assertIn("rowLoading=cartRowIndex++<20?'eager':'lazy'", self.app)

    def test_filter_undo_and_debounce_and_redo_key(self):
        self.assertIn("syncHueSelected();scheduleApplyFilters(); /* v513: no Filters-cleared Undo toast (owner) */", self.views)  # v513: filter Undo toast removed
        self.assertIn("if(prevView!==v&&searchDeb){clearTimeout(searchDeb);searchDeb=0;", self.views)  # v430 flush, not drop
        self.assertIn("if(e.shiftKey)pbRedo();else pbUndo()", self.views)

    def test_avatar_editor_and_png(self):
        self.assertIn("async function avatarFileAnimated(file,_full)", self.views)
        self.assertIn("type==='ANIM'", self.views)
        self.assertIn("type==='acTL'", self.views)
        self.assertIn("checked=animated", self.views)
        self.assertIn("e.x*=k; e.y*=k; e.scale=e.baseScale*e.zoom", self.views)
        self.assertNotIn("addEventListener('resize',()=>{if(avatarEditorState)avatarEditorReset()})", self.views)
        self.assertIn("if(!PB_ASSETS&&(profile.banner", self.views)
        self.assertIn("setTimeout(()=>fin(null),10000)", self.views)
        self.assertIn("await Promise.all([idbDel('avatar')", self.app)
        self.assertIn("await saveAvatar()}); /* v512:", self.views)  # v513: toast removed, IDB delete still awaited

    def test_events_same_day_and_countdown(self):
        self.assertIn("const liveSet=new Set(", self.views)
        self.assertIn("!liveSet.has(e)", self.views)
        self.assertIn("if(lastVals[u]===vals[u])continue", self.views)
        self.assertIn("lastDayCheck", self.views)
        self.assertIn("countEl.setAttribute('aria-label'", self.views)

    def test_grapheme_maxlength_and_shared_param(self):
        self.assertNotIn('id="pbUsername" name="plato-display-name" maxlength', self.index)
        self.assertNotIn('id="pbBio" name="plato-profile-bio" maxlength', self.index)
        self.assertIn("pbCleanUsername(raw)", self.views)
        self.assertIn("const hasShare=q.get('share')==='1'", self.views)
        self.assertIn("const isLocal=!hasShare&&", self.views)

    def test_a11y_and_perf(self):
        self.assertIn('aria-controls="langMenu"', self.index)
        self.assertIn("e.key==='Escape'&&!menu.hidden", self.views)
        self.assertIn("e.key==='ArrowUp'?items[items.length-1]", self.views)
        self.assertIn("document.querySelector('.skip-link')?.addEventListener('focus'", self.views)
        self.assertIn("e.key!=='Tab'||!topbarEl", self.views)
        self.assertIn("#sort:focus-visible,.pb2-sort:focus-visible,#search:focus-visible{outline:2px", self.css)
        self.assertIn(".topbar #langBtn::after", self.css)
        self.assertIn("height:44px;min-height:44px", self.css)
        self.assertIn('rel="preconnect" href="https://profile.platocdn.com" crossorigin', self.index)
        self.assertIn('rel="preconnect" href="https://images.weserv.nl" crossorigin', self.index)
        self.assertIn('<span class="sr-only"> ${t(\'coins\')}</span>', self.app)
        self.assertIn("state.sort==='name'||state.sort==='name-desc')yield* ensureNameRankGen()", self.app)
        self.assertNotIn("state.sort==='new')ensureNameRank()", self.app)
        sw = read("sw.js")
        self.assertIn("const IMG_CAP=200;", sw)
        self.assertIn("const CAP=40*1024*1024;", sw)
        self.assertIn("blank_issues_enabled: false",
                      read(".github/ISSUE_TEMPLATE/config.yml"))

    def test_avatar_animated_detection_bytes(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node unavailable")
        start = self.views.index("async function avatarFileAnimated")
        end = self.views.index("async function openAvatarEditor")
        fn = self.views[start:end]
        harness = fn + r"""
const fileOf=b=>({arrayBuffer:async()=>new Uint8Array(b).buffer});
const gifFrame=[0x2C,0,0,0,0,1,0,1,0,0,2,1,0,0];
const gifHead=[...Buffer.from('GIF89a'),1,0,1,0,0,0,0];
const webpChunk=(type,data)=>[...Buffer.from(type),data.length,0,0,0,...data,...(data.length%2?[0]:[])];
const webp=(...chunks)=>[...Buffer.from('RIFF'),0,0,0,0,...Buffer.from('WEBP'),...chunks.flat()];
const pngChunk=(type,data)=>{const n=data.length;return [(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255,...Buffer.from(type),...data,0,0,0,0]};
const png=(...chunks)=>[0x89,...Buffer.from('PNG\r\n\x1a\n'),...chunks.flat()];
const cases={
 gifStatic:[...gifHead,...gifFrame,0x3B],
 gifAnim:[...gifHead,...gifFrame,...gifFrame,0x3B],
 webpStatic:webp(webpChunk('VP8 ',[0,0,0])),
 webpAnim:webp(webpChunk('VP8X',[0x02,0,0,0,0,0,0,0,0,0]),webpChunk('ANIM',[0,0,0,0,0,0])),
 webpVp8xOnly:webp(webpChunk('VP8X',[0x02,0,0,0,0,0,0,0,0,0])),
 pngStatic:png(pngChunk('IHDR',[0,0,0,1,0,0,0,1,8,6,0,0,0]),pngChunk('IDAT',[0])),
 apng:png(pngChunk('IHDR',[0,0,0,1,0,0,0,1,8,6,0,0,0]),pngChunk('acTL',[0,0,0,3,0,0,0,0]),pngChunk('IDAT',[0])),
 apngOneFrame:png(pngChunk('acTL',[0,0,0,1,0,0,0,0]),pngChunk('IDAT',[0])),
};
(async()=>{const out={};for(const[k,v]of Object.entries(cases))out[k]=await avatarFileAnimated(fileOf(v));console.log(JSON.stringify(out))})();
"""
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "t.js")
            pathlib.Path(path).write_text(harness, encoding="utf-8")
            r = subprocess.run([node, path], capture_output=True, text=True,
                               timeout=30)
        self.assertEqual(r.returncode, 0, r.stderr)
        out = json.loads(r.stdout.strip())
        self.assertEqual(out, {
            "gifStatic": False, "gifAnim": True, "webpStatic": False,
            "webpAnim": True, "webpVp8xOnly": True, "pngStatic": False,
            "apng": True, "apngOneFrame": False})


class V425PipelineTests(unittest.TestCase):
    def test_cdn_changed_images_and_unchecked(self):
        old = [{"id": "1", "images": ["a.webp"]},
               {"id": "2", "images": ["b.webp"]}]
        new = [{"id": "1", "images": ["a2.webp"]},
               {"id": "2", "images": ["b.webp"]},
               {"id": "3", "images": ["c.webp"]}]
        diff = update_catalog.diff_catalog(old, [dict(r) for r in new])
        self.assertEqual([r["id"] for r in diff["changed_image_rows"]], ["1"])
        self.assertEqual([r["id"] for r in diff["new_rows"]], ["3"])
        result = update_catalog.check_cdn(
            diff["new_rows"], limit=1, head=lambda uri: True,
            changed_rows=diff["changed_image_rows"])
        self.assertEqual(result["checked"], 1)
        self.assertEqual(result["unchecked"], 1)
        self.assertEqual(result["total_changed_images"], 1)
        result = update_catalog.check_cdn(
            diff["new_rows"], limit=500, head=lambda uri: uri != "a2.webp",
            changed_rows=diff["changed_image_rows"])
        self.assertEqual(result["checked"], 2)
        self.assertEqual(result["unchecked"], 0)
        self.assertEqual(result["failed"], 1)
        self.assertEqual(update_catalog.DEFAULT_CDN_LIMIT, 500)

    def test_sitemap_lastmod_advances_only_on_page_change(self):
        with tempfile.TemporaryDirectory() as tmp:
            pathlib.Path(tmp, "index.html").write_text(
                '<link rel="stylesheet" href="styles.css?v=999">',
                encoding="utf-8")
            items_path = os.path.join(tmp, "items.json")

            def write_items(name):
                payload = {"meta": {"count": 1,
                                    "image_base": "https://cdn.example/",
                                    "site_last_updated": "2025-01-01"},
                           "types": ["Badge"],
                           "items": [["1", name, 0, 5, 0, 0, "b/x.webp", 0, 0]]}
                pathlib.Path(items_path).write_text(
                    json.dumps(payload), encoding="utf-8")

            write_items("One")
            r1 = build_seo.build_seo(items_path, tmp, health_path=None,
                                     today="2026-01-02")
            self.assertEqual(r1["lastmod"], "2026-01-02")
            page = pathlib.Path(tmp, "categories/badge.html").read_text(
                encoding="utf-8")
            self.assertRegex(page, r"social-preview\.png\?h=[0-9a-f]{16}")
            r2 = build_seo.build_seo(items_path, tmp, health_path=None,
                                     today="2026-02-03")
            self.assertEqual(r2["lastmod"], "2026-01-02")  # unchanged pages
            write_items("Two")
            r3 = build_seo.build_seo(items_path, tmp, health_path=None,
                                     today="2026-03-04")
            self.assertEqual(r3["lastmod"], "2026-03-04")  # pages changed

    def test_verify_live_extra_surface_and_seo_health(self):
        rows = [[str(i), "Item", 0, 1, 0, 0, "x.webp", 0, 0]
                for i in range(3)]
        details = {"0": "info"}
        events = [{"date": "2027-01-06", "title": "Brawlbot"}]
        cat_fp = catalog_common.fingerprint_of(
            {"items": rows, "details": details, "discounts": {}, "types": ["Frame"],
             "hues": ["black"]})
        ev_fp = catalog_common.fingerprint_of(events)
        extra = {"sitemap.xml": b"<urlset/>",
                 "manifest.webmanifest": b"{}",
                 "404.html": b"not found",
                 "robots.txt": b"User-agent: *",
                 "categories/frame.html": b"<html>frame</html>"}
        expected = {
            "catalog_fingerprint": cat_fp, "source_fingerprint": "src",
            "count": 3, "events_fingerprint": ev_fp,
            "sitemap_xml_sha256": catalog_common.sha256_hex(extra["sitemap.xml"]),
            "manifest_sha256": catalog_common.sha256_hex(extra["manifest.webmanifest"]),
            "not_found_sha256": catalog_common.sha256_hex(extra["404.html"]),
            "robots_sha256": catalog_common.sha256_hex(extra["robots.txt"]),
            "category_shas": {"categories/frame.html":
                              catalog_common.sha256_hex(extra["categories/frame.html"])},
            "seo_categories": 1, "seo_sitemap_urls": 2, "seo_items": 3,
            "seo_catalog_fingerprint": cat_fp,
        }
        payloads = {
            "data/items.json": {"meta": {"catalog_fingerprint": cat_fp,
                                         "source_fingerprint": "src",
                                         "count": 3},
                                "items": rows, "types": ["Frame"],
                                "hues": ["black"]},
            "data/details.json": details,
            "data/health.json": {
                "build": {"catalog_fingerprint": cat_fp},
                "catalog": {"source_fingerprint": "src"},
                "events": {"fingerprint": ev_fp, "count": 1},
                "seo": {"categories": 1, "sitemap_urls": 2, "items": 3,
                        "catalog_fingerprint": cat_fp}},
            "data/events.json": {"fingerprint": ev_fp, "events": events},
        }

        def make_fetch(tamper=None):
            def fetch(url):
                path = url.split("?")[0]
                for name, payload in payloads.items():
                    if path.endswith(name):
                        return json.dumps(payload).encode()
                for name, body in extra.items():
                    if path.endswith(name):
                        return b"tampered" if name == tamper else body
                return b"asset"
            return fetch

        ok = update_catalog.verify_live(
            "https://example.test/", expected=expected, attempts=1,
            delay=0, fetcher=make_fetch(), sleeper=lambda _s: None)
        self.assertTrue(ok["ok"], ok["mismatches"])
        bad = update_catalog.verify_live(
            "https://example.test/", expected=expected, attempts=1,
            delay=0, fetcher=make_fetch("categories/frame.html"),
            sleeper=lambda _s: None)
        self.assertFalse(bad["ok"])
        self.assertTrue(any("categories/frame.html" in m
                            for m in bad["mismatches"]))


if __name__ == "__main__":
    unittest.main()
