import json,pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V413AppNameTests(unittest.TestCase):
 def test_platodex_name(self):
  m=json.loads((R/'manifest.webmanifest').read_text(encoding='utf-8'))
  self.assertEqual(m['name'],'PlatoDex');self.assertEqual(m['short_name'],'PlatoDex')
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('apple-mobile-web-app-title" content="PlatoDex"',html)
  self.assertIn('application-name" content="PlatoDex"',html)
  self.assertIn('?v=524',html);self.assertIn("VERSION='v524'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__': unittest.main()
