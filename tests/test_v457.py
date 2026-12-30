import pathlib, subprocess, unittest
R = pathlib.Path(__file__).resolve().parent.parent

HARNESS = r"""
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(process.argv[1],'utf8');
const start=src.indexOf('function scheduleAnim()');
const end=src.indexOf('\nconst animIO=',start);
assert(start>=0&&end>start,'scheduleAnim extracted');
const fn=src.slice(start,end);

function runScenario(compact){
  const mk=(name,top,bottom,picker)=>({name,dataset:{},isConnected:true,
    getBoundingClientRect:()=>({top,bottom,height:bottom-top,left:0,right:100}),
    closest:sel=>(picker&&sel==='.pb2-thumb')?{}:null});
  const imgs=[
    mk('hidden-picker',0,200,true),      // fully behind sticky preview (clip 300)
    mk('visible-picker',400,600,true),   // fully below preview
    mk('partial-picker',200,400,true),   // 100px visible below clip, >=40% of 200
    mk('catalog-top',0,200,false),       // catalog art: occlusion rule must not apply
  ];
  const granted=new Set(), near=new Set(imgs);
  const env={
    state:{view:'profile'},
    document:{body:{classList:{contains:c=>compact&&c==='pb-compact'}},
      querySelectorAll:()=>[]},
    $:()=>({getBoundingClientRect:()=>({bottom:300})}),
    animNear:near, animGranted:granted, animDetachedAt:new WeakMap(), animIO:null,
    applyAnimState:()=>{}, gridFastUntil:0, animPaused:false,
    innerWidth:390, innerHeight:844, performance:{now:()=>1000},
    requestAnimationFrame:f=>f(), setTimeout:()=>0, clearTimeout:()=>{},
  };
  const names=Object.keys(env);
  const scheduleAnim=new Function(...names,
    'let animSchedTick=false,animSchedTimer=0;'+fn+';return scheduleAnim;'
  )(...names.map(n=>env[n]));
  scheduleAnim();
  return new Set([...granted].map(i=>i.name));
}

// compact profile: picker art hidden behind sticky preview gets no grant
let g=runScenario(true);
assert(!g.has('hidden-picker'),'hidden picker animation must not be granted: '+[...g]);
assert(g.has('visible-picker'),'visible picker animation keeps grant');
assert(g.has('partial-picker'),'partially visible picker animation keeps grant');
assert(g.has('catalog-top'),'catalog animation unchanged by picker occlusion rule');

// not compact: no clipping, same picker art is granted as before
g=runScenario(false);
assert(g.has('hidden-picker'),'without compact preview, picker grant unchanged');
console.log('OCCLUSION-OK');
"""

class V457(unittest.TestCase):
    def test_picker_occlusion_behavior(self):
        p = subprocess.run(['node','-e',HARNESS,str(R/'app.js')],
                           capture_output=True,text=True)
        self.assertEqual(p.returncode,0,p.stdout+p.stderr)
        self.assertIn('OCCLUSION-OK',p.stdout)

if __name__ == '__main__':
    unittest.main()
