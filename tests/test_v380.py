import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V380(unittest.TestCase):
 def test_superseded_by_v381(self):
  # v380 square-close design was rejected; v381 restored the exact
  # pre-v378 compact search design.
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertNotIn('v380 compact search revert',css)
 def test_version(self):
  self.assertIn('?v=381',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v381'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
