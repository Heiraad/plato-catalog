import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class WarmIdentity673(unittest.TestCase):
 def test_warm_exact_copies_same_hash(self):
  s=(R/'sw.js').read_text();seg=s[s.index('async function warmExact'):s.index('async function warmOptional')]
  self.assertIn('await caches.match(u)',seg);self.assertNotIn('ignoreSearch:true',seg)
  self.assertIn('bodyOk(u,old)',seg)
 def test_identity(self):
  a=(R/'app.js').read_text();v=(R/'assets/app-views.js').read_text()
  self.assertIn(r"/^[a-z0-9-]{0,40}$/.test(o.starskin)",a)
  self.assertIn('pbCleanText(o.colorName)',a)
  self.assertIn("store.set('plato-pb-preview-art',{...pa,user:pbUser",v)
if __name__=='__main__':unittest.main()
