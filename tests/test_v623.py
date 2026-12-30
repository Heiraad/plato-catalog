import json,pathlib,subprocess,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V623(unittest.TestCase):
 def test_all_id_color_labels_readable(self):
  s=(R/'assets/app-profile.js').read_text()
  fn=s[s.index('function pbLabelColor'):s.index('function loadPbColors')]
  colors=json.loads((R/'data/id-colors.json').read_text())
  js=fn+"""
const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const bg=lum('#0a0a0c');let bad=0;
for(const h of JSON.parse(process.argv[1])){const l=pbLabelColor(h);if((lum(l)+.05)/(bg+.05)<4.5)bad++}
console.log(bad)"""
  out=subprocess.run(['node','-e',js,json.dumps([c for _,c in colors])],capture_output=True,text=True)
  self.assertEqual(out.returncode,0,out.stderr)
  self.assertEqual(out.stdout.strip(),'0')
if __name__=='__main__':unittest.main()
