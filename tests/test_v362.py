import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V365(unittest.TestCase):
 def test_optical_centre(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'));js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  for s in ['width:max-content;max-width:100%;margin-top:1.31cqw!important;margin-inline:auto!important','#pbBadgeArt:empty,#view-profile #pbMiniBubble:empty{display:none!important;width:0!important','margin-top:4.42cqw!important','letter-spacing:0!important']:self.assertIn(s,css)
  for s in ["classList.remove('pb-reserve')",'W*0.0069','(badgeW?12:16)*k+miniW','sx-=3*k']:self.assertIn(s,js)
 def test_version(self):
  self.assertIn('?v=554',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v554'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
