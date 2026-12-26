const fs=require('fs'),vm=require('vm'),assert=require('assert');
const root=process.argv[2];
const views=fs.readFileSync(root+'/assets/app-views.js','utf8'),profile=fs.readFileSync(root+'/assets/app-profile.js','utf8');
const pick=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const SAFE_URI_RE=/^[A-Za-z0-9][A-Za-z0-9_.-]*(\/[A-Za-z0-9][A-Za-z0-9_.-]*)*$/;
(async()=>{
 const c=vm.createContext({fetchJsonTimeout:async()=>({error:'malformed 200'}),dbg(){},SAFE_URI_RE});
 vm.runInContext(pick(profile,'let PB_ASSETS=null','function skinItemId'),c);
 assert.equal(await vm.runInContext('loadPbAssets()',c),null);
 const valid={banner:{},frame:{},bubble:{},badge:{}};
 const c2=vm.createContext({fetchJsonTimeout:async()=>valid,dbg(){},SAFE_URI_RE});
 vm.runInContext(pick(profile,'let PB_ASSETS=null','function skinItemId'),c2);
 assert.equal(await vm.runInContext('loadPbAssets()',c2),valid);
 let requests=0;
 const d=vm.createContext({fetchJsonTimeout:async()=>{requests++;return {error:'malformed 200'}},detailCache:new Map(),detailShardCache:new Map(),detailShardPromises:new Map(),current:null,SAFE_URI_RE});
 vm.runInContext(pick(views,'function applyDetail(it,d){','let TYPE_SLUGS=null'),d);
 await vm.runInContext("ensureDetails(['19542'])",d);
 await vm.runInContext("ensureDetails(['19542'])",d);
 assert.equal(requests,4); /* shard+fallback, retried on reopen */
 assert.equal(d.detailCache.has('19542'),false);
 assert.equal(d.detailShardCache.size,0);
 let emptyReq=0;
 const e=vm.createContext({fetchJsonTimeout:async()=>{emptyReq++;return {}},detailCache:new Map(),detailShardCache:new Map(),detailShardPromises:new Map(),current:null,SAFE_URI_RE});
 vm.runInContext(pick(views,'function applyDetail(it,d){','let TYPE_SLUGS=null'),e);
 await vm.runInContext("ensureDetails(['19542'])",e);
 assert.equal(emptyReq,1);assert.equal(e.detailShardCache.size,1);
 console.log('secondary data ok');
})().catch(e=>{console.error(e);process.exit(1)});
