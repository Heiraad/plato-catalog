import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
def read(p):return (R/p).read_text()
class V686(unittest.TestCase):
 def test_compact_chat_min_size_guard_like_monster(self):
  css=read('assets/styles-views.css')
  self.assertIn('.new-week.is-compact .card.type-chat .thumb img{object-fit:cover;object-position:center bottom;min-width:0;min-height:0}',css)
  self.assertIn('.new-week .card.type-game-match-monsters .thumb img{min-width:0;min-height:0}',css)
 def test_pause_button_gone_everywhere(self):
  for f in ('index.html','app.js','assets/styles-views.css','build_seo.py'):
   self.assertNotIn('anim-pause-btn',read(f),f)
  self.assertNotIn('animPaused',read('app.js'))
  for p in (R/'categories').glob('*.html'):
   self.assertNotIn('plato-anim-paused',p.read_text(),p.name)
 def test_hide_filters_smooth(self):
  css=read('styles.css');views=read('assets/app-views.js')
  self.assertNotIn('transition:grid-template-columns',css) # v688 FLIP replaced it
  self.assertIn('body.filters-animating #sidebar{will-change:transform,opacity',css)
  self.assertIn('syncDesktopFilterToggle(true)',views)
 def test_drawer_image_fixed_box_no_zoom_swap(self):
  self.assertIn('.drawer-img img{width:100%;height:100%;min-width:0;min-height:0;object-fit:contain;padding:14px;box-sizing:border-box}',read('styles.css'))
if __name__=='__main__':unittest.main()
