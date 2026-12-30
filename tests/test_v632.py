import json,pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V632(unittest.TestCase):
 def test_new_sort_is_new_to_old_not_a_z(self):
  app=(R/'app.js').read_text();prof=(R/'assets/app-profile.js').read_text();views=(R/'assets/app-views.js').read_text()
  # recency built from id rank inside each type
  self.assertIn("ITEM_RECENCY=new Float64Array(n)",app)
  self.assertIn("pool.slice().sort((a,b)=>+a[0]-+b[0])",app)
  self.assertIn("const recencyCmp=(a,b)=>ITEM_RECENCY[b._i]-ITEM_RECENCY[a._i]",app)
  self.assertNotIn("ITEM_RANK",app+prof+views)
  # both New comparators: recency before the name tie-break
  for src in (app,prof):
   seg=src[src.index("'new':(a,b)=>"):src.index("'new':(a,b)=>")+400]
   self.assertIn("recencyCmp(a[1],b[1])",seg)
   self.assertLess(seg.index("recencyCmp"),seg.index("nameCmp"))
  # picker no longer boosts discounted ahead of recency (that read as A-Z)
  seg=prof[prof.index("'new':(a,b)=>"):prof.index("'new':(a,b)=>")+300]
  self.assertNotIn("[5]&2",seg)
  self.assertIn("recencyCmp(a,b)||nameCmp(a,b)",views)
 def test_id_rank_matches_known_drops(self):
  d=json.loads((R/'data/items.json').read_text());items=d['items'];types=d['types']
  for t in ('Banner','Frame','Chat','Star Skins'):
   pool=[x for x in items if types[x[2]]==t]
   newest=max(pool,key=lambda x:int(x[0]))
   self.assertTrue(newest[5]&1,f"{t} highest-id {newest[1]} should be the flagged drop")
  # banner picker top after the drop is the previous id sequence, not A-Z
  pool=sorted((x for x in items if types[x[2]]=='Banner'),key=lambda x:(-(x[5]&1),-int(x[0])))
  self.assertEqual([x[1] for x in pool[:3]],['Skyline Spectacle','Chuckle Creek','Poofy Trees'])
if __name__=='__main__':unittest.main()
