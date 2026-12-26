import pathlib, unittest
R=pathlib.Path(__file__).resolve().parents[1]
class SeeAllReuseTests(unittest.TestCase):
 def test_live_cards_reused(self):
  app=(R/'app.js').read_text(encoding='utf-8'); views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('reusePool',app); self.assertIn("$('#newWeekRow'),$('#grid')",views)
  self.assertIn('im.complete&&im.naturalWidth',app)
if __name__=='__main__': unittest.main()
