import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V392(unittest.TestCase):
 def test_reverted_to_v387(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertNotIn('Light animations (experimental)',app)  # v398 finalized, toggle/label gone
  self.assertNotIn('Semantic badge colors (experimental)',app)
  self.assertNotIn('search-closing',views)
  self.assertNotIn('v389: no back-to-top',views)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
