import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V619(unittest.TestCase):
 def test_ar_font_subset(self):
  self.assertLess((R/'assets/fonts/notosansarabic-arabic.woff2').stat().st_size,80000)
  s=(R/'styles.css').read_text()
  self.assertIn("notosansarabic-arabic.woff2) format('woff2');unicode-range:U+0600-06FF, U+200C-200E, U+2010-2011",s)
if __name__=='__main__':unittest.main()
