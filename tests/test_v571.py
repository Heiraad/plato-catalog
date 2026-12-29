import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V571(unittest.TestCase):
 def test_once_only_reverted_every_press_reports(self):
  v=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertNotIn('cartCopiedLink',v)
  # success toast unconditional again, like before v570
  self.assertIn("if(!ok){toast(t('copyFailed'));return}toast(t('cartLinkCopied'))",v)
  # short one-line text from v570 is kept
  app=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn("cartLinkCopied:'Cart link copied'",app)
  self.assertIn("String(msg)===t('cartLinkCopied')",app)
 def test_timer_is_the_border_one_uniform_layer(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  app=(R/'app.js').read_text(encoding='utf-8')
  # CSS border transparent: no second outline under the ring
  self.assertIn('#toast{border-color:transparent!important}',css)
  # svg offset to the border box (abspos children start at padding box)
  self.assertIn('#toast .toast-ring{position:absolute;inset:-1px;width:calc(100% + 2px);height:calc(100% + 2px);overflow:hidden;pointer-events:none}',css)
  self.assertNotIn('#toast .toast-ring{position:absolute;inset:0',css)
  # track = old border colour, progress gold, same 2px stroke
  self.assertIn('#toast .toast-ring-track{stroke:rgba(216,198,144,.22)}',css)
  self.assertNotIn('.toast-ring-track{stroke:rgba(255,255,255,.13)}',css)
  self.assertIn('#toast .toast-ring rect{fill:none;stroke-width:2}',css)
  # rect centreline 1px in, so stroke spans outer 0-2px exactly
  self.assertIn("r.setAttribute('x',1);r.setAttribute('y',1);r.setAttribute('width',Math.max(0,w-2));r.setAttribute('height',Math.max(0,h-2))",app)
  self.assertIn("(parseFloat(getComputedStyle(el).borderTopLeftRadius)||0)-1",app)
 def test_version(self):
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertIn('platodex-version',(R/'app.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
