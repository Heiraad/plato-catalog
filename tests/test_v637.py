import pathlib,subprocess,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V637(unittest.TestCase):
 def test_watermark_wired_into_png_and_video(self):
  prof=(R/'assets/app-profile.js').read_text()
  for s in ['function pbWmEmbedData','function pbWmDecodeData','pbWmEmbedCanvas(cv); /* v637',
            'pbWmEmbedCanvas(cv,wmPayload)','pbPngMeta(blob)']:
   self.assertIn(s,prof)
  self.assertTrue((R/'tools/verify_watermark.py').exists())
 def test_roundtrip_resize_and_noise(self):
  js=r'''
const fs=require('fs');const src=fs.readFileSync('assets/app-profile.js','utf8');
eval(src.slice(src.indexOf('/*WM-BEGIN*/'),src.indexOf('/*WM-END*/')));
const W=1080,H=1007,data=new Uint8ClampedArray(W*H*4);
let s=7;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};
for(let i=0;i<data.length;i+=4){data[i]=rnd()*255;data[i+1]=rnd()*255;data[i+2]=rnd()*255;data[i+3]=255}
const before=Uint8ClampedArray.from(data);
pbWmEmbedData(data,W,H,pbWmPayload(1798650000000));
let maxd=0;for(let i=0;i<data.length;i++)maxd=Math.max(maxd,Math.abs(data[i]-before[i]));
const w2=W>>1,h2=H>>1,small=new Uint8ClampedArray(w2*h2*4);
for(let y=0;y<h2;y++)for(let x=0;x<w2;x++)for(let c=0;c<4;c++){let a=0;
 for(const dy of[0,1])for(const dx of[0,1])a+=data[((2*y+dy)*W+2*x+dx)*4+c];
 small[(y*w2+x)*4+c]=a/4}
const noisy=Uint8ClampedArray.from(data);
for(let i=2;i<noisy.length;i+=4)noisy[i]+=Math.round((rnd()-.5)*6);
console.log(JSON.stringify({maxd,exact:!!pbWmDecodeData(data,W,H),
 half:!!pbWmDecodeData(small,w2,h2),noisy:!!pbWmDecodeData(noisy,W,H)}));
'''
  out=subprocess.run(['node','-e',js],cwd=R,capture_output=True,text=True,timeout=120)
  self.assertEqual(out.returncode,0,out.stderr)
  import json;res=json.loads(out.stdout)
  self.assertLessEqual(res['maxd'],5)  # invisible: blue channel only, <=5/255
  self.assertTrue(res['exact'] and res['half'] and res['noisy'],res)
if __name__=='__main__':unittest.main()
