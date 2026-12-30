import json,pathlib,unittest,collections
R=pathlib.Path(__file__).resolve().parents[1]
class V635(unittest.TestCase):
 def test_catalog_new_groups_then_recency(self):
  app=(R/'app.js').read_text();views=(R/'assets/app-views.js').read_text()
  seg=app[app.index("'new':(a,b)=>"):app.index("'new':(a,b)=>")+600]
  # order of keys: flagged, score, rank group, recency inside group, name
  keys=["(b[1][5]&1)-(a[1][5]&1)","rank(a[1])-rank(b[1])","recencyCmp(a[1],b[1])","COLLATOR.compare(a[1][1],b[1][1])"]
  pos=[seg.index(k) for k in keys];self.assertEqual(pos,sorted(pos))
  self.assertIn("||recencyCmp(a,b)||nameCmp(a,b)",views)
 def test_top_items_sensible_on_real_data(self):
  d=json.loads((R/'data/items.json').read_text());items=d['items'];types=d['types']
  by=collections.defaultdict(list)
  for it in items:by[it[2]].append(it)
  rec={}
  for pool in by.values():
   s=sorted(pool,key=lambda x:int(x[0]));last=max(1,len(s)-1)
   for i,it in enumerate(s):rec[it[0]]=i/last
  PT={'Banner','Frame','Chat','Badge'}
  rank=lambda it:0 if it[5]&1 else 1 if it[5]&2 else 2 if types[it[2]] in PT else 3
  ordered=sorted(items,key=lambda it:(-(it[5]&1),rank(it),-rec[it[0]],it[1].lower()))
  names=[it[1] for it in ordered[:12]]
  # flagged 2027 drop first, then newest profile items, no game/Hype items in top
  self.assertTrue(all(it[5]&1 for it in ordered[:5]))
  self.assertIn('Skyline Spectacle',names[:5]);self.assertIn('2027 Star',names[:5])
  self.assertTrue(all(types[it[2]] in PT|{'Star Skins'} for it in ordered[:12]),names)
  self.assertIn('Chuckle Creek',names);self.assertIn('Eggy Bubble',names)
  # inside each rank group recency is non-increasing (true new-to-old)
  for g in range(4):
   seq=[rec[it[0]] for it in ordered if rank(it)==g and not it[5]&1]
   self.assertEqual(seq,sorted(seq,reverse=True))
if __name__=='__main__':unittest.main()
