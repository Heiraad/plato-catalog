const fs=require('fs'),vm=require('vm'),assert=require('assert');
const root=process.argv[2],mode=process.argv[3]||'base';
const views=fs.readFileSync(root+'/assets/app-views.js','utf8'),app=fs.readFileSync(root+'/app.js','utf8');
const pick=(s,start,end)=>s.slice(s.indexOf(start),s.indexOf(end,s.indexOf(start)));
async function invalidData(){
 const nodes=new Map();const $=k=>{if(!nodes.has(k))nodes.set(k,{hidden:false,textContent:'',value:'',setAttribute(){},focus(){}});return nodes.get(k)};
 const classes=new Set();let errors=[];
 const ctx=vm.createContext({$,document:{body:{dataset:{},classList:{add(x){classes.add(x)}}}},location:{hash:''},fetch:async()=>({ok:true,json:async()=>({error:'shape-invalid response'})}),console:{error(e){errors.push(String(e))}},setTimeout:()=>0,dbg(){},scheduleAnim(){},renderEvents(){},state:{view:'catalog'},t:k=>k,initRunning:false,bindDone:true,viewBooted:false,DATA:null});
 vm.runInContext(pick(app,'const SAFE_URI_RE=','/* One cached formatter')+'\n'+pick(views,'async function init(){',"if('serviceWorker' in navigator"),ctx);
 await vm.runInContext('init()',ctx);
 const r={retryVisible:!$('#loadRetry').hidden,errorVisible:!$('#loadError').hidden,dataReady:classes.has('data-ready'),data:ctx.DATA,errors};
 assert.equal(errors.length,1);if(mode==='base'){assert.equal(r.retryVisible,false);assert.equal(r.dataReady,true)}else{assert.equal(r.retryVisible,true);assert.equal(r.dataReady,false);assert.equal(r.data,null)};return r;
}
async function cssFault(){
 let css=0,js=0;const ctx=vm.createContext({DATA:{},location:{hash:'#profile?share=1&user=Demo'},state:{view:'catalog'},profileLoaded:false,profileLoadPromise:null,profileJsOk:false,profileCssOk:false,loadProfilePart:async(kind)=>{if(kind==='css'){css++;if(css>=12)ctx.location.hash='';return false}js++;ctx.profileJsOk=true;return true},initAvatarEditor(){},toast(){},t:k=>k,document:{querySelector:()=>null},showProfileLoadError(){}});
 vm.runInContext(pick(views,'function loadProfile(){','/* v544: measure the sticky preview')+'\n'+pick(views,'function applyHash(bootOnly){','function syncOfflineBar'),ctx);
 vm.runInContext('applyHash()',ctx);await new Promise(r=>setImmediate(r));
 const r={cssAttempts:css,jsPartCalls:js,profileLoaded:ctx.profileLoaded};if(mode==='base')assert.equal(css,12);else assert.equal(css,2);return r;
}
(async()=>{console.log(JSON.stringify({mode,invalidData:await invalidData(),cssFailure:await cssFault()},null,2))})().catch(e=>{console.error(e);process.exit(1)});
