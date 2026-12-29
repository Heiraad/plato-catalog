import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V409(unittest.TestCase):
 def test_poster_visible_not_blank_grey(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn("img.classList.remove('anim-paused')} /* v409: poster is a real visible frame",app)
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v409 expensive animated banners'):]
  self.assertIn('img.anim-paused[data-poster="1"]{visibility:visible!important}',tail)
  self.assertIn('#pbBanner img.anim{opacity:1!important;transition:none!important}',tail)
  self.assertIn('overflow-anchor:none',tail)
 def test_preview_poster_first_prio(self):
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('data-prio="1" data-poster="1" fetchpriority="high"',views)
  self.assertIn("if(html.includes('data-prio=\"1\"')){apply();return}",views)
  self.assertNotIn("bootImg.removeAttribute('src')",views)
  app=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn('v409 poster-first',app)
  self.assertIn('img.dataset.animReady===target',app)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
