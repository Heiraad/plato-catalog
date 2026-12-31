import pathlib, subprocess, unittest
R=pathlib.Path(__file__).resolve().parent.parent
HARNESS=r"""
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(process.argv[1],'utf8');
const s=src.indexOf('const animNear='),e=src.indexOf('\nconst animIO=',s);
assert(s>=0&&e>s);const code=src.slice(s,e);
function env(hidden,staticUrl){
  const preloads=[],timers=[];
  class FakeImage{set src(u){this._src=u;preloads.push(this)}get src(){return this._src}}
  const img={dataset:{animSrc:'FULL'},isConnected:true,complete:true,naturalWidth:100,_src:'POSTER',
    classList:{_s:new Set(),add(c){this._s.add(c)},remove(c){this._s.delete(c)},contains(c){return this._s.has(c)}},
    getAttribute(n){return n==='src'?this._src:null},set src(v){this._src=v},get src(){return this._src},
    removeAttribute(n){if(n==='src')this._src=null},
    getBoundingClientRect:()=>({top:100,bottom:300,height:200,left:0,right:100}),closest:()=>null};
  const document={hidden,body:{classList:{contains:()=>false}},querySelectorAll:()=>[img]};
  const fns=new Function('Image','document','weservStatic','saveData','reduceMotion','freezeAnim','state','$','innerWidth','innerHeight','performance','requestAnimationFrame','setTimeout','clearTimeout','addEventListener','gridFastUntil','animPaused','animStill',
    code+';return{animNear,animGranted,applyAnimState,scheduleAnim,animPoster};')(
    FakeImage,document,()=>staticUrl,()=>false,{matches:false},()=>{},{view:'catalog'},()=>null,390,844,
    {now:()=>1000},f=>f(),f=>{timers.push(f);return timers.length},()=>{},()=>{},0,false,()=>false);
  return{img,preloads,timers,flush:()=>{while(timers.length)timers.shift()()},...fns,document};
}
// 03a: full animation download error keeps healthy poster, no ready, no immediate retry
let x=env(false,'POSTER');x.img.dataset.poster='1';x.animGranted.add(x.img);x.animNear.add(x.img);
x.applyAnimState(x.img);x.flush();assert.strictEqual(x.preloads.length,1,'preload started after stagger release (v699)');
x.preloads[0].onerror();
assert.strictEqual(x.img.src,'POSTER','poster preserved after full-load error, got '+x.img.src);
assert(!x.img.dataset.animReady,'failed full not marked ready');
x.applyAnimState(x.img);x.flush();assert.strictEqual(x.preloads.length,1,'no immediate retry during cooldown');
// 03b: weserv breaker (static null) preserves complete poster
x=env(false,null);x.img.dataset.poster='1';x.animPoster(x.img);
assert.strictEqual(x.img.src,'POSTER','complete poster preserved when proxy breaker open');
// 04: hidden tab scheduler grants nothing; visible grants
x=env(true,'POSTER');x.animNear.add(x.img);x.scheduleAnim();
assert.strictEqual(x.animGranted.size,0,'hidden tab grants no animation');
x.document.hidden=false;x.scheduleAnim();
assert(x.animGranted.has(x.img),'visible again grants animation');
console.log('V459-OK');
"""
class V459(unittest.TestCase):
    def test_poster_and_hidden(self):
        p=subprocess.run(['node','-e',HARNESS,str(R/'app.js')],capture_output=True,text=True,timeout=10)
        self.assertEqual(p.returncode,0,p.stdout+p.stderr);self.assertIn('V459-OK',p.stdout)
if __name__=='__main__':unittest.main()
