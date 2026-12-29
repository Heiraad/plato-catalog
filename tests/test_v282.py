import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V282(unittest.TestCase):
 def test_compact_badge_plate_below_thumb_and_liquid_filter(self):
  index=(R/'index.html').read_text(encoding='utf-8');css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'));js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('.new-week.is-compact .card.type-badge .thumb img{clip-path:inset(0 0 calc(100% - 62px) 0)}',css)
  self.assertNotIn('data-filter-glass',css)
  self.assertIn('blur(var(--glass-blur-hero,28px)) saturate(175%)',css)
  self.assertNotIn('filterGlassToggle',js)
  self.assertNotIn('dataset.filterGlass',index)
if __name__=='__main__':unittest.main()
