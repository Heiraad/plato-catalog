import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V523Tests(unittest.TestCase):
 def test_sort_optical_balance(self):
  js=read('app.js');self.assertIn('tw+48',js);self.assertIn('v523 optical balance',js)
  css=read('assets/styles-views.css');tail=css[css.index('/* v523 sort'):]
  self.assertIn('padding-inline:14px 34px!important',tail)
  self.assertIn('background-position:right 14px center!important',tail)
  self.assertIn('background-position:left 14px center!important',tail)
  self.assertIn('width:var(--sort-w,88px)!important',tail)
 def test_audio_chevron_svg_centred(self):
  js=read('app.js');self.assertIn('audio-hybrid-chev',js)
  self.assertNotIn('⌄',js)
  css=read('assets/styles-views.css');tail=css[css.index('/* v523 sort'):]
  self.assertIn('.audio-hybrid-chev{display:grid;place-items:center;width:12px;height:12px',tail)
 def test_version(self):
  self.assertIn("SITE_VERSION='v536'",read('app.js'))
  self.assertIn('?v=536',read('index.html'))
  self.assertIn("VERSION='v536'",read('sw.js'))
if __name__=='__main__':unittest.main()
