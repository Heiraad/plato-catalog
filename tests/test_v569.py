import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V569(unittest.TestCase):
 def test_audit_stage3(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  # F-02 verified + corrupted debug log rebuilt from typed/clipped fields
  self.assertIn('function debugClean(saved)',app)
  self.assertIn("debugLog=debugClean(JSON.parse(sessionStorage.getItem(DEBUG_KEY)||'null'))",app)
  self.assertIn("kind:debugClip(e.kind||'error',40)",app)
  self.assertIn('message:debugClip(e.message,300)',app)
  self.assertIn('detail:debugClip(e.detail,700)',app)
  self.assertIn('name:debugClip(a.name,80)',app)
  # malformed cart escape reported, hash cleared
  self.assertIn("catch{history.replaceState(null,'',location.pathname+location.search);toast(t('cartImportNone'));return false}",app)
  views=(R/'assets/app-views.js').read_text(encoding='utf-8')
  # unknown profile params alone are not a shared/locked profile
  self.assertIn('const hasProfileParams=',views)
  self.assertIn("['banner','frame','bubble','badge','user','stars','starskin','color','cname','bio']",views)
  self.assertIn('const isLocal=!hasShare&&(!hasProfileParams||',views)
  self.assertIn('if(!isLocal&&(hasShare||hasProfileParams)){',views)
  html=(R/'index.html').read_text(encoding='utf-8')
  # hidden native language select cannot take focus while aria-hidden
  self.assertIn('id="langSel" class="langSel lang-native" aria-hidden="true" tabindex="-1" inert',html)
  sec=(R/'SECURITY.md').read_text(encoding='utf-8')
  self.assertIn('strips the fragment, query',sec)
  self.assertIn('shared-profile or shared-cart hash',sec)
 def test_version(self):
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertIn('platodex-version',(R/'app.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
