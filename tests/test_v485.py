import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V486Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_discount_two_lines_fixed_height(self):
  app=read('app.js');css=read('assets/styles-views.css')
  self.assertIn('class="price-now',app);self.assertIn('class="discount-line"',app)
  self.assertIn('.card .price{flex-direction:column',css)
  self.assertIn('height:52px;min-height:52px',css)
  self.assertIn('.discount-line{',css)
 def test_monster_padding_centered(self):
  css=read('assets/styles-views.css')
  self.assertIn('.card.type-game-match-monsters .thumb img{padding:22px;object-fit:contain;object-position:center}',css)
  self.assertIn('.new-week.is-compact .card.type-game-match-monsters .thumb img{padding:8px}',css)
if __name__=='__main__':unittest.main()
