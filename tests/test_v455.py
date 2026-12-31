import pathlib, unittest
R = pathlib.Path(__file__).resolve().parent.parent
class V455(unittest.TestCase):
    def test_selected_preview_art_high_priority(self):
        s = ((R/'assets/app-profile.js').read_text()+(R/'assets/app-views.js').read_text())
        # preflight + bubble detached image + mini bubble + static banner/frame/badge
        self.assertIn("const im=new Image(); im.fetchPriority='high';", s)
        self.assertIn('class="pb2-mini-bubble" decoding="async" fetchpriority="high"', s)
        self.assertIn('`fetchpriority="high" src="${esc(bannerUrl)}"`', s)
        self.assertIn('class="pb2-frameImg" decoding="async" fetchpriority="high"', s)
        self.assertIn('decoding="async" class="pb2-badgeImg" fetchpriority="high"', s)
    def test_picker_thumbs_stay_lazy(self):
        s = ((R/'assets/app-profile.js').read_text()+(R/'assets/app-views.js').read_text())
        self.assertIn('loading="lazy" decoding="async"', s)
if __name__ == '__main__':
    unittest.main()
