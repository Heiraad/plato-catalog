import re
import json,pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V414RebrandTests(unittest.TestCase):
 def test_platodex_everywhere(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('<h1>Plato<span class="brand-dex">Dex</span></h1>',html);self.assertIn('<title>PlatoDex —',html)
  self.assertNotIn('Plato Catalog',html);self.assertRegex(html,r'\?h=[0-9a-f]{16}')
  m=json.loads((R/'manifest.webmanifest').read_text(encoding='utf-8'))
  self.assertEqual((m['name'],m['short_name']),('PlatoDex','PlatoDex'))
  self.assertNotIn('Plato Catalog',json.dumps(m))
  for f in ['404.html','README.md','build_seo.py','sw.js']:
   self.assertNotIn('Plato Catalog',(R/f).read_text(encoding='utf-8'),f)
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__': unittest.main()
