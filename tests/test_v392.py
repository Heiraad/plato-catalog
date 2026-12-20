import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V392(unittest.TestCase):
 def test_reverted_to_v387(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  views=(R/'assets/app-views.js').read_text(encoding='utf-8')
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn('Light animations (experimental)',app)
  self.assertIn('Semantic badge colors (experimental)',app)
  self.assertNotIn('pb-bar-hide',views)
  self.assertNotIn('pb-bar-hide',css)
  self.assertNotIn('search-closing',views)
  self.assertNotIn('v389: no back-to-top',views)
 def test_version(self):
  self.assertIn('?v=392',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v392'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
