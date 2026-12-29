import re
import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V443V435BaselineTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for page in (R / "categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_v435_scroll_window_restored(self):
        app = read("app.js")
        # v436/v438/v442 REJECTED on owner Brave phone (black fast
        # scroll); v435 did not black. Exact v435 thresholds back.
        self.assertIn("grid.getBoundingClientRect().bottom<innerHeight+900)renderMore()", app)
        self.assertIn("first.getBoundingClientRect().top>innerHeight+600", app)
        self.assertIn("grid.children[0].getBoundingClientRect().top>-500", app)
        self.assertIn("grid.style.paddingTop=(parseFloat(grid.style.paddingTop||0)+delta)+'px'", app)
        for gone in ("jumpGridWindow", "syncGridSpacer", "fillGridToScroll",
                     "recycleGridSpacer", "enforceGridCap", "innerHeight+6000",
                     "innerHeight+3000", "top>-2400"):
            self.assertNotIn(gone, app)
        html = read("index.html")
        self.assertNotIn("gridSpacerTop", html)
        self.assertNotIn("gridSpacerBottom", html)

    def test_v435_image_loading_restored(self):
        app = read("app.js")
        self.assertIn(
            "const thumbUrl=(it,w=360)=>hypeIcon(it)||(it[8]?weservAnim(imgUrl(it),w):weserv(imgUrl(it),w));",
            app)
        self.assertNotIn("WESERV_TYPES", app)
        self.assertNotIn("prefetchGridImages", app)
        self.assertNotIn('fetchpriority="low"', app)
        self.assertIn("rootMargin:'200px 0px'", app)
        self.assertNotIn("rootMargin:'900px 0px'", app)
        # Only first-viewport prio cards are eager; rest lazy (v435).
        self.assertIn("card(filtered[j],startShown===0&&j<prioN)", app)  # v526 batch cursor, same prio rule
        self.assertIn("card(filtered[i]));", app)
        css = read("assets/styles-views.css")
        self.assertNotIn("#grid .card .thumb img{opacity:1!important", css)

    def test_footer_hidden_until_true_end(self):
        app = read("app.js")
        self.assertIn("document.body.classList.toggle('catalog-not-end',shown<filtered.length)", app)
        css = read("assets/styles-views.css")
        self.assertIn('body[data-view="catalog"].catalog-not-end #loadMore', css)
        self.assertIn(".catalog-not-end .site-footer{display:none!important}", css)

    def test_kept_safe_ghost_geometry(self):
        css = read("assets/styles-views.css")
        self.assertIn(".card .badges{height:24px;min-height:24px;flex-wrap:nowrap;overflow:hidden}", css)
        # v584 consolidation: 36px price height was provably dead;
        # live winner is the 52px price block, overflow/nowrap kept
        self.assertIn(".card .price{overflow:hidden;white-space:nowrap}", css)
        self.assertIn(".card .price{flex-direction:column;align-items:flex-start;justify-content:center;height:52px;min-height:52px;gap:4px;line-height:1.15}", css)
        self.assertIn("#sidebar.sheet-moving{background:linear-gradient(180deg,rgba(5,5,8,.98)", css)
        # Fling churn deferral kept (delays work, adds none).
        self.assertIn("performance.now()<gridFastUntil", read("app.js"))

    def test_changelog(self):
        self.assertIn("v443: v435 phone-safe baseline restored", read("CHANGELOG.md"))


if __name__ == "__main__":
    unittest.main()
