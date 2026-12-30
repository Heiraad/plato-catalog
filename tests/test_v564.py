import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V564(unittest.TestCase):
 def test_clear_and_download_back_to_v562(self):
  css=(R/'assets/styles-profile.css').read_text(encoding='utf-8');tail=css.split('/* v564',1)[1]
  self.assertIn('#downloadProfile,#downloadProfile>span,#downloadProfile .pb2-action-icon,#pbAddSetCart,#pbAddSetCart>span,#pbAddSetCart .pb2-action-icon{color:#f2f0e6!important}',tail) # v682
  self.assertIn('#clearProfile:focus,#clearProfile:focus-visible{border-color:rgba(255,255,255,.11)!important',tail)
  self.assertIn('#clearProfile:active{border-color:rgba(255,92,92,.85)!important',css)
 def test_your_set_hide_on_scroll(self):
  js=(R/'assets/app-profile.js').read_text(encoding='utf-8')
  self.assertIn("!['banner','frame','bubble','badge','set'].includes(pbActiveTab)",js)
  self.assertIn("if(pbActiveTab==='identity')revealPbBarInstant()",js)
  css=(R/'assets/styles-profile.css').read_text(encoding='utf-8');tail=css.split('/* v564',1)[1]
  self.assertIn('body.pb-compact:has([data-pb-panel="set"]:not([hidden])) #view-profile .pb-bar',tail)
  self.assertIn('position:sticky!important',tail)
 def test_error_card_kept_and_version(self):
  self.assertIn('class="load-error-card"',(R/'index.html').read_text(encoding='utf-8'))
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
if __name__=='__main__':unittest.main()
