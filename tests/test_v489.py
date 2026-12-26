import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V489Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=538',read('index.html'));self.assertIn("VERSION='v538'",read('sw.js'))
 def test_monster_only_scope(self):
  css=read('assets/styles-views.css')
  self.assertIn('.new-week .card.type-game-match-monsters .thumb img{min-width:0;min-height:0}',css)
  self.assertNotIn('.new-week .card .thumb img{min-width:0;min-height:0}',css)
if __name__=='__main__':unittest.main()
