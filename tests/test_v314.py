import pathlib,unittest
ROOT=pathlib.Path(__file__).resolve().parent.parent
class V314(unittest.TestCase):
 def test_shared_cart_list_scrolls_rows_never_shrink(self):
  css=((ROOT/'assets/styles-profile.css').read_text(encoding='utf-8')+(ROOT/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v314 shared cart'):]
  self.assertIn('flex-direction:column',tail)
  self.assertIn('max-height:min(46dvh,360px)',tail)
  self.assertIn('overflow-y:auto',tail)
  self.assertIn('.cart-import-row{flex:none',tail)
  self.assertIn('-webkit-line-clamp:2',tail)
  self.assertIn('.cart-import-row .price{flex:none;margin:0!important',tail)
if __name__=='__main__':unittest.main()
