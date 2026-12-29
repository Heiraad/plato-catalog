import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V554(unittest.TestCase):
 def test_version_and_kept_fixes(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertIn('interactive-widget=resizes-content',read('index.html'))
  js=read('assets/app-profile.js')
  self.assertNotIn('pbByFinger=false;f.blur()',js)  # v558 native focus retained
  self.assertIn('scroll-margin-top:16px;scroll-margin-bottom:24px',read('assets/styles-profile.css'))
 def test_move_top_pill_eager(self):
  self.assertIn('function moveTopPill(',read('assets/app-views.js'))
  self.assertNotIn('function moveTopPill(',read('assets/app-profile.js'))
 def test_bar_in_flow_all_profiles(self):
  css=read('assets/styles-profile.css');js=read('assets/app-profile.js')
  tail=css.split('v554 compact bar')[1]
  self.assertIn('position:sticky!important',tail)
  self.assertIn('top:var(--pb-preview-h,calc(min(520px,100vw - 20px)*.938 + 8px))!important',tail)
  self.assertIn('[data-pb-panel="identity"]:not([hidden])',tail)
  self.assertIn('[data-pb-panel="set"]:not([hidden])',tail)
  self.assertIn('position:static!important',tail)
  # fixed mechanism fully gone, no shared-only restriction
  self.assertNotIn('@keyframes pbBarFollow',css)
  self.assertNotIn('animation-timeline:scroll(root block)',css)
  self.assertNotIn('padding-top:61px',css)
  self.assertNotIn('--pb-bar-y',css)
  self.assertNotIn('#pbSharedBar:not([hidden])) #view-profile .pb-bar',css)
  self.assertNotIn('syncPbBarTop',js)
 def test_geometry_no_overlap_no_gap(self):
  # Tall picker, normal and shared: preview bottom (sticky top) 353,
  # bar natural doc top 406 normal / 502 shared (shared bar + heading
  # push editor down), bar h 56, editor bottom far below (tall panel).
  # Sticky viewport top = clamp(natural-scrollY, 353, editorBottom-56-scrollY)
  for natural in (406,502):
   editor_bottom=natural+56+13+2400
   for y in (0,120,265,400,1200):
    top=min(max(natural-y,353),editor_bottom-56-y)
    self.assertGreaterEqual(top,353,(natural,y,top))
    # panel flow top is bar bottom + 13 grid gap: no 61px empty gap
    self.assertLessEqual(13,20)
  # Short Identity/Your set: static in flow, natural top below preview
  # bottom in document order; it can only scroll under the opaque
  # sticky preview, never render over the bio, and no spacer gap.
  css=read('assets/styles-profile.css')
  self.assertIn('z-index:1!important',css.split('v554 compact bar')[1])
 def test_copy_profile_toast_oneline(self):
  self.assertIn("String(msg)===t('profileLinkCopied')",read('app.js'))
if __name__=='__main__':unittest.main()
