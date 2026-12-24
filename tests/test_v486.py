import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V487Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=499',read('index.html'));self.assertIn("VERSION='v499'",read('sw.js'));self.assertIn("SITE_VERSION='v499'",read('app.js'))
 def test_new_week_monster_not_clipped(self):
  css=read('assets/styles-views.css')
  # Bowshi min-size guard existed only for #grid; rail cards need it too
  self.assertIn('.new-week .card.type-game-match-monsters .thumb img{min-width:0;min-height:0}',css)
  self.assertIn('.new-week:not(.is-compact) .card.type-game-match-monsters .thumb img{padding:18px}',css)
  self.assertIn('.new-week.is-compact .card.type-game-match-monsters .thumb img{padding:8px}',css)
  # card heights unchanged
  self.assertIn('.new-week.is-compact .card .thumb{aspect-ratio:auto;height:54px}',css)
if __name__=='__main__':unittest.main()
