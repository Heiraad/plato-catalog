import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V282(unittest.TestCase):
 def test_compact_badge_plate_below_thumb_and_liquid_filter(self):
  index=(R/'index.html').read_text();css=(R/'assets/styles-views.css').read_text();js=(R/'assets/app-views.js').read_text()
  self.assertIn('.new-week.is-compact .card[data-type="0"] .thumb img{clip-path:inset(0 0 calc(100% - 62px) 0)}',css)
  self.assertIn('data-filter-glass="liquid"',css)
  self.assertIn('blur(28px) saturate(175%)',css)
  self.assertIn("mode==='liquid'?'glass':mode==='glass'?'off':'liquid'",js)
  self.assertIn("fg==='glass'||fg==='on'?'glass':'liquid'",index)
  self.assertIn('?v=282',index)
  self.assertIn("VERSION='v282'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
