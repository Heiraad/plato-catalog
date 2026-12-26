import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V369(unittest.TestCase):
 def test_bubble_art_transparent_no_halo(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('#view-profile .pb2-bubble.has-art{background:transparent!important;background-color:transparent!important;border:0!important;outline:0!important;box-shadow:none!important;filter:none!important}',css)
  self.assertIn('#view-profile .pb2-bubble.has-art canvas{background:transparent!important',css)
  # no-art default bubble still has its dark fill
  self.assertIn('#view-profile .pb2-bubble{height:15.4cqw;min-height:15.4cqw;max-height:15.4cqw;background:#232329}',css)
 def test_version(self):
  self.assertIn('?v=559',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v559'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
