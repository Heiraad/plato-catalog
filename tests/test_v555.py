import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V555(unittest.TestCase):
 def test_version_and_kept_fixes(self):
  self.assertIn("SITE_VERSION='v557'",read('app.js'))
  self.assertIn("VERSION='v557'",read('sw.js'))
  self.assertIn('?v=557',read('index.html'))
  self.assertIn('interactive-widget=resizes-content',read('index.html'))
  self.assertIn('function moveTopPill(',read('assets/app-views.js'))
  self.assertNotIn('pbByFinger',read('assets/app-profile.js'))  # v557 removed
 def test_neutral_bar_no_warm_no_saturate150(self):
  css=read('assets/styles-profile.css')
  self.assertNotIn('rgba(18,15,9',css)
  self.assertNotIn('rgba(20,17,10',css)
  self.assertNotIn('saturate(150%)',css)
  tail=css.split('v555: neutral compact bar')[1]
  self.assertIn('body.pb-compact #view-profile .pb-bar,',tail)
  self.assertIn('.pb-bar:has(.pb2-picker-tools.search-open)',tail)
  self.assertIn('background:#0f1015!important',tail)
  self.assertIn('backdrop-filter:none!important',tail)
  self.assertIn('border-color:rgba(255,255,255,.12)!important',tail)
 def test_ghost_batching(self):
  css=read('assets/styles-profile.css');js=read('assets/app-profile.js')
  tail=css.split('v555: neutral compact bar')[1]
  # stable preview geometry search-open, keyboard or settle
  self.assertIn('body.pb-keyboard.pb-compact:has(.pb-bar .pb2-picker-tools.search-open) #view-profile .pb2-preview-wrap',tail)
  self.assertIn('body.pb-kb-settle.pb-compact:has(.pb-bar .pb2-picker-tools.search-open) #view-profile .pb2-preview-wrap',tail)
  self.assertIn('position:static!important;top:auto!important',tail)
  # compositor layer only while keyboard up, not settle/idle
  self.assertIn('body.pb-keyboard #view-profile .pb2-results',tail)
  self.assertIn('body.pb-keyboard #pb-panel-identity{transform:translateZ(0)}',tail)
  self.assertNotIn('body.pb-kb-settle #view-profile .pb2-results',tail)
  # compact batched until settle + one rAF
  self.assertIn("classList.contains('pb-kb-settle')",js)
  self.assertIn('pbCompactKbTimer=setTimeout(()=>{pbCompactKbTimer=0;requestAnimationFrame(()=>updatePbCompact())},470)',js)
 def test_tabs_single_row_both_states(self):
  tail=read('assets/styles-profile.css').split('v555: neutral compact bar')[1]
  self.assertIn('body:not(.pb-compact) #view-profile .pb2-editor .pb2-tabs,',tail)
  self.assertIn('body.pb-compact #view-profile .pb2-editor .pb2-tabs{',tail)
  self.assertIn('display:flex!important;flex-wrap:nowrap;overflow-x:auto',tail)
 def test_username_restriction(self):
  app=read('app.js');views=read('assets/app-views.js');prof=read('assets/app-profile.js')
  self.assertIn(r"const pbCleanUsername=v=>pbClip(pbCleanText(v).replace(/[^A-Za-z0-9_]/g,''),PB_USERNAME_MAX);",app)
  # model: accepts allowed, strips dot/hyphen/space/non-English/emoji
  clean=lambda s:re.sub(r'[^A-Za-z0-9_]','',s)[:12]
  self.assertEqual(clean('Abc_123'),'Abc_123')
  self.assertEqual(clean('a.b-c d'),'abcd')
  self.assertEqual(clean('میثمHeiraad_9'),'Heiraad_9')
  self.assertEqual(clean('a🔥b'),'ab')
  self.assertTrue(re.fullmatch(r'[A-Za-z0-9_]*',clean('x.y-z میثم')))
  # input + paste strip, cursor preserved, throttled toast
  self.assertIn("addEventListener('paste'",views)
  self.assertIn(r"text.replace(/[^A-Za-z0-9_]/g,'')",views)
  self.assertIn('pbCleanUsername(raw)',views)
  self.assertIn('setSelectionRange(pos,pos)',views)
  self.assertIn("toast(t('usernameChars'))",views)
  self.assertIn('now-pbUsernameToastAt>2500',views)
  # stored/shared/snapshot/share-params cannot carry disallowed chars
  self.assertIn('pbCleanUsername(v)',app)
  self.assertIn("pbCleanUsername(q.get('user'))",views)
  self.assertIn('pbCleanUsername(s.pbUser)',prof)
  self.assertIn('o.user=pbCleanUsername(pbUser)',prof)
  # toast in all 5 languages
  self.assertEqual(app.count('usernameChars:'),5)
if __name__=='__main__':unittest.main()
