import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V534Tests(unittest.TestCase):
 def test_no_stars_by_default(self):
  self.assertIn("o.stars!==''?Math.max(0,Math.min(5,Math.round(+o.stars))):0",read('app.js'))
  v=read('assets/app-views.js')
  self.assertIn('if(profile.stars!==0)o.stars=profile.stars',v)
  self.assertIn('profile.stars!==0',v)
  self.assertEqual(v.count('stars:0,starskin'),2)
  self.assertNotIn('stars:5,starskin',v)
 def test_username_centre_boot_slots(self):
  self.assertIn('id="pbStars" data-count="0"',read('index.html'))
  css=read('assets/styles-views.css')
  self.assertIn('.pb2-stars[data-count="0"]{width:0!important;margin-inline-start:0!important}',css)
  self.assertIn('#pbBadgeArt.pb-reserve,#view-profile #pbMiniBubble.pb-reserve{display:block!important',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v534: profile Username optical centre',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
