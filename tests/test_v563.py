import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V563(unittest.TestCase):
 def test_clear_focus_stroke(self):
  css=(R/'assets/styles-profile.css').read_text(encoding='utf-8')
  tail=css.split('/* v564',1)[1]
  self.assertNotIn('#clearProfile:focus,#clearProfile:focus-visible{border-color:rgba(255,92,92,.85)!important',css)
 def test_error_card_one_card_no_duplicate_toast(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  card=html.split('class="load-error-card"',1)[1].split('</div>',1)[0]
  self.assertIn('load-error-icon',card);self.assertIn('id="loadError"',card);self.assertIn('id="loadRetry"',card)
  views=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertNotIn("toast(t('loadFailed'))",views)
  self.assertIn("alert.className='error-card'",views)
  prof=(R/'assets/app-profile.js').read_text(encoding='utf-8')
  self.assertIn("box.className='error-card'",prof)
  css=(R/'styles.css').read_text(encoding='utf-8')
  self.assertIn('.load-error-card:has(#loadError:not([hidden]))',css)
 def test_version(self):
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
if __name__=='__main__':unittest.main()
