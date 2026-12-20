import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def read(p): return (ROOT/p).read_text(encoding="utf-8")
class RemoveLiveExperimentTests(unittest.TestCase):
 def test_experiment_gone_cart_kept(self):
  html=read("index.html"); js=read("assets/app-views.js"); css=read("assets/styles-views.css")
  for bad in ["pb-live-a","pb-live-b","pb-live-c","pb-live-d","pbInlineText","pb-inline-editor","data-pb-live"]:
   self.assertNotIn(bad,html+js+css)
  self.assertIn("localStorage.removeItem('plato-pb-live-exp')",js)
  self.assertNotIn("getItem('plato-pb-live-exp')",js)
  self.assertNotIn("setItem('plato-pb-live-exp'",js)
  self.assertIn("cart-import-thumb",read("app.js"))
  self.assertIn(".cart-import-list{display:flex!important",css)
  self.assertIn("?v=315",html); self.assertIn("VERSION='v315'",read("sw.js"))
if __name__=="__main__": unittest.main()
