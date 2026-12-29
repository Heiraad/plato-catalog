import re
import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V437PersianLabelsTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for page in (R / "categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_footer_category_labels_use_zwnj(self):
        app = read("app.js")
        for label in ("بنر‌ها", "قاب‌ها", "تم‌چت‌ها", "نشان‌ها", "ایونت ها"):
            self.assertIn(label, app)
        for joined in ("catBanners:'بنرها'", "catFrames:'قابها'",
                       "catChats:'تم چتها'", "catBadges:'نشانها'",
                       "events:'رویدادها'", "tabEvents:'رویدادها'",
                       "events:'رویداد‌ها'", "tabEvents:'رویداد‌ها'"):
            self.assertNotIn(joined, app)
        # Owner-approved labels stay as they were.
        self.assertIn("profile:'ساخت پروفایل'", app)
        self.assertIn("reportBug:'گزارش باگ'", app)

    def test_same_joined_ha_fix_on_visible_labels(self):
        app = read("app.js")
        for label in ("فیلتر‌ها", "جستجوی بنر‌ها", "جستجوی قاب‌ها",
                      "جستجوی نشان‌ها", "جدید‌ها", "کلید‌ها"):
            self.assertIn(label, app)

    def test_gemini_scope_note(self):
        self.assertIn("Scope note:", read("GEMINI.md"))
        self.assertIn("not an instruction set for other agents",
                      read("GEMINI.md"))

    def test_changelog(self):
        self.assertIn("v437: Persian label orthography", read("CHANGELOG.md"))


if __name__ == "__main__":
    unittest.main()
