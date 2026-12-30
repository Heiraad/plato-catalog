import pathlib,subprocess,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class SortKeys(unittest.TestCase):
 def test_sort_click_closes_behavioural(self):
  js=r'''
const fs=require('fs');const src=fs.readFileSync('assets/app-views.js','utf8');
const i=src.indexOf("b.addEventListener('click',e=>{ /* v661");
if(i<0)throw new Error('handler signature missing');
const seg=src.slice(i,src.indexOf('\n      });',i)+9);
let handler,closed=null,changed=0;
const b={addEventListener:(t,f)=>handler=f};
const sel={value:'new',dispatchEvent:()=>changed++};
const opt={value:'price'};const Event=class{constructor(t){this.type=t}};
const close=v=>closed=v;let kbNav=true;
eval(seg);
handler({detail:0});
if(sel.value!=='price'||changed!==1||closed!==true)throw new Error(JSON.stringify({v:sel.value,changed,closed}));
kbNav=false;handler({detail:1});
if(closed!==false)throw new Error('pointer click must not restore focus');
console.log('sort click ok');'''
  r=subprocess.run(['node','-e',js],cwd=R,capture_output=True,text=True)
  self.assertEqual(r.returncode,0,r.stderr)
 def test_shortcuts_off_and_modifier_guard(self):
  v=(R/'assets/app-views.js').read_text()
  self.assertIn("localStorage.getItem('plato-keys-off')",v)
  self.assertIn("e.key==='/'&&!typing&&!keysOff&&!e.ctrlKey&&!e.metaKey&&!e.altKey",v)
  self.assertIn("keysOff?t('keysOn'):t('keysOff')",v)
  a=(R/'app.js').read_text()
  for lang in ('en','fa','es','fr','ar'):
   self.assertIn(f"I18N.{lang},{{keysOff:",a)
if __name__=='__main__':unittest.main()
