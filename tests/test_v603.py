import re
import pathlib, unittest
R = pathlib.Path(__file__).resolve().parents[1]
class V603(unittest.TestCase):
    def test_no_trailing_whitespace_in_css(self):
        for fn in ('styles.css', 'assets/styles-views.css', 'assets/styles-profile.css'):
            bad = [i + 1 for i, line in enumerate((R / fn).read_text(encoding='utf-8').split('\n')) if line != line.rstrip()]
            self.assertEqual(bad, [], fn)
    def test_version(self):
        read = lambda p: (R / p).read_text(encoding='utf-8')
        self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
        self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
        self.assertIn('platodex-version',read('app.js'))
        self.assertRegex(read('assets/app-views.js'),r'assets/app\-profile\.js\?h=[0-9a-f]{16}')
        self.assertRegex(read('assets/app-views.js'),r'assets/styles\-profile\.css\?h=[0-9a-f]{16}')
if __name__ == '__main__':
    unittest.main()
