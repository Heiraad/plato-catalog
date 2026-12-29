import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V565(unittest.TestCase):
 def test_install_banner_smaller_balanced(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8');tail=css.split('/* v565',1)[1]
  self.assertIn('width:min(92vw,400px)',tail)
  self.assertIn('grid-template-columns:40px minmax(0,1fr) auto 44px',tail)
  self.assertIn('padding:18px 10px 10px 12px',tail)
  self.assertIn('[dir="rtl"] .install-prompt{padding:18px 12px 10px 10px}',tail)
  self.assertIn('.install-prompt-icon{width:40px;height:40px',tail)
  self.assertIn('.install-prompt-action{min-height:40px;padding:0 14px',tail)
  self.assertIn('bottom:calc(96px + env(safe-area-inset-bottom))',tail)
 def test_version(self):
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
if __name__=='__main__':unittest.main()
