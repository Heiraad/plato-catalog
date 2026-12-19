import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V283(unittest.TestCase):
 def test_liquid_filter_final_and_accordion_corners(self):
  index=(R/'index.html').read_text();css=(R/'assets/styles-views.css').read_text();js=(R/'assets/app-views.js').read_text()
  self.assertNotIn('filterGlassToggle',index+js+css)
  self.assertNotIn('data-filter-glass',index+css)
  self.assertNotIn('dataset.filterGlass',index+js)
  self.assertIn("localStorage.removeItem('plato-filter-glass-exp')",index)
  self.assertIn('blur(28px) saturate(175%)',css)
  self.assertIn('#typeList .type-sec{border-radius:16px!important}',css)
  self.assertIn('?v=285',index)
  self.assertIn("VERSION='v285'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
