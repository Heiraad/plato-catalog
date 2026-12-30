import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V622(unittest.TestCase):
 def test_swipe_start_dies_on_scroll_cancel(self):
  s=(R/'assets/app-views.js').read_text()
  # scroll takeover = pointercancel: stale start must be cleared,
  # excluded-target taps must not inherit it, pointer must match
  self.assertIn("el.addEventListener('pointercancel',reset",s)
  self.assertIn("e=>{reset();if(e.target.closest('input,textarea,select",s)
  self.assertIn('e.pointerId!==pid',s)
if __name__=='__main__':unittest.main()
