import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V394(unittest.TestCase):
 def test_finalized_always_on_no_toggles(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertNotIn('(experimental)',app+html)
  self.assertNotIn('id="semanticBadges"',html);self.assertNotIn('id="lightAnim"',html)
  self.assertIn('class="semantic-badges"',html)
  self.assertIn("document.body.classList.add('semantic-badges')",views)
  self.assertIn('const cap=innerWidth<=700?6:12',app)
 def test_version(self):
  self.assertIn('?v=551',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v551'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
