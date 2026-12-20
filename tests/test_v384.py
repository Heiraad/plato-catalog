import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V384(unittest.TestCase):
 def test_redesigns(self):
  css=(R/'assets/styles-views.css').read_text();html=(R/'index.html').read_text()
  for x in ['Signature Gold','rgba(213,189,128,.18)','.avatar-editor-tools','#shareProfile{grid-column:1/-1','#clearProfile{grid-column:1/-1']:self.assertIn(x,css)
  self.assertIn('?v=385',html);self.assertIn("VERSION='v385'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
