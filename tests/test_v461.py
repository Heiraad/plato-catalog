import ast, pathlib, subprocess, unittest
R=pathlib.Path(__file__).resolve().parent.parent
HARNESS=r"""
const fs=require('fs'),assert=require('assert');
const sw=fs.readFileSync(process.argv[1],'utf8'),app=fs.readFileSync(process.argv[2],'utf8'),
      views=fs.readFileSync(process.argv[3],'utf8')+fs.readFileSync(process.argv[4],'utf8'); /* v538 lazy split */
// SW: clone must happen before response returned/consumed
const s=sw.indexOf('async function runtimeCacheFirst'),e=sw.indexOf('\nasync function navigation',s);
assert(s>=0&&e>s);
let consumed=false,clonedBeforeConsume=false,putBody=null;
class FakeResp{constructor(body,init){this.body=body;this.headers=new Map(Object.entries((init&&init.headers)||{}));
  this.status=200;this.ok=true;this.type='cors';}
  clone(){if(consumed)throw new Error('body disturbed');clonedBeforeConsume=true;
    const r=new FakeResp(this.body);r.headers=new Map(this.headers);return r}
  async blob(){return{size:3}}}
const cache={match:async()=>null,put:async(k,v)=>{putBody=v}};
const caches={open:async()=>cache};
const fetchStub=async()=>{const r=new FakeResp('IMG');r.headers=new Map([['content-type','image/webp'],['content-length','3']]);
  r.headers.get=k=>r.headers.get(k);return r};
// Headers stub used by code: new Headers(r.headers) + set/get
class Headers{constructor(m){this.m=new Map(m)}set(k,v){this.m.set(k,v)}get(k){return this.m.get(k)}}
const runtimeCacheFirst=new Function('caches','fetch','Headers','Response','isImage','trim','OFFLINE_IMG',
  sw.slice(s,e)+';return runtimeCacheFirst;')(
  caches,fetchStub,Headers,FakeResp,()=>true,async()=>{},'x');
(async()=>{
  let waitP;const ev={request:{url:'https://x/a.webp',destination:'image'},waitUntil:p=>{waitP=p}};
  const r=await runtimeCacheFirst(ev,'img',200,false);
  consumed=true; // browser consumes returned response immediately
  await waitP;
  assert(clonedBeforeConsume,'SW clones response before returning it');
  assert(putBody,'image stored in runtime cache');
  // logo header precached (header logo on every page, 4.5KB)
  assert(sw.includes("'assets/logo-header-v420.png'"),'logo-header in precache lists');
  // pbClip early break + cached segmenter
  const gs=app.indexOf('function pbGraphemes'),ge=app.indexOf('function pbTextLen',gs);
  const segCode=app.slice(app.indexOf('let pbSegmenter'),ge);
  assert(/pbSegmenter/.test(segCode),'segmenter cached');
  const pbClip=new Function(segCode+';return pbClip;')();
  assert.strictEqual(pbClip('a'.repeat(200000),12),'a'.repeat(12));
  assert.strictEqual(pbClip('👨‍👩‍👧‍👦'.repeat(20),3),'👨‍👩‍👧‍👦'.repeat(3));
  // drawer full image: abort handle + onerror keeps poster
  assert(/drawerFullImg/.test(app),'drawer full image handle stored for abort');
  assert(/full\.onerror/.test(app),'drawer full image onerror handled');
  // Escape: top modal guard in global handler
  assert(/reportCenter'\)\?\.hidden===false|avatarEditor'\)\?\.hidden===false/.test(views),'escape top-modal guard');
  // avatar canvas released
  assert(/cv\.width=0;cv\.height=0/.test(views.slice(views.indexOf('async function downloadAvatarEditor'),views.indexOf('async function applyAvatarEditor'))),'download canvas released');
  console.log('V461-OK');
})().catch(e=>{console.error(e);process.exit(1)});
"""
class V461(unittest.TestCase):
    def test_gemini_phase1(self):
        p=subprocess.run(['node','-e',HARNESS,str(R/'sw.js'),str(R/'app.js'),str(R/'assets/app-profile.js'),str(R/'assets/app-views.js')],
                         capture_output=True,text=True,timeout=15)
        self.assertEqual(p.returncode,0,p.stdout+p.stderr);self.assertIn('V461-OK',p.stdout)
    def test_build_seo_python311_syntax(self):
        src=(R/'build_seo.py').read_text(encoding='utf-8')
        ast.parse(src,feature_version=(3,11))
if __name__=='__main__':unittest.main()
