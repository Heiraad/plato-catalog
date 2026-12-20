import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V378(unittest.TestCase):
 def test_experimental_lab(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  app=(R/'app.js').read_text(encoding='utf-8')
  views=(R/'assets/app-views.js').read_text(encoding='utf-8')
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  for s in ['id="expLab"','id="expToggle"','id="expSaveSet"','id="expCompare"','id="dSimilarTools"','data-sim-mode="color"','data-sim-mode="type"','data-sim-mode="name"']:
   self.assertIn(s,html)
  for s in ["localStorage.getItem('plato-exp-lab')","function hueDist","function renderSimilar","simReasonColor","mode==='color'","mode==='name'"]:
   self.assertIn(s,app)
  for s in ["plato-saved-sets","function expSavedSets","function expMiniCard","function renderExpLab","function bindExpLab","expCompareA","sets.length>=12"]:
   self.assertIn(s,views)
  for s in ['.exp-compare-grid','.exp-switch','.sim-tools','.sim-reason']:
   self.assertIn(s,css)
  for lang in ['expLab','expSaveSet','expCompare']:
   self.assertGreaterEqual(app.count(lang+':'),5)
 def test_version(self):
  self.assertIn('?v=378',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v378'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
