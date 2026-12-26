import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V359(unittest.TestCase):
 def test_undo_states(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('#pbUndo:not(:disabled),#pbRedo:not(:disabled){color:#fff!important;border-color:rgba(216,198,144,.72)!important',css)
  self.assertIn('#pbUndo:disabled,#pbRedo:disabled{color:#777984!important',css)
 def test_version(self):
  self.assertIn('?v=553',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v553'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
