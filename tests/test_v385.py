import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V385(unittest.TestCase):
 def test_obsidian(self):
  css=(R/'assets/styles-views.css').read_text();html=(R/'index.html').read_text();js=(R/'app.js').read_text()
  for x in ['v385 Obsidian Gold','#view-catalog .card','aside .display-prefs','.drawer-panel','#view-events .ev-card']:self.assertIn(x,css)
  self.assertIn('class="display-prefs"',html);self.assertLess(html.index('data-i18n="type"'),html.index('class="display-prefs"'))
  self.assertEqual(js.count("display:'"),5)
  self.assertIn('?v=385',html);self.assertIn("VERSION='v385'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
