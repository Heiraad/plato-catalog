import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
def read(p):return (R/p).read_text()
class V688(unittest.TestCase):
 def test_no_grid_track_transition(self):
  css=read('styles.css')
  self.assertNotIn('transition:grid-template-columns',css)
  self.assertIn('body.filters-animating #mainContent{will-change:transform',css)
 def test_flip_transform_animation(self):
  v=read('assets/app-views.js')
  self.assertIn("const flipEdge=document.documentElement.dir==='rtl'?'right':'left'",v)
  self.assertIn("const flipFrom=canFlip?mainEl.getBoundingClientRect()[flipEdge]:0",v)
  self.assertIn("const dx=flipFrom-mainEl.getBoundingClientRect()[flipEdge]",v)
  self.assertIn("mainEl.animate([{transform:'translateX('+dx+'px)'},{transform:'translateX(0px)'}],{duration:380,easing:'cubic-bezier(.22,1,.36,1)'})",v)
 def test_rapid_retoggle_and_reduced_motion(self):
  v=read('assets/app-views.js')
  # measure visual position before cancelling the in-flight animation
  self.assertLess(v.index('flipFrom=canFlip'),v.index('filterFlipAnim.cancel()'))
  self.assertIn("!reduceMotion.matches&&!!mainEl&&typeof mainEl.animate==='function'",v)
  self.assertIn("innerWidth>860&&state.view==='catalog'",v)
 def test_sidebar_timing_matches_flip(self):
  css=read('styles.css')
  self.assertIn('transform .38s cubic-bezier(.22,1,.36,1),visibility 0s linear .38s',css)
if __name__=='__main__':unittest.main()
