"""v558 candidate: behavioral tests for username, toast, settle scheduling.

CSS state is separately checked via actual local Chromium runs; no simulated
viewport is claimed as real Android IME/compositor evidence.
"""
import pathlib, subprocess, unittest
R=pathlib.Path(__file__).resolve().parents[1]

def read(p): return (R/p).read_text(encoding='utf-8')

JS=r"""
const fs=require('fs'),assert=require('assert/strict');
const app=fs.readFileSync('app.js','utf8'), views=fs.readFileSync('assets/app-views.js','utf8'), profile=fs.readFileSync('assets/app-profile.js','utf8');
const cleanLine=app.split('\n').find(s=>s.startsWith('const pbCleanUsername='));
const clean=new Function('PB_USERNAME_MAX',cleanLine+';return pbCleanUsername')(12);
assert.equal(clean('A_z9é فارسی!💡'), 'A_z9');assert.equal(clean('a'.repeat(13)),'a'.repeat(12));assert.equal(clean('ä۱你'), '');
const userStorage=app.slice(app.indexOf('function pbStoredUser(){'),app.indexOf('let pbUser=pbStoredUser();'));
let persisted;
const stored=new Function('store','PB_DEFAULT_USER','pbCleanUsername',userStorage+';return pbStoredUser')({get:k=>k==='plato-pb-user'?'Aé_9':true,set:(k,v)=>{persisted=v;return true}},'Username',clean);
assert.equal(stored(),'A_9');assert.equal(persisted,'A_9');
// Actual handler, including prefix/caret mapping and first warning.
let inputCb,notice=[],clock=5,writes=[],e={value:'',selectionStart:0,selectionEnd:0,selectionDirection:'none',addEventListener(k,f){assert.equal(k,'input');inputCb=f},setSelectionRange(s,t,d){this.selectionStart=s;this.selectionEnd=t;this.selectionDirection=d}};
const name={setAttribute(k,v){this[k]=v}},count={};const start=views.indexOf('let pbUsernameToastAt=-Infinity;'),end=views.indexOf("  $('#pbBio')?.addEventListener('input'",start);
const code=views.slice(start,end);
new Function('$','pbCleanUsername','pbTextFirstInput','performance','toast','t','store','PB_DEFAULT_USER','fmt','pbTextLen','PB_USERNAME_MAX','pbLightSave','pbGuardShared','let pbSharedView=false,pbUser="";'+code)(s=>({'#pbUsername':e,'#pbName':name,'#pbUsernameCount':count})[s],clean,()=>{}, {now:()=>clock},x=>notice.push(x),x=>x,{set:(k,v)=>{writes.push(v);return true}},'Username',String,s=>s.length,12,()=>{},()=>{});
e.value='aé_😀9Z';e.selectionStart=e.selectionEnd=3;inputCb({target:e});
assert.equal(e.value,'a_9Z');assert.equal(e.selectionStart,2);assert.equal(name.textContent,'a_9Z');assert.equal(name['aria-label'],'editSlot: a_9Z');assert.equal(notice.length,1);assert.equal(writes.at(-1),'a_9Z');
clock=50;e.value='!a_9Z';e.selectionStart=e.selectionEnd=1;inputCb({target:e});assert.equal(notice.length,1);assert.equal(e.selectionStart,0);
clock=2600;e.value='a_9Z!';e.selectionStart=e.selectionEnd=5;inputCb({target:e});assert.equal(notice.length,2);
assert.equal(writes.every(x=>/^[A-Za-z0-9_]*$/.test(x)),true);
// Exact toast event policy. Touch doesn't enter desktop hover, tapped focus isn't keyboard-visible.
const ts=app.indexOf('el.onpointerenter=e=>'),te=app.indexOf("\ndocument.addEventListener('pointerdown'",ts);
const handlers=app.slice(ts,te).replace(/}\s*$/,'');let pauses=0,resumes=0,desktop=false;
const el={contains:()=>true};
new Function('el','matchMedia','pauseToastTimer','resumeToastTimer','let toastHover=false,toastFocus=false;'+handlers)(el,()=>({matches:desktop}),()=>pauses++,()=>resumes++);
el.onpointerenter({pointerType:'touch'});el.onfocusin({target:{matches:()=>true}});assert.equal(pauses,0);
desktop=true;el.onpointerenter({pointerType:'touch'});el.onfocusin({target:{matches:()=>false}});assert.equal(pauses,0);
el.onpointerenter({pointerType:'mouse'});assert.equal(pauses,1);el.onpointerleave({pointerType:'mouse'});assert.equal(resumes,1);
el.onfocusin({target:{matches:()=>true}});assert.equal(pauses,2);el.onfocusout({relatedTarget:null});assert.equal(resumes,2);
// Exact settle function: multiple events cancel earlier timer, update at most once.
const ss=profile.indexOf('function settlePbKeyboardLayout(){'),se=profile.indexOf('function finishPbKeyboardClose(',ss);
let timerSeq=0,timers=new Map(),updates=0,removed=0;
const settleSource=profile.slice(ss,se);
const settle=new Function('setTimeout','clearTimeout','document','requestAnimationFrame','updatePbCompact','state','let pbKbSettleClassTimer=0,pbCompactAfterSettle=true,pbKeyboard=false;'+settleSource+';return settlePbKeyboardLayout')((f,ms)=>{assert.equal(ms,450);timers.set(++timerSeq,f);return timerSeq},id=>timers.delete(id),{body:{classList:{remove:x=>{assert.equal(x,'pb-kb-settle');removed++}}}},f=>f(),()=>updates++,{view:'profile'});
settle();settle();settle();assert.equal(timers.size,1);[...timers.values()][0]();assert.equal(updates,1);assert.equal(removed,1);
console.log('USERNAME-TOAST-SETTLE-OK');
"""
class V558Candidate(unittest.TestCase):
 def test_actual_js_policies(self):
  p=subprocess.run(['node','-e',JS],cwd=R,capture_output=True,text=True,timeout=10)
  self.assertEqual(p.returncode,0,p.stdout+p.stderr)
  self.assertIn('USERNAME-TOAST-SETTLE-OK',p.stdout)
 def test_share_preview_boundaries(self):
  app=read('app.js');v=read('assets/app-views.js');p=read('assets/app-profile.js')
  self.assertIn("pbUser=pbCleanUsername(q.get('user'))",v)
  self.assertIn('o.user=pbCleanUsername(pbUser)',p)
  self.assertIn('snapUser=pbCleanUsername(pbUser)',p)
  self.assertIn('pbCleanUsername(s.pbUser)',p)
  self.assertIn("String(pa.user).replace(/[^A-Za-z0-9_]/g,'')",read('index.html'))
  for l in ('en','fa','ar','es','fr'):self.assertIn(f'Object.assign(I18N.{l},{{usernameChars:',app)
 def test_css_and_native_guards(self):
  css=read('assets/styles-profile.css');p=read('assets/app-profile.js')
  tail=css.split('v558 candidate: opaque compact surface only')[1]
  self.assertIn('background:#0f1015!important;border-color:rgba(255,255,255,.12)!important',tail)
  self.assertIn('backdrop-filter:none!important',tail)
  self.assertIn('position:static!important;top:auto!important',tail)
  self.assertIn('top:calc(8px + env(safe-area-inset-top))!important',tail)
  self.assertNotIn('translateZ(',tail)
  self.assertNotIn('pbByFinger',p)
  self.assertIn("if(pbIdentityField(el))return;",p)
  self.assertIn('interactive-widget=resizes-content',read('index.html'))
if __name__=='__main__':unittest.main()
