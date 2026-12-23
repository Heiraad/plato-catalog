import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V490Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=490',read('index.html'));self.assertIn("VERSION='v490'",read('sw.js'))
 def test_star_frame_plate_hidden_centered_cards_only(self):
  css=read('assets/styles-views.css')
  self.assertIn('.card.type-star-skins .thumb img,.card.type-frame .thumb img{clip-path:inset(0 0 35.5% 0);transform:translateY(13.5%)!important}',css)
  self.assertIn('.similar .card.type-star-skins .thumb img,.similar .card.type-frame .thumb img{transform:translateY(10%)!important}',css)
  # drawer/profile untouched: no plate clip on drawer or picker thumbs
  self.assertNotIn('.drawer-img img{clip-path',css)
  self.assertNotIn('.pb2-thumb img{clip-path',css)
 def test_discount_shifted_left_slightly(self):
  css=read('assets/styles-views.css')
  self.assertIn('.card .discount-line{margin-inline-start:24px}',css)
  self.assertIn('.new-week.is-compact .discount-line{margin-inline-start:18px}',css)
if __name__=='__main__':unittest.main()
