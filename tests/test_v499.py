import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V499Tests(unittest.TestCase):
 def test_short_source_sort_titles(self):
  app=read('app.js');html=read('index.html')
  self.assertIn('?v=557',html);self.assertIn("VERSION='v557'",read('sw.js'));self.assertIn("SITE_VERSION='v557'",app)
  self.assertEqual(app.count('"sortSourceDesc":"Source (raw) ↓"'),5)
  self.assertEqual(app.count('"sortSourceAsc":"Source (raw) ↑"'),5)
  self.assertIn('>Source (raw) ↓</option>',html);self.assertIn('>Source (raw) ↑</option>',html)
  self.assertEqual(app.count('"sourceSortNote"'),5)
if __name__=='__main__':unittest.main()
