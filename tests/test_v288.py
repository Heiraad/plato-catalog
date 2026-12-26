import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V288(unittest.TestCase):
 def test_profile_keyboard_no_avatar_overlap(self):
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'));css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'));index=(R/'index.html').read_text(encoding='utf-8')
  # expanded editing unsticks preview with tabs/tools: nothing can
  # paint over the avatar while the keyboard scrolls the page
  self.assertIn("body.pb-keyboard:not(.pb-compact) #view-profile .pb2-preview-wrap{position:static!important;top:auto!important}",css)
  self.assertNotIn("body.pb-keyboard #view-profile .pb2-preview-wrap{position:sticky",css)
  # compact keeps its sticky stack in place, below the preview
  self.assertIn("body.pb-keyboard.pb-compact #view-profile .pb-bar{position:sticky!important;top:var(--pb-preview-h,345px)!important}",css)
  # solid surface must outrank the Liquid Glass rule, no ghost text
  self.assertIn("html[data-liquid-glass] body.pb-keyboard #view-profile .pb2-editor .pb2-tabs",css)
  self.assertIn("background:#0e0f16!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important",css)
  self.assertIn("body.pb-keyboard:not(.pb-compact) #pbUsername",css)
  self.assertIn("scroll-margin-top:18px",css)
  # v296 superseded the compact sticky stack: nothing sticks while
  # the keyboard is open, field framing is plain viewport math
  self.assertIn("function alignPbField",views)
if __name__=='__main__':unittest.main()
