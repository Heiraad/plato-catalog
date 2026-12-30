import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V567(unittest.TestCase):
 def test_audit_stage1(self):
  css=(R/'assets/styles-profile.css').read_text(encoding='utf-8')
  self.assertIn('#view-profile .pb2-bubble.has-art:focus-visible{outline:2px solid var(--gold2)!important;outline-offset:2px}',css)
  views=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn('if(window._curT){clearTimeout(window._curT);window._curT=0;catalogStale=true}',views)
  app=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn("if(state.view!=='catalog'){catalogStale=true;return}",app)
  self.assertIn("if(state.view!=='catalog'){catalogStale=true;cancelCurrencyGrid();return}",app)
  self.assertIn("$('#drawer').classList.contains('closing'))return",app)
  self.assertIn("$('#cartDrawer').classList.contains('closing'))return",app)
  self.assertIn('wasPoster&&!(saveData()||reduceMotion.matches)',app)
  prof=(R/'assets/app-profile.js').read_text(encoding='utf-8')
  self.assertIn("(saveData()||reduceMotion.matches)?'':bannerUrl",prof)
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('if(!saver&&bi.src!==pa.banner)bi.src=pa.banner',html)
 def test_version(self):
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
if __name__=='__main__':unittest.main()
