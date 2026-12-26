import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V372(unittest.TestCase):
 def test_plato_profile_proportions(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('#view-profile .pb2-banner{height:36cqw!important}',css)
  self.assertIn('#view-profile .pb2-bubble{width:88%!important;margin-top:2.49cqw!important}',css)
  self.assertIn('const bh=Math.round(W*0.36)',js)
  self.assertIn('fy=Math.round(W*0.36-W*0.1876+W*0.0512)',js)
  self.assertIn('const bw=Math.round(W*0.88)',js)
  self.assertIn('y+=Math.round(W*0.0399)+Math.round(W*0.0069)',js)
 def test_version(self):
  self.assertIn('?v=538',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v538'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
