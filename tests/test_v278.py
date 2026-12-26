import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V278(unittest.TestCase):
 def test_filter_design_reverted_scroll_kept(self):
  index=(R/'index.html').read_text(encoding='utf-8');css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertNotIn('--dm-target',index+css)
  self.assertNotIn('html.dm-touch #sidebar .check{min-height:',css)
  self.assertNotIn('html.dm-touch #sidebar .hue{width:',css)
  self.assertIn('fit=screen.width?screen.width/innerWidth:1',index)
  self.assertIn('#sidebar .side-scroll{touch-action:pan-x pan-y pinch-zoom;overscroll-behavior:auto}',css)
  self.assertIn('#sidebar,#sidebar *{touch-action:pan-x pan-y pinch-zoom}',css)
if __name__=='__main__':unittest.main()
