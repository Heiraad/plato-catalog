import json,pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V618(unittest.TestCase):
 def test_budget(self):
  b=json.loads((R/'budget.json').read_text())[0]
  t={x['metric']:x['budget'] for x in b['timings']}
  self.assertEqual(t['largest-contentful-paint'],1200)
  self.assertEqual(t['cumulative-layout-shift'],0.05)
  self.assertEqual(t['interaction-to-next-paint'],200)
 def test_soak_script(self):
  s=(R/'tools/perf_soak.mjs').read_text()
  for k in ['JSHeapUsedSize','JSEventListeners','collectGarbage','10']:self.assertIn(k,s)
if __name__=='__main__':unittest.main()
