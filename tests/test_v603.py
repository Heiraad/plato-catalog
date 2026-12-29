import pathlib, unittest
R = pathlib.Path(__file__).resolve().parents[1]
class V603(unittest.TestCase):
    def test_no_trailing_whitespace_in_css(self):
        for fn in ('styles.css', 'assets/styles-views.css', 'assets/styles-profile.css'):
            bad = [i + 1 for i, line in enumerate((R / fn).read_text(encoding='utf-8').split('\n')) if line != line.rstrip()]
            self.assertEqual(bad, [], fn)
    def test_version(self):
        read = lambda p: (R / p).read_text(encoding='utf-8')
        self.assertIn("VERSION='v604'", read('sw.js'))
        self.assertIn('?v=604', read('index.html'))
        self.assertIn("SITE_VERSION='v604'", read('app.js'))
        self.assertIn('assets/app-profile.js?v=604', read('assets/app-views.js'))
        self.assertIn('assets/styles-profile.css?v=604', read('assets/app-views.js'))
if __name__ == '__main__':
    unittest.main()
