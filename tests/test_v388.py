import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V388(unittest.TestCase):
 def test_finalized_defaults(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  views=(R/'assets/app-views.js').read_text(encoding='utf-8')
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertNotIn('Light animations (experimental)',app+html)
  self.assertNotIn('Semantic badge colors (experimental)',app+html)
  self.assertNotIn('(آزمایشی)',app)
  self.assertIn("localStorage.getItem('plato-light-anim')!=='off'",app)
  self.assertIn("localStorage.getItem('plato-semantic-badges')!=='off'",views)
  self.assertIn('id="semanticBadges" checked',html)
  self.assertIn('id="lightAnim" checked',html)
 def test_version(self):
  self.assertIn('?v=391',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v391'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
