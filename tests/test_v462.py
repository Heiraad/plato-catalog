import pathlib, subprocess, unittest
R=pathlib.Path(__file__).resolve().parent.parent
HARNESS=r"""
const fs=require('fs'),assert=require('assert');
const views=fs.readFileSync(process.argv[1],'utf8')+fs.readFileSync(process.argv[3],'utf8'),sw=fs.readFileSync(process.argv[2],'utf8'); /* v538 lazy split */
// modal guards include report + avatar (+dark confirm) in tbOnScroll and Tab reveal
const tb=views.slice(views.indexOf('function tbOnScroll'),views.indexOf("addEventListener('scroll',tbOnScroll"));
assert(tb.includes("$('#reportCenter')")&&tb.includes("$('#avatarEditor')"),'tbOnScroll modal guard');
const tab=views.slice(views.indexOf("document.addEventListener('keydown',e=>{\n  if(e.key!=='Tab'"));
assert(tab.slice(0,600).includes("$('#reportCenter')"),'Tab reveal modal guard');
// duplicate canvas release removed
assert(!views.includes("cv.width=0;cv.height=0;\n    cv.width=0;cv.height=0;"),'duplicate cv release');
// avatar: large file reads slice first, inconclusive falls back to full
const s=views.indexOf('async function avatarFileAnimated'),e=views.indexOf('\nasync function openAvatarEditor',s);
const fn=new Function(views.slice(s,e)+';return avatarFileAnimated;')();
const str=x=>[...x].map(c=>c.charCodeAt(0));
function fakeFile(bytes){return{size:bytes.length,
  slice:(a,b)=>({arrayBuffer:async()=>new Uint8Array(bytes.slice(a,b)).buffer}),
  arrayBuffer:async()=>new Uint8Array(bytes).buffer}}
(async()=>{
  // large static PNG (acTL absent, IDAT early) + padding: conclusive from slice
  const png=[0x89,...str('PNG'),13,10,26,10,0,0,0,0,...str('IDAT'),0,0,0,0,...new Array(400000).fill(0)];
  let reads=[];const f=fakeFile(png);const origSlice=f.slice;
  f.slice=(a,b)=>{reads.push(['slice',a,b]);return origSlice(a,b)};
  f.arrayBuffer=async()=>{reads.push(['full']);return new Uint8Array(png).buffer};
  assert.strictEqual(await fn(f),false);
  assert(reads.length===1&&reads[0][0]==='slice','large conclusive file uses slice only: '+JSON.stringify(reads));
  // animated WebP still detected; corrupt still false
  const anim=[...str('RIFF'),20,0,0,0,...str('WEBP'),...str('ANIM'),6,0,0,0,0,0,0,0,0,0];
  assert.strictEqual(await fn(fakeFile(anim)),true);
  const corrupt=[...str('RIFF'),16,0,0,0,...str('WEBP'),...str('XXXX'),0xF8,0xFF,0xFF,0xFF];
  assert.strictEqual(await fn(fakeFile(corrupt)),false);
  // trim byte scan gated when cache too small to exceed byte cap
  assert(/keys\.length>=27/.test(sw),'trim scan small-cache gate');
  console.log('V462-OK');
})().catch(e=>{console.error(e);process.exit(1)});
"""
class V462(unittest.TestCase):
    def test_followup(self):
        p=subprocess.run(['node','-e',HARNESS,str(R/'assets/app-profile.js'),str(R/'sw.js'),str(R/'assets/app-views.js')],
                         capture_output=True,text=True,timeout=15)
        self.assertEqual(p.returncode,0,p.stdout+p.stderr);self.assertIn('V462-OK',p.stdout)
if __name__=='__main__':unittest.main()
