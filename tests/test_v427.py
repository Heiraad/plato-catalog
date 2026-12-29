import re
import pathlib, unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V427DesktopFilterToggleTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for p in (R / "categories").glob("*.html"):
            self.assertRegex(p.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_toggle_button_and_revert(self):
        html = read("index.html")
        self.assertIn('id="desktopFilterToggle"', html)
        self.assertIn('aria-controls="sidebar"', html)
        self.assertIn('aria-expanded="true"', html)
        views = read("assets/app-views.js")
        # Same button hides and shows (the revert), choice remembered.
        self.assertIn("desktopFiltersHidden=!desktopFiltersHidden", views)
        self.assertIn("plato-desktop-filters-hidden", views)
        self.assertIn("showFilters", views)
        self.assertIn("hideFilters", views)

    def test_desktop_only_and_mobile_sheet_untouched(self):
        css = read("styles.css")
        self.assertIn("@media(min-width:861px){\n .desktop-filter-toggle{display:inline-flex", css)
        self.assertIn("body[data-view=\"catalog\"].desktop-filters-hidden .layout{grid-template-columns:0px minmax(0,1fr);gap:0px}", css)
        self.assertIn(".desktop-filter-toggle{display:none}", css)
        views = read("assets/app-views.js")
        # Inert only while hidden on desktop, never on the mobile sheet.
        self.assertIn("const hideNow=desktopFiltersHidden&&innerWidth>860&&state.view==='catalog'", views)

    def test_labels_all_languages(self):
        app = read("app.js")
        for label in ("Hide filters", "Show filters",
                      "مخفی کردن فیلتر‌ها", "نمایش فیلتر‌ها",
                      "Ocultar filtros", "Mostrar filtros",
                      "Masquer les filtres", "Afficher les filtres",
                      "إخفاء الفلاتر", "إظهار الفلاتر"):
            self.assertIn(label, app)


if __name__ == "__main__":
    unittest.main()
