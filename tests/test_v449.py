import re
import pathlib, re, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V449ScrollAnchorPreloadCancelTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
    def test_overflow_anchor_global_not_desktop_only(self):
        css=read("styles.css")
        # rule must exist at top level (line starts at column 0), not only inside @media(min-width:861px)
        self.assertRegex(css, r"(?m)^#loadMore,#empty,\.footer-categories,\.site-footer\{overflow-anchor:none\}")
    def test_catalog_cancel_releases_seen(self):
        js=read("app.js")
        m=re.search(r"function cancelCatalogPreload\(\)\{(.*?)\n\}", js, re.S)
        self.assertIsNotNone(m)
        self.assertIn("pdxPreloadSeen.delete(im.getAttribute('src'))", m.group(1))
    def test_picker_cancel_releases_seen_independently(self):
        js=read("assets/app-views.js")
        m=re.search(r"function cancelPickerPreload\(\)\{(.*?)\n\}", js, re.S)
        self.assertIsNotNone(m)
        self.assertIn("pbPreloadSeen.delete(im.getAttribute('src'))", m.group(1))
    def test_preload_bounds_unchanged(self):
        self.assertIn("PDX_PRELOAD_ROWS=3,PDX_PRELOAD_MAX=12,PDX_PRELOAD_CONCURRENCY=2", read("app.js"))
        self.assertIn("PB_PRELOAD_ROWS=3,PB_PRELOAD_MAX=12,PB_PRELOAD_CONCURRENCY=2", read("assets/app-views.js"))
if __name__=="__main__": unittest.main()
