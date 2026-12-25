import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V492Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=524',read('index.html'));self.assertIn("VERSION='v524'",read('sw.js'))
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
