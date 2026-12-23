import pathlib, subprocess, unittest
R=pathlib.Path(__file__).resolve().parent.parent
HARNESS=r"""
const fs=require('fs'),assert=require('assert');
const app=fs.readFileSync(process.argv[1],'utf8');
const s=app.indexOf('const fitQueue'),e=app.indexOf('/* Fit targets are only ever',s);
assert(s>0&&e>s,'queueFitTitles block found');
// fake timers + rAF so multiplication is countable
let timers=new Map(),nextId=1,rafs=[];
global.setTimeout=(fn,ms)=>{const id=nextId++;timers.set(id,{fn,ms});return id};
global.clearTimeout=id=>timers.delete(id);
global.requestAnimationFrame=fn=>{rafs.push(fn);return rafs.length};
let bodyQueries=0;
global.document={body:{nodeType:1,matches:()=>false,
  querySelectorAll:()=>{bodyQueries++;return[]}}};
const api=new Function(app.slice(s,e)+
  ';return{queueFitTitles,setFast:v=>{gridFastUntil=v}}')();
const el=()=>({nodeType:1,matches:()=>true,querySelectorAll:()=>[]});
// fast fling: 5 queue+rAF rounds must leave exactly ONE pending retry timer
api.setFast(performance.now()+10000);
for(let i=0;i<5;i++){api.queueFitTitles(el());
  assert.strictEqual(rafs.length,1,'one rAF per round');rafs.shift()();}
assert.strictEqual(timers.size,1,
  'retry timers multiplied: '+timers.size+' pending after 5 fling rounds');
// v464 deadline: timer waits until gridFastUntil, not a fixed 90ms
const pending=[...timers.values()][0];
assert(pending.ms>9000,'retry delay reaches deadline, got '+pending.ms);
// firing before the deadline: exactly 0 body scans, one timer rescheduled
timers.clear();pending.fn();
assert.strictEqual(bodyQueries,0,'scans before deadline must be 0, got '+bodyQueries);
assert.strictEqual(timers.size,1,'one rescheduled timer before deadline');
// after the deadline: exactly 1 body scan, no timer left
api.setFast(0);
const last=[...timers.values()][0];timers.clear();last.fn();
assert.strictEqual(bodyQueries,1,'scans after deadline must be 1, got '+bodyQueries);
assert.strictEqual(timers.size,0,'no timer after final scan');
// settled: fit path runs, no retry timer scheduled
api.setFast(0);
api.queueFitTitles({nodeType:1,matches:()=>true,querySelectorAll:()=>[],
  isConnected:false,classList:{contains:()=>false}});
rafs.shift()();
assert.strictEqual(timers.size,0,'no retry timer when settled');
console.log('V463-OK');
"""
class V463(unittest.TestCase):
    def test_fit_retry_timer_not_multiplied(self):
        p=subprocess.run(['node','-e',HARNESS,str(R/'app.js')],
                         capture_output=True,text=True,timeout=15)
        self.assertEqual(p.returncode,0,p.stdout+p.stderr)
        self.assertIn('V463-OK',p.stdout)
if __name__=='__main__':unittest.main()
