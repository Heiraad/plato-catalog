import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V367(unittest.TestCase):
 def test_adaptive_bubble(self):
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  for s in ['function pbBubbleMetrics','maxW=78.53','minW=38','sizePbBubble(txt.textContent)','const bm=pbBubbleMetrics(bioText)','bw=Math.round(W*bm.w/100)','bh2=Math.round(W*bm.h/100)']:self.assertIn(s,js)
  for s in ['--pb-bubble-w','--pb-bubble-h','--pb-bubble-font','transition:width .32s']:self.assertIn(s,css)
 def test_version(self):
  self.assertIn('?v=368',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v368'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
