import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class SeeAllGhostTests(unittest.TestCase):
 def test_grid_never_moves(self):
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'));app=(R/'app.js').read_text(encoding='utf-8');css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('nw-leaving',views);self.assertIn("clipPath:'inset(0 0 100% 0)'",views)
  self.assertNotIn('nw-collapsing',views);self.assertNotIn('nw-collapsing',css)
  self.assertIn('stripWasHidden',app)
if __name__=='__main__':unittest.main()
