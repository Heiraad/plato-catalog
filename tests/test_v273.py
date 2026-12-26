import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class SeeAllGhostTests(unittest.TestCase):
 def test_strip_rebuilds_and_thumbs_never_fade(self):
  app=(R/'app.js').read_text(encoding='utf-8');views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'));css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn("sig===newWeekSig&&$('#newWeekRow').children.length",app)
  self.assertIn("newWeekSig='';",views)
  self.assertIn('.card .thumb img{opacity:1!important',css)
if __name__=='__main__':unittest.main()
