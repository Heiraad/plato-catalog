import re
import pathlib,unittest,subprocess,json
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V531Tests(unittest.TestCase):
 def test_validator_wired_before_byid(self):
  v=read('assets/app-views.js')
  self.assertIn('validateItemsData(candidate);',v)
  self.assertLess(v.index('validateItemsData(candidate);'),v.index('DATA=candidate;'))
  self.assertLess(v.index('validateItemsData(candidate);'),v.index('byId=new Map'))
  a=read('app.js');self.assertIn('function validateItemsData(d){',a)
 def test_validator_behavior(self):
  script="""
const fs=require('fs');const src=fs.readFileSync('app.js','utf8');
eval(src.slice(src.indexOf('const SAFE_URI_RE'),src.indexOf('/* One cached formatter')));
const d=JSON.parse(fs.readFileSync('data/items.json','utf8'));
if(validateItemsData(d)!==true)process.exit(2);
const bads=[x=>x.items[0][2]=99,x=>x.items[1][0]=x.items[0][0],x=>x.meta.count=1,
 x=>x.items[0][6]='https://evil/x.webp',x=>x.items[0][3]=-5,x=>x.items[0][7]=99,
 x=>{x.items[0].push(1);x.items[0][4]=1},x=>x.types[0]=5];
for(const f of bads){const c=JSON.parse(JSON.stringify(d));f(c);
 try{validateItemsData(c);process.exit(3)}catch(e){}}
console.log('VALIDATOR-OK')"""
  r=subprocess.run(['node','-e',script],cwd=R,capture_output=True,text=True)
  self.assertIn('VALIDATOR-OK',r.stdout,r.stdout+r.stderr)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v531: audit P2-03',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
