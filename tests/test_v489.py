import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V489Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=489',read('index.html'));self.assertIn("VERSION='v489'",read('sw.js'))
 def test_monster_only_scope(self):
  css=read('assets/styles-views.css')
  self.assertIn('.new-week .card.type-game-match-monsters .thumb img{min-width:0;min-height:0}',css)
  self.assertNotIn('.new-week .card .thumb img{min-width:0;min-height:0}',css)
if __name__=='__main__':unittest.main()
