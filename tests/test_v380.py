import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V380(unittest.TestCase):
 def test_model_restored_by_v382(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('v382 owner-confirmed previous compact search model',css)
 def test_version(self):
  self.assertIn('?v=545',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v545'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
