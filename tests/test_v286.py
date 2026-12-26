import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V286(unittest.TestCase):
 def test_profile_keyboard_no_ghost_jump_overlap(self):
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'));css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'));index=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn("if(pbKeyboard)return",views)
  self.assertIn("#pbUsername,#pbBio,#pbColorSearch,.pb2-search",views)
  self.assertIn("body.pb-keyboard #view-profile .pb-bar",css)
  self.assertIn("position:static!important;top:auto!important",css)
  self.assertIn("backdrop-filter:none!important;animation:none!important",css)
  self.assertIn("scroll-margin-top:18px",css)
if __name__=='__main__':unittest.main()
