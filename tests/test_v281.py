import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V281(unittest.TestCase):
 def test_compact_plate_hidden_not_fitted_and_glass_sheet(self):
  index=(R/'index.html').read_text();css=(R/'assets/styles-views.css').read_text();js=(R/'assets/app-views.js').read_text();app=(R/'app.js').read_text()
  self.assertIn('b.dataset.type=it[2]',app)
  self.assertIn('.card[data-type="0"] .thumb img',css)
  self.assertNotIn('.new-week.is-compact .card .thumb img{min-height:0',css)
  self.assertIn('id="filterGlassToggle"',index)
  self.assertIn('plato-filter-glass-exp',index);self.assertIn('plato-filter-glass-exp',js)
  self.assertIn('html:is([data-filter-glass="glass"],[data-filter-glass="liquid"]) #sidebar{background:rgba(16,16,20,.52)!important',css)
  self.assertIn('?v=282',index)
  self.assertIn("VERSION='v282'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
