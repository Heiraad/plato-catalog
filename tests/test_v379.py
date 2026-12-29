import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V379(unittest.TestCase):
 def test_experimental_lab_removed(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  app=(R/'app.js').read_text(encoding='utf-8')
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  for s in ['id="expLab"','id="expToggle"','id="expSaveSet"','id="expCompare"','id="dSimilarTools"','data-sim-mode=']:
   self.assertNotIn(s,html)
  for s in ["plato-exp-lab","plato-saved-sets","function renderExpLab","function bindExpLab","simReasonColor"]:
   self.assertNotIn(s,app+views)
  for s in ['.exp-compare-grid','.exp-switch','.sim-tools','.sim-reason']:
   self.assertNotIn(s,css)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
