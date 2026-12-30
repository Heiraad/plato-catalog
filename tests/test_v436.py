import re
import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V436FastScrollTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for page in (R / "categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_bottom_spacer_and_jump_window(self):
        # v443 superseded v436: exact spacers/jump/long runway are
        # REJECTED on owner Brave phone (black fast scroll, v435
        # did not). v435 incremental window restored.
        app = read("app.js")
        self.assertNotIn("function syncGridSpacer()", app)
        self.assertNotIn("function jumpGridWindow()", app)
        self.assertNotIn("innerHeight+6000", app)
        self.assertIn("grid.getBoundingClientRect().bottom<innerHeight+900)renderMore()", app)

    def test_image_loading(self):
        app = read("app.js")
        # v443 reverted image suspects to v435: weserv thumbs,
        # lazy catalog cards, 200px poster preload, no warm-up.
        self.assertIn("const thumbUrl=(it,w=360)=>hypeIcon(it)||(it[8]?weservAnim(imgUrl(it),w):weserv(imgUrl(it),w));", app)
        self.assertNotIn("WESERV_TYPES", app)
        self.assertNotIn("fetchpriority=\"low\"", app)
        self.assertIn("rootMargin:'200px 0px'", app)
        self.assertIn("const cap=animPaused?0:(innerWidth<=700?6:12);", app)
        self.assertNotIn("function prefetchGridImages()", app)

    def test_ghost_overlap_geometry(self):
        css = read("assets/styles-views.css")
        self.assertNotIn("#grid .card .thumb img{opacity:1!important", css)  # v443 fade restored
        self.assertIn(".card .badges{height:24px;min-height:24px;flex-wrap:nowrap;overflow:hidden}", css)
        # v584 consolidation: 36px price height was provably dead;
        # live winner is the 52px price block, overflow/nowrap kept
        self.assertIn(".card .price{overflow:hidden;white-space:nowrap}", css)
        self.assertIn(".card .price{flex-direction:column;align-items:flex-start;justify-content:center;height:52px;min-height:52px;gap:4px;line-height:1.15}", css)
        self.assertIn("#sidebar.sheet-moving{background:linear-gradient(180deg,rgba(5,5,8,.98)", css)
        self.assertIn("compact&&badges.length===2", read("app.js")) # v674

    def test_changelog(self):
        self.assertIn("v436: fast-scroll catalog root fix", read("CHANGELOG.md"))


if __name__ == "__main__":
    unittest.main()
