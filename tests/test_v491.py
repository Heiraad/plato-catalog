import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V492Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
 def test_v490_reverted_to_v489_visuals(self):
  css=read('assets/styles-views.css')
  # star/frame white plate + centering clip removed; badge plates untouched
  self.assertNotIn('.card.type-star-skins .thumb img,.card.type-frame .thumb img{clip-path',css)
  self.assertNotIn('translateY(13.5%)',css)
  # discount indent back to v489
  self.assertIn('.card .discount-line{margin-inline-start:28px}',css)
  self.assertIn('.new-week.is-compact .discount-line{margin-inline-start:21px}',css)
 def test_discount_rtl_ltr(self):
  css=read('assets/styles-views.css')
  # logical indent mirrors in RTL; no physical margin on discount line
  self.assertNotIn('.discount-line{margin-left',css)
  self.assertNotIn('.discount-line{margin-right',css)
  self.assertIn('.discount-line,.old-price,.discount-pct{unicode-bidi:isolate}',css)
  self.assertIn('.discount-pct{direction:ltr}',css)
if __name__=='__main__':unittest.main()
