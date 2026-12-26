import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V417HeaderWordmarkTests(unittest.TestCase):
 def test_exact_case_gold_dex(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('<h1>Plato<span class="brand-dex">Dex</span></h1>',html)
  self.assertNotIn('PLATO<span',html)
  self.assertIn('?v=552',html)
  self.assertIn("VERSION='v552'",(R/'sw.js').read_text(encoding='utf-8'))
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('.brand-dex{background:linear-gradient(90deg,var(--gold2),var(--gold))',css)
  self.assertIn('.brand h1{letter-spacing:.01em!important}',css)
if __name__=='__main__': unittest.main()
