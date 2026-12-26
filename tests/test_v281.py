import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V281(unittest.TestCase):
 def test_compact_plate_hidden_not_fitted_and_glass_sheet(self):
  index=(R/'index.html').read_text(encoding='utf-8');css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'));app=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn('b.dataset.type=it[2]',app)
  self.assertIn('.card.type-badge .thumb img',css)
  self.assertNotIn('.new-week.is-compact .card .thumb img{min-height:0',css)
  self.assertNotIn('id="filterGlassToggle"',index)
  self.assertIn("localStorage.removeItem('plato-filter-glass-exp')",index)
  self.assertIn('#sidebar{',css)
if __name__=='__main__':unittest.main()
