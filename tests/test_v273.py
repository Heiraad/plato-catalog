import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class SeeAllGhostTests(unittest.TestCase):
 def test_strip_rebuilds_and_thumbs_never_fade(self):
  app=(R/'app.js').read_text();views=(R/'assets/app-views.js').read_text();css=(R/'assets/styles-views.css').read_text()
  self.assertIn("sig===newWeekSig&&$('#newWeekRow').children.length",app)
  self.assertIn("newWeekSig=''; /* v273",views)
  self.assertIn('.card .thumb img{opacity:1!important',css)
  self.assertIn('?v=283',(R/'index.html').read_text())
if __name__=='__main__':unittest.main()
