import re
import pathlib, subprocess, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V480AudioCardDelayTests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_detail_shard_served_from_previous_version_cache(self):
  # Owner: audio card arrives late after update. Root cause: data()
  # only matched the CURRENT version cache; detail shards cached under
  # the previous version were ignored, so first drawer open per shard
  # waited on network (~28KB) before the audio card could paint.
  sw=read('sw.js')
  data=sw[sw.index('async function data'):sw.index("self.addEventListener('fetch'")]
  script="""
const C='plato-catalog-v481';
const isJson=r=>true;
const trim=async()=>{};
const SHAPE_MARK='x-platodex-shape'; /* v536 G2 helpers (real shape covered in test_v536) */
const shapeOk=async()=>true;
const marked=async r=>r;
let netResolve; const netPromise=new Promise(r=>netResolve=r);
global.fetch=()=>netPromise; // network hangs: cached copy must win instantly
const oldHit={ok:true,headers:{get:()=>null},clone(){return this}};
const curCache={match:async()=>undefined,put:async()=>{}};
global.caches={open:async()=>curCache,match:async()=>oldHit};
""" + data + """
(async()=>{
 const e={request:{url:'https://heiraad.github.io/plato-catalog/data/details/05.json'},waitUntil(){}};
 const r=await Promise.race([data(e),new Promise(r=>setTimeout(()=>r('TIMEOUT'),3000))]);
 if(r!==oldHit){console.log('FAIL got',r);process.exit(1)}
 console.log('OK previous-cache shard served without waiting network');
})();
"""
  r=subprocess.run(['node','-e',script],capture_output=True,text=True)
  self.assertEqual(r.returncode,0,r.stdout+r.stderr)
if __name__=='__main__':unittest.main()
