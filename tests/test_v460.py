import pathlib, subprocess, unittest
R=pathlib.Path(__file__).resolve().parent.parent
HARNESS=r"""
const fs=require('fs'),assert=require('assert');
const views=fs.readFileSync(process.argv[1],'utf8'),app=fs.readFileSync(process.argv[2],'utf8');
// badge animated detection
const hs=views.indexOf('function pbThumbAnimated'),he=views.indexOf('\nfunction pbTile',hs);
assert(hs>=0,'helper exists');
const pbThumbAnimated=new Function(views.slice(hs,he)+';return pbThumbAnimated;')();
for(const s of ['badges/iap_badge_animalcouples_birds_preview.webp','badges/iap_badge_animartial_cat_preview.webp',
 'iap_badge_animeconbag1_preview.webp','badges/iap_badge_animemo_cat_preview.webp'])
  assert.strictEqual(pbThumbAnimated(s),false,s);
for(const s of ['banners/iap_banner_x_anim.webp','x_anim2_preview.webp','x_anim3.webp'])
  assert.strictEqual(pbThumbAnimated(s),true,s);
// PNG load: headers ok but body stalls -> abort timer must still fire (scaled via fake timers not possible;
// instead assert timer cleared only after blob by behavior with short real abort: patch 10000->30 in extracted code)
const ls=views.indexOf('const load=async u=>'),le=views.indexOf('const assetUrl=',ls);
assert(ls>=0&&le>ls);
let loadCode=views.slice(ls,le).replace(/10000/g,'30');
class FakeImage{set src(u){this._src=u;setTimeout(()=>this.onerror&&this.onerror(),1)}}
const fetchStub=(u,opts)=>Promise.resolve({ok:true,blob:()=>new Promise((res,rej)=>{
  opts.signal.addEventListener('abort',()=>rej(new Error('aborted')));})}); // body never resolves
const load=new Function('Image','fetch','URL',loadCode+';return load;')(
  FakeImage,fetchStub,{createObjectURL:()=>'blob:x',revokeObjectURL:()=>{}});
(async()=>{
  const r=await Promise.race([load('https://x/y.webp'),new Promise(res=>setTimeout(()=>res('STALLED'),500))]);
  assert.strictEqual(r,null,'stalled PNG body must time out to null, got '+r);
  // drawer stale swap guard present in extracted callback
  assert(app.includes('gen===drawerImgGen'),'drawer generation guard');
  assert(app.includes('drawerImgGen++'),'close invalidates drawer image');
  console.log('V460-OK');
})().catch(e=>{console.error(e);process.exit(1)});
"""
class V460(unittest.TestCase):
    def test_stage_c(self):
        p=subprocess.run(['node','-e',HARNESS,str(R/'assets/app-profile.js'),str(R/'app.js')],
                         capture_output=True,text=True,timeout=10)
        self.assertEqual(p.returncode,0,p.stdout+p.stderr);self.assertIn('V460-OK',p.stdout)
if __name__=='__main__':unittest.main()
