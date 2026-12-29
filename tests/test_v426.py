import re
import pathlib, unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V426AudioTimeTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for p in (R / "categories").glob("*.html"):
            self.assertRegex(p.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_audio_time_keeps_current_and_total(self):
        app = read("app.js")
        # Full-width placeholder from first paint: no jump on metadata.
        self.assertIn('<span class="audio-time">0:00 / 0:00</span>', app)
        self.assertIn("time.textContent='0:00 / 0:00';", app)
        # One writer for the label, used by every event that can change it.
        self.assertIn(
            "const syncTime=()=>{time.textContent=fmtT(a.currentTime)"
            "+' / '+fmtT(a.duration);", app)
        self.assertIn("a.onloadedmetadata=syncTime", app)
        self.assertIn("a.ondurationchange=syncTime", app)
        self.assertIn("a.onended=syncTime", app)
        # The ghost: timeupdate must never drop the total again.
        self.assertNotIn("time.textContent=fmtT(a.currentTime)}", app)
        self.assertNotIn("'0:00 / '+fmtT(a.duration)", app)


if __name__ == "__main__":
    unittest.main()
