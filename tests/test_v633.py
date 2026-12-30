import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V633(unittest.TestCase):
 def test_catalog_order_restored_profile_recency_kept(self):
  app=(R/'app.js').read_text();prof=(R/'assets/app-profile.js').read_text();views=(R/'assets/app-views.js').read_text()
  seg=app[app.index("'new':(a,b)=>"):app.index("'new':(a,b)=>")+400]
  self.assertIn("rank(a[1])-rank(b[1])",seg)  # v635: groups kept, recency inside them (test_v635)
  self.assertIn("ITEM_RANK[i]=(it[5]&1)?0:PREV_NEW_IDS.has(it[0])?1:(it[5]&2)?2",app) # v680 previous drop rank
  self.assertIn("(ITEM_RANK[a._i]||0)-(ITEM_RANK[b._i]||0)||recencyCmp(a,b)||nameCmp(a,b)",views)
  seg=prof[prof.index("'new':(a,b)=>"):prof.index("'new':(a,b)=>")+300]
  self.assertIn("recencyCmp(a[1],b[1])",seg)
if __name__=='__main__':unittest.main()
