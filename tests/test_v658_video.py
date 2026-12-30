import pathlib, re, subprocess, tempfile, unittest

R = pathlib.Path(__file__).resolve().parent.parent
PROFILE = (R / 'assets/app-profile.js').read_text()
VIEWS = (R / 'assets/app-views.js').read_text()
APP = (R / 'app.js').read_text()


def extract(src, start, end=None):
    i = src.index(start)
    j = src.index(end, i) if end else len(src)
    return src[i:j]


def run_node(script):
    with tempfile.NamedTemporaryFile('w', suffix='.cjs', delete=False) as f:
        f.write(script)
        path = f.name
    run = subprocess.run(['node', path], capture_output=True, text=True, timeout=60)
    pathlib.Path(path).unlink(missing_ok=True)
    return run


WM = extract(PROFILE, '/*WM-BEGIN*/', '/*WM-END*/')
WM_VIDEO = extract(PROFILE, 'let pbWmSmall=null;', '\nasync function downloadProfilePng')
SNIFF = extract(PROFILE, 'async function avatarFileAnimated', '\nasync function avatarFileKind')
DECODE = extract(PROFILE, 'async function pbDecodeFrames', '\nasync function downloadProfileVideo')
VIDEO = extract(PROFILE, 'async function downloadProfileVideo')
FREEZE = extract(PROFILE, 'function pbMaybeFreezeAvatar', '\nfunction pbSwapArt')

# Cap every timer at 50ms: the 15s decode deadline and the 5s recorder
# stop timeout then fire fast, while real async work (microtasks)
# still wins its race exactly as in the browser.
TIMER_CAP = """
const _st=setTimeout; global.setTimeout=(fn,ms,...a)=>_st(fn,Math.min(ms||0,50),...a);
const assert=require('assert');
"""


class WatermarkDarkBlock(unittest.TestCase):
    def test_video_watermark_round_trip_dark_and_bright(self):
        script = TIMER_CAP + """
class FakeCtx{
  constructor(cv){this.cv=cv;this.globalCompositeOperation='source-over';this.fillStyle='';}
  save(){} restore(){} clip(){}
  drawImage(src){this.cv.data.set(src.data);}
  getImageData(){return{data:new Uint8ClampedArray(this.cv.data)};}
  fill(path){
    const m=/rgb\\((\\d+),(\\d+),(\\d+)\\)/.exec(this.fillStyle);
    const rgb=[+m[1],+m[2],+m[3]], d=this.cv.data, W=this.cv.width;
    for(const [rx,ry,rw,rh] of path.rects)
      for(let y=Math.floor(ry);y<ry+rh;y++)for(let x=Math.floor(rx);x<rx+rw;x++){
        const i=(y*W+x)*4;
        for(let ch=0;ch<3;ch++){
          if(this.globalCompositeOperation==='lighter')d[i+ch]=Math.min(255,d[i+ch]+rgb[ch]);
          else if(this.globalCompositeOperation==='multiply')d[i+ch]=d[i+ch]*rgb[ch]/255;
          else if(this.globalCompositeOperation==='difference')d[i+ch]=Math.abs(d[i+ch]-rgb[ch]);
          else throw new Error('op '+this.globalCompositeOperation);
        }
      }
  }
}
class FakeCanvas{
  constructor(){this.width=0;this.height=0;this._data=null;this._ctx=new FakeCtx(this);}
  get data(){if(!this._data||this._data.length!==this.width*this.height*4)
    this._data=new Uint8ClampedArray(this.width*this.height*4);return this._data;}
  set data(v){this._data=v;}
  getContext(){return this._ctx;}
}
global.document={createElement:()=>new FakeCanvas()};
global.Path2D=class{constructor(){this.rects=[];}rect(x,y,w,h){this.rects.push([x,y,w,h]);}};
const roundRectPath=()=>{};
""" + WM + WM_VIDEO + """
const payload=pbWmPayload(1700000000000);
// dark mixed blocks (mean blue 3, pixels 0/6): the old 'difference'
// blend flipped 0 up to |d| and the mean never moved; near-white
// mixed and mid-grey variance must round-trip too.
for(const [name,blue] of [
  ['dark', (x,y)=>((x+y)%2?0:6)],
  ['near-black', (x,y)=>((x+y)%2?0:2)],
  ['near-white', (x,y)=>((x+y)%2?248:255)],
  ['mid', (x,y)=>100+((x*7+y*13)%17)-8],
]){
  const cv=new FakeCanvas(); cv.width=320; cv.height=192;
  for(let y=0;y<192;y++)for(let x=0;x<320;x++){
    const i=(y*320+x)*4;
    cv.data[i]=20; cv.data[i+1]=30; cv.data[i+2]=blue(x,y); cv.data[i+3]=255;
  }
  pbWmEmbedVideo(cv,payload);
  assert.deepStrictEqual(pbWmDecodeData(cv.data,320,192),payload,name+' round-trip');
  for(let i=0;i<cv.data.length;i+=4){ // blue-only: R/G untouched
    assert.strictEqual(cv.data[i],20,name+' R');
    assert.strictEqual(cv.data[i+1],30,name+' G');
  }
}
console.log('watermark ok');
"""
        run = run_node(script)
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)


class DecodeFrames(unittest.TestCase):
    def test_decode_paths(self):
        script = TIMER_CAP + """
const dataUrlToBlob=()=>null;
let cfg={};
global.ImageDecoder=class{
  static isTypeSupported(t){return cfg.supported==='hang'?new Promise(()=>{}):Promise.resolve(cfg.supported!==false);}
  constructor(){this.closed=0;cfg.dec=this;
    this.tracks={ready:cfg.readyHang?new Promise(()=>{}):Promise.resolve(),
      selectedTrack:cfg.track===undefined?{frameCount:cfg.frameCount??3}:cfg.track};}
  decode({frameIndex}){
    if(cfg.decodeHangAt===frameIndex)return new Promise(()=>{});
    const img={displayWidth:cfg.w??100,displayHeight:cfg.h??50,duration:100000,
      closed:0,close(){this.closed++;cfg.imgClosed=(cfg.imgClosed||0)+1;}};
    return Promise.resolve({image:img});
  }
  close(){this.closed++;}
};
let bmpCalls=0;
global.createImageBitmap=(img,opts)=>{
  bmpCalls++;
  if(cfg.bmpHangAt===bmpCalls)return new Promise(()=>{});
  const bmp={width:opts?opts.resizeWidth:img.displayWidth,height:img.displayHeight,
    closed:0,close(){this.closed++;cfg.bmpClosed=(cfg.bmpClosed||0)+1;}};
  (cfg.bmps=cfg.bmps||[]).push(bmp);
  return Promise.resolve(bmp);
};
const gifBytes=frames=>{
  const b=[0x47,0x49,0x46,0x38,0x39,0x61,1,0,1,0,0,0,0];
  for(let f=0;f<frames;f++)b.push(0x2C,0,0,0,0,1,0,1,0,0,2,1,0x44,0);
  b.push(0x3B); return new Uint8Array(b);
};
const gifBlob=frames=>new Blob([gifBytes(frames)],{type:'image/gif'});
""" + SNIFF + DECODE + """
(async()=>{
  const reset=c=>{cfg=c;bmpCalls=0;};
  // unsupported codec + animated bytes -> failed (degraded), not static
  reset({supported:false});
  assert.deepStrictEqual(await pbDecodeFrames(null,300,gifBlob(2),1<<20),{failed:true},'unsupported animated');
  // unsupported codec + truly static bytes -> null
  reset({supported:false});
  assert.strictEqual(await pbDecodeFrames(null,300,gifBlob(1),1<<20),null,'unsupported static');
  // supported but single-frame track -> null, decoder closed
  reset({frameCount:1});
  assert.strictEqual(await pbDecodeFrames(null,300,gifBlob(1),1<<20),null,'static track');
  assert.strictEqual(cfg.dec.closed,1,'static decoder closed');
  // no layer at all -> null; undecodable data: avatar -> failed
  reset({});
  assert.strictEqual(await pbDecodeFrames(null,300,null,1<<20),null,'no layer');
  assert.deepStrictEqual(await pbDecodeFrames('data:image/gif;base64,xx',300,null,1<<20),{failed:true},'bad data url');
  // happy path: 3 frames, every VideoFrame closed, decoder closed
  reset({frameCount:3});
  const ok=await pbDecodeFrames(null,300,gifBlob(3),96*1024*1024);
  assert.strictEqual(ok.frames.length,3,'frames');
  assert.strictEqual(cfg.imgClosed,3,'images closed');
  assert.strictEqual(cfg.dec.closed,1,'decoder closed');
  // hung isTypeSupported -> deadline -> failed
  reset({supported:'hang'});
  assert.deepStrictEqual(await pbDecodeFrames(null,300,gifBlob(2),1<<20),{failed:true},'hung isTypeSupported');
  // hung tracks.ready -> failed, decoder closed in catch
  reset({readyHang:true});
  assert.deepStrictEqual(await pbDecodeFrames(null,300,gifBlob(2),1<<20),{failed:true},'hung tracks.ready');
  assert.strictEqual(cfg.dec.closed,1,'hung-ready decoder closed');
  // hung decode on frame 2 -> failed, first bitmap + decoder closed
  reset({frameCount:3,decodeHangAt:1});
  assert.deepStrictEqual(await pbDecodeFrames(null,300,gifBlob(3),1<<20),{failed:true},'hung decode');
  assert.strictEqual(cfg.bmpClosed,1,'hung-decode bitmap closed');
  assert.strictEqual(cfg.dec.closed,1,'hung-decode decoder closed');
  // hung createImageBitmap on frame 2 -> failed, image + first bitmap closed
  reset({frameCount:3,bmpHangAt:2});
  assert.deepStrictEqual(await pbDecodeFrames(null,300,gifBlob(3),1<<20),{failed:true},'hung bitmap');
  assert.strictEqual(cfg.imgClosed,2,'hung-bitmap images closed');
  assert.strictEqual(cfg.bmpClosed,1,'hung-bitmap first bitmap closed');
  // hung blob arrayBuffer -> failed
  reset({});
  const hungBlob={type:'image/gif',arrayBuffer:()=>new Promise(()=>{})};
  assert.deepStrictEqual(await pbDecodeFrames(null,300,hungBlob,1<<20),{failed:true},'hung arrayBuffer');
  // hung fetch body arrayBuffer -> failed; HTTP error -> failed
  reset({});
  global.fetch=async()=>({ok:true,headers:{get:()=>'image/webp'},arrayBuffer:()=>new Promise(()=>{})});
  assert.deepStrictEqual(await pbDecodeFrames('https://x/y.webp',300,null,1<<20),{failed:true},'hung fetch body');
  global.fetch=async()=>({ok:false,headers:{get:()=>''},arrayBuffer:async()=>new ArrayBuffer(0)});
  assert.deepStrictEqual(await pbDecodeFrames('https://x/y.webp',300,null,1<<20),{failed:true},'fetch 404');
  // oversize transient frame rejected before createImageBitmap
  reset({frameCount:2,w:5000,h:5000});
  assert.deepStrictEqual(await pbDecodeFrames(null,300,gifBlob(2),96*1024*1024),{failed:true},'oversize');
  assert.strictEqual(bmpCalls,0,'oversize never materialised');
  assert.strictEqual(cfg.imgClosed,1,'oversize image closed');
  // retained share cap still enforced (96MiB total split by caller)
  reset({frameCount:3});
  assert.deepStrictEqual(await pbDecodeFrames(null,300,gifBlob(3),1000),{failed:true},'retained cap');
  console.log('decode ok');
})().catch(e=>{console.error(e);process.exit(1);});
"""
        run = run_node(script)
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)


class RecorderAndDegraded(unittest.TestCase):
    def test_degraded_surfaced_and_recorder_cleanup(self):
        script = TIMER_CAP + """
let hangStop=false, trackStops=0, recStops=0;
const track={requestFrame(){},stop(){trackStops++;}};
const stream={getVideoTracks:()=>[track],getTracks:()=>[track]};
const scene={missing:'',
  urls:{banner:'u',frame:null,avatar:null,badge:'u2',mini:null,bubble:null},
  ims:{banner:{},frame:null,avatar:{},badge:{},mini:null,bubble:null},
  avatarBlob:null};
const pbExportScene=async()=>scene;
const pbDecodeFrames=async url=>url==='u'
  ?{frames:[{bmp:{close(){}},dur:100},{bmp:{close(){}},dur:100}],dur:200}
  :url==='u2'?{failed:true}:null;
const pbDrawCard=()=>{}, pbWmEmbedVideo=()=>{}, pbWmPayload=()=>[1], dbg=()=>{};
global.ImageDecoder=class{};
global.HTMLCanvasElement=function(){}; HTMLCanvasElement.prototype.captureStream=function(){};
global.MediaRecorder=class{
  static isTypeSupported(){return true;}
  constructor(){this.state='inactive';}
  start(){this.state='recording';this.ondataavailable({data:{size:10}});}
  stop(){recStops++;this.state='inactive';if(!hangStop)this.onstop();}
};
global.document={hidden:false,addEventListener(){},removeEventListener(){},
  createElement:tag=>tag==='canvas'
    ?{width:0,height:0,getContext:()=>({}),captureStream:()=>stream}
    :{click(){}}};
global.requestAnimationFrame=cb=>cb();
let pn=0; global.performance={now:()=>pn+=10000};
URL.createObjectURL=()=>'blob:x'; URL.revokeObjectURL=()=>{};
""" + VIDEO + """
(async()=>{
  const r=await downloadProfileVideo();
  assert.strictEqual(r.ok,true,'video ok');
  assert.deepStrictEqual(r.degraded,['badge'],'degraded layer named');
  assert.ok(trackStops>=1,'capture track stopped');
  // recorder that never fires onstop: stop timeout, still cleaned up
  hangStop=true; trackStops=0;
  const r2=await downloadProfileVideo();
  assert.strictEqual(r2.ok,false,'hung recorder fails, does not pin');
  assert.ok(trackStops>=1,'hung recorder track stopped');
  console.log('recorder ok');
})().catch(e=>{console.error(e);process.exit(1);});
"""
        run = run_node(script)
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)

    def test_partial_toast_i18n_five_languages(self):
        vals = re.findall(r"videoPartial:'([^']*)'", APP)
        self.assertEqual(len(vals), 5, vals)
        self.assertTrue(all(vals))
        self.assertIn("r.degraded&&r.degraded.length?t('videoPartial')", VIEWS)


class BadgeBannerAvatar(unittest.TestCase):
    def test_anim_paused_when_no_poster(self):
        self.assertIn("class=\"anim${bannerPoster?'':' anim-paused'}\"", PROFILE)
        self.assertIn("class=\"pb2-badgeImg anim${badgePoster?'':' anim-paused'}\"", PROFILE)

    def test_avatar_freeze_under_reduced_motion(self):
        script = TIMER_CAP + """
let still=true;
const saveData=()=>false;
const reduceMotion={get matches(){return still;}};
const animStill=()=>still;
const pbEffectiveAvatar=()=>'blob:avatar';
global.document={createElement:()=>({width:0,height:0,
  getContext:()=>({drawImage(){}}),toDataURL:()=>'data:image/png;base64,still'})};
""" + FREEZE + """
const img={dataset:{},complete:true,naturalWidth:200,naturalHeight:100,src:'blob:avatar',
  addEventListener(){}};
const root={querySelector:()=>img};
pbMaybeFreezeAvatar(root);
assert.strictEqual(img.src,'data:image/png;base64,still','frozen to still');
assert.strictEqual(img.dataset.pbFrozen,'1');
still=false;
const img2={dataset:{},complete:true,naturalWidth:200,naturalHeight:100,src:'blob:avatar',
  addEventListener(){}};
pbMaybeFreezeAvatar({querySelector:()=>img2});
assert.strictEqual(img2.src,'blob:avatar','animates when motion allowed');
console.log('freeze ok');
"""
        run = run_node(script)
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)


if __name__ == '__main__':
    unittest.main()
