import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parents[1];read=lambda p:(R/p).read_text(encoding='utf-8')
class V617(unittest.TestCase):
 def test_font_revalidate(self):self.assertIn(r'assets\/fonts\/[\w-]+\.woff2',read('sw.js'))
 def test_version(self):self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'content="v\d+"')
if __name__=='__main__':unittest.main()
