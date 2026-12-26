import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V377(unittest.TestCase):
 def test_currency_pill_initial_state(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  app=(R/'app.js').read_text(encoding='utf-8')
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('#currencySeg:not(.seg-ready) button.active{background:#f3f5f9!important}',css)
  self.assertIn("seg.classList.add('seg-ready')",app)
  self.assertIn('if(open)requestAnimationFrame(()=>syncCurrencyThumb(true))',views)
 def test_version(self):
  self.assertIn('?v=554',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v554'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
