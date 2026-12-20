import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V394(unittest.TestCase):
 def test_finalized_defaults_on(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  views=(R/'assets/app-views.js').read_text(encoding='utf-8')
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn("lightAnim:'Light animations'",app)
  self.assertIn("semanticBadges:'Semantic badge colors'",app)
  self.assertNotIn('(experimental)',app+html)
  self.assertIn("lightAnim=localStorage.getItem('plato-light-anim')!=='off'",app)
  self.assertIn("sem.checked=localStorage.getItem('plato-semantic-badges')!=='off'",views)
  self.assertIn('id="semanticBadges" checked',html)
  self.assertIn('id="lightAnim" checked',html)
 def test_version(self):
  self.assertIn('?v=396',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v396'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
