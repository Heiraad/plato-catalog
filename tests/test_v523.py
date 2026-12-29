import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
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
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
