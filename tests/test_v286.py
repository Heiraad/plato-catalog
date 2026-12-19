import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V286(unittest.TestCase):
 def test_profile_keyboard_no_ghost_jump_overlap(self):
  views=(R/'assets/app-views.js').read_text();css=(R/'assets/styles-views.css').read_text();index=(R/'index.html').read_text()
  self.assertIn("if(pbKeyboard)return",views)
  self.assertIn("#pbUsername,#pbBio,#pbColorSearch,.pb2-search",views)
  self.assertIn("body.pb-keyboard #view-profile .pb-bar",css)
  self.assertIn("position:static!important;top:auto!important",css)
  self.assertIn("backdrop-filter:none!important;animation:none!important",css)
  self.assertIn("scroll-margin-top:calc(var(--pb-preview-h,352px) + 18px)",css)
  self.assertIn("?v=287",index)
  self.assertIn("VERSION='v287'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
