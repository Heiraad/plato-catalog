import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V486Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=559',read('index.html'));self.assertIn("VERSION='v559'",read('sw.js'));self.assertIn("SITE_VERSION='v559'",read('app.js'))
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
