import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V280(unittest.TestCase):
 def test_compact_new_thumb_img_fits_height(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertNotIn('.new-week.is-compact .card .thumb img{min-height:0;min-width:0',css)
  self.assertIn('.new-week.is-compact .card.type-star-skins .thumb img{align-self:start}',css)
if __name__=='__main__':unittest.main()
