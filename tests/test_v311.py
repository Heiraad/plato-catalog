import pathlib,unittest
ROOT=pathlib.Path(__file__).resolve().parent.parent
class V311(unittest.TestCase):
 def read(self,p):return (ROOT/p).read_text(encoding='utf-8')
 def test_toggle_previous_ab_saved(self):
  h=self.read('index.html');js=self.read('assets/app-views.js')
  for mode in ('prev','a','b'):self.assertIn(f'data-pb-live="{mode}"',h)
  self.assertIn("localStorage.getItem('plato-pb-live-exp')",js)
  self.assertIn("localStorage.setItem('plato-pb-live-exp',pbLiveMode)",js)
  self.assertIn("let pbLiveMode='prev'",js)
 def test_sticky_live_card_geometry_rules(self):
  css=self.read('assets/styles-views.css');tail=css[css.rindex('v311 owner experiment'):]
  self.assertIn('position:sticky!important',tail)
  self.assertIn('width:min(176px',tail)
  self.assertIn('width:min(248px',tail)
  self.assertIn('@media(max-width:860px)',tail)
 def test_align_below_preview_and_above_keyboard(self):
  js=self.read('assets/app-views.js')
  self.assertIn('pbLiveIdentity(el)',js)
  self.assertIn("preview.getBoundingClientRect().bottom-vOff",js)
  self.assertIn('visBot-liveDelta>vh-padBot',js)
 def test_keyboard_caret_kept_when_switching(self):
  js=self.read('assets/app-views.js')
  self.assertIn("if(pbKeyboard)e.preventDefault()",js)
if __name__=='__main__':unittest.main()
