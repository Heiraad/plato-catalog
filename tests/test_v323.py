import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V323(unittest.TestCase):
 def test_total_grouped(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('.cart-total-row{justify-content:flex-start!important;gap:10px!important;padding-inline:2px!important}',css)
 def test_version(self):
  self.assertIn('?v=',(R/'index.html').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
