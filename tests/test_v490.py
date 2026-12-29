import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V490Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
 def test_star_frame_plate_hidden_centered_cards_only(self):
  css=read('assets/styles-views.css')
  self.assertNotIn('.card.type-star-skins .thumb img,.card.type-frame .thumb img{clip-path',css)  # reverted v492
  self.assertNotIn('translateY(10%)!important',css)  # reverted v492
  # drawer/profile untouched: no plate clip on drawer or picker thumbs
  self.assertNotIn('.drawer-img img{clip-path',css)
  self.assertNotIn('.pb2-thumb img{clip-path',css)
 def test_discount_shifted_left_slightly(self):
  css=read('assets/styles-views.css')
  self.assertIn('.card .discount-line{margin-inline-start:28px}',css)  # back to v489 in v492
  self.assertIn('.new-week.is-compact .discount-line{margin-inline-start:21px}',css)  # back to v489 in v492
if __name__=='__main__':unittest.main()
