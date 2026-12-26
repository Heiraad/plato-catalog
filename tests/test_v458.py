import pathlib, subprocess, unittest
R = pathlib.Path(__file__).resolve().parent.parent
HARNESS = r"""
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(process.argv[1],'utf8');
function extract(name,next){const s=src.indexOf(name);const e=src.indexOf(next,s);assert(s>=0&&e>s,name);return src.slice(s,e)}
const avatarFn=extract('async function avatarFileAnimated','\nasync function openAvatarEditor');
const avatarFileAnimated=new Function(avatarFn+';return avatarFileAnimated;')();
const file=b=>({arrayBuffer:async()=>new Uint8Array(b).buffer});
const str=s=>[...s].map(c=>c.charCodeAt(0));
(async()=>{
  // corrupt 24-byte WebP: chunk size 0xFFFFFFF8 made signed step zero (infinite loop)
  const webp=[...str('RIFF'),16,0,0,0,...str('WEBP'),...str('XXXX'),0xF8,0xFF,0xFF,0xFF];
  assert.strictEqual(await avatarFileAnimated(file(webp)),false,'corrupt webp terminates false');
  // corrupt PNG: chunk size 0xFFFFFFF4 made signed step zero
  const png=[0x89,...str('PNG'),13,10,26,10,0xFF,0xFF,0xFF,0xF4,...str('XXXX'),0,0,0,0];
  assert.strictEqual(await avatarFileAnimated(file(png)),false,'corrupt png terminates false');
  // valid animated WebP (ANIM chunk) and APNG (acTL 2 frames) still detected
  const animWebp=[...str('RIFF'),20,0,0,0,...str('WEBP'),...str('ANIM'),6,0,0,0,0,0,0,0,0,0];
  assert.strictEqual(await avatarFileAnimated(file(animWebp)),true,'animated webp');
  const apng=[0x89,...str('PNG'),13,10,26,10,0,0,0,8,...str('acTL'),0,0,0,2,0,0,0,0,0,0,0,0];
  assert.strictEqual(await avatarFileAnimated(file(apng)),true,'apng');
  const staticPng=[0x89,...str('PNG'),13,10,26,10,0,0,0,0,...str('IDAT'),0,0,0,0];
  assert.strictEqual(await avatarFileAnimated(file(staticPng)),false,'static png');

  // pbSwapArt rapid A(boot)->B(slow)->A(boot): stale B must not replace A
  const swapFn=extract('const pbArtTokens','\nfunction renderProfile');
  const pending=[];
  class FakeImage{set src(u){this._src=u;pending.push(this)} get src(){return this._src}}
  const bootImg={dataset:{bootArt:'A'},classList:{add(){}},getAttribute:()=>'A',complete:true,naturalWidth:10};
  const el={_html:'<img data-boot-art="A">',classList:{remove(){}},
    querySelector(sel){if(sel==='img[data-boot-art]')return this._html.includes('data-boot-art')?bootImg:null;return this._html.includes('<img')?{}:null},
    set innerHTML(v){this._html=v},get innerHTML(){return this._html}};
  const pbSwapArt=new Function('Image','watchAnim','saveData','reduceMotion','weservStatic',
    swapFn+';return pbSwapArt;')(FakeImage,()=>{},()=>false,{matches:false},u=>u);
  pbSwapArt(el,'<img src="B">',['B']);       // slow B preload starts
  pbSwapArt(el,'<img data-boot-art="A">',['A']); // rapid return to boot art A
  for(const im of pending)im.onload&&im.onload(); // B finishes late
  await new Promise(r=>setTimeout(r,20));
  assert(el.innerHTML.includes('data-boot-art="A"'),'stale B must not replace A: '+el.innerHTML);
  console.log('V458-OK');
})().catch(e=>{console.error(e);process.exit(1)});
"""
class V458(unittest.TestCase):
    def test_avatar_and_preview_token(self):
        p=subprocess.run(['node','-e',HARNESS,str(R/'assets/app-profile.js')],
                         capture_output=True,text=True,timeout=10)
        self.assertEqual(p.returncode,0,p.stdout+p.stderr)
        self.assertIn('V458-OK',p.stdout)
if __name__=='__main__':unittest.main()
