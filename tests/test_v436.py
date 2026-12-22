import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    return (R / rel).read_text(encoding="utf-8")


class V436FastScrollTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=441", read("index.html"))
        self.assertIn("VERSION='v441'", read("sw.js"))
        self.assertIn("SITE_VERSION='v441'", read("app.js"))
        self.assertIn("assets/social-preview.png?v=441", read("README.md"))
        for page in (R / "categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=441",
                          page.read_text(encoding="utf-8"))

    def test_bottom_spacer_and_jump_window(self):
        app = read("app.js")
        # Unrendered rows are represented below the window, so the
        # footer/Load more sit after the real catalog end.
        self.assertIn("function syncGridSpacer()", app)
        self.assertNotIn("remainingRows*m.pitch", app)  # v439 removed exact spacer
        self.assertIn("function fillGridToScroll()", app)
        self.assertIn("innerHeight+6000", app)
        # Append runway is judged by the last rendered card.
        self.assertIn("last.getBoundingClientRect().bottom<innerHeight+6000", app)
        # Row-sized trimming keeps the DOM cap during a fling.
        self.assertIn("rowsAbove*cols", app)
        self.assertIn("rowsBelow*cols", app)

    def test_image_loading(self):
        app = read("app.js")
        # Small 350x250 previews skip the proxy hop; large art keeps it.
        self.assertIn("const WESERV_TYPES=new Set([1,8,10,20,21,23,24,26])", app)
        self.assertIn("if(w>=360&&!WESERV_TYPES.has(it[2]))return imgUrl(it);", app)
        # Bounded catalog window loads eagerly at low priority.
        self.assertIn("eager?'loading=\"eager\" fetchpriority=\"low\"'", app)
        # Animated posters preload ahead; grant cap unchanged.
        self.assertIn("rootMargin:'900px 0px'", app)
        self.assertIn("const cap=innerWidth<=700?6:12;", app)
        # Bounded next-page warm-up, cancelled on filter change.
        self.assertIn("function prefetchGridImages()", app)
        self.assertIn("shown+24", app)
        self.assertIn("prefetchGen++;", app)

    def test_ghost_overlap_geometry(self):
        css = read("assets/styles-views.css")
        self.assertIn("#grid .card .thumb img{opacity:1!important", css)
        self.assertIn(".card .badges{height:24px;min-height:24px;flex-wrap:nowrap;overflow:hidden}", css)
        self.assertIn(".card .price{height:36px;min-height:36px;overflow:hidden;white-space:nowrap}", css)
        self.assertIn("#sidebar.sheet-moving{background:linear-gradient(180deg,rgba(5,5,8,.98)", css)
        self.assertIn("if(badges.length<2)return;", read("app.js"))

    def test_changelog(self):
        self.assertIn("v436: fast-scroll catalog root fix", read("CHANGELOG.md"))


if __name__ == "__main__":
    unittest.main()
