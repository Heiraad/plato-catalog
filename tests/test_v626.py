import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V626(unittest.TestCase):
 def test_clear_animation_removed_mobile_kill_plain(self):
  # v627 supersedes v626: no Clear animation, so no exemption from
  # the mobile anti-ghost kill; selectors are plain again.
  css=(R/'assets/styles-profile.css').read_text()
  self.assertIn('body #view-profile .pb2-panel *{',css)
  self.assertIn('#pbSummary .pb2-summary-row{',css)
  self.assertNotIn('pb-clearing',css)
  self.assertNotIn('pbSetClearOut',css)
  views=(R/'assets/app-views.js').read_text()
  self.assertNotIn('outRows',views)
if __name__=='__main__':unittest.main()
