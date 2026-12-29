import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V520Tests(unittest.TestCase):
 def test_drag_scroll_never_selects_tap_still_selects(self):
  app=read('app.js');views=read('assets/app-views.js');css=read('assets/styles-views.css')
  # Shared guard: >8px move, browser pointercancel (scroll takeover)
  # or real menu scroll suppresses the ending click; keyboard
  # activation (detail 0) and short taps are untouched.
  self.assertIn('function guardMenuTap(menu)',app)
  self.assertIn('Math.hypot(e.clientX-start.x,e.clientY-start.y)>8',app)
  self.assertIn("e.type==='pointercancel'",app)
  self.assertIn('menu.scrollTop!==start.top',app)
  self.assertIn('if(e.detail>0&&performance.now()<suppressUntil)',app)
  # Every custom dropdown/popover is guarded.
  self.assertIn('guardMenuTap(menu); /* v520 drag scrolls, tap selects */',app)  # audio
  self.assertIn('guardMenuTap(menu); /* v520 */',views)  # language + sort
  self.assertIn("guardMenuTap($('#pbStarSkinPop')); guardMenuTap($('#pbColorPop'))",views)
  # Internal menu scroll no longer closes sort/language menus;
  # page scroll still does.
  self.assertIn('e.target!==menu&&!(e.target instanceof Node&&menu.contains(e.target))',views)
  self.assertEqual(views.count('internal menu scroll stays open'),2)
  # Explicit vertical pan so the browser owns the drag as scroll.
  for rule in ['.sort-menu{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y',
               '.sort-menu button{touch-action:pan-y',
               '.lang-menu{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y',
               '.lang-menu button{touch-action:pan-y',
               '.audio-hybrid-menu{touch-action:pan-y',
               '.audio-hybrid-option{touch-action:pan-y',
               '#pbStarSkinPop button,#pbColorPop button{touch-action:pan-y}']:
   self.assertIn(rule,css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
