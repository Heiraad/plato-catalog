import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V317(unittest.TestCase):
 def test_cart_and_audio(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'));app=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn('cart-import-main',app);self.assertIn('grid-template-columns:52px minmax(0,1fr) auto',css)
  self.assertIn('.audio-play{width:44px;height:44px',css);self.assertIn('linear-gradient(90deg,#e8c979',css)
 def test_drawer(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'));views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'));html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('@keyframes drawerSlideIn{from{transform:translateX(100%);opacity:1}',css)
  self.assertIn("document.addEventListener('pointerdown'",views);self.assertIn('openDrawer(it,false,false,cardEl)',views)
  self.assertLess(html.index('id="dPlatopedia"'),html.index('id="dInfo"'))
  self.assertIn(".drawer-actions #dTry{grid-column:1/-1}",css)
if __name__=='__main__':unittest.main()
