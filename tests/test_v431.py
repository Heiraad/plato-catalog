import re
import pathlib, unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V431OperaFilterCloseTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for p in (R / "categories").glob("*.html"):
            self.assertRegex(p.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_desktop_hide_collapses_without_transition(self):
        views, css = read("assets/app-views.js"), read("styles.css")
        # Inline final geometry: Opera cannot leave the column painted
        # by stalling the grid-track/visibility transition.
        self.assertIn("layout.style.gridTemplateColumns='0px minmax(0,1fr)'", views)
        self.assertIn("side.style.opacity='0'", views)
        self.assertIn("side.style.pointerEvents='none'", views)
        # Cleared on Show/mobile/other views; catalog-only.
        self.assertIn("layout.style.removeProperty('grid-template-columns')", views)
        self.assertIn("state.view==='catalog'", views)
        self.assertIn("syncDesktopFilterToggle(); /* v431: inline", views)
        self.assertIn("grid-template-columns:0px minmax(0,1fr);gap:0px", css)

    def test_mobile_sheet_closes_before_history_traversal(self):
        views = read("assets/app-views.js")
        # UI closes first; history.back() runs after the DOM update,
        # never as a precondition via an early return.
        self.assertNotIn("history.back();return} /* popstate closes the sheet */", views)
        self.assertIn("if(traverseBack)history.back(); /* UI already closed above */", views)
        self.assertLess(views.index("side.classList.toggle('open',open)"),
                        views.index("if(traverseBack)history.back()"))
        # Fast reopen survives the late popstate.
        self.assertIn("filterBackPending", views)
        self.assertIn("filterReopened", views)


if __name__ == "__main__":
    unittest.main()
