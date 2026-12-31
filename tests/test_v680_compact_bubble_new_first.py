import collections,json,pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class CompactBubbleNewFirst(unittest.TestCase):
 def test_compact_chat_bubble_bottom_aligned(self):
  css=(R/'assets/styles-views.css').read_text()
  self.assertIn('.new-week.is-compact .card.type-chat .thumb img{object-fit:cover;object-position:center bottom;min-width:0;min-height:0}',css)
  self.assertNotIn('.new-week.is-compact .card.type-chat .thumb img,\n',css)
 def test_new_drop_first_in_full_catalog(self):
  app=(R/'app.js').read_text()
  self.assertNotIn('dedupRail',app)
  d=json.loads((R/'data/items.json').read_text());items=d['items'];types=d['types']
  by=collections.defaultdict(list)
  for it in items:by[it[2]].append(it)
  rec={};reserved={'65000','65001','66000','51000','12029'}
  for t,pool in by.items():
   s=sorted(pool,key=lambda x:int(x[0]));last=max(1,len(s)-1)
   for i,it in enumerate(s):rec[it[0]]=-1 if it[0] in reserved else (1-i/last if types[t]=='Hype' else i/last)
  PT={'Banner','Frame','Chat','Badge'}
  prev=set(d['meta']['previous_new_ids'])
  rank=lambda it:0 if it[5]&1 else 1 if it[0] in prev else 2 if it[5]&2 else 3 if types[it[2]] in PT else 4
  ordered=sorted(items,key=lambda it:(-(it[5]&1),-(2 if it[5]&1 else 0),rank(it),-rec[it[0]],it[1].lower()))
  self.assertEqual([it[1] for it in ordered[:7]],
   ['2027 Bubble','2027 Frame','2027 Star','Skyline Spectacle','Star Burst',
    'Fawnling','Snowflake Star']) # previous drop right after current
  self.assertEqual(ordered[7][1],'Chuckle Creek')
  self.assertEqual(d['meta']['previous_new_ids'],['9092','70008'])
  self.assertIn('PREV_NEW_IDS',app)
  self.assertIn('previous_new_ids',(R/'build_data.py').read_text())
 def test_picker_source_line_fits_and_s23_order(self):
  css=(R/'assets/styles-profile.css').read_text()
  self.assertIn('.pb2-item .source-line{display:inline-flex;align-items:center;gap:3px;white-space:nowrap;max-width:100%;font-size:clamp(8.5px,2.6vw,10px)',css)
  d=json.loads((R/'data/items.json').read_text())
  frames=sorted([it for it in d['items'] if it[2]==2],key=lambda x:int(x[0]),reverse=True)
  # Profile Builder New = flagged, then id-desc recency: S23 Gold/Silver/Bronze
  # sit right after Disc Confetti (200012), verified against owner screenshot
  self.assertEqual([it[1] for it in frames[36:40]],
   ['Disc Confetti Frame','S23 Gold Frame*','S23 Silver Frame*','S23 Bronze Frame*'])
if __name__=='__main__':unittest.main()
