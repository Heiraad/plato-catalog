import json,pathlib,unittest,collections
R=pathlib.Path(__file__).resolve().parents[1]
RESERVED={'65000','65001','66000'}
class V639(unittest.TestCase):
 def test_reserved_badge_ids_not_newest(self):
  app=(R/'app.js').read_text()
  self.assertIn("RESERVED_RECENCY=new Set(['65000','65001','66000','51000','12029'])",app)
  self.assertIn("RESERVED_RECENCY.has(byId[i][0])?-1:",app)
  d=json.loads((R/'data/items.json').read_text());items=d['items'];types=d['types']
  by=collections.defaultdict(list)
  for it in items:by[it[2]].append(it)
  rec={}
  for pool in by.values():
   s=sorted(pool,key=lambda x:int(x[0]));last=max(1,len(s)-1)
   for i,it in enumerate(s):rec[it[0]]=0 if it[0] in RESERVED else i/last
  PT={'Banner','Frame','Chat','Badge'}
  rank=lambda it:0 if it[5]&1 else 1 if it[5]&2 else 2 if types[it[2]] in PT else 3
  ordered=sorted(items,key=lambda it:(-(it[5]&1),rank(it),-rec[it[0]],it[1].lower()))
  names=[it[1] for it in ordered[:16]]
  # flagged drop first (Star Burst is legitimately new), then newest
  # profile items; reserved ticket/pass badges must not sit under the drop
  self.assertTrue(all(it[5]&1 for it in ordered[:5]),names)
  self.assertIn('Star Burst',names[:5])
  for bad in ('Chat Pass','Cephalopod Competition Ticket*','Potluck Ticket*'):
   self.assertNotIn(bad,names)
  self.assertIn('Chuckle Creek',names);self.assertIn('Spring Eggs Frame',names)
  # Badge picker New: Star Burst first, reserved badges at the bottom
  badges=sorted(by[types.index('Badge')],key=lambda it:(-(it[5]&1),-rec[it[0]],it[1].lower()))
  self.assertEqual(badges[0][1],'Star Burst')
  self.assertTrue(all(it[1] not in ('Chat Pass',) for it in badges[:20]))
 def test_download_size_without_quality_loss(self):
  prof=(R/'assets/app-profile.js').read_text()
  seg=prof[prof.index('async function downloadProfilePng(onProgress,signal)'):prof.index('async function pbDecodeFrames')]
  # same 1800px geometry, WebP q.96 first, PNG fallback with metadata
  self.assertIn('const W=1800',seg)
  self.assertIn("cv.toBlob(r,'image/webp',0.96)",seg)
  self.assertIn("blob.type!=='image/webp'",seg)
  self.assertIn("cv.toBlob(r,'image/png')",seg)
  self.assertIn('pbPngMeta(blob)',seg)
  self.assertIn("'plato-profile.'+ext",seg)
  # watermark still embedded before encode
  self.assertLess(seg.index('pbWmEmbedCanvas(cv)'),seg.index("image/webp"))
  # video: same 1080/60fps, lower visually-lossless bitrate, no 16Mbps
  vseg=prof[prof.index('async function downloadProfileVideo(onProgress,signal)'):]
  self.assertIn('const W=1080',vseg)
  self.assertIn("mime.includes('vp9')?7000000:9000000",vseg)
  self.assertNotIn('16000000',vseg)
  html=(R/'index.html').read_text()
  self.assertIn('>Download picture<',html)
if __name__=='__main__':unittest.main()
