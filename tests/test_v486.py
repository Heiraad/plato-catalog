import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V487Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_new_week_monster_not_clipped(self):
  css=read('assets/styles-views.css')
  # Bowshi min-size guard existed only for #grid; rail cards need it too
  self.assertIn('.new-week .card.type-game-match-monsters .thumb img{min-width:0;min-height:0}',css)
  self.assertIn('.new-week:not(.is-compact) .card.type-game-match-monsters .thumb img{padding:18px}',css)
  self.assertIn('.new-week.is-compact .card.type-game-match-monsters .thumb img{padding:8px}',css)
  # card heights unchanged
  self.assertIn('.new-week.is-compact .card .thumb{aspect-ratio:auto;height:54px}',css)
if __name__=='__main__':unittest.main()
