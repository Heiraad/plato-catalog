import re
import pathlib, unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V429RefreshGhostTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for p in (R / "categories").glob("*.html"):
            self.assertRegex(p.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_remembered_state_applied_at_boot(self):
        html = read("index.html")
        # Inline boot script (before the header parses) applies the
        # remembered hidden state, so the sidebar never flashes in
        # and slides away after first paint on refresh.
        self.assertIn(
            "JSON.parse(localStorage.getItem('plato-desktop-filters-hidden'))===true"
            ")document.body.classList.add('desktop-filters-hidden')", html)
        # CSP hash must match the edited inline script.
        self.assertIn(
            "'sha256-HG/jMa1q/NNIK/J9ZVIsCGYS8Cc2OkWfTLbvsR44QcI='", html)

    def test_toggle_invisible_until_data_ready(self):
        css = read("styles.css")
        # Space stays reserved (visibility, not display) so the
        # result bar never jumps when the button appears with data.
        self.assertIn(
            "body:not(.data-ready) .desktop-filter-toggle{visibility:hidden}",
            css)
        self.assertIn(
            "body:not(.data-ready)[data-view=\"catalog\"] .layout,"
            "body:not(.data-ready)[data-view=\"catalog\"] #sidebar{transition:none}",
            css)
        # Load failure still surfaces the toggle beside the error.
        self.assertIn(":has(#loadError:not([hidden]))", css)


if __name__ == "__main__":
    unittest.main()
