import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V289(unittest.TestCase):
 def test_audit_invariants(self):
  app,views,seo,sw=read('app.js'),read('assets/app-views.js'),read('build_seo.py'),read('sw.js')
  self.assertIn('setPbAvatarBlob',app); self.assertIn('idbSet(\'avatar\',pbAvatarBlob',app)
  self.assertNotIn('readAsDataURL(f)',views)
  self.assertIn('renderInfoHtml',app); self.assertIn('rel="noopener noreferrer"',app)
  self.assertNotIn('data-type="0"',read('assets/styles-views.css'))
  self.assertNotIn('toDataURL',seo)
  self.assertIn('preserveOptional(cache,u)',sw)
  cats=list((R/'categories').glob('*.html')); import json as _j; self.assertEqual(len(cats),len(_j.loads(read('data/items.json'))['types']))
  for c in cats: t=c.read_text(encoding='utf-8');self.assertNotIn("createElement('canvas')",t);self.assertNotIn('<canvas',t);self.assertNotIn('im.onload=()=>',t)
if __name__=='__main__': unittest.main()
