import re, unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V326(unittest.TestCase):
 def test_lock_and_hysteresis(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  fn=js[js.index('function updatePbCompact()'):js.index("addEventListener('scroll'",js.index('function updatePbCompact()'))]
  self.assertIn('pbCompactLockUntil=0',js)
  self.assertIn('if(performance.now()<pbCompactLockUntil)',fn)
  self.assertIn('pbCompactLockUntil=performance.now()+360',fn)
  # lock is set before every compensating scrollBy in the toggle
  self.assertLess(fn.index('pbCompactLockUntil=performance.now()+360'),fn.index('scrollBy(0,Math.round(shift))'))
  m=re.search(r'pbCompact\?scrollY>(\d+):scrollY>(\d+)',fn)
  self.assertIsNotNone(m)
  exit_at,enter_at=int(m.group(1)),int(m.group(2))
  self.assertEqual((exit_at,enter_at),(70,260))
  self.assertGreater(enter_at-exit_at,150)  # wider than height diff
 def test_no_flip_flop_simulation(self):
  # Mirror updatePbCompact: enter >260, exit <=70, 360ms guard,
  # compensating scrollBy shifts scrollY by up to +-150px and
  # fires scroll events every 50ms for 5 simulated seconds.
  for shift in (-150,-100,-60,60,100,150):
   for start in (261,300,400):
    compact=False; y=start; lock_until=-1; toggles=0
    for t in range(0,5000,50):
     if t<lock_until: continue
     on=y>70 if compact else y>260
     if on!=compact:
      compact=on; toggles+=1; lock_until=t+360; y+=shift if on else -shift
    self.assertEqual(toggles,1,f'shift={shift} start={start}')
   # and expanding near the top settles in one toggle too
   compact=True; y=60; lock_until=-1; toggles=0
   for t in range(0,5000,50):
    if t<lock_until: continue
    on=y>70 if compact else y>260
    if on!=compact:
     compact=on; toggles+=1; lock_until=t+360; y+=shift if on else -shift
   self.assertEqual(toggles,1,f'expand shift={shift}')
 def test_history_hidden_compact_no_opacity_restart(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v326 compact flip-flop'):]
  self.assertNotIn('pb-history-tools',css)  # v327: row removed, not hidden
  self.assertIn('opacity:1!important;animation:none!important;transition:none!important',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
