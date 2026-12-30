import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class Surfaces668(unittest.TestCase):
 def test_noscript_404_five_langs(self):
  for f in ('index.html','404.html'):
   s=(R/f).read_text()
   for lang in ('fa','ar','es','fr'):self.assertIn(f'lang="{lang}"',s,f+lang)
 def test_offline_accept_language(self):
  s=(R/'sw.js').read_text()
  self.assertIn("req.headers.get('accept-language')",s)
  self.assertIn('offlinePage(e.request)',s)
  for lang in ('fa','ar','es','fr'):self.assertIn(lang+':[',s)
if __name__=='__main__':unittest.main()
