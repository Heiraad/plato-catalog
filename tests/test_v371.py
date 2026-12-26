import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V371(unittest.TestCase):
 def test_bubble_gap_reduced_25_percent(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('#view-profile .pb2-bubble{margin-top:3.32cqw!important}',css)
  self.assertIn('y+=Math.round(W*0.0399)+Math.round(W*0.0069)',js)
  self.assertIn('width:78.53%!important;height:18.52cqw!important',css)
  self.assertIn('#view-profile .pb2-bubble b,html[lang="fa"] #view-profile .pb2-bubble b,html[lang="ar"] #view-profile .pb2-bubble b{transform:none!important}',css)
  self.assertNotIn('W/2+W*0.0038',js);self.assertNotIn('bioPx*0.35+W*0.0083',js)
 def test_version(self):
  self.assertIn('?v=559',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v559'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
