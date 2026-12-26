import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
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
  self.assertIn("SITE_VERSION='v536'",read('app.js'))
  self.assertIn('?v=536',read('index.html'))
  self.assertIn("VERSION='v536'",read('sw.js'))
  self.assertIn('v534: profile Username optical centre',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
