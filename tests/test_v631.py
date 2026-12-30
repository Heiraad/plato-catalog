import json,pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V631(unittest.TestCase):
 def test_soak_budget_and_detached(self):
  b=json.loads((R/'tools/soak-budget.json').read_text())
  self.assertEqual(b['heapMB'],15);self.assertIn('detachedGrowth',b)
  s=(R/'tools/perf_soak.mjs').read_text()
  for k in ['soak-budget.json','takeHeapSnapshot',"startsWith('Detached ')","afterScroll.listeners + budget.listenerGrowth","afterScroll.detached + budget.detachedGrowth"]:
   self.assertIn(k,s)
  self.assertNotIn('> 15',s)
if __name__=='__main__':unittest.main()
