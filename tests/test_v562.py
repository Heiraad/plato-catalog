import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V562(unittest.TestCase):
 def test_clear_charcoal_red_active(self):
  css=(R/'assets/styles-profile.css').read_text(encoding='utf-8')
  tail=css.split('/* v562',1)[1]
  self.assertIn('rgba(18,18,22,.92)',tail)
  self.assertIn('color:#ff8f8f!important',tail)
  self.assertIn('#clearProfile:active{border-color:rgba(255,92,92,.85)!important',tail)
  self.assertNotIn('rgba(255,70,70,.07)',tail)
 def test_version(self):
  self.assertIn("VERSION='v562'",(R/'sw.js').read_text(encoding='utf-8'))
  self.assertIn('?v=562',(R/'index.html').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
