import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V499Tests(unittest.TestCase):
 def test_short_source_sort_titles(self):
  app=read('app.js');html=read('index.html')
  self.assertIn('?v=505',html);self.assertIn("VERSION='v505'",read('sw.js'));self.assertIn("SITE_VERSION='v505'",app)
  self.assertEqual(app.count('"sortSourceDesc":"Source (raw) ↓"'),5)
  self.assertEqual(app.count('"sortSourceAsc":"Source (raw) ↑"'),5)
  self.assertIn('>Source (raw) ↓</option>',html);self.assertIn('>Source (raw) ↑</option>',html)
  self.assertEqual(app.count('"sourceSortNote"'),5)
if __name__=='__main__':unittest.main()
