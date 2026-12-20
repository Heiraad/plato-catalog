import pathlib,unittest
ROOT=pathlib.Path(__file__).resolve().parent.parent
class V312(unittest.TestCase):
 def read(self,p):return (ROOT/p).read_text(encoding='utf-8')
 def test_modes_cd_toggle(self):
  h=self.read('index.html')
  for m in ('prev','a','b','c','d'):self.assertIn(f'data-pb-live="{m}"',h)
 def test_c_live_stage_and_search_collapse(self):
  css=self.read('assets/styles-views.css');tail=css[css.rindex('v312 Gemini'):]
  self.assertIn('width:min(70%',tail);self.assertIn('width:min(104px',tail)
  self.assertIn('.pb-bar{display:none!important}',tail)
 def test_d_tap_edit_smart_crop(self):
  h=self.read('index.html');js=self.read('assets/app-views.js');css=self.read('assets/styles-views.css')
  self.assertIn('id="pbInlineEditor"',h);self.assertIn('data-pb-inline="name"',h);self.assertIn('data-pb-inline="bio"',h)
  self.assertIn("openPbInline(target)",js);self.assertIn('pbInlineSnap=pbSnapshot()',js)
  self.assertIn('translateY(calc(min(190px',css)
 def test_c_search_item_restores_scroll(self):
  js=self.read('assets/app-views.js')
  self.assertIn("pbLiveMode==='c'&&pbKeyboard",js)
  self.assertIn('pbUserScrolledInKb=false',js)
if __name__=='__main__':unittest.main()
