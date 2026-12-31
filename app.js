'use strict';
function dbg(m){if(location.search.includes('debug')||location.hash.includes('debug'))console.debug('[plato]',m)}
/* v433 hybrid report center: automatic debug capture is local-only.
   Nothing is sent anywhere. The ring buffer keeps at most 20 errors
   and 20 generic actions in sessionStorage so a report can attach
   version/browser/page context without the user hunting for it.
   No search text, username, bio, avatar, cart contents or profile
   values are ever recorded. */
const SITE_VERSION=(document.querySelector('meta[name="platodex-version"]')||{}).content||'v0'; /* v609: version lives in index meta so app.js bytes/hash stay stable across releases */
const DEBUG_KEY='platodex-debug-v1';
const debugClip=(v,n)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
let debugLog={errors:[],actions:[]};
/* v569 audit P3: sessionStorage is untrusted. A corrupted entry
   (null, string, bad timestamp/count, oversized text) must not break
   the report center or a later debugError/debugAction call, so every
   restored entry is rebuilt from clipped, typed fields only. */
function debugClean(saved){
  if(!saved||typeof saved!=='object')return{errors:[],actions:[]};
  const at=v=>{const n=Number(v);return Number.isFinite(n)&&n>0?Math.min(n,Date.now()+86400000):0};
  const errors=(Array.isArray(saved.errors)?saved.errors:[]).filter(e=>e&&typeof e==='object').map(e=>({at:at(e.at),kind:debugClip(e.kind||'error',40)||'error',message:debugClip(e.message,300),detail:debugClip(e.detail,700),count:Math.max(1,Math.min(999,Number(e.count)||1))})).filter(e=>e.at&&e.message).slice(-20);
  const actions=(Array.isArray(saved.actions)?saved.actions:[]).filter(a=>a&&typeof a==='object').map(a=>({at:at(a.at),name:debugClip(a.name,80)})).filter(a=>a.at&&a.name).slice(-20);
  return{errors,actions};
}
try{debugLog=debugClean(JSON.parse(sessionStorage.getItem(DEBUG_KEY)||'null'))}catch(e){}
function debugSave(){try{sessionStorage.setItem(DEBUG_KEY,JSON.stringify(debugLog))}catch(e){}}
function debugError(kind,message,detail){
  const msg=debugClip(message||'Unknown error',300);if(!msg)return;
  const now=Date.now(),last=debugLog.errors[debugLog.errors.length-1];
  if(last&&last.kind===kind&&last.message===msg&&now-last.at<2000){last.count=(last.count||1)+1;last.at=now;debugSave();return}
  debugLog.errors.push({at:now,kind,message:msg,detail:debugClip(detail,700),count:1});
  debugLog.errors=debugLog.errors.slice(-20);debugSave();
}
function debugAction(name){
  const clean=debugClip(name,80);if(!clean)return;
  const now=Date.now(),last=debugLog.actions[debugLog.actions.length-1];
  if(last&&last.name===clean&&now-last.at<800)return;
  debugLog.actions.push({at:now,name:clean});debugLog.actions=debugLog.actions.slice(-20);debugSave();
}
window.addEventListener('error',e=>{
  const target=e.target;
  if(target&&target!==window&&target.tagName){
    if(target.tagName==='SCRIPT'||target.tagName==='LINK'){
      let src='';try{src=new URL(target.src||target.href,location.href).pathname}catch(err){}
      debugError('resource','Failed to load '+target.tagName.toLowerCase(),src);
    }
    return;
  }
  dbg('ERROR '+e.message+' @'+e.filename+':'+e.lineno);
  let file='';try{file=e.filename?new URL(e.filename,location.href).pathname:''}catch(err){}
  debugError('error',e.message,[file,e.lineno&&e.lineno+':'+(e.colno||0),e.error&&e.error.stack].filter(Boolean).join(' '));
},true);
window.addEventListener('unhandledrejection',e=>{
  const reason=e.reason;dbg('REJECT '+(reason&&reason.message||reason));
  debugError('rejection',reason&&reason.message||reason,reason&&reason.stack);
});
const nativeConsoleError=console.error.bind(console);
console.error=(...args)=>{try{const first=args.find(a=>a instanceof Error)||args[0];
  debugError('console',first&&first.message||first,first&&first.stack)}catch(e){}
  nativeConsoleError(...args)};
/* PlatoDex — vanilla JS, no build step.
   Item tuple: [id,name,typeIdx,price,currency(0 Coins,1 Pips),flagsMask,imageUri,hueIdx,animated,dualPrice?]
   dualPrice (index 9, optional, dual-currency items only) is the
   second price, in the other currency. Item info/audio live in
   the data/details shards, not in this tuple. */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
/* v520 dropdown touch scroll (owner report: dragging inside the
   profile sort menu selected an option instead of scrolling).
   A press that moves >8px, is cancelled by the browser taking over
   the scroll, or actually scrolls the menu is a scroll gesture:
   swallow the click that ends it. A short tap and keyboard
   activation (detail 0) still select. Applied to every custom
   dropdown/popover: sort, language, audio, star-skin, ID colour. */
function guardMenuTap(menu){
  if(!menu||menu.dataset.tapGuard)return; menu.dataset.tapGuard='1';
  let start=null,suppressUntil=0;
  menu.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    start={id:e.pointerId,x:e.clientX,y:e.clientY,top:menu.scrollTop,left:menu.scrollLeft,moved:false};
  },{passive:true,capture:true});
  menu.addEventListener('pointermove',e=>{
    if(start&&e.pointerId===start.id&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)start.moved=true;
  },{passive:true,capture:true});
  const finish=e=>{
    if(!start||e.pointerId!==start.id)return;
    if(start.moved||e.type==='pointercancel'||menu.scrollTop!==start.top||menu.scrollLeft!==start.left)
      suppressUntil=performance.now()+700;
    start=null;
  };
  menu.addEventListener('pointerup',finish,{passive:true,capture:true});
  menu.addEventListener('pointercancel',finish,{passive:true,capture:true});
  menu.addEventListener('scroll',()=>{
    if(start&&(menu.scrollTop!==start.top||menu.scrollLeft!==start.left))start.moved=true;
  },{passive:true,capture:true});
  menu.addEventListener('click',e=>{
    if(e.detail>0&&performance.now()<suppressUntil){
      e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();suppressUntil=0;
    }
  },true);
}
/* v232: v231 warnings cleanup finalized by owner. Tab text without
   mix-blend (axe contrast), resized static card images, fewer
   initial cards (DOM + mobile CPU) are permanent. */
const pageSize=()=>matchMedia('(max-width:700px)').matches?24:36; const CART_MAX=200;
const FLAG_DEFS=[[1,'New'],[2,'Discounted'],[4,'Rare'],[8,'Tournament'],[16,'Ranked'],[32,'Event']];
const HUE_COLORS={white:'#f5f5f5',black:'#151515',grey:'#8a8a8a',red:'#c8102e',orange:'#e07b24',yellow:'#e8c832','yellow-green':'#9acD32',green:'#1e9e5a',cyan:'#22b8cf',blue:'#2b5cff',purple:'#7c5cff',pink:'#ef6fb0',unknown:'#555'};
let DATA=null, ITEMS=[], byId=new Map(), filtered=[], shown=0, current=null;
const state={q:'',types:new Set(),currency:'',min:'',max:'',flags:new Set(),hues:new Set(),animated:false,sort:'new',sortRev:false,view:'catalog'};
let catalogStale=false; /* language changed in profile: rebuild catalog on return, not hidden */
const store={
  get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
};
const arrStore=k=>{const v=store.get(k,[]);return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]};
/* v504: Hype denominations merged; old split/Daily-Quest ids resolve
   to the one dual-currency card so saved carts and deep links survive. */
const ITEM_ALIASES={'888002':'888001','888020':'888001','888021':'888001','888004':'888003','888006':'888005','888008':'888007','888010':'888009','888012':'888011','888014':'888013'};
const canonicalId=id=>ITEM_ALIASES[id]||id;
let cart=[...new Set(arrStore('plato-cart').map(canonicalId))].slice(0,CART_MAX);
let cartSet=new Set(cart); const refreshCartSet=()=>{cartSet=new Set(cart)};
const PB_DEFAULT_BADGE=''; /* badge slot empty by default; Gold Star 450 is the star-row asset */
const PB_GOLD_STAR='badges/iap_badge_goldstarsparkle_54x54.webp'; /* item 450 */
const PB_DEFAULT_COLOR='#ffffff'; /* white ID */
const PB_DEFAULT_AVATAR='assets/default-avatar.jpg'; /* neutral portrait so frame preview reads like a real pfp */
store.set('plato-pb-sample-avatar',''); /* v481: samples reverted, clear saved choice */
/* v479 in-app browser detection (Arcade warned statically for everyone;
   improved: only real in-app webviews get the notice). Plato app,
   Android WebView (; wv), iOS WKWebView (AppleWebKit, no Safari token,
   not Chrome/Firefox iOS), and common social in-app browsers. */
function isInAppBrowser(ua){
  ua=String(ua||'');
  if(/Plato\//i.test(ua)||/;\s*wv\)/.test(ua))return true;
  if(/FBAN|FBAV|Instagram|Line\/|Twitter|MicroMessenger|Snapchat/i.test(ua))return true;
  if(/(iPhone|iPad|iPod)/.test(ua)&&/AppleWebKit/.test(ua)&&!/Safari\//.test(ua)&&!/CriOS|FxiOS/.test(ua))return true;
  return false;
} /* neutral portrait so frame preview reads like a real pfp */
const PB_USERNAME_MAX=12,PB_BIO_MAX=150;
/* v352: limits count user-perceived characters, so truncating an old
   saved/shared value never splits an emoji or combining sequence. */
let pbSegmenter=null;try{pbSegmenter=new Intl.Segmenter(undefined,{granularity:'grapheme'})}catch{}
function pbGraphemes(v){const s=String(v??'');try{return [...pbSegmenter.segment(s)].map(z=>z.segment)}catch{return [...s]}}
function pbClip(v,max){const s=String(v??'');if(!pbSegmenter)return [...s].slice(0,max).join('');
  let out='',n=0;for(const z of pbSegmenter.segment(s)){if(n++>=max)break;out+=z.segment}return out} /* v461: early break, huge paste cannot allocate every grapheme */
function pbTextLen(v){return pbGraphemes(v).length}
/* Stored profile is untrusted (old versions, manual edits, other tabs):
   normalise every field to its real type/range once, here, so render and
   PNG export never meet a non-string bio or an out-of-range star count. */
/* v532 audit P3: strip bidi overrides/isolates + C0 controls from
   user/bio text (shared links are untrusted; spoofable display name). */
const pbCleanText=v=>String(v??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'');
/* v558: all username boundaries use the Plato ASCII alphabet. */
const pbCleanUsername=v=>String(v??'').replace(/[^A-Za-z0-9_]/g,'').slice(0,PB_USERNAME_MAX);
function sanitizeProfile(v){
  const o=v&&typeof v==='object'&&!Array.isArray(v)?v:{};
  const id=x=>typeof x==='string'&&/^\d{1,12}$/.test(x)?x:'';
  return {banner:id(o.banner),frame:id(o.frame),bubble:id(o.bubble),
    badge:id(o.badge),
    stars:Number.isFinite(+o.stars)&&o.stars!==null&&o.stars!==''?Math.max(0,Math.min(5,Math.round(+o.stars))):0, /* v534: no stars by default */
    starskin:typeof o.starskin==='string'&&/^[a-z0-9-]{0,40}$/.test(o.starskin)?o.starskin:'', /* v673 whitelist shape */
    color:/^#[0-9a-f]{6}$/i.test(o.color||'')?o.color:PB_DEFAULT_COLOR,
    colorName:typeof o.colorName==='string'&&pbCleanText(o.colorName).trim()?pbCleanText(o.colorName).slice(0,60):'Default White', /* v673 */
    bio:typeof o.bio==='string'?pbClip(pbCleanText(o.bio),PB_BIO_MAX):''};
}
const pbStoredProfile=store.get('plato-profile',{});let profile=sanitizeProfile(pbStoredProfile);if(JSON.stringify(profile)!==JSON.stringify(pbStoredProfile))store.set('plato-profile',profile);
/* Single defaults check: only repair legacy defaults, never reset a
   custom colour/star choice (old v83/v88 resets removed). */
if(!store.get('plato-pb-defaults-v127',false)){
  if(!profile.color||String(profile.color).toLowerCase()==='#f2f0e6')profile.color=PB_DEFAULT_COLOR;
  if(profile.badge==='450'&&!store.get('plato-pb-defaults-v82',false))profile.badge='';
  store.set('plato-profile',profile);store.set('plato-pb-defaults-v127',true);
}
const PB_DEFAULT_USER='Username';
/* The username field itself starts empty and shows Username as its
   placeholder. PB_DEFAULT_USER is only the preview, PNG and share
   fallback. One-time migration clears the exact auto-saved defaults
   ('Heiraad' from before v160 and 'Username' from v160 to v284) so
   existing devices get the empty field too. A custom name typed later,
   including Username itself, is kept after this migration. */
function pbStoredUser(){
  const v=store.get('plato-pb-user',null);
  if(!store.get('plato-pb-empty-user-v285',false)){
    const user=(typeof v!=='string'||v==='Heiraad'||v===PB_DEFAULT_USER)?'':pbCleanUsername(v);
    store.set('plato-pb-user',user);store.set('plato-pb-empty-user-v285',true);
    return user;
  }
  const user=typeof v==='string'?pbCleanUsername(v):'';if(user!==v)store.set('plato-pb-user',user);return user;
}
let pbUser=pbStoredUser();
const PB_AVATAR_IDB='idb:avatar'; /* marker: big GIF lives in IndexedDB */
let pbAvatar=store.get('plato-pb-avatar',''); if(typeof pbAvatar!=='string'||(pbAvatar&&pbAvatar!==PB_AVATAR_IDB&&!/^data:image\//.test(pbAvatar)))pbAvatar='';
const pbAvatarInIdb=pbAvatar===PB_AVATAR_IDB; if(pbAvatarInIdb)pbAvatar='';
let pbAvatarVer=0, pbAvatarReq=0, pbAvatarBlob=null, pbAvatarSourceBlob=null; /* original upload retained for re-edit, separate from cropped avatar */ /* async avatar race guard; big animated avatar is a Blob + object URL, never a multi-MB base64 string in heap/IDB */
function setPbAvatar(v,blob,source){if(typeof v!=='string'||(v&&!/^(data:image\/|blob:)/.test(v)))v='';if(pbAvatar&&pbAvatar.startsWith('blob:')&&pbAvatar!==v&&!(typeof pbAvatarRegistry!=='undefined'&&[...pbAvatarRegistry.values()].some(e=>e.url===pbAvatar)))URL.revokeObjectURL(pbAvatar); /* v430 audit: undo history still references the old blob URL */pbAvatarBlob=(v&&blob instanceof Blob)?blob:null;if(arguments.length>=3)pbAvatarSourceBlob=(v&&source instanceof Blob)?source:null;if(!v)pbAvatarSourceBlob=null;if(v!==pbAvatar){pbAvatar=v;pbAvatarVer++}}
function setPbAvatarBlob(blob){setPbAvatar(URL.createObjectURL(blob),blob)} /* version, not the huge string, goes in render signatures */
function idbKv(mode,fn){return new Promise((res,rej)=>{try{
  const rq=indexedDB.open('plato-catalog',1);
  rq.onupgradeneeded=()=>rq.result.createObjectStore('kv');
  rq.onerror=()=>rej(rq.error); rq.onblocked=()=>rej(new Error('idb blocked'));
  rq.onsuccess=()=>{const db=rq.result,tx=db.transaction('kv',mode),st=tx.objectStore('kv');
    const r=fn(st); tx.oncomplete=()=>{db.close();res(r&&r.result)};
    tx.onerror=()=>{db.close();rej(tx.error)}; tx.onabort=()=>{db.close();rej(tx.error||new Error('idb abort'))}};
}catch(e){rej(e)}})}
const idbSet=(k,v)=>idbKv('readwrite',st=>st.put(v,k));
const idbGet=k=>idbKv('readonly',st=>st.get(k));
const idbDel=k=>idbKv('readwrite',st=>st.delete(k)).catch(()=>{});
/* Legacy avatar migration: fetch(data:) is blocked by our CSP
   (connect-src has no data:), so decode the base64 by hand. */
function dataUrlToBlob(u){
  const m=/^data:([^;,]+)(;base64)?,([\s\S]*)$/.exec(u); if(!m)return null;
  try{
    if(!m[2])return new Blob([decodeURIComponent(m[3])],{type:m[1]});
    const bin=atob(m[3].replace(/\s/g,'')),bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    return new Blob([bytes],{type:m[1]});
  }catch{return null}
}
async function saveAvatar(){
  if(!pbAvatar){store.set('plato-pb-avatar','');await Promise.all([idbDel('avatar'),idbDel('avatar-source')]);return true} /* v425: removal is not done until IDB delete lands, else a fast reload resurrects it */
  if(pbAvatarSourceBlob){try{await idbSet('avatar-source',pbAvatarSourceBlob)}catch{}}else await idbDel('avatar-source'); /* v410: await source too, closing the tab right after Apply must not lose re-edit original */
  if(!pbAvatarBlob&&pbAvatar.length<3000000&&store.set('plato-pb-avatar',pbAvatar)){await idbDel('avatar');return true}
  try{await idbSet('avatar',pbAvatarBlob||pbAvatar);return store.set('plato-pb-avatar',PB_AVATAR_IDB)}
  catch{return false} /* stays in memory for this session */
}
if(pbAvatarInIdb){const req=pbAvatarReq;idbGet('avatar').then(async v=>{if(req!==pbAvatarReq)return;
  if(v instanceof Blob&&v.size)setPbAvatarBlob(v);
  else if(typeof v==='string'&&/^data:image\//.test(v)){setPbAvatar(v);try{const b=dataUrlToBlob(v);if(b&&req===pbAvatarReq&&pbAvatar===v){setPbAvatarBlob(b);saveAvatar()}}catch{}}
  else return;
  if(state.view==='profile')renderProfile()}).catch(()=>{})}
if(pbAvatar||pbAvatarInIdb){const req=pbAvatarReq;idbGet('avatar-source').then(v=>{if(req===pbAvatarReq&&v instanceof Blob&&v.size)pbAvatarSourceBlob=v}).catch(()=>{})}
const ESC_MAP={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=s=>{s=String(s);return /[&<>"']/.test(s)?s.replace(/[&<>"']/g,c=>ESC_MAP[c]):s};
/* v531 audit P2-03: runtime mirror of build_data.validate_payload core.
   A malformed-but-200 items.json (corrupt deploy / SW cache mismatch)
   must fail closed into loadFailed+retry before byId/buildNormCache
   dereference tuples, never silently drop rows. Bounds match the
   builder; bump both together. */
const SAFE_URI_RE=/^[A-Za-z0-9][A-Za-z0-9_.-]*(\/[A-Za-z0-9][A-Za-z0-9_.-]*)*$/;
function validateItemsData(d){
  const bad=()=>{throw new Error('bad items data shape')};
  if(!d||typeof d!=='object'||!d.meta||typeof d.meta!=='object'
    ||!Array.isArray(d.types)||!Array.isArray(d.hues)||!Array.isArray(d.items)
    ||d.meta.image_base!=='https://profile.platocdn.com/'
    ||d.meta.audio_base!=='https://game-assets-prod.platocdn.com/')bad();
  /* v537 audit G5: exact builder media bases, not any https host: a
     shape-valid payload pointing image/audio at another origin would
     silently re-home every asset URL the app concatenates. */
  const {types,hues,items,meta}=d;
  if(!types.length||!hues.length||!items.length)bad();
  if(!types.every(x=>typeof x==='string'&&x)||new Set(types).size!==types.length)bad();
  if(!hues.every(x=>typeof x==='string'&&x)||new Set(hues).size!==hues.length)bad();
  if(meta.count!==items.length)bad();
  const seen=new Set();
  for(const i of items){
    if(!Array.isArray(i)||(i.length!==9&&i.length!==10))bad();
    if(typeof i[0]!=='string'||!/^\d{1,12}$/.test(i[0])||seen.has(i[0]))bad();
    seen.add(i[0]);
    if(typeof i[1]!=='string'||!i[1]||i[1].length>200)bad();
    if(!Number.isInteger(i[2])||i[2]<0||i[2]>=types.length)bad();
    if(!Number.isInteger(i[3])||i[3]<0||i[3]>100000000)bad();
    if(i[4]!==0&&i[4]!==1)bad();
    if(!Number.isInteger(i[5])||i[5]<0||i[5]>=64)bad();
    if(i[6]!==''&&(typeof i[6]!=='string'||i[6].length>300||i[6].includes('..')||!SAFE_URI_RE.test(i[6])))bad();
    if(!Number.isInteger(i[7])||i[7]<0||i[7]>=hues.length)bad();
    if(i[8]!==0&&i[8]!==1)bad();
    if(i.length===10&&(i[4]!==0||!Number.isInteger(i[9])||i[9]<0||i[9]>100000000))bad();
  }
  for(const k of ['discounts','price999','bundleParents'])
    if(meta[k]!==undefined&&(typeof meta[k]!=='object'||meta[k]===null||Array.isArray(meta[k])))bad();
  /* v537 audit G5: meta cross-checks mirror build_data.validate_payload.
     Object-typed discounts/price999/bundleParents with garbage entries
     passed before and reached priceLabel/bundle rendering; counts that
     disagree with the tuples mean a truncated/mixed deploy. */
  const byIdV=new Map(items.map(i=>[i[0],i]));
  let dual=0,animated=0,coins=0,pips=0,missingImg=0;
  for(const i of items){
    if(i.length===10)dual++;
    animated+=i[8]; if(!i[6])missingImg++;
    if(i[4]===0&&i[3]!==99999&&i[3]!==999999)coins++;
    if((i[4]===1&&i[3]!==999)||(i.length===10&&i[9]!==999))pips++;
  }
  if(meta.dual!==dual||meta.animated!==animated||meta.coins!==coins||meta.pips!==pips)bad();
  if(!Number.isInteger(meta.visual_known)||!Number.isInteger(meta.visual_unknown)
    ||meta.visual_known<0||meta.visual_unknown<0
    ||meta.visual_known+meta.visual_unknown!==items.length)bad();
  if(meta.images_present!==items.length-missingImg||meta.images_missing!==missingImg)bad();
  for(const [id,old] of Object.entries(meta.discounts||{})){
    const i=byIdV.get(id);
    if(!i||!(i[5]&2)||!Array.isArray(old)||old.length!==2
      ||!Number.isInteger(old[0])||old[0]<=i[3]||old[0]>100000000||old[1]!==i[4])bad();
  }
  for(const [id,v] of Object.entries(meta.price999||{})){
    const i=byIdV.get(id);
    if(v!=='bundle'||!i||i[4]!==1||i[3]!==999)bad();
  }
  if(meta.previous_new_ids!==undefined&&(!Array.isArray(meta.previous_new_ids)
    ||meta.previous_new_ids.length>64
    ||new Set(meta.previous_new_ids).size!==meta.previous_new_ids.length
    ||meta.previous_new_ids.some(id=>{const i=byIdV.get(id);return !i||(i[5]&1)})))bad();
  for(const [id,parent] of Object.entries(meta.bundleParents||{})){
    const p=byIdV.get(parent);
    if(!(meta.price999&&id in meta.price999)||!p||types[p[2]]!=='Bundle')bad();
  }
  return true;
}
/* One cached formatter per locale: toLocaleString rebuilt the whole
   Intl formatter on every price/count (hundreds per render). */
const fmtCache=new Map();
const fmt=n=>{const loc=(typeof LANGS!=='undefined'&&LANGS[lang])?LANGS[lang].locale:'en-US';let f=fmtCache.get(loc);if(!f){f=new Intl.NumberFormat(loc);fmtCache.set(loc,f)}return f.format(Number(n))};
const parsePrice=v=>{const d=String(v??'').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g,'');return d.slice(0,9)};
const formatPrice=v=>{const d=parsePrice(v);return d===''?'':fmt(Number(d))};
/* v504 owner HYPE tier art: source gives every Hype item the same
   badge; local 512px transparent retina icons mapped by Hype amount
   (100 yellow -> 1,000,000 black). Presentation only, data untouched. */
const HYPE_ICON_AMOUNTS=new Set([100,1000,7500,20000,100000,250000,1000000]);
const hypeIcon=it=>{if(!it||DATA.types[it[2]]!=='Hype')return null;const amount=parseInt(it[1],10);return HYPE_ICON_AMOUNTS.has(amount)?`assets/hype/hype-${amount}.webp`:null};
const imgUrl=it=>hypeIcon(it)||DATA.meta.image_base+it[6];
/* Static card thumbs via the free weserv resize proxy (BunnyCDN
   ignores width params, verified): banner 20.8KB -> 4.7KB at w400.
   Animated art, drawer and profile preview keep the original CDN
   file; any proxy failure falls back to the original (error
   handler below), so a dead proxy can never blank a card. */
let weservFails=0,weservDownUntil=0; /* timed circuit breaker: 3 proxy-class failures (v697: weserv failed AND the origin fallback loaded, so a dead origin item cannot trip it) -> originals for 60s, then retry; online resets */
const weservDown=()=>Date.now()<weservDownUntil;
function weservFail(){if(!navigator.onLine)return;if(++weservFails>=3){weservDownUntil=Date.now()+60000;weservFails=0}}
addEventListener('online',()=>{weservFails=0;weservDownUntil=0});
const weserv=(url,w,q=80)=>weservDown()?url:'https://images.weserv.nl/?url='+encodeURIComponent(url.replace(/^https:\/\//,''))+'&w='+w+'&we&output=webp&q='+q; /* &we: never upscale a small preview into a heavier file */
/* v250 animated thumbs: weserv &n=-1 keeps every frame while resizing
   (verified: 750px 1.99MB 151 frames -> 360px 0.93MB 151 frames).
   Without n=-1 it flattened to one frame, which is why animated art
   used to ship the full original. Preview/drawer keep the original;
   any proxy failure falls back to it via data-orig. */
const weservAnim=(url,w=360)=>weservDown()?url:weserv(url,Math.min(w,288),70)+'&n=-1'; /* v528 audit P2-04/F4: animated card/picker thumbs capped w288 q70 (card ~179 CSS px mobile, ~240 desktop; fawnling 194,378->164,636B, frames kept via n=-1; drawer/preview originals and cart w180 untouched) */
const weservStatic=url=>weservDown()?null:(url.includes('images.weserv.nl')?url.replace(/&n=-1$/,''):weserv(url,720,75)); /* null: proxy down + saver = placeholder, not the full animation */ /* saver: one frame, never the full animation */
const thumbUrl=(it,w=360)=>hypeIcon(it)||(it[8]?weservAnim(imgUrl(it),w):weserv(imgUrl(it),w)); /* v443: v435 image path restored; direct-CDN bypass is a black-fling suspect */
const typeName=it=>DATA.types[it[2]], hueName=it=>DATA.hues[it[7]];
const TYPE_FA={'Badge':'نشان','Banner':'بنر','Frame':'قاب','Chat':'تم چت','Game - Pool (Cue)':'چوب بیلیارد','Bundle':'باندل','Game - Ocho':'اوچو','Game - Bowling':'بولینگ','Game - Pool (Table)':'میز بیلیارد','Game - Table Soccer (Team)':'مهره فوتبال','Game - Table Soccer (Stadium)':'زمین فوتبال','Game - Ludo':'منچ','Game - Match Monsters':'مچ مانستر','Game - Cup Pong':'کاپ‌پونگ','Game - Dice Party':'دایس پارتی','Game - Basketball':'بسکتبال','Game - 4 in a Row (Token)':'مهره دوز چهارتایی','Game - Pool (Effect)':'افکت بیلیارد','Game - Bingo':'بینگو','Game - Skeeball (Ball)':'توپ اسکی‌بال','Game - Carrom (Striker)':'مهره کارم','Game - Dominoes (Tile)':'مهره دومینو','Game - Carrom (Table)':'میز کارم','Game - 4 in a Row (Theme)':'تم دوز چهارتایی','Game - Skeeball (Theme)':'تم اسکی‌بال','Game - Card':'کارت','Game - Dominoes (Mat)':'زمین دومینو','Hype':'هایپ','Game - Brawlbots':'تانک','Game - Legions':'لژیون','Game - Archery':'تیراندازی با کمان','Star Skins':'استار اسکین','Game - Werewolf':'وولف','Pool':'بیلیارد','Dominoes':'دومینو','Skeeball':'اسکی‌بال','4 in a Row':'دوز چهارتایی','Table Soccer':'فوتبال','Carrom':'کارم','Theme':'تم'};
const typeLabel=name=>{if(typeof lang==='undefined')return name;
  if(lang==='fa'&&TYPE_FA[name])return TYPE_FA[name];
  const map=lang==='ar'?TYPE_AR:lang==='es'?TYPE_ES:lang==='fr'?TYPE_FR:null;
  const v=map&&map[name]&&map[name][0];
  return v?v.charAt(0).toUpperCase()+v.slice(1):name};
const typeNameDisplay=it=>typeLabel(typeName(it)).replace(/^Game - /,'');
const HUE_FA={white:'سفید',black:'مشکی',grey:'خاکستری',red:'قرمز',orange:'نارنجی',yellow:'زرد','yellow-green':'سبز زرد',green:'سبز',cyan:'فیروزه‌ای',blue:'آبی',purple:'بنفش',pink:'صورتی',unknown:'نامشخص'};
const hueLabel=h=>{if(typeof lang==='undefined')return h;if(lang==='fa')return HUE_FA[h]||h;const map=lang==='ar'?HUE_AR:lang==='es'?HUE_ES:lang==='fr'?HUE_FR:null;const v=map&&map[h]&&map[h][0];return v?v.charAt(0).toUpperCase()+v.slice(1):h};

/* Search aliases, all 5 languages: canonical English type/hue -> words a
   user may type in that language (plurals + gender variants included).
   FA maps above; these feed the same translator in faQueryToEn. */
const TYPE_AR={Badge:['شارة','شارات'],Banner:['بانر','لافتة','راية'],Frame:['إطار','إطارات'],Chat:['فقاعة دردشة','فقاعة','دردشة'],'Game - Pool (Cue)':['عصا البلياردو','عصا بلياردو'],Bundle:['حزمة','باقة'],'Game - Ocho':['أوتشو'],'Game - Bowling':['بولينج','بولينغ'],'Game - Pool (Table)':['طاولة البلياردو','طاولة بلياردو'],'Game - Table Soccer (Team)':['فريق كرة قدم الطاولة','فريق كرة الطاولة'],'Game - Table Soccer (Stadium)':['ملعب كرة قدم الطاولة','ملعب كرة الطاولة'],'Game - Ludo':['لودو'],'Game - Match Monsters':['مطابقة الوحوش','وحوش'],'Game - Cup Pong':['كاب بونج','كاب بونغ'],'Game - Dice Party':['حفلة النرد','نرد'],'Game - 4 in a Row (Token)':['قطعة أربعة على التوالي','رمز أربعة على التوالي'],'Game - Basketball':['كرة السلة'],'Game - Pool (Effect)':['تأثير البلياردو'],'Game - Bingo':['بينجو','بينغو'],'Game - Carrom (Striker)':['مضرب الكاروم'],'Game - Skeeball (Ball)':['كرة سكي بول','كرة سكيبول'],'Game - Carrom (Table)':['طاولة الكاروم'],'Game - Dominoes (Tile)':['قطعة الدومينو','قطعة دومينو'],'Game - 4 in a Row (Theme)':['موضوع أربعة على التوالي'],'Game - Skeeball (Theme)':['موضوع سكي بول'],'Game - Card':['بطاقة','ورقة لعب'],'Game - Dominoes (Mat)':['بساط الدومينو','حصيرة الدومينو'],Hype:['هايب'],'Game - Brawlbots':['روبوتات القتال'],'Game - Legions':['فيالق','فيلق'],'Game - Archery':['رماية','قوس وسهم','رمي السهام'],'Star Skins':['مظاهر النجوم','سكنات النجوم','مظهر نجمة'],'Game - Werewolf':['مستذئب'],Pool:['بلياردو'],Dominoes:['دومينو'],Skeeball:['سكي بول','سكيبول'],'4 in a Row':['أربعة على التوالي'],'Table Soccer':['كرة قدم الطاولة','كرة الطاولة'],Carrom:['كاروم'],Theme:['موضوع'],Game:['لعبة','ألعاب'],Star:['نجمة','نجوم'],Skin:['مظهر','سكن'],Ball:['كرة'],Table:['طاولة'],Team:['فريق'],Stadium:['ملعب'],Effect:['تأثير'],Cue:['عصا']};
const TYPE_ES={Badge:['insignia','insignias'],Banner:['pancarta','pancartas','estandarte','estandartes','banners'],Frame:['marco','marcos'],Chat:['burbuja de chat','burbuja','burbujas'],'Game - Pool (Cue)':['taco de billar'],Bundle:['paquete','paquetes','lote','lotes'],'Game - Ocho':['ocho'],'Game - Bowling':['bolos','boliche'],'Game - Pool (Table)':['mesa de billar'],'Game - Table Soccer (Team)':['equipo de futbolín'],'Game - Table Soccer (Stadium)':['estadio de futbolín'],'Game - Ludo':['parchís','ludo'],'Game - Match Monsters':['monstruos','monstruo'],'Game - Cup Pong':['pong de vasos'],'Game - Dice Party':['fiesta de dados','dados','dado'],'Game - 4 in a Row (Token)':['ficha de cuatro en raya'],'Game - Basketball':['baloncesto','básquetbol'],'Game - Pool (Effect)':['efecto de billar'],'Game - Bingo':['bingo'],'Game - Carrom (Striker)':['percutor de carrom'],'Game - Skeeball (Ball)':['bola de skeeball'],'Game - Carrom (Table)':['mesa de carrom'],'Game - Dominoes (Tile)':['ficha de dominó'],'Game - 4 in a Row (Theme)':['tema de cuatro en raya'],'Game - Skeeball (Theme)':['tema de skeeball'],'Game - Card':['carta','cartas','naipe','naipes'],'Game - Dominoes (Mat)':['tapete de dominó'],Hype:['hype'],'Game - Brawlbots':['robots de pelea'],'Game - Legions':['legiones','legión'],'Game - Archery':['tiro con arco','arquería'],'Star Skins':['skins de estrella','aspecto de estrella'],'Game - Werewolf':['hombre lobo','licántropo'],Pool:['billar'],Dominoes:['dominó','dominós'],Skeeball:['skeeball'],'4 in a Row':['cuatro en raya','4 en raya'],'Table Soccer':['futbolín'],Carrom:['carrom'],Theme:['tema','temas'],Game:['juego','juegos'],Star:['estrella','estrellas'],Skin:['skin','skins','aspecto'],Ball:['bola','bolas'],Table:['mesa','mesas'],Team:['equipo','equipos'],Stadium:['estadio','estadios'],Effect:['efecto','efectos'],Cue:['taco'],Token:['ficha','fichas']};
const TYPE_FR={Badge:['insigne','insignes'],Banner:['bannière','bannières'],Frame:['cadre','cadres'],Chat:['bulle de chat','bulle','bulles'],'Game - Pool (Cue)':['queue de billard'],Bundle:['pack','packs','lot','lots'],'Game - Ocho':['ocho'],'Game - Bowling':['bowling'],'Game - Pool (Table)':['table de billard'],'Game - Table Soccer (Team)':['équipe de baby-foot','équipe de babyfoot'],'Game - Table Soccer (Stadium)':['stade de baby-foot','stade de babyfoot'],'Game - Ludo':['petits chevaux','ludo'],'Game - Match Monsters':['monstres','monstre'],'Game - Cup Pong':['cup pong'],'Game - Dice Party':['fête des dés'] /* not bare dés/dé: they fold to des/de, articles in es/fr queries */,'Game - 4 in a Row (Token)':['jeton puissance 4','jeton quatre en ligne'],'Game - Basketball':['basket','basketball'],'Game - Pool (Effect)':['effet de billard'],'Game - Bingo':['bingo'],'Game - Carrom (Striker)':['striker de carrom'],'Game - Skeeball (Ball)':['balle de skeeball'],'Game - Carrom (Table)':['table de carrom'],'Game - Dominoes (Tile)':['tuile de domino'],'Game - 4 in a Row (Theme)':['thème puissance 4','thème quatre en ligne'],'Game - Skeeball (Theme)':['thème skeeball'],'Game - Card':['carte','cartes'],'Game - Dominoes (Mat)':['tapis de domino'],Hype:['hype'],'Game - Brawlbots':['robots de combat'],'Game - Legions':['légions','légion'],'Game - Archery':['tir à l\'arc'],'Star Skins':['skins d\'étoile'],'Game - Werewolf':['loup-garou','loups-garous'],Pool:['billard'],Dominoes:['domino','dominos'],Skeeball:['skeeball'],'4 in a Row':['puissance 4','quatre en ligne','4 en ligne'],'Table Soccer':['baby-foot','babyfoot'],Carrom:['carrom'],Theme:['thème','thèmes'],Game:['jeu','jeux'],Star:['étoile','étoiles'],Skin:['skin','skins'],Ball:['balle','balles'],Table:['table','tables'],Team:['équipe','équipes'],Stadium:['stade','stades'],Effect:['effet','effets'],Cue:['queue'],Token:['jeton','jetons']};
const TYPE_EN_ALIASES={Badge:['badges'],Banner:['banners'],Frame:['frames'],Chat:['chat bubble','chat bubbles','bubble','bubbles'],'Game - Pool (Cue)':['cue stick','pool cue'],Bundle:['bundles'],'Game - Bowling':['bowling ball'],'Game - Dice Party':['dice'],'Game - Card':['cards'],'Star Skins':['star skin'],Pool:['billiards','billiard'],'Table Soccer':['foosball'],'4 in a Row':['connect four','four in a row'],Dominoes:['domino'],Skeeball:['skee ball']};
const HUE_AR={white:['أبيض','بيضاء'],black:['أسود','سوداء'],grey:['رمادي','رمادية'],red:['أحمر','حمراء'],orange:['برتقالي','برتقالية'],yellow:['أصفر','صفراء'],'yellow-green':['أخضر مصفر'],green:['أخضر','خضراء'],cyan:['سماوي','فيروزي','سيان'],blue:['أزرق','زرقاء'],purple:['بنفسجي','بنفسجية','أرجواني'],pink:['وردي','وردية','زهري'],unknown:['غير معروف']};
const HUE_ES={white:['blanco','blanca','blancos','blancas'],black:['negro','negra','negros','negras'],grey:['gris','grises'],red:['rojo','roja','rojos','rojas'],orange:['naranja','anaranjado','anaranjada'],yellow:['amarillo','amarilla','amarillos','amarillas'],'yellow-green':['verde amarillento'],green:['verde','verdes'],cyan:['cian','turquesa'],blue:['azul','azules'],purple:['morado','morada','púrpura','violeta'],pink:['rosa','rosado','rosada'],unknown:['desconocido']};
const HUE_FR={white:['blanc','blanche','blancs','blanches'],black:['noir','noire','noirs','noires'],grey:['gris','grise','grises'],red:['rouge','rouges'],orange:['orange','oranges'],yellow:['jaune','jaunes'],'yellow-green':['jaune-vert','vert jaune'],green:['vert','verte','verts','vertes'],cyan:['cyan','turquoise'],blue:['bleu','bleue','bleus','bleues'],purple:['violet','violette','violets','violettes','pourpre'],pink:['rose','roses'],unknown:['inconnu']};
const HUE_EN_ALIASES={grey:['gray'],cyan:['turquoise','teal'],purple:['violet'],pink:['rose'],'yellow-green':['lime','chartreuse']};
const isPlaceholderPrice=(price,cur)=>cur===1?price===999:price===99999||price===999999; /* v497: 99999/999999 only Coins, matching Python */
const itemPrices=it=>{const out=[{price:it[3],cur:it[4]}];if(typeof it[9]==='number')out.push({price:it[9],cur:it[4]?0:1});return out.filter(x=>!isPlaceholderPrice(x.price,x.cur))};
/* Allocation-free twins of itemPrices for the 12k-item hot loops:
   same placeholder rules, no array/object per item per keystroke. */
const isNotForSale=it=>isPlaceholderPrice(it[3],it[4])&&(typeof it[9]!=='number'||isPlaceholderPrice(it[9],it[4]?0:1));
const priceForCurrency=(it,cur)=>{
  if(it[4]===cur)return isPlaceholderPrice(it[3],cur)?null:it[3];
  return typeof it[9]==='number'&&!isPlaceholderPrice(it[9],cur)?it[9]:null;
};
/* Source ordering is informational only; do not use for cart/filter/stats.
   Compare raw published amounts, without the cross-currency conversion. */
const sourceSortValue=(it,cur)=>cur===''||it[4]===+cur?it[3]:typeof it[9]==='number'?it[9]:null;
const isSourceSort=sort=>sort==='source-asc'||sort==='source-desc';
/* Owner 2026-12-31: in Raw sort, not-for-sale items form the top
   block in descending order (bottom block ascending), ahead of
   every sellable item: a sellable Hype pack listed at 2,500,000
   Coins must not outrank the not-for-sale placeholders. Inside the
   block, listed amount groups stay apart and ranked items order
   newest season first, then Elite, Gold, Silver, Bronze (season
   items with no tier word last in their season). Sellable relative
   order is unchanged. */
const nfsRankKey=it=>{const m=/^S(\d+)\b.*?\b(Elite|Gold(?:en)?|Silver|Bronze)\b/.exec(it[1]);if(m)return[+m[1],m[2]==='Elite'?0:m[2].startsWith('Gold')?1:m[2]==='Silver'?2:3];const s=/^S(\d+)\b/.exec(it[1]);return s?[+s[1],4]:null};
const nfsCmp=(a,b)=>{const ka=nfsRankKey(a),kb=nfsRankKey(b);if(ka&&kb)return kb[0]-ka[0]||ka[1]-kb[1]||a[2]-b[2]||(+b[0]-+a[0]);if(ka)return-1;if(kb)return 1;return a[2]-b[2]||(+b[0]-+a[0])};
const sourceCmp=dir=>(a,b)=>{const va=a[2],vb=b[2];if(va===null&&vb===null)return nameCmp(a[1],b[1]);if(va===null)return 1;if(vb===null)return-1;const na=isNotForSale(a[1]),nb=isNotForSale(b[1]);if(na&&nb){if(va!==vb)return dir*(va-vb);return dir<0?nfsCmp(a[1],b[1]):nfsCmp(b[1],a[1])}if(na!==nb)return dir<0?(na?-1:1):(na?1:-1);return dir*(va-vb)||nameCmp(a[1],b[1])};
const priceValue=it=>{
  let v=null;
  if(!isPlaceholderPrice(it[3],it[4]))v=it[4]?it[3]*250:it[3];
  if(typeof it[9]==='number'&&!isPlaceholderPrice(it[9],it[4]?0:1)){
    const w=it[4]?it[9]:it[9]*250; if(v===null||w<v)v=w;
  }
  return v;
};
const onePriceLabel=(x,compact)=>`<img class="curIcon" src="assets/${x.cur?'pip':'coin'}.png" alt=""> ${fmt(x.price)}${compact?`<span class="sr-only"> ${x.cur?t('pips'):t('coins')}</span>`:' '+(x.price===1?t(x.cur?'pip':'coin'):t(x.cur?'pips':'coins'))}`;
const rawPrices=it=>{const out=[{price:it[3],cur:it[4]}];if(typeof it[9]==='number')out.push({price:it[9],cur:it[4]?0:1});return out.filter(x=>isPlaceholderPrice(x.price,x.cur))};
const priceStatusKey=it=>((it[4]===1&&it[3]===999)||it[9]===999)?(DATA&&DATA.meta&&DATA.meta.price999&&DATA.meta.price999[it[0]]==='bundle'?'bundleExclusive':'priceUnavailable'):'notForSale';
const sourceLineHtml=it=>`<span class="source-line"><span class="source-label">${esc(t('sourcePrice'))}</span>${rawPrices(it).map(x=>`<span class="source-raw"><img class="curIcon" src="assets/${x.cur?'pip':'coin'}.png" alt=""><bdi>${fmt(x.price)}</bdi><span class="sr-only"> ${x.cur?t('pips'):t('coins')}</span></span>`).join('')}</span>`;
const priceLabel=(it,compact,showOld,context)=>{const rawPs=itemPrices(it);const ps=rawPs.length>1&&(context==='card'||context==='drawer')?[...rawPs].sort((a,b)=>b.cur-a.cur):rawPs;if(!ps.length){const status=esc(t(priceStatusKey(it)));return context==='card'?`<span class="price-status">${status}</span>${sourceLineHtml(it)}`:status}let h='<span class="price-now'+(context==='card'&&ps.length>1?' dual':'')+'">'+ps.map(x=>context==='card'&&ps.length>1?`<span class="price-alt">${onePriceLabel(x,compact)}</span>`:onePriceLabel(x,compact)).join(context==='card'&&ps.length>1?'':' <span class="price-or">/</span> ')+'</span>';const old=showOld&&DATA&&DATA.meta&&DATA.meta.discounts?DATA.meta.discounts[it[0]]:null;if(old&&old[0]>it[3]&&old[1]===it[4]){const pct=Math.round((old[0]-it[3])*100/old[0]);h+=` <span class="discount-line"><s class="old-price" aria-label="${esc(t('previousPrice'))} ${fmt(old[0])}">${fmt(old[0])}</s> <span class="discount-pct">-${fmt(pct)}%</span></span>`}return h};

/* ---------- i18n EN/ES/FR LTR · FA/AR RTL ---------- */
const LANGS={en:{dir:'ltr',locale:'en-US'},fa:{dir:'rtl',locale:'fa-IR'},es:{dir:'ltr',locale:'es-ES'},fr:{dir:'ltr',locale:'fr-FR'},ar:{dir:'rtl',locale:'ar-EG'}};
const I18N={
en:{notForSale:'Not for sale',bundleExclusive:'Bundle exclusive',priceUnavailable:'Price unavailable',catalog:'Catalog',profile:'Profile Builder',filters:'Filters',clear:'Clear all',currency:'Currency',all:'All',price:'Price',type:'Type',flags:'Flags',animated:'Animated only',color:'Color',sort:'Sort',empty:'No items match. Try clearing a filter.',copyProfile:'Copy profile link',clearSet:'Clear set',similar:'Similar items',search:'Search {n} items…',items:'items',item:'item',loadMore:'Load more',coin:'Coin',coins:'Coins',pip:'Pip',pips:'Pips',min:'Min',max:'Max',sortPriceAsc:'Price ↑',sortPriceDesc:'Price ↓',sortName:'Name A-Z',sortNameDesc:'Name Z-A',reverseSort:'Reverse sort',copyLink:'Copy link',tryProfile:'Try on profile',avatarSaveFailed:'Avatar could not be saved (storage full)',avatarTooBig:'GIF is too big (max 10 MB)',avatarInvalid:'That file is not a PNG, JPEG, WebP or GIF image',filtersBtn:'Filters',priceWarn:'Min price is higher than Max price',notFound:'Item not found',cleared:'Set cleared',yourSet:'Your set',downloadPng:'Download picture',downloadVideo:'Download video',videoDownloaded:'Profile video downloaded',videoPartial:'Video downloaded. Some animated layers are shown as still images',videoNone:'Nothing animated in this set',videoUnsupported:'Video download is not supported in this browser',identity:'Identity',username:'Username',bioLabel:'Bio / bubble text',uploadAvatar:'Upload avatar',removeAvatar:'Remove avatar',stars:'Stars',starSkin:'Star Skin',idColor:'ID color',searchColors:'Search 211 Plato colors…',banner:'Banner',frame:'Frame',chatBubble:'Chat Bubble',badge:'Badge',searchBanner:'Search banners…',searchFrame:'Search frames…',searchBubble:'Search chat bubbles…',searchBadge:'Search badges…',shuffle:'Shuffle',none:'None',remove:'Remove',itemsShowing:'{total} items',noResults:'No results. Try another spelling.',keysHint:'Keys: / search · Esc close',itemLinkCopied:'Item link copied',profileLinkCopied:'Profile link copied',pngDownloaded:'Profile picture downloaded',downloadFailed:'Download failed',onlyProfile:'Only Banner, Frame, Chat and Badge fit the profile',setValue:'Set value',total:'Total',animatedBadge:'Animated',flagNew:'New',flagDiscounted:'Discounted',flagRare:'Rare',flagTournament:'Tournament',flagRanked:'Ranked',flagEvent:'Event',defaultSkin:'Default',secProfile:'Profile',secCollection:'Collection',secGames:'Games',secMoreGames:'More games',cart:'Cart',addCart:'Add to cart',inCart:'In cart ✓',cartEmpty:'Your cart is empty. Add items from their page.',clearCart:'Clear cart',clearCartConfirm:'Clear the whole cart?',cartCleared:'Cart cleared',copyCartLink:'Copy cart link',cartLinkCopied:'Cart link copied',close:'Close',back:'Back',copyFailed:'Copy failed. Copy the link from the address bar.',undo:'Undo',editAvatar:'Edit avatar',avatarEditor:'Edit avatar',avatarDragHint:'Drag to move · pinch or scroll to zoom · arrow keys move, +/− zoom',zoom:'Zoom',rotateLeft:'Rotate left',rotateRight:'Rotate right',flipHorizontal:'Flip horizontal',flipVertical:'Flip vertical',reset:'Reset',keepGif:'Keep GIF animation',keepGifHint:'On: original animation is kept. Off: cropped still image is used.',apply:'Apply',downloadPicture:'Download',avatarDownloaded:'Cropped picture downloaded'},
fa:{notForSale:'فروشی نیست',bundleExclusive:'اختصاصی باندل',priceUnavailable:'قیمت نامشخص',catalog:'کاتالوگ',profile:'ساخت پروفایل',filters:'فیلتر‌ها',clear:'پاک کردن همه',currency:'ارز',all:'همه',price:'قیمت',type:'نوع',flags:'ویژگی‌ها',animated:'متحرک',color:'رنگ',sort:'مرتب‌سازی',empty:'آیتمی پیدا نشد. یه فیلتر رو پاک کن.',copyProfile:'کپی لینک پروفایل',clearSet:'پاک کردن ست',similar:'آیتم‌های مشابه',search:'جستجوی {n} آیتم…',items:'آیتم',item:'آیتم',loadMore:'نمایش بیشتر',coin:'کوین',coins:'کوین',pip:'پیپ',pips:'پیپ',min:'حداقل',max:'حداکثر',sortPriceAsc:'قیمت ↑',sortPriceDesc:'قیمت ↓',sortName:'نام (A تا Z)',sortNameDesc:'نام (Z تا A)',reverseSort:'معکوس مرتب‌سازی',copyLink:'کپی لینک',tryProfile:'امتحان روی پروفایل',avatarSaveFailed:'آواتار ذخیره نشد (حافظه پره)',avatarTooBig:'گیف خیلی بزرگه (حداکثر ۱۰ مگابایت)',avatarInvalid:'این فایل عکس PNG یا JPEG یا WebP یا GIF نیست',filtersBtn:'فیلتر‌ها',priceWarn:'حداقل قیمت از حداکثر بیشتره',notFound:'آیتم پیدا نشد',cleared:'ست پاک شد',yourSet:'ست من',downloadPng:'دانلود عکس',downloadVideo:'دانلود ویدیو',videoDownloaded:'ویدیوی پروفایل دانلود شد',videoPartial:'ویدیو دانلود شد. بعضی لایه‌های متحرک به صورت عکس ثابت نشون داده شدن',videoNone:'توی این ست چیزی متحرک نیست',videoUnsupported:'دانلود ویدیو توی این مرورگر پشتیبانی نمیشه',identity:'هویت',username:'نام کاربری',bioLabel:'بایو / متن تم چت',uploadAvatar:'آپلود آواتار',removeAvatar:'حذف آواتار',stars:'ستاره‌ها',starSkin:'اسکین ستاره',idColor:'رنگ آیدی',searchColors:'جستجوی ۲۱۱ رنگ پلاتو…',banner:'بنر',frame:'قاب',chatBubble:'تم چت',badge:'نشان',searchBanner:'جستجوی بنر‌ها…',searchFrame:'جستجوی قاب‌ها…',searchBubble:'جستجوی حباب چت…',searchBadge:'جستجوی نشان‌ها…',shuffle:'شانسی',none:'هیچکدام',remove:'حذف',itemsShowing:'{total} آیتم',noResults:'نتیجه‌ای نیست. یه املای دیگه رو امتحان کن.',keysHint:'کلید‌ها: / سرچ · Esc بستن',itemLinkCopied:'لینک آیتم کپی شد',profileLinkCopied:'لینک پروفایل کپی شد',pngDownloaded:'عکس پروفایل دانلود شد',downloadFailed:'دانلود ناموفق بود',onlyProfile:'فقط بنر، قاب، تم چت و نشان روی پروفایل میان',setValue:'ارزش ست',total:'مجموع',animatedBadge:'متحرک',flagNew:'جدید',flagDiscounted:'تخفیف‌دار',flagRare:'کمیاب',flagTournament:'تورنومنت',flagRanked:'رنک',flagEvent:'ایونت',defaultSkin:'پیش‌فرض',secProfile:'پروفایل',secCollection:'کالکشن',secGames:'بازی‌ها',secMoreGames:'سایر بازی‌ها',cart:'سبد خرید',addCart:'افزودن به سبد',inCart:'تو سبد هست ✓',cartEmpty:'سبدت خالیه. از صفحه هر آیتم به سبد اضافه کن.',clearCart:'پاک کردن سبد',clearCartConfirm:'کل سبد پاک بشه؟',cartCleared:'سبد پاک شد',copyCartLink:'کپی لینک سبد',cartLinkCopied:'لینک سبد کپی شد',close:'بستن',back:'برگشت',copyFailed:'کپی نشد. لینک رو از نوار آدرس کپی کن.',undo:'برگردون',editAvatar:'ویرایش آواتار',avatarEditor:'ویرایش آواتار',avatarDragHint:'بکش تا جابه جا بشه · با دو انگشت یا اسکرول زوم کن · با کلیدهای جهت دار جابه جا شو، با + و − زوم کن',zoom:'زوم',rotateLeft:'چرخش چپ',rotateRight:'چرخش راست',flipHorizontal:'برعکس افقی',flipVertical:'برعکس عمودی',reset:'بازنشانی',keepGif:'حفظ حرکت گیف',keepGifHint:'روشن: انیمیشن اصلی میمونه. خاموش: عکس برش خورده ثابت استفاده میشه.',apply:'اعمال',downloadPicture:'دانلود',avatarDownloaded:'عکس برش خورده دانلود شد'},
es:{notForSale:'No está a la venta',bundleExclusive:'Exclusivo del paquete',priceUnavailable:'Precio no disponible',catalog:'Catálogo',profile:'Creador de perfil',filters:'Filtros',clear:'Borrar todo',currency:'Moneda',all:'Todo',price:'Precio',type:'Tipo',flags:'Etiquetas',animated:'Solo animados',color:'Color',sort:'Ordenar',empty:'Ningún objeto coincide. Prueba a quitar un filtro.',copyProfile:'Copiar enlace del perfil',clearSet:'Borrar conjunto',similar:'Objetos similares',search:'Buscar {n} objetos…',items:'objetos',item:'objeto',loadMore:'Cargar más',coin:'Moneda',coins:'Monedas',pip:'Pip',pips:'Pips',min:'Mín',max:'Máx',sortPriceAsc:'Precio ↑',sortPriceDesc:'Precio ↓',sortName:'Nombre A-Z',sortNameDesc:'Nombre Z-A',reverseSort:'Invertir orden',copyLink:'Copiar enlace',tryProfile:'Probar en el perfil',avatarSaveFailed:'No se pudo guardar el avatar (almacenamiento lleno)',avatarTooBig:'GIF demasiado grande (máx. 10 MB)',avatarInvalid:'Ese archivo no es una imagen PNG, JPEG, WebP o GIF',filtersBtn:'Filtros',priceWarn:'El precio mínimo es mayor que el máximo',notFound:'Objeto no encontrado',cleared:'Conjunto borrado',yourSet:'Tu conjunto',downloadPng:'Descargar imagen',downloadVideo:'Descargar video',videoDownloaded:'Video del perfil descargado',videoPartial:'Video descargado. Algunas capas animadas se muestran como imágenes fijas',videoNone:'Nada animado en este conjunto',videoUnsupported:'La descarga de video no es compatible con este navegador',identity:'Identidad',username:'Nombre de usuario',bioLabel:'Bio / texto de burbuja',uploadAvatar:'Subir avatar',removeAvatar:'Quitar avatar',stars:'Estrellas',starSkin:'Skin de estrella',idColor:'Color del ID',searchColors:'Buscar 211 colores de Plato…',banner:'Banner',frame:'Marco',chatBubble:'Burbuja de chat',badge:'Insignia',searchBanner:'Buscar banners…',searchFrame:'Buscar marcos…',searchBubble:'Buscar burbujas…',searchBadge:'Buscar insignias…',shuffle:'Aleatorio',none:'Ninguno',remove:'Quitar',itemsShowing:'{total} objetos',noResults:'Sin resultados. Prueba otra ortografía.',keysHint:'Teclas: / buscar · Esc cerrar',itemLinkCopied:'Enlace copiado',profileLinkCopied:'Enlace del perfil copiado',pngDownloaded:'Imagen del perfil descargada',downloadFailed:'Descarga fallida',onlyProfile:'Solo Banner, Marco, Burbuja e Insignia encajan en el perfil',setValue:'Valor del conjunto',total:'Total',animatedBadge:'Animado',flagNew:'Nuevo',flagDiscounted:'Descuento',flagRare:'Raro',flagTournament:'Torneo',flagRanked:'Ranked',flagEvent:'Evento',defaultSkin:'Predeterminado',secProfile:'Perfil',secCollection:'Colección',secGames:'Juegos',secMoreGames:'Más juegos',cart:'Carrito',addCart:'Añadir al carrito',inCart:'En el carrito ✓',cartEmpty:'Tu carrito está vacío. Añade objetos desde su página.',clearCart:'Vaciar carrito',clearCartConfirm:'¿Vaciar todo el carrito?',cartCleared:'Carrito vaciado',copyCartLink:'Copiar enlace del carrito',cartLinkCopied:'Enlace copiado',close:'Cerrar',back:'Atrás',copyFailed:'No se pudo copiar. Copia el enlace de la barra de direcciones.',undo:'Deshacer',editAvatar:'Editar avatar',avatarEditor:'Editar avatar',avatarDragHint:'Arrastra para mover · pellizca o desplaza para zoom · flechas para mover, +/− para zoom',zoom:'Zoom',rotateLeft:'Girar a la izquierda',rotateRight:'Girar a la derecha',flipHorizontal:'Voltear horizontal',flipVertical:'Voltear vertical',reset:'Restablecer',keepGif:'Mantener animación GIF',keepGifHint:'Activado: se conserva la animación. Desactivado: se usa una imagen fija recortada.',apply:'Aplicar',downloadPicture:'Descargar',avatarDownloaded:'Imagen recortada descargada'},
fr:{notForSale:'Non vendu',bundleExclusive:'Exclusif au pack',priceUnavailable:'Prix indisponible',catalog:'Catalogue',profile:'Créateur de profil',filters:'Filtres',clear:'Tout effacer',currency:'Monnaie',all:'Tout',price:'Prix',type:'Type',flags:'Étiquettes',animated:'Animés uniquement',color:'Couleur',sort:'Trier',empty:'Aucun objet ne correspond. Essayez de retirer un filtre.',copyProfile:'Copier le lien du profil',clearSet:'Effacer le set',similar:'Objets similaires',search:'Rechercher {n} objets…',items:'objets',item:'objet',loadMore:'Charger plus',coin:'Pièce',coins:'Pièces',pip:'Pip',pips:'Pips',min:'Min',max:'Max',sortPriceAsc:'Prix ↑',sortPriceDesc:'Prix ↓',sortName:'Nom A-Z',sortNameDesc:'Nom Z-A',reverseSort:'Inverser le tri',copyLink:'Copier le lien',tryProfile:'Essayer sur le profil',avatarSaveFailed:'Avatar non enregistré (stockage plein)',avatarTooBig:'GIF trop grand (max 10 Mo)',avatarInvalid:'Ce fichier n’est pas une image PNG, JPEG, WebP ou GIF',filtersBtn:'Filtres',priceWarn:'Le prix minimum dépasse le maximum',notFound:'Objet introuvable',cleared:'Set effacé',yourSet:'Votre set',downloadPng:'Télécharger l’image',downloadVideo:'Télécharger la vidéo',videoDownloaded:'Vidéo du profil téléchargée',videoPartial:'Vidéo téléchargée. Certaines couches animées sont affichées en images fixes',videoNone:'Rien d’animé dans ce set',videoUnsupported:'Le téléchargement vidéo n’est pas pris en charge par ce navigateur',identity:'Identité',username:'Nom d’utilisateur',bioLabel:'Bio / texte de bulle',uploadAvatar:'Envoyer un avatar',removeAvatar:'Retirer l’avatar',stars:'Étoiles',starSkin:'Skin d’étoile',idColor:'Couleur de l’ID',searchColors:'Rechercher 211 couleurs Plato…',banner:'Bannière',frame:'Cadre',chatBubble:'Bulle de chat',badge:'Badge',searchBanner:'Rechercher des bannières…',searchFrame:'Rechercher…',searchBubble:'Rechercher…',searchBadge:'Rechercher…',shuffle:'Aléatoire',none:'Aucun',remove:'Retirer',itemsShowing:'{total} objets',noResults:'Aucun résultat. Essayez une autre orthographe.',keysHint:'Touches : / rechercher · Échap fermer',itemLinkCopied:'Lien de l’objet copié',profileLinkCopied:'Lien du profil copié',pngDownloaded:'Image du profil téléchargée',downloadFailed:'Téléchargement échoué',onlyProfile:'Seuls Bannière, Cadre, Bulle et Badge vont sur le profil',setValue:'Valeur du set',total:'Total',animatedBadge:'Animé',flagNew:'Nouveau',flagDiscounted:'Promo',flagRare:'Rare',flagTournament:'Tournoi',flagRanked:'Ranked',flagEvent:'Événement',defaultSkin:'Défaut',secProfile:'Profil',secCollection:'Collection',secGames:'Jeux',secMoreGames:'Autres jeux',cart:'Panier',addCart:'Ajouter au panier',inCart:'Dans le panier ✓',cartEmpty:'Votre panier est vide. Ajoutez des objets depuis leur page.',clearCart:'Vider le panier',clearCartConfirm:'Vider tout le panier ?',cartCleared:'Panier vidé',copyCartLink:'Copier le lien du panier',cartLinkCopied:'Lien du panier copié',close:'Fermer',back:'Retour',copyFailed:'Copie impossible. Copiez le lien depuis la barre d’adresse.',undo:'Annuler',editAvatar:'Modifier l’avatar',avatarEditor:'Modifier l’avatar',avatarDragHint:'Glisser pour déplacer · pincer ou molette pour zoomer · flèches pour déplacer, +/− pour zoomer',zoom:'Zoom',rotateLeft:'Rotation gauche',rotateRight:'Rotation droite',flipHorizontal:'Retourner horizontalement',flipVertical:'Retourner verticalement',reset:'Réinitialiser',keepGif:'Garder l’animation GIF',keepGifHint:'Activé : animation d’origine conservée. Désactivé : image fixe recadrée.',apply:'Appliquer',downloadPicture:'Télécharger',avatarDownloaded:'Image recadrée téléchargée'},
ar:{notForSale:'غير معروض للبيع',bundleExclusive:'حصري للحزمة',priceUnavailable:'السعر غير متاح',catalog:'الكتالوج',profile:'منشئ الملف الشخصي',filters:'الفلاتر',clear:'مسح الكل',currency:'العملة',all:'الكل',price:'السعر',type:'النوع',flags:'العلامات',animated:'المتحرك فقط',color:'اللون',sort:'الترتيب',empty:'لا توجد عناصر مطابقة. جرّب إزالة فلتر.',copyProfile:'نسخ رابط الملف',clearSet:'مسح المجموعة',similar:'عناصر مشابهة',search:'ابحث في {n} عنصرًا…',items:'عنصرًا',item:'عنصر',loadMore:'تحميل المزيد',coin:'عملة',coins:'عملات',pip:'نقطة',pips:'نقاط',min:'الأدنى',max:'الأقصى',sortPriceAsc:'السعر ↑',sortPriceDesc:'السعر ↓',sortName:'الاسم (A إلى Z)',sortNameDesc:'الاسم (Z إلى A)',reverseSort:'عكس الترتيب',copyLink:'نسخ الرابط',tryProfile:'جرّبه على الملف',avatarSaveFailed:'تعذّر حفظ الصورة (التخزين ممتلئ)',avatarTooBig:'GIF كبير جدًا (الحد الأقصى 10 ميغابايت)',avatarInvalid:'هذا الملف ليس صورة PNG أو JPEG أو WebP أو GIF',filtersBtn:'الفلاتر',priceWarn:'السعر الأدنى أكبر من الأقصى',notFound:'العنصر غير موجود',cleared:'تم مسح المجموعة',yourSet:'مجموعتك',downloadPng:'تنزيل الصورة',downloadVideo:'تنزيل الفيديو',videoDownloaded:'تم تنزيل فيديو الملف',videoPartial:'تم تنزيل الفيديو. تظهر بعض الطبقات المتحركة كصور ثابتة',videoNone:'لا شيء متحرك في هذه المجموعة',videoUnsupported:'تنزيل الفيديو غير مدعوم في هذا المتصفح',identity:'الهوية',username:'اسم المستخدم',bioLabel:'النبذة / نص الفقاعة',uploadAvatar:'رفع صورة',removeAvatar:'إزالة الصورة',stars:'النجوم',starSkin:'مظهر النجمة',idColor:'لون المعرف',searchColors:'ابحث في 211 لونًا من Plato…',banner:'البانر',frame:'الإطار',chatBubble:'فقاعة الدردشة',badge:'الشارة',searchBanner:'ابحث عن بانر…',searchFrame:'ابحث عن إطار…',searchBubble:'ابحث عن فقاعة…',searchBadge:'ابحث عن شارة…',shuffle:'عشوائي',none:'لا شيء',remove:'إزالة',itemsShowing:'{total} عنصرًا',noResults:'لا نتائج. جرّب إملاءً آخر.',keysHint:'المفاتيح: / بحث · Esc إغلاق',itemLinkCopied:'تم نسخ رابط العنصر',profileLinkCopied:'تم نسخ رابط الملف',pngDownloaded:'تم تنزيل صورة الملف',downloadFailed:'فشل التنزيل',onlyProfile:'فقط البانر والإطار والفقاعة والشارة تناسب الملف',setValue:'قيمة المجموعة',total:'المجموع',animatedBadge:'متحرك',flagNew:'جديد',flagDiscounted:'مخفّض',flagRare:'نادر',flagTournament:'بطولة',flagRanked:'مصنّف',flagEvent:'حدث',defaultSkin:'الافتراضي',secProfile:'الملف الشخصي',secCollection:'المجموعة',secGames:'الألعاب',secMoreGames:'ألعاب أخرى',cart:'سلة الشراء',addCart:'أضف إلى السلة',inCart:'في السلة ✓',cartEmpty:'سلتك فارغة. أضف عناصر من صفحتها.',clearCart:'إفراغ السلة',clearCartConfirm:'إفراغ السلة بالكامل؟',cartCleared:'تم إفراغ السلة',copyCartLink:'نسخ رابط السلة',cartLinkCopied:'تم نسخ رابط السلة',close:'إغلاق',back:'رجوع',copyFailed:'فشل النسخ. انسخ الرابط من شريط العنوان.',undo:'تراجع',editAvatar:'تحرير الصورة',avatarEditor:'تحرير الصورة',avatarDragHint:'اسحب للتحريك · اقرص أو مرر للتكبير · الأسهم للتحريك و+/− للتكبير',zoom:'التكبير',rotateLeft:'تدوير لليسار',rotateRight:'تدوير لليمين',flipHorizontal:'قلب أفقي',flipVertical:'قلب عمودي',reset:'إعادة تعيين',keepGif:'الاحتفاظ بحركة GIF',keepGifHint:'مفعّل: تبقى الحركة الأصلية. معطّل: تُستخدم صورة ثابتة مقصوصة.',apply:'تطبيق',downloadPicture:'تنزيل',avatarDownloaded:'تم تنزيل الصورة المقصوصة'}
};
Object.assign(I18N.en,{keysOff:'Turn keys off',keysOn:'Turn keys on'});Object.assign(I18N.fa,{keysOff:'خاموش کردن کلیدها',keysOn:'روشن کردن کلیدها'});Object.assign(I18N.es,{keysOff:'Desactivar teclas',keysOn:'Activar teclas'});Object.assign(I18N.fr,{keysOff:'Désactiver les touches',keysOn:'Activer les touches'});Object.assign(I18N.ar,{keysOff:'إيقاف المفاتيح',keysOn:'تشغيل المفاتيح'});
Object.assign(I18N.en,{previousPrice:'Previous price'});Object.assign(I18N.fa,{previousPrice:'قیمت قبلی'});Object.assign(I18N.es,{previousPrice:'Precio anterior'});Object.assign(I18N.fr,{previousPrice:'Prix précédent'});Object.assign(I18N.ar,{previousPrice:'السعر السابق'});
Object.assign(I18N.en,{"sortSourceDesc":"Source (raw) ↓","sortSourceAsc":"Source (raw) ↑","sourceSortNote":"Sort by Platopedia prices, including off-sale items. Coin/Pip values are compared without conversion. Filters use valid prices only. Off-sale ranked items: newest season first, then Elite → Gold → Silver → Bronze."});
Object.assign(I18N.fa,{"sortSourceDesc":"منبع (خام) ↓","sortSourceAsc":"منبع (خام) ↑","sourceSortNote":"مرتب‌سازی بر اساس قیمت‌های پلاتوپدیا، با آیتم‌های فروشی‌نیست. مقدار سکه/پیپ بدون تبدیل مقایسه میشود. فیلترها فقط قیمت معتبر را در نظر میگیرند. رنک‌های فروشی‌نیست: آخرین سیزن اول، بعد الیت، گلد، سیلور و برنز."});
Object.assign(I18N.es,{"sortSourceDesc":"Fuente (bruto) ↓","sortSourceAsc":"Fuente (bruto) ↑","sourceSortNote":"Ordena por precios de Platopedia, incluidos artículos no vendibles. Los valores de Coins/Pips se comparan sin conversión. Los filtros usan solo precios válidos. Ranked no vendibles: temporada más reciente primero, luego Elite → Gold → Silver → Bronze."});
Object.assign(I18N.fr,{"sortSourceDesc":"Source (brut) ↓","sortSourceAsc":"Source (brut) ↑","sourceSortNote":"Tri par prix Platopedia, articles non vendus inclus. Les valeurs Coins/Pips sont comparées sans conversion. Les filtres utilisent uniquement les prix valides. Ranked non vendus : saison la plus récente d’abord, puis Elite → Gold → Silver → Bronze."});
Object.assign(I18N.ar,{"sortSourceDesc":"المصدر (خام) ↓","sortSourceAsc":"المصدر (خام) ↑","sourceSortNote":"الترتيب حسب أسعار Platopedia، بما في ذلك العناصر غير المعروضة للبيع. تُقارن قيم Coins/Pips دون تحويل. تستخدم الفلاتر الأسعار الصالحة فقط. رتب غير المعروضة: أحدث موسم أولًا، ثم Elite → Gold → Silver → Bronze."});
/* v521: Profile Builder sort labels drop Source (owner); catalog keeps Source (raw). */
Object.assign(I18N.en,{sortRawDesc:'Raw ↓',sortRawAsc:'Raw ↑'});
Object.assign(I18N.fa,{sortRawDesc:'خام ↓',sortRawAsc:'خام ↑'});
Object.assign(I18N.es,{sortRawDesc:'Bruto ↓',sortRawAsc:'Bruto ↑'});
Object.assign(I18N.fr,{sortRawDesc:'Brut ↓',sortRawAsc:'Brut ↑'});
Object.assign(I18N.ar,{sortRawDesc:'خام ↓',sortRawAsc:'خام ↑'});
Object.assign(I18N.en,{sourcePrice:'Source',sourceListing:'Source listing (Platopedia)',sourcePriceNote:'Platopedia lists this raw value. It is not a confirmed single-item purchase price, so it is not counted in cart totals, price filters or price statistics.',bundlePartOf:'Part of {name}',bundleAvailability:'Bundle price is read from current data. Current availability is not guaranteed.'});
Object.assign(I18N.fa,{sourcePrice:'منبع',sourceListing:'فهرست منبع (Platopedia)',sourcePriceNote:'Platopedia این عدد خام را ثبت کرده است. قیمت خرید تکی تأییدشده نیست، پس در جمع سبد، فیلتر قیمت و آمار قیمت حساب نمی‌شود.',bundlePartOf:'بخشی از {name}',bundleAvailability:'قیمت باندل از داده فعلی خوانده می‌شود. موجود بودن فعلی تضمین نمی‌شود.'});
Object.assign(I18N.es,{sourcePrice:'Fuente',sourceListing:'Listado de la fuente (Platopedia)',sourcePriceNote:'Platopedia registra este valor bruto. No es un precio de compra individual confirmado, así que no cuenta en el carrito, los filtros ni las estadísticas de precios.',bundlePartOf:'Parte de {name}',bundleAvailability:'El precio del paquete se lee de los datos actuales. La disponibilidad actual no está garantizada.'});
Object.assign(I18N.fr,{sourcePrice:'Source',sourceListing:'Fiche source (Platopedia)',sourcePriceNote:'Platopedia indique cette valeur brute. Ce n’est pas un prix d’achat individuel confirmé, elle ne compte donc ni dans le panier, ni dans les filtres, ni dans les statistiques de prix.',bundlePartOf:'Fait partie de {name}',bundleAvailability:'Le prix du pack est lu dans les données actuelles. La disponibilité actuelle n’est pas garantie.'});
Object.assign(I18N.ar,{sourcePrice:'المصدر',sourceListing:'قائمة المصدر (Platopedia)',sourcePriceNote:'تسجّل Platopedia هذه القيمة الخام. ليست سعر شراء فردي مؤكدًا، لذلك لا تُحسب في مجموع السلة أو فلاتر الأسعار أو إحصاءات الأسعار.',bundlePartOf:'جزء من {name}',bundleAvailability:'يُقرأ سعر الحزمة من البيانات الحالية. التوفر الحالي غير مضمون.'});
/* Footer, all 5 languages */
Object.assign(I18N.en,{avatar:'Avatar',priceMin:'Min price',priceMax:'Max price',newWeek:'New this week',sortNew:'New',seeAll:'See all',nwCompact:'Compact',nwClassic:'Classic',footer:'Made by {heiraad} · Data from {platopedia} · Not affiliated with {plato} or {platopedia2}'});
Object.assign(I18N.fa,{avatar:'آواتار',priceMin:'حداقل قیمت',priceMax:'حداکثر قیمت',newWeek:'جدید‌های این هفته',sortNew:'جدید‌ها',seeAll:'همه رو ببین',nwCompact:'فشرده',nwClassic:'قبلی',footer:'ساخته {heiraad} · داده‌ها از {platopedia} · مستقل از {plato} و {platopedia2}'});
Object.assign(I18N.es,{avatar:'Avatar',priceMin:'Precio mínimo',priceMax:'Precio máximo',newWeek:'Novedades de la semana',sortNew:'Nuevos',seeAll:'Ver todo',nwCompact:'Compacto',nwClassic:'Clásico',footer:'Hecho por {heiraad} · Datos de {platopedia} · Sin afiliación con {plato} ni {platopedia2}'});
Object.assign(I18N.fr,{avatar:'Avatar',priceMin:'Prix minimum',priceMax:'Prix maximum',newWeek:'Nouveautés de la semaine',sortNew:'Nouveautés',seeAll:'Tout voir',nwCompact:'Compact',nwClassic:'Classique',footer:'Créé par {heiraad} · Données de {platopedia} · Non affilié à {plato} ni à {platopedia2}'});
Object.assign(I18N.ar,{avatar:'الصورة',priceMin:'السعر الأدنى',priceMax:'السعر الأعلى',newWeek:'جديد هذا الأسبوع',sortNew:'الجديد',seeAll:'عرض الكل',nwCompact:'مضغوط',nwClassic:'كلاسيكي',footer:'من صنع {heiraad} · البيانات من {platopedia} · غير تابع لـ {plato} أو {platopedia2}'});
Object.assign(I18N.en,{skipResults:'Skip to results'});
Object.assign(I18N.fa,{skipResults:'رفتن به نتایج'});
Object.assign(I18N.es,{skipResults:'Ir a resultados'});
Object.assign(I18N.fr,{skipResults:'Aller aux résultats'});
Object.assign(I18N.ar,{skipResults:'تخطي إلى النتائج'});
Object.assign(I18N.en,{reportBug:'Report a bug',reportTitle:'Report a bug',reportWhat:'What happened?',reportPlaceholder:'Example: On Opera, Hide filters does not close the filter column.',reportId:'Report ID',reportAuto:'Automatic debug details',reportCopy:'Copy report',reportGithub:'Open GitHub issue',reportClear:'Clear debug data',reportCopied:'Report copied',reportNeedText:'Write what happened first, or keep the automatic errors attached.',reportAutoSummary:'{errors} recent errors · {actions} recent actions'});
Object.assign(I18N.fa,{reportBug:'گزارش باگ',reportTitle:'گزارش باگ',reportWhat:'چه اتفاقی افتاد؟',reportPlaceholder:'مثال: در Opera دکمه Hide filters ستون فیلتر را نمی‌بندد.',reportId:'کد گزارش',reportAuto:'جزئیات دیباگ خودکار',reportCopy:'کپی گزارش',reportGithub:'باز کردن ایشوی گیت‌هاب',reportClear:'پاک کردن داده دیباگ',reportCopied:'گزارش کپی شد',reportNeedText:'اول بگو چه اتفاقی افتاد، یا خطاهای خودکار را نگه دار.',reportAutoSummary:'{errors} خطای اخیر · {actions} اقدام اخیر'});
Object.assign(I18N.es,{reportBug:'Informar un error',reportTitle:'Informar un error',reportWhat:'¿Qué pasó?',reportPlaceholder:'Ejemplo: En Opera, Hide filters no cierra la columna de filtros.',reportId:'ID del informe',reportAuto:'Detalles automáticos de depuración',reportCopy:'Copiar informe',reportGithub:'Abrir issue en GitHub',reportClear:'Borrar datos de depuración',reportCopied:'Informe copiado',reportNeedText:'Escribe primero qué pasó o conserva los errores automáticos.',reportAutoSummary:'{errors} errores recientes · {actions} acciones recientes'});
Object.assign(I18N.fr,{reportBug:'Signaler un bug',reportTitle:'Signaler un bug',reportWhat:'Que s’est-il passé ?',reportPlaceholder:'Exemple : sur Opera, Hide filters ne ferme pas la colonne des filtres.',reportId:'ID du rapport',reportAuto:'Détails de débogage automatiques',reportCopy:'Copier le rapport',reportGithub:'Ouvrir une issue GitHub',reportClear:'Effacer les données de débogage',reportCopied:'Rapport copié',reportNeedText:'Écris d’abord ce qui s’est passé ou garde les erreurs automatiques.',reportAutoSummary:'{errors} erreurs récentes · {actions} actions récentes'});
Object.assign(I18N.ar,{reportBug:'الإبلاغ عن خطأ',reportTitle:'الإبلاغ عن خطأ',reportWhat:'ماذا حدث؟',reportPlaceholder:'مثال: في Opera لا يغلق Hide filters عمود الفلاتر.',reportId:'معرف التقرير',reportAuto:'تفاصيل التصحيح التلقائية',reportCopy:'نسخ التقرير',reportGithub:'فتح مشكلة في GitHub',reportClear:'مسح بيانات التصحيح',reportCopied:'تم نسخ التقرير',reportNeedText:'اكتب ما حدث أولًا أو احتفظ بالأخطاء التلقائية.',reportAutoSummary:'{errors} أخطاء حديثة · {actions} إجراءات حديثة'});
/* v434: no GitHub account needed, share/copy is the main path. */
Object.assign(I18N.en,{reportHint:'No GitHub account needed. Share or copy the report and send it to Heiraad on Discord. Version, browser, page and recent errors are added automatically. Nothing is sent until you share, copy or open GitHub.',reportShare:'Share report',reportGithubNote:'needs a GitHub account',reportErrorOne:'{n} recent error',reportErrors:'{n} recent errors',reportActionOne:'{n} recent action',reportActions:'{n} recent actions'});
Object.assign(I18N.fa,{reportHint:'اکانت گیت‌هاب لازم نیست. گزارش را اشتراک بگذار یا کپی کن و در دیسکورد برای Heiraad بفرست. نسخه، مرورگر، صفحه و خطاهای اخیر خودکار اضافه می‌شوند. تا وقتی اشتراک نگذاری، کپی نکنی یا گیت‌هاب را باز نکنی، چیزی ارسال نمی‌شود.',reportShare:'اشتراک گزارش',reportGithubNote:'اکانت گیت‌هاب لازم دارد',reportErrorOne:'{n} خطای اخیر',reportErrors:'{n} خطای اخیر',reportActionOne:'{n} اقدام اخیر',reportActions:'{n} اقدام اخیر'});
Object.assign(I18N.es,{reportHint:'No necesitas cuenta de GitHub. Comparte o copia el informe y envíaselo a Heiraad en Discord. La versión, el navegador, la página y los errores recientes se añaden automáticamente. No se envía nada hasta que compartas, copies o abras GitHub.',reportShare:'Compartir informe',reportGithubNote:'necesita cuenta de GitHub',reportErrorOne:'{n} error reciente',reportErrors:'{n} errores recientes',reportActionOne:'{n} acción reciente',reportActions:'{n} acciones recientes'});
Object.assign(I18N.fr,{reportHint:'Aucun compte GitHub nécessaire. Partage ou copie le rapport et envoie-le à Heiraad sur Discord. La version, le navigateur, la page et les erreurs récentes sont ajoutés automatiquement. Rien n’est envoyé avant le partage, la copie ou l’ouverture de GitHub.',reportShare:'Partager le rapport',reportGithubNote:'compte GitHub nécessaire',reportErrorOne:'{n} erreur récente',reportErrors:'{n} erreurs récentes',reportActionOne:'{n} action récente',reportActions:'{n} actions récentes'});
Object.assign(I18N.ar,{reportHint:'لا تحتاج إلى حساب GitHub. شارك التقرير أو انسخه وأرسله إلى Heiraad على Discord. تتم إضافة الإصدار والمتصفح والصفحة والأخطاء الأخيرة تلقائيًا. لا يتم إرسال أي شيء حتى تشارك أو تنسخ أو تفتح GitHub.',reportShare:'مشاركة التقرير',reportGithubNote:'يحتاج إلى حساب GitHub',reportErrorOne:'{n} خطأ أخير',reportErrors:'{n} أخطاء أخيرة',reportActionOne:'{n} إجراء أخير',reportActions:'{n} إجراءات أخيرة'});
Object.assign(I18N.en,{catBanners:'Banners',catFrames:'Frames',catChats:'Chat Bubbles',catBadges:'Badges',video:'VIDEO',removeCart:'Remove from cart',nwLayout:'New this week layout: {mode}. Switch to {target}',updateReady:'New version ready. Refresh to update.',refresh:'Refresh'});
Object.assign(I18N.fa,{catBanners:'بنر‌ها',catFrames:'قاب‌ها',catChats:'تم‌چت‌ها',catBadges:'نشان‌ها',video:'ویدیو',removeCart:'حذف از سبد',nwLayout:'چیدمان جدید‌های این هفته: {mode}. تغییر به {target}',updateReady:'نسخه تازه آماده است. رفرش کن.',refresh:'رفرش'});
Object.assign(I18N.es,{catBanners:'Banners',catFrames:'Marcos',catChats:'Burbujas de chat',catBadges:'Insignias',video:'VIDEO',removeCart:'Quitar del carrito',nwLayout:'Diseño de novedades: {mode}. Cambiar a {target}',updateReady:'Hay versión nueva. Actualiza.',refresh:'Actualizar'});
Object.assign(I18N.fr,{catBanners:'Bannières',catFrames:'Cadres',catChats:'Bulles de chat',catBadges:'Badges',video:'VIDÉO',removeCart:'Retirer du panier',nwLayout:'Affichage des nouveautés : {mode}. Passer à {target}',updateReady:'Nouvelle version prête. Actualisez.',refresh:'Actualiser'});
Object.assign(I18N.ar,{catBanners:'البانرات',catFrames:'الإطارات',catChats:'فقاعات الدردشة',catBadges:'الشارات',video:'فيديو',removeCart:'إزالة من السلة',nwLayout:'تخطيط جديد هذا الأسبوع: {mode}. التبديل إلى {target}',updateReady:'إصدار جديد جاهز. حدّث الصفحة.',refresh:'تحديث'});
/* v415 install prompt strings, all 5 languages */
Object.assign(I18N.en,{installText:'Install PlatoDex for faster access.',installAction:'Install',installDismiss:'Dismiss install prompt'});
Object.assign(I18N.fa,{installText:'PlatoDex رو نصب کن تا سریعتر بهش برسی.',installAction:'نصب',installDismiss:'بستن پیام نصب'});
Object.assign(I18N.es,{installText:'Instala PlatoDex para acceder más rápido.',installAction:'Instalar',installDismiss:'Cerrar aviso de instalación'});
Object.assign(I18N.fr,{installText:'Installez PlatoDex pour y accéder plus vite.',installAction:'Installer',installDismiss:'Fermer l’invite d’installation'});
Object.assign(I18N.ar,{installText:'ثبّت PlatoDex للوصول إليه بسرعة أكبر.',installAction:'تثبيت',installDismiss:'إغلاق رسالة التثبيت'});
/* v479 in-app notice, all 5 languages */
Object.assign(I18N.en,{inAppTitle:'Open in your browser',inAppText:'You are inside an in-app browser. Photo upload and picture download may not work here. Copy the link and open it in Chrome or Safari. Browsing and building still work.',inAppCopy:'Copy link',inAppCopied:'Link copied. Paste it in Chrome or Safari.'});
Object.assign(I18N.fa,{inAppTitle:'توی مرورگر گوشی باز کن',inAppText:'الان توی مرورگر داخلی یک اپ هستی. آپلود عکس و دانلود عکس ممکنه اینجا کار نکنه. لینک رو کپی کن و توی Chrome یا Safari باز کن. گشتن و ساختن پروفایل همینجا هم کار میکنه.',inAppCopy:'کپی لینک',inAppCopied:'لینک کپی شد. توی Chrome یا Safari پیستش کن.'});
Object.assign(I18N.es,{inAppTitle:'Ábrelo en tu navegador',inAppText:'Estás en el navegador interno de una app. Subir fotos y descargar la imagen puede fallar aquí. Copia el enlace y ábrelo en Chrome o Safari. Explorar y crear sigue funcionando.',inAppCopy:'Copiar enlace',inAppCopied:'Enlace copiado. Pégalo en Chrome o Safari.'});
Object.assign(I18N.fr,{inAppTitle:'Ouvrez dans votre navigateur',inAppText:'Vous êtes dans le navigateur intégré d’une app. L’envoi de photo et le téléchargement de l’image peuvent échouer ici. Copiez le lien et ouvrez-le dans Chrome ou Safari. La navigation et la création fonctionnent.',inAppCopy:'Copier le lien',inAppCopied:'Lien copié. Collez-le dans Chrome ou Safari.'});
Object.assign(I18N.ar,{inAppTitle:'افتح في متصفحك',inAppText:'أنت داخل متصفح تطبيق. رفع الصور وتنزيل الصورة قد لا يعمل هنا. انسخ الرابط وافتحه في Chrome أو Safari. التصفح والبناء يعملان هنا.',inAppCopy:'نسخ الرابط',inAppCopied:'تم نسخ الرابط. الصقه في Chrome أو Safari.'});

function renderFooter(){const el=$('#siteFooter');if(!el)return;const a=(href,name)=>`<a href="${href}" target="_blank" rel="noopener">${name}</a>`;el.innerHTML=t('footer',{heiraad:a('https://github.com/Heiraad',lang==='ar'?'هيراد':'Heiraad'),platopedia:a('https://platopedia.com','Platopedia'),plato:a('https://platoapp.com','Plato'),platopedia2:a('https://platopedia.com','Platopedia')})}
/* Events strings, all 5 languages */
Object.assign(I18N.en,{events:'Events',nextEvent:'Next event',upcoming:'Upcoming',pastEvents:'Past',startsIn:'Starts in',evDays:'Days',evHours:'Hrs',evMins:'Min',evSecs:'Sec',noUpcoming:'No upcoming events announced yet.',eventsNote:'All times are shown in {tz} time. Plato announces only the release date. The countdown is an estimate based on the usual release time of {time}.',eventsLoadFail:'Events could not be loaded.'});
Object.assign(I18N.fa,{events:'ایونت ها',nextEvent:'ایونت بعدی',upcoming:'پیش رو',pastEvents:'گذشته',startsIn:'زمان باقی‌مانده تا شروع:',evDays:'روز',evHours:'ساعت',evMins:'دقیقه',evSecs:'ثانیه',noUpcoming:'هنوز ایونت تازه‌ای اعلام نشده.',eventsNote:'همه ساعت‌ها به وقت تهران نمایش داده میشوند. پلاتو فقط تاریخ انتشار را اعلام میکند. بنابراین، شمارش معکوس تقریبی است و بر اساس ساعت معمول انتشار ({time} به وقت تهران) محاسبه میشود.',eventsLoadFail:'ایونت ها لود نشدن.'});
Object.assign(I18N.es,{events:'Eventos',nextEvent:'Próximo evento',upcoming:'Próximos',pastEvents:'Pasados',startsIn:'Empieza en',evDays:'Días',evHours:'Hrs',evMins:'Min',evSecs:'Seg',noUpcoming:'Aún no hay eventos anunciados.',eventsNote:'Todas las horas se muestran en hora de {tz}. Plato solo anuncia la fecha de lanzamiento. La cuenta atrás es una estimación basada en la hora habitual de lanzamiento, las {time}.',eventsLoadFail:'No se pudieron cargar los eventos.'});
Object.assign(I18N.fr,{events:'Événements',nextEvent:'Prochain événement',upcoming:'À venir',pastEvents:'Passés',startsIn:'Commence dans',evDays:'Jours',evHours:'Hrs',evMins:'Min',evSecs:'Sec',noUpcoming:'Aucun événement annoncé pour le moment.',eventsNote:'Toutes les heures sont affichées à l’heure de {tz}. Plato n’annonce que la date de sortie. Le compte à rebours est une estimation basée sur l’heure de sortie habituelle, {time}.',eventsLoadFail:'Impossible de charger les événements.'});
Object.assign(I18N.ar,{events:'الفعاليات',nextEvent:'الفعالية التالية',upcoming:'القادمة',pastEvents:'السابقة',startsIn:'تبدأ خلال',evDays:'يوم',evHours:'ساعة',evMins:'دقيقة',evSecs:'ثانية',noUpcoming:'لا فعاليات معلنة بعد.',eventsNote:'تُعرض جميع الأوقات بتوقيت {tz}. تعلن Plato تاريخ الإصدار فقط. العد التنازلي تقديري ويعتمد على وقت الإصدار المعتاد {time}.',eventsLoadFail:'تعذر تحميل الفعاليات.'});
/* v192 short header tab labels: full names (Profile Builder / Créateur
   de profil / منشئ الملف الشخصي) cannot fit a 360px header beside
   language+cart; headings keep the full name, tabs use the short form. */
Object.assign(I18N.en,{tabCatalog:'Catalog',tabProfile:'Profile',tabEvents:'Events'});
Object.assign(I18N.fa,{tabCatalog:'کاتالوگ',tabProfile:'پروفایل',tabEvents:'ایونت ها'});
Object.assign(I18N.es,{tabCatalog:'Catálogo',tabProfile:'Perfil',tabEvents:'Eventos'});
Object.assign(I18N.fr,{tabCatalog:'Catalogue',tabProfile:'Profil',tabEvents:'Événements'});
Object.assign(I18N.ar,{tabCatalog:'الكتالوج',tabProfile:'الملف',tabEvents:'الفعاليات'});

/* v154 audit strings, all 5 languages */
Object.assign(I18N.en,{cartImportTitle:'Shared cart',cartImportText:'{n} items in this link ({new} new, {already} already in your cart{dup}{invalid}). Your cart has not changed yet.',cartImportDup:', {n} duplicates ignored',cartImportInvalid:', {n} not found',cartImportMerge:'Merge into my cart',cartImportReplace:'Replace my cart',cartImportCancel:'Cancel',cartMerged:'Added {added} items{skipped}',cartReplaced:'Cart replaced with {added} items{skipped}',cartSkipped:', {n} did not fit (max 200)',cartImportNone:'No valid items in that cart link',alreadyInCart:'already in cart',sharedView:'You are viewing a shared profile. The uploaded photo is not included in the link (a default avatar is shown); the username and bio do travel with the link. Your own saved profile is untouched.',copyEdit:'Copy and edit',sharedCopyFirst:'Copy this profile first to edit it',approx:'approx.',evToday:'Releasing today',lastSync:'Data updated {date}',eventsSync:'Calendar updated {date}',liveHint:'Live preview. Your set auto-saves on this device. A share link carries the set, username and bio, but not your uploaded photo.'});
Object.assign(I18N.fa,{cartImportTitle:'سبد اشتراکی',cartImportText:'{n} آیتم تو این لینک هست ({new} تای تازه، {already} تا از قبل تو سبدت هست{dup}{invalid}). سبدت هنوز عوض نشده.',cartImportDup:'، {n} تکراری نادیده گرفته شد',cartImportInvalid:'، {n} تا پیدا نشد',cartImportMerge:'ادغام با سبد من',cartImportReplace:'جایگزینی سبد من',cartImportCancel:'انصراف',cartMerged:'{added} آیتم اضافه شد{skipped}',cartReplaced:'سبد با {added} آیتم جایگزین شد{skipped}',cartSkipped:'، {n} تا جا نشد (حداکثر ۲۰۰)',cartImportNone:'آیتم معتبری تو اون لینک سبد نیست',alreadyInCart:'از قبل تو سبد هست',sharedView:'داری یه پروفایل اشتراکی رو میبینی. عکس آپلودی تو لینک نیست (آواتار پیش‌فرض نشون داده میشه)؛ نام کاربری و بایو همراه لینک میان. پروفایل ذخیره شده خودت دست نخورده میمونه.',copyEdit:'کپی و ویرایش',sharedCopyFirst:'اول این پروفایل رو کپی کن تا ویرایشش کنی',approx:'تقریبی',evToday:'امروز منتشر میشود',lastSync:'داده‌ها به‌روزرسانی {date}',eventsSync:'تقویم به‌روزرسانی {date}',liveHint:'پیش‌نمایش زنده. ستت روی همین دستگاه ذخیره میشود. لینک اشتراک ست، نام کاربری و بایو رو میبره ولی عکس آپلودی رو نه.'});
Object.assign(I18N.es,{cartImportTitle:'Carrito compartido',cartImportText:'{n} objetos en este enlace ({new} nuevos, {already} ya en tu carrito{dup}{invalid}). Tu carrito aún no ha cambiado.',cartImportDup:', {n} duplicados ignorados',cartImportInvalid:', {n} no encontrados',cartImportMerge:'Combinar con mi carrito',cartImportReplace:'Reemplazar mi carrito',cartImportCancel:'Cancelar',cartMerged:'{added} objetos añadidos{skipped}',cartReplaced:'Carrito reemplazado con {added} objetos{skipped}',cartSkipped:', {n} no cupieron (máx. 200)',cartImportNone:'Sin objetos válidos en ese enlace',alreadyInCart:'ya en el carrito',sharedView:'Estás viendo un perfil compartido. La foto subida no va en el enlace (se muestra un avatar predeterminado); el nombre y la bio sí viajan con el enlace. Tu perfil guardado no se toca.',copyEdit:'Copiar y editar',sharedCopyFirst:'Copia primero este perfil para editarlo',approx:'aprox.',evToday:'Sale hoy',lastSync:'Datos actualizados el {date}',eventsSync:'Calendario actualizado el {date}',liveHint:'Vista previa en vivo. Tu conjunto se guarda en este dispositivo. El enlace lleva el conjunto, el nombre y la bio, pero no tu foto.'});
Object.assign(I18N.fr,{cartImportTitle:'Panier partagé',cartImportText:'{n} objets dans ce lien ({new} nouveaux, {already} déjà dans votre panier{dup}{invalid}). Votre panier n’a pas encore changé.',cartImportDup:', {n} doublons ignorés',cartImportInvalid:', {n} introuvables',cartImportMerge:'Fusionner avec mon panier',cartImportReplace:'Remplacer mon panier',cartImportCancel:'Annuler',cartMerged:'{added} objets ajoutés{skipped}',cartReplaced:'Panier remplacé par {added} objets{skipped}',cartSkipped:', {n} sans place (max 200)',cartImportNone:'Aucun objet valide dans ce lien',alreadyInCart:'déjà dans le panier',sharedView:'Vous voyez un profil partagé. La photo envoyée n’est pas dans le lien (avatar par défaut affiché) ; le nom et la bio voyagent avec le lien. Votre profil enregistré reste intact.',copyEdit:'Copier et modifier',sharedCopyFirst:'Copiez d’abord ce profil pour le modifier',approx:'environ',evToday:'Sortie aujourd’hui',lastSync:'Données mises à jour le {date}',eventsSync:'Calendrier mis à jour le {date}',liveHint:'Aperçu en direct. Votre set est enregistré sur cet appareil. Le lien emporte le set, le nom et la bio, mais pas votre photo.'});
Object.assign(I18N.ar,{cartImportTitle:'سلة مشتركة',cartImportText:'{n} عنصرًا في هذا الرابط ({new} جديد، {already} في سلتك أصلًا{dup}{invalid}). لم تتغير سلتك بعد.',cartImportDup:'، تم تجاهل {n} مكررًا',cartImportInvalid:'، {n} غير موجود',cartImportMerge:'دمج مع سلتي',cartImportReplace:'استبدال سلتي',cartImportCancel:'إلغاء',cartMerged:'تمت إضافة {added} عنصرًا{skipped}',cartReplaced:'تم استبدال السلة بـ {added} عنصرًا{skipped}',cartSkipped:'، {n} لم يتسع (الحد 200)',cartImportNone:'لا عناصر صالحة في رابط السلة',alreadyInCart:'في السلة أصلًا',sharedView:'أنت تشاهد ملفًا مشتركًا. الصورة المرفوعة ليست في الرابط (تظهر صورة افتراضية)؛ اسم المستخدم والنبذة ينتقلان مع الرابط. ملفك المحفوظ لا يُمس.',copyEdit:'نسخ وتعديل',sharedCopyFirst:'انسخ هذا الملف أولًا لتعديله',approx:'تقريبًا',evToday:'يصدر اليوم',lastSync:'حُدثت البيانات في {date}',eventsSync:'حُدث التقويم في {date}',liveHint:'معاينة مباشرة. تُحفظ مجموعتك على هذا الجهاز. الرابط يحمل المجموعة والاسم والنبذة، لا صورتك المرفوعة.'});

let lang=store.get('plato-lang','');
if(!LANGS[lang]){ /* no stored choice: browser language, else English */
  lang='en';
  for(const n of (navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language])){
    const c=String(n||'').toLowerCase().split('-')[0];
    if(LANGS[c]){lang=c;break}
  }
}
/* v558: user-visible explanation after invalid input/paste; all five locales. */
Object.assign(I18N.en,{usernameChars:'Username: letters (A–Z), digits (0–9), and underscore (_) only.'});
Object.assign(I18N.fa,{usernameChars:'نام کاربری فقط حروف انگلیسی، اعداد انگلیسی و زیرخط (_) را می‌پذیرد.'});
Object.assign(I18N.ar,{usernameChars:'اسم المستخدم يقبل الحروف الإنجليزية والأرقام الإنجليزية والشرطة السفلية (_) فقط.'});
Object.assign(I18N.es,{usernameChars:'El usuario admite solo letras inglesas, números y guion bajo (_).'});
Object.assign(I18N.fr,{usernameChars:'Le nom d’utilisateur accepte seulement les lettres anglaises, les chiffres et le tiret bas (_).'});
Object.assign(I18N.en,{usernameMax:'Username is at most 12 characters.',bioMax:'Bio is at most 150 characters.'});
Object.assign(I18N.fa,{usernameMax:'نام کاربری حداکثر ۱۲ حرف است.',bioMax:'بایو حداکثر ۱۵۰ حرف است.'});
Object.assign(I18N.ar,{usernameMax:'اسم المستخدم ١٢ حرفًا كحد أقصى.',bioMax:'النبذة ١٥٠ حرفًا كحد أقصى.'});
Object.assign(I18N.es,{usernameMax:'El usuario tiene máximo 12 caracteres.',bioMax:'La bio tiene máximo 150 caracteres.'});
Object.assign(I18N.fr,{usernameMax:'Le nom d’utilisateur fait 12 caractères maximum.',bioMax:'La bio fait 150 caractères maximum.'});
/* v679 audio sample stems x5; unknown stems fall back to fmtAudioLabel */
Object.assign(I18N.en,{audioStart:'Start',audioShoot:'Shoot',audioBackground:'Background',audioDrop:'Drop',audioMatchWin:'Match win',audioHit:'Hit',audioPocket:'Pocket',audioRoll:'Roll',audioSwing:'Swing'});
Object.assign(I18N.fa,{audioStart:'شروع',audioShoot:'ضربه',audioBackground:'پس‌زمینه',audioDrop:'انداختن',audioMatchWin:'برد بازی',audioHit:'برخورد',audioPocket:'پاکت',audioRoll:'غلتش',audioSwing:'تاب'});
Object.assign(I18N.ar,{audioStart:'البداية',audioShoot:'ضربة',audioBackground:'الخلفية',audioDrop:'إسقاط',audioMatchWin:'الفوز بالمباراة',audioHit:'اصطدام',audioPocket:'في الجيب',audioRoll:'تدحرج',audioSwing:'تأرجح'});
Object.assign(I18N.es,{audioStart:'Inicio',audioShoot:'Tiro',audioBackground:'Fondo',audioDrop:'Caída',audioMatchWin:'Victoria',audioHit:'Impacto',audioPocket:'Entronerar',audioRoll:'Rodamiento',audioSwing:'Balanceo'});
Object.assign(I18N.fr,{audioStart:'Début',audioShoot:'Tir',audioBackground:'Fond',audioDrop:'Chute',audioMatchWin:'Victoire',audioHit:'Impact',audioPocket:'Empocher',audioRoll:'Roulement',audioSwing:'Balancement'});
const EXTRA_I18N={
en:{primaryNav:'Primary',profilePreview:'Profile preview',profileSections:'Profile builder sections',searchItems:'Search items',categories:'Categories',cartFull:'Cart is full (200 items). Remove an item first.',saveFailed:'Could not save on this device. It will stay for this session only; copy a link as backup.',offline:'You are offline. Showing saved content where available.',online:'Back online.',retry:'Retry',loadFailed:'Data could not load. Check your connection and retry.',priceEach:'Price range applies to each currency separately. 1 Pip ≈ 250 Coins for sorting.',clearSetDetail:'Clear items, bio, stars, star skin and ID color? Username and avatar stay. Undo can restore this.',pngMissing:'Picture failed: {layer} could not load.',pngBusy:'Preparing download…',audioSample:'Sound',sharedReplace:'Your previous set is kept in Undo.',avatarStillDownloaded:'Still picture downloaded (PNG); animation is kept in your profile',downloadCancelled:'Download cancelled'},
fa:{primaryNav:'ناوبری اصلی',profilePreview:'پیش‌نمایش پروفایل',profileSections:'بخش‌های ساخت پروفایل',searchItems:'جستجوی آیتم',categories:'دسته‌ها',cartFull:'سبد پره (۲۰۰ آیتم). اول یه آیتم رو حذف کن.',saveFailed:'روی این دستگاه ذخیره نشد. فقط تو همین نشست میمونه؛ برای پشتیبان لینک رو کپی کن.',offline:'آفلاینی. محتوای ذخیره‌شده نمایش داده میشه.',online:'دوباره آنلاین شدی.',retry:'تلاش دوباره',loadFailed:'داده بارگذاری نشد. اتصال رو چک کن و دوباره تلاش کن.',priceEach:'بازه قیمت برای هر ارز جداگانه حساب میشه. برای مرتب‌سازی ۱ پیپ ≈ ۲۵۰ کوین.',clearSetDetail:'آیتم‌ها، بایو، ستاره‌ها، اسکین ستاره و رنگ آیدی پاک بشن؟ نام کاربری و آواتار میمونن. با برگردون قابل بازیابیه.',pngMissing:'عکس ساخته نشد: {layer} بارگذاری نشد.',pngBusy:'در حال آماده کردن دانلود…',audioSample:'صدا',sharedReplace:'ست قبلیت تو برگردون نگه داشته شد.',avatarStillDownloaded:'عکس ثابت دانلود شد (PNG)؛ انیمیشن توی پروفایلت میمونه',downloadCancelled:'دانلود لغو شد'},
es:{primaryNav:'Principal',profilePreview:'Vista previa del perfil',profileSections:'Secciones del creador',searchItems:'Buscar objetos',categories:'Categorías',cartFull:'El carrito está lleno (200). Quita un objeto primero.',saveFailed:'No se pudo guardar en este dispositivo. Solo quedará en esta sesión; copia un enlace como respaldo.',offline:'Sin conexión. Mostrando contenido guardado.',online:'Conexión restaurada.',retry:'Reintentar',loadFailed:'No se pudieron cargar los datos. Revisa tu conexión.',priceEach:'El rango se aplica a cada moneda por separado. 1 Pip ≈ 250 monedas para ordenar.',clearSetDetail:'¿Borrar objetos, bio, estrellas, skin y color? Usuario y avatar se quedan. Deshacer puede restaurarlo.',pngMissing:'La imagen falló: no se cargó {layer}.',pngBusy:'Preparando la descarga…',audioSample:'Sonido',sharedReplace:'Tu conjunto anterior quedó en Deshacer.',avatarStillDownloaded:'Imagen fija descargada (PNG); la animación queda en tu perfil',downloadCancelled:'Descarga cancelada'},
fr:{primaryNav:'Navigation principale',profilePreview:'Aperçu du profil',profileSections:'Sections du créateur',searchItems:'Rechercher des objets',categories:'Catégories',cartFull:'Panier plein (200). Retirez d’abord un objet.',saveFailed:'Enregistrement impossible sur cet appareil. Session uniquement ; copiez un lien en secours.',offline:'Hors ligne. Contenu enregistré affiché.',online:'Connexion rétablie.',retry:'Réessayer',loadFailed:'Données non chargées. Vérifiez la connexion.',priceEach:'La plage s’applique à chaque monnaie séparément. 1 Pip ≈ 250 pièces pour le tri.',clearSetDetail:'Effacer objets, bio, étoiles, skin et couleur ? Nom et avatar restent. Annuler peut restaurer.',pngMissing:'Image échouée : {layer} non chargé.',pngBusy:'Préparation du téléchargement…',audioSample:'Son',sharedReplace:'Votre ancien set est dans Annuler.',avatarStillDownloaded:'Image fixe téléchargée (PNG) ; l’animation reste dans ton profil',downloadCancelled:'Téléchargement annulé'},
ar:{primaryNav:'التنقل الرئيسي',profilePreview:'معاينة الملف',profileSections:'أقسام منشئ الملف',searchItems:'ابحث عن عناصر',categories:'الفئات',cartFull:'السلة ممتلئة (200). احذف عنصرًا أولًا.',saveFailed:'تعذر الحفظ على هذا الجهاز. سيبقى في هذه الجلسة فقط؛ انسخ رابطًا كنسخة احتياطية.',offline:'أنت غير متصل. يتم عرض المحتوى المحفوظ.',online:'عاد الاتصال.',retry:'إعادة المحاولة',loadFailed:'تعذر تحميل البيانات. تحقق من الاتصال.',priceEach:'ينطبق نطاق السعر على كل عملة على حدة. 1 نقطة ≈ 250 عملة للترتيب.',clearSetDetail:'مسح العناصر والنبذة والنجوم والمظهر واللون؟ يبقى الاسم والصورة. يمكن للتراجع الاستعادة.',pngMissing:'فشلت الصورة: لم يتم تحميل {layer}.',pngBusy:'جارٍ تجهيز التنزيل…',audioSample:'الصوت',sharedReplace:'مجموعتك السابقة محفوظة في التراجع.',avatarStillDownloaded:'تم تنزيل صورة ثابتة (PNG)؛ وتبقى الحركة في ملفك',downloadCancelled:'تم إلغاء التنزيل'}};
for(const l in EXTRA_I18N)Object.assign(I18N[l],EXTRA_I18N[l]);
const t=(k,vars)=>{let s=(I18N[lang]&&I18N[lang][k])||I18N.en[k]||k;if(vars)for(const v in vars)s=s.replaceAll('{'+v+'}',()=>String(vars[v]));return s};
/* v530 audit P2-02: t() is plain-text semantics (textContent/aria sinks
   show literal &); tHtml escapes vars for innerHTML sinks so a future
   caller cannot inject markup through a name. Footer anchors stay t()
   with trusted literal vars. */
const tHtml=(k,vars)=>{const o={};if(vars)for(const v in vars)o[v]=esc(vars[v]);return t(k,o)};
/* Singular forms: tp('cartMerged',1,...) -> 'Added 1 item', never '1 items'.
   Falls back to the plural string in the SAME language, not English. */
Object.assign(I18N.en,{cartImportMore:'+{n} more',itemsShowingOne:'{total} item',cartImportTextOne:'{n} item in this link ({new} new, {already} already in your cart{dup}{invalid}). Your cart has not changed yet.',cartMergedOne:'Added {added} item{skipped}',cartReplacedOne:'Cart replaced with {added} item{skipped}'});
Object.assign(I18N.fa,{cartImportMore:'+{n} مورد دیگر',itemsShowingOne:'{total} آیتم',cartImportTextOne:'{n} آیتم تو این لینک هست ({new} تای تازه، {already} تا از قبل تو سبدت هست{dup}{invalid}). سبدت هنوز عوض نشده.',cartMergedOne:'{added} آیتم اضافه شد{skipped}',cartReplacedOne:'سبد با {added} آیتم جایگزین شد{skipped}'});
Object.assign(I18N.es,{cartImportMore:'+{n} más',itemsShowingOne:'{total} objeto',cartImportTextOne:'{n} objeto en este enlace ({new} nuevo, {already} ya en tu carrito{dup}{invalid}). Tu carrito aún no ha cambiado.',cartMergedOne:'{added} objeto añadido{skipped}',cartReplacedOne:'Carrito reemplazado con {added} objeto{skipped}'});
Object.assign(I18N.fr,{cartImportMore:'+{n} de plus',itemsShowingOne:'{total} objet',cartImportTextOne:'{n} objet dans ce lien ({new} nouveau, {already} déjà dans votre panier{dup}{invalid}). Votre panier n’a pas encore changé.',cartMergedOne:'{added} objet ajouté{skipped}',cartReplacedOne:'Panier remplacé par {added} objet{skipped}'});
Object.assign(I18N.ar,{cartImportMore:'+{n} أخرى',itemsShowingOne:'{total} عنصر',cartImportTextOne:'{n} عنصر في هذا الرابط ({new} جديد، {already} في سلتك أصلًا{dup}{invalid}). لم تتغير سلتك بعد.',cartMergedOne:'تمت إضافة {added} عنصر{skipped}',cartReplacedOne:'تم استبدال السلة بـ {added} عنصر{skipped}'});

Object.assign(I18N.en,{hideFilters:'Hide filters',showFilters:'Show filters'});Object.assign(I18N.fa,{hideFilters:'مخفی کردن فیلتر‌ها',showFilters:'نمایش فیلتر‌ها'});Object.assign(I18N.es,{hideFilters:'Ocultar filtros',showFilters:'Mostrar filtros'});Object.assign(I18N.fr,{hideFilters:'Masquer les filtres',showFilters:'Afficher les filtres'});Object.assign(I18N.ar,{hideFilters:'إخفاء الفلاتر',showFilters:'إظهار الفلاتر'});
Object.assign(I18N.en,{soundPreview:'Sound preview'});Object.assign(I18N.fa,{soundPreview:'پیش‌نمایش صدا'});Object.assign(I18N.es,{soundPreview:'Vista previa de sonido'});Object.assign(I18N.fr,{soundPreview:'Aperçu sonore'});Object.assign(I18N.ar,{soundPreview:'معاينة الصوت'});
Object.assign(I18N.en,{redo:'Redo',addSetCart:'Add set',addSetCartFull:'Add whole set to cart',setAddedCart:'Set added to cart',confirm:'Confirm',cancel:'Cancel',play:'Play',pause:'Pause',backTop:'Back to top',defaultWhite:'Default White',selectedColors:'Selected colors'});
Object.assign(I18N.fa,{redo:'جلو',addSetCart:'افزودن ست',addSetCartFull:'افزودن کل ست به سبد',setAddedCart:'ست به سبد اضافه شد',confirm:'تایید',cancel:'لغو',play:'پخش',pause:'مکث',backTop:'برگشت به بالا',defaultWhite:'سفید پیشفرض',selectedColors:'رنگهای انتخاب شده'});
Object.assign(I18N.es,{redo:'Rehacer',addSetCart:'Añadir set',addSetCartFull:'Añadir todo el set al carrito',setAddedCart:'Set añadido al carrito',confirm:'Confirmar',cancel:'Cancelar',play:'Reproducir',pause:'Pausar',backTop:'Volver arriba',defaultWhite:'Blanco predeterminado',selectedColors:'Colores seleccionados'});
Object.assign(I18N.fr,{redo:'Refaire',addSetCart:'Ajouter le set',addSetCartFull:'Ajouter tout le set au panier',setAddedCart:'Set ajouté au panier',confirm:'Confirmer',cancel:'Annuler',play:'Lire',pause:'Pause',backTop:'Retour en haut',defaultWhite:'Blanc par défaut',selectedColors:'Couleurs sélectionnées'});
Object.assign(I18N.ar,{redo:'إعادة',addSetCart:'إضافة المجموعة',addSetCartFull:'إضافة المجموعة كاملة إلى السلة',setAddedCart:'أُضيفت المجموعة إلى السلة',confirm:'تأكيد',cancel:'إلغاء',play:'تشغيل',pause:'إيقاف',backTop:'العودة للأعلى',defaultWhite:'الأبيض الافتراضي',selectedColors:'الألوان المحددة'});
/* v559 Your set stage 1 strings, all 5 languages */
Object.assign(I18N.en,{change:'Change',choose:'Choose',setEmptyHint:'Nothing picked yet. Tap Choose and start with a banner.'});
Object.assign(I18N.fa,{change:'عوض کردن',choose:'انتخاب',setEmptyHint:'هنوز چیزی انتخاب نکردی. روی انتخاب بزن و از بنر شروع کن.'});
Object.assign(I18N.es,{change:'Cambiar',choose:'Elegir',setEmptyHint:'Aún no elegiste nada. Toca Elegir y empieza con un banner.'});
Object.assign(I18N.fr,{change:'Changer',choose:'Choisir',setEmptyHint:'Rien de choisi pour le moment. Touchez Choisir et commencez par une bannière.'});
Object.assign(I18N.ar,{change:'تغيير',choose:'اختيار',setEmptyHint:'لم تختر شيئًا بعد. اضغط اختيار وابدأ بالبانر.'});
/* v568 audit D1: preview hotspots announce their edit purpose, 5 languages */
Object.assign(I18N.en,{editSlot:'Edit {name}'});
Object.assign(I18N.fa,{editSlot:'ویرایش {name}'});
Object.assign(I18N.es,{editSlot:'Editar {name}'});
Object.assign(I18N.fr,{editSlot:'Modifier {name}'});
Object.assign(I18N.ar,{editSlot:'تحرير {name}'});
Object.assign(I18N.en,{tryFailed:'Could not apply this item to your profile'});
Object.assign(I18N.en,{avatarAnimatedDownloaded:'Animated avatar downloaded'});
Object.assign(I18N.fa,{avatarAnimatedDownloaded:'آواتار متحرک دانلود شد'});
Object.assign(I18N.es,{avatarAnimatedDownloaded:'Avatar animado descargado'});
Object.assign(I18N.fr,{avatarAnimatedDownloaded:'Avatar animé téléchargé'});
Object.assign(I18N.ar,{avatarAnimatedDownloaded:'تم تنزيل الصورة المتحركة'});Object.assign(I18N.fa,{tryFailed:'این آیتم روی پروفایلت اعمال نشد'});Object.assign(I18N.es,{tryFailed:'No se pudo aplicar este objeto a tu perfil'});Object.assign(I18N.fr,{tryFailed:'Impossible d’appliquer cet objet à votre profil'});Object.assign(I18N.ar,{tryFailed:'تعذّر تطبيق هذا العنصر على ملفك'});
const tp=(k,n,vars)=>{const key=n===1&&I18N[lang]&&I18N[lang][k+'One']?k+'One':k;return t(key,vars)};
const itemWord=n=>n===1?t('item'):t('items');
/* v694 audit P2-09: preview hotspots announced only their edit
   purpose ("Edit Banner"), never the current value, so a screen
   reader user could not tell what was selected without opening
   each picker. Labels now carry the item name (or None), the
   username and the star count, in the current language. Called
   from applyLang and every renderProfile, so language switches,
   picks, shuffle, undo and Clear all stay current. */
function syncPreviewHotspotLabels(){
  const itemName=id=>{const it=id&&byId.get(id);return it?it[1]:t('none')};
  const set=(sel,key,value)=>{const el=$(sel);if(el)el.setAttribute('aria-label',t('editSlot',{name:t(key)})+': '+value)};
  set('#pbBanner','banner',itemName(profile.banner));
  set('#pbFrame','frame',itemName(profile.frame));
  set('#pbBubble','chatBubble',itemName(profile.bubble)+'. '+($('#pbBioText')?.textContent||'')); /* label-in-name: visible bio text must be in the accessible name (WCAG 2.5.3) */
  set('#pbBadgeArt','badge',itemName(profile.badge));
  set('#pbName','username',pbUser||PB_DEFAULT_USER);
  const stars=Number.isFinite(+profile.stars)&&profile.stars!==null&&profile.stars!==''?Math.max(0,Math.min(5,Math.round(+profile.stars))):0;
  set('#pbStars','stars',fmt(stars));
}
function applyLang(saveChoice,deferCatalog){
  document.title='PlatoDex — '+t('catalog')+', '+t('profile')+' & '+t('events'); /* v664 localized title */
  document.documentElement.lang=lang;
  document.documentElement.dir=LANGS[lang].dir;
  $$('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n)); $$('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.i18nAria))); renderFooter(); $$('[data-i18n-ph]').forEach(el=>el.placeholder=t(el.dataset.i18nPh)); $('#filterBtn').textContent=t('filtersBtn');
  {const sr=$('#search');sr.placeholder=t('search',{n:fmt(DATA?DATA.meta.count:Number(sr.dataset.count)||0)});}
  $$('button[data-close],button[data-cart-close]').forEach(el=>el.setAttribute('aria-label',t('close'))); const db=$('#dBack'); if(db)db.setAttribute('aria-label',t('back'));
  const rb=$('#reverseSort'); if(rb){rb.setAttribute('aria-label',t('reverseSort'));rb.title=t('reverseSort')}
  const sel=$('#langSel'); if(sel)sel.value=lang;
  const bioIn2=$('#pbBio'); if(bioIn2)bioIn2.placeholder=sampleBio(); const bt=$('#pbBioText'); if(bt&&!profile.bio)bt.textContent=sampleBio();
  const pMin=$('#priceMin'),pMax=$('#priceMax'); if(pMin){pMin.value=formatPrice(state.min);pMin.setAttribute('aria-label',t('price')+' '+t('min'))} if(pMax){pMax.value=formatPrice(state.max);pMax.setAttribute('aria-label',t('price')+' '+t('max'))}
  const sortSel=$('#sort'); if(sortSel)sortSel.setAttribute('aria-label',t('sort'));
  const curSeg=$('#currencySeg'); if(curSeg)curSeg.setAttribute('aria-label',t('currency'));
  const srch=$('#search'); if(srch)srch.setAttribute('aria-label',t('search',{n:DATA?fmt(DATA.meta.count):''}));
  const fb2=$('#filterBtn'); if(fb2)fb2.setAttribute('aria-label',t('filtersBtn'));
  const cs=$('#closeSidebar'); if(cs)cs.setAttribute('aria-label',t('close'));
  const un=$('#pbUsername'); if(un)un.setAttribute('aria-label',t('username'));
  syncPreviewHotspotLabels(); /* v568 D1 + v694 P2-09 current value */
  const bi=$('#pbBio'); if(bi)bi.setAttribute('aria-label',t('bioLabel'));
  const retry=$('#loadRetry'); if(retry)retry.textContent=t('retry');
  syncOfflineBar(); if(typeof syncDesktopFilterToggle==='function')syncDesktopFilterToggle(); syncSortNote(); renderDataSync(); renderSharedBar(); syncAdaptiveLayout();
  requestAnimationFrame(()=>{if(typeof moveTopPill==='function')moveTopPill();if(typeof movePbPill==='function')movePbPill()});
  if(saveChoice)store.set('plato-lang',lang); /* only explicit picks override browser default */
  if(DATA){renderMetaLine();if(state.view==='profile'){cancelApplyFilters();catalogStale=true;if(profileLoaded)renderProfile()}else if(state.view==='events'){cancelApplyFilters();catalogStale=true;renderEvents()}else if(!deferCatalog){scheduleFilters();/* v695 audit P2-02: a language switch already paints the new labels/dir in this task, so the 12k filter rebuild no longer has to block that paint: filter lists and grid rebuild in yielded slices (aria-busy via applyFiltersChunked), superseded cleanly by a newer switch/filter/view change. Boot still defers to the chunked first render in init, before .data-ready paint (v526). */buildFiltersChunked().then(ok=>{if(ok&&state.view==='catalog'&&!filterActive&&!filterDebTimer)return applyFiltersChunked(true) /* a currency/filter run already in flight renders the new language; do not cancel its fade */}).catch(()=>{})}renderCart();syncCartBtn();if(current&&!$('#drawer').hidden)openDrawer(current,true)}
}

let toastTimer=0,toastClearTimer=0,toastGen=0,toastLastMsg='',toastAnim=null,toastProgressAnim=null,toastExitAnim=null,toastDeadline=0,toastRemaining=0,toastHover=false,toastFocus=false,toastRingObserver=null;
/* v513 toast timing (owner): every toast, plain or Undo, lives exactly
   5s of active time. The timer ring is an SVG rect stroke with
   pathLength=100, so stroke-dashoffset drains by arc length: uniform
   speed all the way around the pill (the old conic-gradient swept by
   angle from the centre, which races along the long edges and crawls
   around the ends). Exit fade runs in the last 200ms of the same 5s
   timeline and removal happens on its finish, so ring-empty, fade-end
   and removal land together; cancelling the ring never resets it to
   full (that reset was the end ghost). Hover/focus/hidden tab pause
   ring, exit and deadline together. Reduced motion: static ring,
   no fade, still removed at 5s. */
const TOAST_MS=5000,TOAST_EXIT_MS=200;
function syncToastRing(el){const svg=el&&el.querySelector('.toast-ring');if(!svg)return;const w=el.offsetWidth,h=el.offsetHeight;if(w<=2||h<=2)return; /* v571 owner: ring is the border itself (CSS border transparent, track = old border colour); svg is offset -1px in CSS so this rect stroke spans the outer 0-2px exactly, no second inner layer */svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('width',w);svg.setAttribute('height',h);const radius=Math.max(0,Math.min((h-2)/2,(parseFloat(getComputedStyle(el).borderTopLeftRadius)||0)-1));svg.querySelectorAll('rect').forEach(r=>{r.setAttribute('x',1);r.setAttribute('y',1);r.setAttribute('width',Math.max(0,w-2));r.setAttribute('height',Math.max(0,h-2));r.setAttribute('rx',radius);r.setAttribute('ry',radius)})}
function makeToastRing(el){const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');svg.setAttribute('class','toast-ring');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');for(const cls of ['toast-ring-track','toast-ring-progress']){const r=document.createElementNS(ns,'rect');r.setAttribute('class',cls);r.setAttribute('pathLength','100');svg.appendChild(r)}el.prepend(svg);syncToastRing(el);if(window.ResizeObserver&&!toastRingObserver){toastRingObserver=new ResizeObserver(()=>{const t=$('#toast');if(t&&(t.classList.contains('show')||t.classList.contains('toast-leaving')))syncToastRing(t)});toastRingObserver.observe(el)}return svg.querySelector('.toast-ring-progress')}
function pauseToastTimer(){const el=$('#toast');if(!el||!el.classList.contains('show')||!toastDeadline)return;toastRemaining=Math.max(0,toastDeadline-performance.now());toastDeadline=0;clearTimeout(toastTimer);if(toastProgressAnim)toastProgressAnim.pause();if(toastExitAnim)toastExitAnim.pause()}
function resumeToastTimer(){const el=$('#toast');if(!el||!el.classList.contains('show')||toastDeadline||toastHover||toastFocus||document.hidden)return;if(toastRemaining<=0){hideToast();return}const gen=toastGen;toastDeadline=performance.now()+toastRemaining;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{if(gen===toastGen)finishToast(el,gen)},toastRemaining+(toastExitAnim?80:0));if(toastProgressAnim)toastProgressAnim.play();if(toastExitAnim)toastExitAnim.play()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseToastTimer();else resumeToastTimer()});
function finishToast(el,gen){if(gen!==toastGen)return;clearTimeout(toastTimer);clearTimeout(toastClearTimer);el.style.setProperty('transition','none','important');el.classList.remove('show','has-action','toast-leaving','toast-oneline');el.textContent='';if(toastAnim){toastAnim.cancel();toastAnim=null}if(toastProgressAnim){toastProgressAnim.cancel();toastProgressAnim=null}if(toastExitAnim){toastExitAnim.cancel();toastExitAnim=null}toastDeadline=0;toastRemaining=0;toastLastMsg='';requestAnimationFrame(()=>el.style.removeProperty('transition'))}
function hideToast(){const el=$('#toast');if(!el)return;const gen=++toastGen;clearTimeout(toastTimer);clearTimeout(toastClearTimer);toastDeadline=0;toastRemaining=0;if(!el.classList.contains('show')||reduceMotion.matches||!el.animate){finishToast(el,gen);return}if(toastProgressAnim){try{toastProgressAnim.commitStyles()}catch(e){}toastProgressAnim.cancel();toastProgressAnim=null}if(toastExitAnim){toastExitAnim.cancel();toastExitAnim=null}if(toastAnim){try{toastAnim.commitStyles()}catch(e){}toastAnim.cancel();toastAnim=null}el.classList.add('toast-leaving');toastExitAnim=el.animate([{opacity:getComputedStyle(el).opacity,translate:'0 0',scale:'1'},{opacity:0,translate:'0 6px',scale:'.99'}],{duration:TOAST_EXIT_MS,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'});toastExitAnim.onfinish=()=>finishToast(el,gen);toastClearTimer=setTimeout(()=>finishToast(el,gen),TOAST_EXIT_MS+80)}
function toast(msg,actionLabel,actionFn){const el=$('#toast');if(!el)return;if(!actionFn&&el.classList.contains('show')&&toastLastMsg===String(msg))return;toastLastMsg=String(msg);const gen=++toastGen;clearTimeout(toastTimer);clearTimeout(toastClearTimer);if(toastAnim){toastAnim.cancel();toastAnim=null}if(toastProgressAnim){toastProgressAnim.cancel();toastProgressAnim=null}if(toastExitAnim){toastExitAnim.cancel();toastExitAnim=null}toastHover=false;toastFocus=false;const wasShown=el.classList.contains('show');el.classList.remove('toast-leaving','toast-instant');el.style.removeProperty('transition');el.style.removeProperty('opacity');el.style.removeProperty('translate');el.style.removeProperty('scale');el.classList.toggle('has-action',!!(actionLabel&&actionFn));el.classList.toggle('toast-oneline',String(msg)===t('updateReady')||String(msg)===t('profileLinkCopied')||String(msg)===t('cartLinkCopied')) /* v570 owner: cart-copied toast is one line */;el.innerHTML='';const ring=makeToastRing(el);const span=document.createElement('span');span.textContent=msg;el.appendChild(span);if(actionLabel&&actionFn){const b=document.createElement('button');b.type='button';b.className='toast-action';b.textContent=actionLabel;b.onclick=()=>{if(gen!==toastGen)return;hideToast();actionFn()};el.appendChild(b)}el.classList.add('show');syncToastRing(el);if(!reduceMotion.matches&&el.animate){toastAnim=el.animate(wasShown?[{transform:'translate(-50%,7px) scale(.985)',opacity:.35},{transform:'translate(-50%,0) scale(1)',opacity:1}]:[{transform:'translate(-50%,18px) scale(.97)',opacity:0},{transform:'translate(-50%,0) scale(1)',opacity:1}],{duration:wasShown?200:250,easing:'cubic-bezier(.22,1,.36,1)'});toastAnim.onfinish=()=>{if(gen===toastGen)toastAnim=null}}const toastMs=TOAST_MS;toastRemaining=toastMs;toastDeadline=performance.now()+toastMs;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{if(gen===toastGen)finishToast(el,gen)},toastMs+((!reduceMotion.matches&&el.animate)?80:0));if(!reduceMotion.matches&&ring.animate){toastProgressAnim=ring.animate([{strokeDashoffset:'0'},{strokeDashoffset:'100'}],{duration:toastMs,easing:'linear',fill:'forwards'});toastProgressAnim.onfinish=()=>{if(gen===toastGen)toastProgressAnim=null};toastExitAnim=el.animate([{opacity:1,translate:'0 0',scale:'1'},{opacity:0,translate:'0 6px',scale:'.99'}],{delay:toastMs-TOAST_EXIT_MS,duration:TOAST_EXIT_MS,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'});toastExitAnim.onfinish=()=>finishToast(el,gen)}/* v558: touch taps/long presses generate synthetic mouse events and may
   leave a button focused. Neither should freeze the five-second toast.
   Desktop hover and keyboard-visible Undo focus keep the accessible pause. */
el.onpointerenter=e=>{if(e.pointerType==='mouse'&&matchMedia('(hover: hover) and (pointer: fine)').matches){toastHover=true;pauseToastTimer()}};
el.onpointerleave=e=>{if(e.pointerType==='mouse'&&toastHover){toastHover=false;resumeToastTimer()}};
el.onfocusin=e=>{if(matchMedia('(hover: hover) and (pointer: fine)').matches&&e.target.matches(':focus-visible')){toastFocus=true;pauseToastTimer()}};
el.onfocusout=e=>{if(e.relatedTarget&&el.contains(e.relatedTarget)&&e.relatedTarget.matches(':focus-visible'))return;if(toastFocus){toastFocus=false;resumeToastTimer()}}}
document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('.toast-action'))return;const el=e.target.closest&&e.target.closest('#toast.show');if(!el)return;const x0=e.clientX;const move=ev=>{if(Math.abs(ev.clientX-x0)>70){hideToast();cleanup()}};const cleanup=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',cleanup);removeEventListener('pointercancel',cleanup)};addEventListener('pointermove',move,{passive:true});addEventListener('pointerup',cleanup,{once:true});addEventListener('pointercancel',cleanup,{once:true}) /* v533 audit P3: cancel must not leak the swipe pair */});

/* v415 install prompt: capture the browser install offer and show the
   PlatoDex card instead of the browser mini-infobar. Swiping the card
   down (or its close button / Escape) dismisses it for the whole
   browser session: the flag lives in sessionStorage, so reloads in
   this session never bring it back, while a later session may. */
const INSTALL_DISMISS_KEY='platodex-install-dismissed-session';
let deferredInstallPrompt=null,installPromptTimer=0;
const installDismissed=()=>{try{return sessionStorage.getItem(INSTALL_DISMISS_KEY)==='1'}catch{return false}};
const rememberInstallDismissal=()=>{try{sessionStorage.setItem(INSTALL_DISMISS_KEY,'1')}catch{}};
function hideInstallPrompt(remember){
  const el=$('#installPrompt');clearTimeout(installPromptTimer);
  if(remember)rememberInstallDismissal();
  if(!el||el.hidden)return;
  el.classList.remove('show','dragging');el.classList.add('leaving');
  el.style.transform='';el.style.opacity='';
  setTimeout(()=>{el.hidden=true;el.classList.remove('leaving')},reduceMotion.matches?0:260);
}
function showInstallPrompt(){
  const el=$('#installPrompt');
  if(!el||!deferredInstallPrompt||installDismissed())return;
  if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)return;
  const icon=el.querySelector('.install-prompt-icon');if(icon&&!icon.getAttribute('src'))icon.src=icon.dataset.src; /* v528 F4: hidden prompt icon no longer fetches logo-icon-192 on every cold load (favicon/SW precache already own it) */
  el.hidden=false;el.classList.remove('leaving');
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(deferredInstallPrompt&&!installDismissed())el.classList.add('show')}));
}
addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();deferredInstallPrompt=e;
  clearTimeout(installPromptTimer);
  if(!installDismissed())installPromptTimer=setTimeout(showInstallPrompt,700);
});
addEventListener('appinstalled',()=>{deferredInstallPrompt=null;hideInstallPrompt(true)});
$('#installPromptClose')?.addEventListener('click',()=>hideInstallPrompt(true));
$('#installPromptAction')?.addEventListener('click',async()=>{
  const promptEvent=deferredInstallPrompt;if(!promptEvent)return;
  deferredInstallPrompt=null;hideInstallPrompt(false);
  try{await promptEvent.prompt();await promptEvent.userChoice}catch{}
  rememberInstallDismissal(); /* accepted or refused: no repeat this session */
});
(()=>{const el=$('#installPrompt');if(!el)return;let drag=null;
  el.addEventListener('pointerdown',e=>{
    if(e.target.closest('button'))return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,dy:0};
    el.setPointerCapture?.(e.pointerId);el.classList.add('dragging');
  });
  el.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    drag.dy=Math.max(0,e.clientY-drag.y);
    el.style.transform=`translate(-50%,${drag.dy}px)`;
    el.style.opacity=String(Math.max(.25,1-drag.dy/180));
  });
  const end=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dy=drag.dy,dx=Math.abs(e.clientX-drag.x);drag=null;
    el.classList.remove('dragging');
    if(dy>=56&&dy>dx*1.2)hideInstallPrompt(true);
    else{el.style.transform='';el.style.opacity=''}
  };
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  el.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();hideInstallPrompt(true)}});
})();
function darkConfirm(msg){const existing=$('#darkConfirm');if(existing&&!existing.hidden)return Promise.resolve(false); /* v532 audit P3: re-entrant call must not orphan the first promise/inert */return new Promise(resolve=>{let d=$('#darkConfirm');if(!d){d=document.createElement('div');d.id='darkConfirm';d.className='dark-confirm';d.innerHTML='<div class="dark-confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="darkConfirmMsg"><p id="darkConfirmMsg"></p><div><button type="button" class="ghost" data-no></button><button type="button" class="primary" data-yes></button></div></div>';document.body.appendChild(d)}d.querySelector('p').textContent=msg;d.querySelector('[data-no]').textContent=t('cancel');d.querySelector('[data-yes]').textContent=t('confirm');const prevFocus=document.activeElement;const inerted=[...document.querySelectorAll('.topbar,.layout,#drawer,#cartDrawer,#avatarEditor,#reportCenter,.skip-link,#backTop,#installPrompt,#langMenu,#toast')] /* v537 G6: body-level controls + toast inert behind the confirm */.filter(el=>!el.hasAttribute('inert'));inerted.forEach(el=>el.setAttribute('inert',''));d.hidden=false;const done=v=>{d.hidden=true;d.onclick=null;d.onkeydown=null;inerted.forEach(el=>el.removeAttribute('inert'));syncDialogInert(); /* v537 G6: re-apply the still-open drawer's inert instead of freeing topbar/layout behind it */if(prevFocus&&document.contains(prevFocus))prevFocus.focus({preventScroll:true});resolve(v)};d.querySelector('[data-yes]').onclick=()=>done(true);d.querySelector('[data-no]').onclick=()=>done(false);d.onclick=e=>{if(e.target===d)done(false)};d.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();done(false)}else if(e.key==='Tab'){const f=[d.querySelector('[data-no]'),d.querySelector('[data-yes]')];const idx=f.indexOf(document.activeElement);e.preventDefault();f[(idx+(e.shiftKey?-1:1)+f.length)%f.length].focus()}};d.querySelector('[data-no]').focus()})} /* v410: complete modal, label/Escape/trap/inert/focus restore */
/* v433 report center: user text + automatic debug, copy or GitHub.
   The page URL is sanitised before it leaves the device: profile
   parameters (username/bio/set), cart item lists and search text
   never appear in a report. */
let reportId='',reportPrevFocus=null,reportPrevOverflow='';
function reportSafeUrl(){
  const base=location.origin+location.pathname,hash=location.hash||'';
  if(hash.startsWith('#item=')){const id=hash.slice(6).split(/[?&#]/)[0];return base+'#item='+encodeURIComponent(id.slice(0,20))}
  if(hash.startsWith('#type=')){const slug=hash.slice(6).split(/[?&#]/)[0];return base+'#type='+encodeURIComponent(slug.slice(0,60))}
  if(hash.startsWith('#profile'))return base+'#profile';
  if(hash.startsWith('#events'))return base+'#events';
  if(hash.startsWith('#cart='))return base+'#cart';
  return base;
}
function reportAutoText(){
  const lines=[
    '- Site version: '+SITE_VERSION,
    '- Page: '+reportSafeUrl(),
    '- View: '+(state.view||document.body.dataset.view||'catalog'),
    '- Language: '+lang,
    '- Browser: '+debugClip(navigator.userAgent,220),
    '- Viewport: '+innerWidth+'x'+innerHeight+' @'+(devicePixelRatio||1)+'x',
    '- Touch: '+(matchMedia('(pointer:coarse)').matches?'yes':'no'),
    '- Online: '+(navigator.onLine?'yes':'no'),
    '- Installed app: '+(matchMedia('(display-mode: standalone)').matches||navigator.standalone?'yes':'no'),
    '- Time: '+new Date().toISOString()
  ];
  if(DATA&&DATA.meta)lines.push('- Catalog items: '+DATA.meta.count);
  lines.push('','Recent actions:');
  lines.push(debugLog.actions.length?debugLog.actions.map(a=>'- '+new Date(a.at).toISOString()+' '+a.name).join('\n'):'- none recorded');
  lines.push('','Recent errors:');
  lines.push(debugLog.errors.length?debugLog.errors.map(e=>'- ['+e.kind+'] '+e.message+(e.count>1?' (x'+e.count+')':'')+(e.detail?'\n  '+e.detail:'')).join('\n'):'- none recorded');
  return lines.join('\n');
}
function reportFullText(){
  const text=($('#reportText')?.value||'').trim();
  return ['# PlatoDex bug report','Report ID: '+reportId,'','## What happened',text||'(no description; automatic debug attached)','','## Automatic debug',reportAutoText()].join('\n');
}
function reportRefresh(){
  const idEl=$('#reportId');if(idEl)idEl.textContent=reportId;
  const sum=$('#reportAutoSummary');
  if(sum){const ne=debugLog.errors.length,na=debugLog.actions.length;sum.textContent=t(ne===1?'reportErrorOne':'reportErrors',{n:fmt(ne)})+' · '+t(na===1?'reportActionOne':'reportActions',{n:fmt(na)})}
  const shareBtn=$('#reportShare'),copyBtn=$('#reportCopy'),actionsBox=$('#reportActions');
  if(shareBtn&&copyBtn&&actionsBox){const canShare=typeof navigator.share==='function';shareBtn.hidden=!canShare;actionsBox.classList.toggle('no-share',!canShare);copyBtn.className=canShare?'ghost':'primary'}
  const prev=$('#reportPreview');if(prev)prev.textContent=reportAutoText();
  const gh=$('#reportGithub');
  if(gh){
    const text=($('#reportText')?.value||'').trim();
    const what=(text||'(no description; automatic debug attached)')+'\n\nReport ID: '+reportId+'\n\nAutomatic debug:\n'+reportAutoText().slice(0,3500);
    const q=new URLSearchParams({template:'bug_report.yml',title:'[Bug] '+reportId,what,where:reportSafeUrl(),device:debugClip(navigator.userAgent,180)+' · '+innerWidth+'x'+innerHeight,lang:lang.toUpperCase()});
    gh.href='https://github.com/Heiraad/plato-catalog/issues/new?'+q.toString();
  }
}
function openReportCenter(){
  const box=$('#reportCenter');if(!box||!box.hidden)return;
  reportPrevFocus=document.activeElement;reportPrevOverflow=document.body.style.overflow;
  const stamp=new Date().toISOString().slice(0,10).replaceAll('-','');
  const rand=Math.random().toString(36).slice(2,6).toUpperCase();
  reportId='PDX-'+stamp+'-'+rand;
  debugAction('open:reportCenter');
  box.hidden=false;document.body.style.overflow='hidden';syncDialogInert();reportRefresh();
  /* v434: on touch the keyboard would cover the buttons on open,
     so focus the close button and let the user tap the field. */
  if(matchMedia('(pointer:fine)').matches)$('#reportText')?.focus({preventScroll:true});
  else $('#reportClose')?.focus({preventScroll:true});
}
function closeReportCenter(){
  const box=$('#reportCenter');if(!box||box.hidden)return;
  box.hidden=true;document.body.style.overflow=reportPrevOverflow;syncDialogInert();
  if(reportPrevFocus&&document.contains(reportPrevFocus))reportPrevFocus.focus({preventScroll:true});
}
document.addEventListener('click',e=>{
  const el=e.target.closest&&e.target.closest('button,a,[role="tab"]');if(!el)return;
  if(el.id==='reportOpen'){openReportCenter();return}
  if(el.id==='reportClose'){closeReportCenter();return}
  const card=el.closest('.card[data-id]');
  const name=el.id?'click:'+el.id:(el.dataset.view?'view:'+el.dataset.view:(el.dataset.pbTab?'profile-tab:'+el.dataset.pbTab:(card?'item:'+card.dataset.id:(el.dataset.category?'category:'+el.dataset.category:''))));
  if(name)debugAction(name);
});
document.addEventListener('input',e=>{if(e.target.id==='reportText')reportRefresh()});
document.addEventListener('click',async e=>{
  if(e.target.id==='reportShare'){
    const text=($('#reportText')?.value||'').trim();
    if(!text&&!debugLog.errors.length){toast(t('reportNeedText'));$('#reportText')?.focus();return}
    reportRefresh();
    try{await navigator.share({title:'PlatoDex bug report '+reportId,text:reportFullText()})}
    catch(err){if(err&&err.name==='AbortError')return;const ok=typeof copy==='function'?await copy(reportFullText()):false;toast(ok?t('reportCopied'):t('copyFailed'))}
    return;
  }
  if(e.target.id==='reportCopy'){
    const text=($('#reportText')?.value||'').trim();
    if(!text&&!debugLog.errors.length){toast(t('reportNeedText'));$('#reportText')?.focus();return}
    reportRefresh();
    const ok=typeof copy==='function'?await copy(reportFullText()):false;
    toast(ok?t('reportCopied'):t('copyFailed'));
  }
  if(e.target.id==='reportClear'){
    debugLog={errors:[],actions:[]};debugSave();reportRefresh(); /* v512: cleared log is visible */
  }
  if(e.target.id==='reportCenter')closeReportCenter();
});
document.addEventListener('keydown',e=>{
  const box=$('#reportCenter');if(!box||box.hidden)return;
  if(e.key==='Escape'){e.preventDefault();closeReportCenter()}
});

let metaCounts=null,metaCountsKey='';
function renderMetaLine(){const el=$('#metaLine');if(!el||!DATA)return;
  const key=DATA.meta.dataset_version+'|'+ITEMS.length;
  if(key!==metaCountsKey){ /* count once per dataset, not per language switch */
    metaCountsKey=key;let coins=0,pips=0,nfs=0;
    for(const it of ITEMS){
      let any=false;
      if(!isPlaceholderPrice(it[3],it[4])){any=true;if(it[4])pips++;else coins++}
      if(typeof it[9]==='number'&&!isPlaceholderPrice(it[9],it[4]?0:1)){any=true;if(it[4])coins++;else pips++}
      if(!any)nfs++;
    }
    metaCounts={coins,pips,nfs};
  }
  const {coins,pips,nfs}=metaCounts;
  el.innerHTML=`${fmt(DATA.meta.count)} ${t('items')} · <img class="curIcon" src="assets/coin.png" alt=""> ${fmt(coins)}<span class="sr-only"> ${t('coins')}</span> · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(pips)}<span class="sr-only"> ${t('pips')}</span> · ${fmt(nfs)} ${t('notForSale')}`;}
function syncSortNote(){const n=$('#sortNote');if(!n)return;if(isSourceSort(state.sort)){n.hidden=false;n.textContent=t('sourceSortNote');return}const show=state.currency===''&&((state.sort==='price-asc'||state.sort==='price-desc')||state.min||state.max);n.hidden=!show;n.textContent=show?t('priceEach'):''}
/* v222 sliding currency pill: one thumb glides under All/Coins/Pips.
   Measured from the active button so RTL and every language land exact. */
function syncCurrencyThumb(instant){
  const seg=$('#currencySeg');if(!seg)return;
  const thumb=seg.querySelector('.seg-thumb'),btn=seg.querySelector('button.active');
  if(!thumb||!btn||!btn.offsetWidth)return;
  if(instant)thumb.classList.add('no-anim');
  const sr=seg.getBoundingClientRect(),br=btn.getBoundingClientRect();
  thumb.style.width=br.width+'px';
  thumb.style.transform='translateX('+(br.left-sr.left-1)+'px)';
  seg.classList.add('seg-ready'); /* v377: fallback pill off only once thumb measured */
  if(instant)requestAnimationFrame(()=>thumb.classList.remove('no-anim'));
}
/* Calm currency motion, finalized by the owner: the item grid
   fades out, rebuilds while invisible, then crossfades back from
   scale .99 with a tiny card stagger. Outgoing and incoming cards
   never paint together (no ghost), scroll is kept, rapid clicks
   restart via a token, and reduced motion is instant everywhere. */
let curGridToken=0;
function cancelCurrencyGrid(){curGridToken++;for(const el of [$('#grid'),$('#newWeek')])el?.getAnimations?.().forEach(a=>a.cancel())}
function animateCurrencyGrid(){
  cancelApplyFilters(); /* v535: the fade rebuild below is the only filter run */
  const grid=$('#grid'),rail=$('#newWeek');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(state.view!=='catalog'){catalogStale=true;return} /* v567 A-01 */
  /* v695 P2-02 sync exception: reduced-motion (or no WAAPI) means instant by design, so there is no invisible window to yield in; the rebuild stays in this task rather than painting stale prices. */
  if(reduce||!grid||!grid.animate){applyFilters(false,true);return}
  const token=++curGridToken,y=scrollY;
  const visible=()=>[grid,rail&&!rail.hidden?rail:null].filter(Boolean);
  for(const el of visible()){
    el.getAnimations().forEach(a=>a.cancel());
    el.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.99)'}],
      {duration:110,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});
  }
  setTimeout(async()=>{
    if(token!==curGridToken)return;
    if(state.view!=='catalog'){catalogStale=true;cancelCurrencyGrid();return} /* v567 A-01: rebuild on return; never scroll/filter the other view */
    /* v695 P2-02: the grid is faded out, so paint allows yielding:
       rebuild in slices while invisible, fade back only once the
       chunked run lands. A superseding filter/language/view change
       cancels the fade (cancelCurrencyGrid) and this run returns
       false, so no stale fade-in follows it. */
    const landed=await applyFiltersChunked(true,true); /* keepScroll: no jump to top mid-switch */
    if(!landed||token!==curGridToken||state.view!=='catalog')return;
    const maxY=Math.max(0,document.documentElement.scrollHeight-innerHeight);
    if(Math.abs(scrollY-Math.min(y,maxY))>1)scrollTo(0,Math.min(y,maxY));
    for(const el of visible()){
      el.getAnimations().forEach(a=>a.cancel());
      el.animate([{opacity:0,transform:'scale(.985)'},{opacity:.55,transform:'scale(.993)',offset:.45},{opacity:1,transform:'scale(1)'}],
        {duration:320,easing:'cubic-bezier(.22,1,.36,1)'});
    }
    [...grid.children].slice(0,18).forEach((c,i)=>{
      const r=c.getBoundingClientRect();
      if(r.bottom<0||r.top>innerHeight||!c.animate)return;
      c.animate([{opacity:0,transform:'scale(.985)'},{opacity:1,transform:'scale(1)'}],
        {duration:320,delay:i*6,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'});
    });
  },120);
}
addEventListener('resize',()=>syncCurrencyThumb(true));
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>syncCurrencyThumb(true));
function fmtSyncDate(raw){
  if(!raw)return '';
  const s=String(raw).trim();
  if(/(?:Z|[+-]\d{2}:\d{2})$/.test(s)){const d0=new Date(s);if(!isNaN(d0))return fmtSyncDateDate(d0)}
  const m=s.match(/(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  /* Wall-clock source (Tehran/fetched) or bare date: anchor at noon UTC so
     no timezone shifts the calendar day either way. */
  const d=m?new Date(Date.UTC(+m[1],+m[2]-1,+m[3],12,0)):new Date(raw);
  if(isNaN(d))return String(raw).slice(0,10);
  try{return new Intl.DateTimeFormat(lang==='fa'?'fa-IR-u-ca-persian':LANGS[lang].locale,{day:'numeric',month:'short',year:'numeric',timeZone:lang==='fa'?'Asia/Tehran':undefined}).format(d)}catch{return d.toISOString().slice(0,10)}
}
function fmtSyncDateDate(d){try{return new Intl.DateTimeFormat(lang==='fa'?'fa-IR-u-ca-persian':LANGS[lang].locale,{day:'numeric',month:'short',year:'numeric',timeZone:lang==='fa'?'Asia/Tehran':undefined}).format(d)}catch{return d.toISOString().slice(0,10)}}
function renderDataSync(){const el=$('#dataSync');if(!el)return;const raw=DATA&&DATA.meta&&(DATA.meta.source_fetched||DATA.meta.site_last_updated||DATA.meta.updated);el.textContent=raw?t('lastSync',{date:fmtSyncDate(raw)}):''}

/* ---------- fuzzy search ---------- */
const toLatinDigits=s=>String(s).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c));
const normFa=s=>String(s).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/ة/g,'ه').replace(/\u200c/g,' ');
/* One normal form for query + alias keys: accents off (bannière=banniere,
   futbolín=futbolin), Arabic letter variants folded (إطار=اطار, ي=ی, ك=ک,
   ة=ه), diacritics/tatweel dropped, hyphen/apostrophe = space. */
const aliasNorm=s=>toLatinDigits(String(s)).toLowerCase().normalize('NFKD')
  .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g,'')
  .replace(/[إأآٱ]/g,'ا').replace(/ؤ/g,'و').replace(/[ئىي]/g,'ی')
  .replace(/ك/g,'ک').replace(/ة/g,'ه').replace(/[\u200c\-'’]/g,' ')
  .replace(/\s+/g,' ').trim();
function aliasEntries(map){
  return Object.entries(map).flatMap(([en,vals])=>(Array.isArray(vals)?vals:[vals]).flatMap(v=>{
    const a=aliasNorm(v); if(!a)return[];
    const out=[[a,en]];
    if(/[\u0600-\u06FF]/.test(a)&&!a.startsWith('ال'))out.push(['ال'+a,en]); /* الإطار / الشارة / الأحمر */
    const joined=a.replace(/ /g,''); if(joined!==a)out.push([joined,en]); /* تمچت / babyfoot-style joined forms */
    return out;
  }));
}
const FA_ALIASES={'4 in a Row':['دوز'],Chat:['چت'] /* v425: تم alone is Theme (TYPE_FA wins first), a Chat alias here was dead */,'Cup Pong':['کاپ پونگ'],Frame:['قاب'],Banner:['بنر'],Badge:['نشان'],Game:['بازی'],Star:['ستاره'],Skin:['اسکین']};
/* Words that only frame the query ('red color', 'couleur rouge', 'رنگ قرمز',
   'marcos de ...'): dropped instead of failing every item. */
const SEARCH_STOPWORDS={'':['color','colour','couleur','colores','couleurs','type','tipo','types','category','categoría','catégorie','categorias','categories','item','items','objeto','objetos','objet','objets','de','del','la','el','los','las','le','les','du','des','un','una','une','au','aux','et','pour','avec','dans','con','para','por','رنگ','نوع','دسته','آیتم','لون','نوع','فئة','عنصر','عناصر']};
const ALIAS_ENTRIES=[...aliasEntries(TYPE_FA),...aliasEntries(HUE_FA),...aliasEntries(FA_ALIASES),
  ...aliasEntries(TYPE_AR),...aliasEntries(HUE_AR),...aliasEntries(TYPE_ES),...aliasEntries(HUE_ES),
  ...aliasEntries(TYPE_FR),...aliasEntries(HUE_FR),...aliasEntries(TYPE_EN_ALIASES),...aliasEntries(HUE_EN_ALIASES),
  ...aliasEntries(SEARCH_STOPWORDS)]
  .filter((()=>{const seen=new Set();return ([a,en])=>{if(!a||aliasNorm(en)===a||seen.has(a))return false;seen.add(a);return true}})()) /* first wins, Set not O(n^2) findIndex */
  .sort((x,y)=>y[0].length-x[0].length); /* longest first: سبز زرد / burbuja de chat win over their parts */
const escRe=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
for(const e of ALIAS_ENTRIES)e[2]=/^[a-z0-9 ]+$/.test(e[0])
  ?new RegExp('(^|[^a-z0-9|])'+escRe(e[0])+'(?=$|[^a-z0-9|])','g')
  :new RegExp('(^|\\s)'+escRe(e[0])+'(?:ها|های|هایی)?(?=\\s|$)','g'); /* precompiled once, not per search */
/* Translate a query in any of the 5 languages to canonical English
   type/hue words (إطار / cadre / marco / قاب / frames -> Frame).
   Latin aliases match on word boundaries only, so 'marcos' the plural
   category translates but a name merely containing an alias does not. */
function faQueryToEn(raw){
  let q=' '+aliasNorm(raw)+' ';
  for(const [alias,en,re] of ALIAS_ENTRIES){
    if(!q.includes(alias))continue;
    if(/^[a-z0-9 ]+$/.test(alias)){
      /* Ambiguous word (rose/dice/bubble/cards/marco): keep the typed word
         as an OR alternative (rose|pink) so name hits never vanish.
         Stopwords (en='') and multi-word targets replace outright. */
      const rep=!en?' ':(!en.includes(' ')?alias+'|'+en.replace(/-/g,''):en);
      re.lastIndex=0;q=q.replace(re,'$1 '+rep+' ');
    }else{
      /* Non-Latin aliases match whole words only (+ Persian plural suffix):
         تم inside سیستم/خاتم and آبی inside گلابی must not translate. */
      re.lastIndex=0;q=q.replace(re,'$1 '+en+' ');
    }
  }
  q=q.replace(/(^|\s)(ها|های|هایی|ال)(?=\s|$)/g,' '); /* قاب‌ها / ال قاب: plural + article leftovers */
  /* an unmapped non-Latin word must narrow the search, never vanish */
  if(/[\u0600-\u06FF]/.test(q))q=q.replace(/[\u0600-\u06FF]+/g,' zzunknownzz ');
  return q;
}
const NON_ASCII=/[^\x00-\x7F]/;
function norm(s){s=String(s);let x=(NON_ASCII.test(s)?toLatinDigits(normFa(s)):s).toLowerCase(); /* ASCII names skip 6 no-op replaces */ /* ۳۲۰۶۰ / ٣٢٠٦٠ find item 32060 */if(NON_ASCII.test(x))x=x.normalize('NFKD').replace(/[\u0300-\u036f]/g,'');return x.replace(/[^a-z0-9|]+/g,' ').replace(/\|+/g,'|').replace(/^\||\|$/g,'').trim()} /* keep rose|pink OR groups */
function subseq(q,s){let i=0;for(const c of s){if(c===q[i])i++;if(i===q.length)return true}return i===q.length}
let NORM_NAME=[], NORM_NAME_COMPACT=[], TYPE_NORM=[], TYPE_TOKS=[], TYPE_SLUG=[], HUE_CLEAN=[], HUE_PARTS=[], ITEM_RECENCY=new Float64Array(0), ITEM_RANK=new Uint8Array(0), NAME_RANK=new Int32Array(0), BY_TYPE=[], NEW_ITEMS=[], PREV_NEW_IDS=new Set(), nameRankReady=false;
/* Item details are sharded (data/details/NN.json, int(id)%32): opening
   one drawer fetches ~28KB, not all 12k details (~888KB). Bounded LRU:
   at most 4 parsed shards stay in memory. */
const detailShardCache=new Map(), detailShardPromises=new Map();
/* Loaded detail text/audio lives ONLY here (bounded LRU, 24 items),
   never copied onto the permanent item record: shard-cache eviction
   used to leave every opened item's detail pinned for the session. */
const detailCache=new Map();
function detailFor(it){const d=detailCache.get(it[0]);if(d){detailCache.delete(it[0]);detailCache.set(it[0],d)}return d||null}
const COLLATOR=new Intl.Collator('en',{sensitivity:'base'});
const nameCmp=(a,b)=>nameRankReady?NAME_RANK[a._i]-NAME_RANK[b._i]:a._i-b._i;
const recencyCmp=(a,b)=>ITEM_RECENCY[b._i]-ITEM_RECENCY[a._i]; /* v632 new-to-old */
/* v535 (G1): stable bottom-up merge sort in ~4ms slices. Native
   Array.sort cannot yield, so a 12k sort (and the collator name-rank
   build) was one long task. Stability + the same comparator keep
   the exact order native sort produced, ties included. Sync drivers
   ignore the yields and get byte-identical results. */
function* sliceTick(slice){if(performance.now()-slice.t>=4){yield;slice.t=performance.now()}}
function* sortChunkedGen(arr,cmp,shouldContinue){
  const n=arr.length; if(n<2)return true;
  let src=arr,dst=new Array(n),ops=0; const slice={t:performance.now()};
  for(let width=1;width<n;width*=2){
    for(let lo=0;lo<n;lo+=2*width){
      const mid=Math.min(lo+width,n),hi=Math.min(lo+2*width,n);
      let i=lo,j=mid,k=lo;
      while(i<mid&&j<hi){dst[k++]=cmp(src[i],src[j])<=0?src[i++]:src[j++];
        if((++ops&255)===0){if(shouldContinue&&!shouldContinue())return false;yield* sliceTick(slice)}}
      while(i<mid){dst[k++]=src[i++];
        if((++ops&255)===0){if(shouldContinue&&!shouldContinue())return false;yield* sliceTick(slice)}}
      while(j<hi){dst[k++]=src[j++];
        if((++ops&255)===0){if(shouldContinue&&!shouldContinue())return false;yield* sliceTick(slice)}}
    }
    const tmp=src;src=dst;dst=tmp;
  }
  if(src!==arr)for(let i=0;i<n;i++){arr[i]=src[i];if((i&255)===255)yield* sliceTick(slice)}
  return true;
}
let nameRankBuildGen=0;
function* ensureNameRankGen(){
  if(nameRankReady||!ITEMS.length)return;
  const gen=++nameRankBuildGen; /* a newer build (sync or async) supersedes this one */
  const order=new Int32Array(ITEMS.length);
  for(let i=0;i<ITEMS.length;i++)order[i]=i;
  const ok=yield* sortChunkedGen(order,(a,b)=>COLLATOR.compare(ITEMS[a][1],ITEMS[b][1]),()=>gen===nameRankBuildGen);
  if(!ok||gen!==nameRankBuildGen)return; /* superseded build writes nothing */
  for(let r=0;r<order.length;r++)NAME_RANK[order[r]]=r;
  nameRankReady=true;
}
function ensureNameRank(){const g=ensureNameRankGen();let r=g.next();while(!r.done)r=g.next()}
async function ensureNameRankChunked(){const g=ensureNameRankGen();let r=g.next();while(!r.done){await yieldTask();r=g.next()}}
/* v526 (audit P1-03/F3): yield between first-render slices so the
   boot chain is many short tasks, not one 0.65-0.78s long task
   (measured 390px, 4x CPU). scheduler.yield keeps the continuation
   ahead of timers; setTimeout fallback elsewhere. Only the boot
   path yields. v535 (G1) extends the yielded drive to every user
   sort/filter/search run; sync drivers remain for paths that must
   land in the same task (currency fade, language, view return). */
const yieldTask=()=>(window.scheduler&&scheduler.yield)?scheduler.yield():new Promise(r=>setTimeout(r,0));
let normReady=false;
async function buildNormCache(){
  normReady=false;
  TYPE_NORM=DATA.types.map(x=>norm(x));
  TYPE_TOKS=TYPE_NORM.map(x=>x.split(' ').filter(Boolean));
  TYPE_SLUG=DATA.types.map(x=>x.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''));
  HUE_CLEAN=(DATA.hues||[]).map(h=>h.replace(/-/g,''));
  HUE_PARTS=(DATA.hues||[]).map(h=>h.includes('-')?h.split('-'):null);
  const n=ITEMS.length; NORM_NAME=new Array(n); NORM_NAME_COMPACT=new Array(n);
  NAME_RANK=new Int32Array(n); nameRankReady=false; nameRankBuildGen++; scoreCache=new Int16Array(n).fill(-32768); scoreCacheKey='';
  BY_TYPE=Array.from({length:DATA.types.length},()=>[]); NEW_ITEMS=[]; PREV_NEW_IDS=new Set(DATA.meta.previous_new_ids||[]); /* previous drop, ranked after current new (owner 2026-12-31) */ similarCache.clear(); detailCache.clear(); detailShardCache.clear();
  ITEM_RECENCY=new Float64Array(n); ITEM_RANK=new Uint8Array(n);
  const PT=new Set(['Banner','Frame','Chat','Badge']);
  for(let i=0;i<n;i++){const it=ITEMS[i];it._i=i;NORM_NAME[i]=norm(it[1]);NORM_NAME_COMPACT[i]=NORM_NAME[i].replace(/ /g,'');BY_TYPE[it[2]].push(it);if((it[5]&1)||PREV_NEW_IDS.has(it[0]))NEW_ITEMS.push(it);ITEM_RANK[i]=(it[5]&1)?0:PREV_NEW_IDS.has(it[0])?1:(it[5]&2)?2:PT.has(DATA.types[it[2]])?3:4;
    if(i%2000===1999&&i+1<n)await yieldTask()} /* 2,000-item slices (fix-plan F3) */
  /* v632: New means new-to-old. No per-item date exists in the source,
     but ids are allocated sequentially inside each type (every current
     drop item holds its type's highest id), so an item's id rank within
     its type is its recency; the percentile makes types comparable in
     its type. v635: recency drives the Profile Builder picker and,
     inside the catalog's curated rank groups, catalog New too. */
  /* v639: three badges sit on round reserved ids (65000/65001 tickets,
     66000 Chat Pass) 1000+ above the sequential badge range (top real
     badge 63998 Star Burst), so id rank falsely made them the newest
     badges and they landed right under the flagged drop in catalog New
     and atop the Badge picker. Reserved ids are not chronological:
     recency 0, they sink to the bottom of New. Star Burst stays. */
  const RESERVED_RECENCY=new Set(['65000','65001','66000','51000','12029']); /* v641: Bundle/MM round-id outliers verified */
  for(const pool of BY_TYPE){const byId=pool.slice().sort((a,b)=>+a[0]-+b[0]);const last=Math.max(1,byId.length-1);for(let i=0;i<byId.length;i++)ITEM_RECENCY[byId[i]._i]=RESERVED_RECENCY.has(byId[i][0])?-1:(DATA.types[byId[i][2]]==='Hype'?1-i/last:i/last) /* v641: -1 below oldest; Hype inverted so denominations ascend transitively */}
  normReady=true;
  /* Alphabetical rank is only a tie-break on first paint; build it in idle
     time instead of blocking the first grid. Name sorts force it sync. */
  if('requestIdleCallback' in window)requestIdleCallback(()=>ensureNameRankChunked(),{timeout:2500});
  else setTimeout(ensureNameRankChunked,800);
}
let parsedQKey=null,parsedQ=null;
function parseQuery(q){ /* split once per query, not once per item (12k) */
  if(q===parsedQKey)return parsedQ;
  parsedQKey=q;
  parsedQ={compact:q.replace(/ /g,''),hyphen:q.replace(/ /g,'-'),
    toks:q.split(' ').filter(Boolean).map(tok=>tok.split('|').filter(Boolean))};
  return parsedQ;
}
function score(it,q,allowSub=true){
  const pq=q?parseQuery(q):null;
  if(q && String(it[0])===pq.compact)return 1000;
  if(!q)return (it[5]&1)?2:0;
  const name=NORM_NAME[it._i]||norm(it[1]);
  const typeNorm=TYPE_NORM[it[2]]||'', typeToks=TYPE_TOKS[it[2]]||[], hue=(DATA.hues&&DATA.hues[it[7]])||'';
  let sc=(q===typeNorm?160:0)+(pq.hyphen===hue?120:0); /* whole query IS the category/hue (yellow green = yellow-green): those first */
  for(const alts of pq.toks){
    /* tok may be an OR group (rose|pink): best alternative wins */
    let best=-1;
    for(const alt of alts){
      let a=0,matched=false;
      /* Exact category/hue match outranks any fuzzy subsequence hit (8) and
         a mere name mention, so cadre/marco/إطار list Frames, not Badges
         whose names happen to contain c-a-d-r-e in order. */
      if(typeToks.includes(alt)){a+=80;matched=true}
      if(alt===hue||alt===HUE_CLEAN[it[7]]){a+=55;matched=true}else if(HUE_PARTS[it[7]]&&HUE_PARTS[it[7]].includes(alt)){a+=35;matched=true} /* yellow/green also find yellow-green */
      if(name===alt){a+=100;matched=true}
      else if(name.startsWith(alt)){a+=60;matched=true}
      else if(name.includes(alt)){a+=40;matched=true}
      else if(typeNorm.includes(alt)||hue.includes(alt)){a+=15;matched=true}
      else if(allowSub&&alt.length>=3&&subseq(alt,NORM_NAME_COMPACT[it._i]||name.replace(/ /g,''))){a+=8;matched=true}
      if(matched&&a>best)best=a;
    }
    if(best<0)return -1;
    sc+=best;
  }
  if(it[5]&1)sc+=3;
  return sc;
}
let scoreCacheKey='', scoreCache=new Int16Array(0);
function scoreCached(it,q,allowSub){const key=q+'|'+(allowSub?1:0);if(key!==scoreCacheKey){scoreCacheKey=key;scoreCache.fill(-32768)}let v=scoreCache[it._i];if(v===-32768){v=Math.min(30000,score(it,q,allowSub));scoreCache[it._i]=v}return v} /* applyFilters + facet counts share one scoring pass */
let firstFilter=true;
/* Inverted range: warn text + aria-invalid/describedby on BOTH inputs,
   synced immediately on typing, not only after the filter debounce. */
function syncPriceValidity(min,max){
  if(min===undefined){const a=parsePrice(state.min),b=parsePrice(state.max);min=a===''?null:+a;max=b===''?null:+b}
  const bad=min!==null&&max!==null&&min>max;
  const warn=$('#priceWarn'); if(warn){warn.hidden=!bad;warn.textContent=bad?t('priceWarn'):''}
  for(const id of ['#priceMin','#priceMax']){const el=$(id);if(!el)continue;
    el.setAttribute('aria-invalid',String(bad));
    if(bad)el.setAttribute('aria-describedby','priceWarn');else el.removeAttribute('aria-describedby');}
  return bad;
}
/* v444 EXPERIMENT: conservative catalog image preload ahead.
   v443 is the phone-verified stable baseline (no black fast
   scroll on owner Brave/Android). This is the ONLY change on top:
   preload static thumbs for the next few unrendered rows at low
   priority, max 2 concurrent, paused during a fast fling and
   cancelled on filter/search/tab change. Catalog thumbs stay
   lazy, weserv path unchanged, animated poster preload stays
   200px, DOM cap/document height unchanged. Rollback = remove
   this block and its three call sites (applyFilters, renderMore,
   grid scroll handler) to return to exact v443 behavior. */
const PDX_PRELOAD_ROWS=3,PDX_PRELOAD_MAX=12,PDX_PRELOAD_CONCURRENCY=2;
let pdxPreloadGen=0,pdxPreloadQueue=[],pdxPreloadActive=0,pdxPreloadTimer=0;
const pdxPreloadSeen=new Set(),pdxPreloadImages=new Set();
function cancelCatalogPreload(){
  pdxPreloadGen++;pdxPreloadQueue=[];
  if(pdxPreloadTimer){clearTimeout(pdxPreloadTimer);pdxPreloadTimer=0}
  for(const im of pdxPreloadImages){pdxPreloadSeen.delete(im.getAttribute('src'));im.onload=im.onerror=null;im.removeAttribute('src')} /* v449: cancelled preload may retry */
  pdxPreloadImages.clear();pdxPreloadActive=0;
}
function scheduleCatalogPreload(delay=350){
  if(pdxPreloadTimer)clearTimeout(pdxPreloadTimer);
  const gen=pdxPreloadGen;
  pdxPreloadTimer=setTimeout(()=>{pdxPreloadTimer=0;if(gen===pdxPreloadGen)pumpCatalogPreload(gen)},delay);
}
function domImageUrls(){const urls=new Set();for(const im of document.images){const src=im.getAttribute('src');if(src)urls.add(src);if(im.dataset.deferredSrc)urls.add(im.dataset.deferredSrc)}return urls} /* v528 F4: preload pumps skip URLs a DOM img already owns (rail+grid duplicates fetched snowflake x3) */
function pumpCatalogPreload(gen){
  if(gen!==pdxPreloadGen||state.view!=='catalog'||document.hidden||saveData())return;
  if(performance.now()<gridFastUntil){scheduleCatalogPreload(240);return} /* pause during fast fling, resume after it settles */
  if(!pdxPreloadQueue.length){
    const cols=Math.max(1,gridCols()),count=Math.min(PDX_PRELOAD_MAX,cols*PDX_PRELOAD_ROWS);
    const inDom=domImageUrls();
    for(let i=shown;i<Math.min(filtered.length,shown+count);i++){
      const it=filtered[i]; if(!it||it[8])continue; /* static thumbs only; animated posters keep v435 200px path */
      const url=thumbUrl(it); if(!pdxPreloadSeen.has(url)&&!inDom.has(url))pdxPreloadQueue.push(url);
    }
  }
  while(pdxPreloadActive<PDX_PRELOAD_CONCURRENCY&&pdxPreloadQueue.length){
    if(performance.now()<gridFastUntil){scheduleCatalogPreload(240);return}
    const url=pdxPreloadQueue.shift();
    if(pdxPreloadSeen.has(url)||domImageUrls().has(url))continue;
    if(pdxPreloadSeen.size>600)pdxPreloadSeen.clear();
    pdxPreloadSeen.add(url);
    const im=new Image(); im.decoding='async'; im.fetchPriority='low'; im.crossOrigin='anonymous';
    pdxPreloadImages.add(im); pdxPreloadActive++;
    const done=()=>{if(!pdxPreloadImages.delete(im))return;pdxPreloadActive=Math.max(0,pdxPreloadActive-1);
      if(gen===pdxPreloadGen&&(pdxPreloadQueue.length||shown<filtered.length))scheduleCatalogPreload(60)};
    im.onload=done; im.onerror=done; im.src=url;
  }
}
/* v466 EXPERIMENT: visible-first image queue. After a fast fling
   settles, queued downloads for cards already scrolled past sit
   ahead of the visible cards (measured: 188 requests, visible
   last, ~7.8s at 300ms/img with 6 concurrent). On settle: visible
   incomplete thumbs get high priority; offscreen incomplete thumbs
   far from the viewport have their queued request deferred (src
   parked in data-deferred-src, restored by IntersectionObserver
   when they approach again). Loaded and on-screen images are never
   touched. Rollback = remove this block and its scroll call site. */
let pdxQueueTimer=0;
const pdxDeferredIO=('IntersectionObserver' in window)?new IntersectionObserver(es=>{
  for(const en of es){const im=en.target;
    if(!im.isConnected){pdxDeferredIO.unobserve(im);delete im.dataset.deferredSrc;continue}
    if(en.isIntersecting&&im.dataset.deferredSrc){if(!im.getAttribute('src'))im.src=im.dataset.deferredSrc;delete im.dataset.deferredSrc;pdxDeferredIO.unobserve(im)}}
},{rootMargin:'600px'}):null;
function pdxPrioritizeVisibleImages(){
  if(document.hidden)return;
  const vh=innerHeight;
  document.querySelectorAll('#grid .thumb img,.pb2-results .thumb img').forEach(im=>{
    if(im.complete&&im.naturalWidth)return; /* loaded: never touch */
    const r=im.getBoundingClientRect();
    if(r.bottom>0&&r.top<vh){ /* on screen: first in queue */
      if(im.dataset.deferredSrc){if(!im.getAttribute('src'))im.src=im.dataset.deferredSrc;delete im.dataset.deferredSrc;if(pdxDeferredIO)pdxDeferredIO.unobserve(im)}
      im.loading='eager'; im.fetchPriority='high';
    }else if(pdxDeferredIO&&(r.bottom<-vh||r.top>vh*2)&&im.getAttribute('src')&&!im.dataset.deferredSrc){
      /* far offscreen and not loaded: defer its queued request */
      im.dataset.deferredSrc=im.getAttribute('src'); im.removeAttribute('src');
      if(pdxDeferredIO)pdxDeferredIO.observe(im);
    }
  });
}
function scheduleImageQueuePriority(){
  if(pdxQueueTimer)clearTimeout(pdxQueueTimer);
  pdxQueueTimer=setTimeout(()=>{pdxQueueTimer=0;
    if(performance.now()<gridFastUntil){scheduleImageQueuePriority();return}
    pdxPrioritizeVisibleImages()},220);
}
let filterGen=0,filterDebTimer=0,filterDebArgs=null,filterActive=false;
/* v535 (G1): user sort/filter/search runs are debounced, chunked and
   cancellable. Scheduling bumps filterGen immediately (state already
   changed), so an in-flight run abandons at its next slice instead
   of rendering a mixed old/new state; only the latest run lands.
   Sync applyFilters stays only where paint does not allow a yield
   (v695 P2-02: reduced-motion currency, view return before first
   paint, See all, hash) and cancels pending work; the currency
   fade and language switch route through applyFiltersChunked. */
function setFilterBusy(on){const g=$('#grid');if(g)g.setAttribute('aria-busy',String(!!on))}
function cancelApplyFilters(){
  const had=!!filterDebTimer||filterActive;
  filterGen++; if(filterDebTimer)clearTimeout(filterDebTimer);
  filterDebTimer=0; filterDebArgs=null; filterActive=false; setFilterBusy(false);
  return had;
}
function applyFilters(keepScroll,fromCurrency){cancelApplyFilters();const g=applyFiltersGen(keepScroll,fromCurrency);let r=g.next();while(!r.done)r=g.next();setFilterBusy(false)}
async function applyFiltersChunked(keepScroll,fromCurrency){
  const gen=++filterGen,g=applyFiltersGen(keepScroll,fromCurrency);
  filterActive=true; setFilterBusy(true);
  try{
    let r=g.next();
    while(!r.done){await yieldTask();
      if(gen!==filterGen)return false; /* superseded: the newer run owns the grid */
      r=g.next()}
    return true;
  }finally{if(gen===filterGen){filterActive=false;setFilterBusy(false)}}
}
function scheduleApplyFilters(keepScroll,delay=24,onDone){
  filterGen++; filterActive=false; /* cancel in-flight now, not at debounce fire */
  if(filterDebTimer)clearTimeout(filterDebTimer);
  filterDebArgs={keepScroll,onDone}; setFilterBusy(true);
  filterDebTimer=setTimeout(()=>{filterDebTimer=0;const a=filterDebArgs;filterDebArgs=null;
    applyFiltersChunked(a.keepScroll).then(ok=>{if(ok&&a.onDone)a.onDone()})},delay);
}
function* applyFiltersGen(keepScroll,fromCurrency){
  cancelCatalogPreload(); /* filter/search change cancels stale preload */
  if(!fromCurrency&&typeof cancelCurrencyGrid==='function')cancelCurrencyGrid(); /* a filter change during the currency fade wins; the pending fade must not restore the old scroll */
  if(state.sort==='relevance')state.sort='new'; /* v175: Recommended removed, migrate */
  if(!DATA||!normReady)return; /* v526: norm cache still slicing; boot render reads the latest state once ready */
  /* v430 audit: removing the #type= filter left the hash behind,
     so refresh resurrected it. The hash only survives while the
     state is exactly that one type. */
  if(location.hash.startsWith('#type=')){const slug=location.hash.slice(6,70).toLowerCase();const idx=(typeof TYPE_SLUG!=='undefined'?TYPE_SLUG:[]).indexOf(slug);if(!(state.types.size===1&&state.types.has(idx)))history.replaceState(history.state,'',location.pathname+location.search)}
  let q=norm(faQueryToEn(state.q)); if(/^\d+$/.test(q))q=q.replace(/^0+(?=\d)/,''); /* v425: 0450 finds item 450 */
  const minRaw=parsePrice(state.min), maxRaw=parsePrice(state.max), min=minRaw===''?null:+minRaw, max=maxRaw===''?null:+maxRaw;
  syncPriceValidity(min,max);
  /* Each dimension judged once per item; facet counts reuse the same
     parts instead of re-running every check 9 times per item. */
  const parts=it=>{
    let rest=true;
    if(state.currency!==''){
      const v=priceForCurrency(it,+state.currency);
      if(v===null||(min!==null&&v<min)||(max!==null&&v>max))rest=false;
    }else if(min!==null||max!==null){
      const inRange=v=>(min===null||v>=min)&&(max===null||v<=max);
      rest=(!isPlaceholderPrice(it[3],it[4])&&inRange(it[3]))||
        (typeof it[9]==='number'&&!isPlaceholderPrice(it[9],it[4]?0:1)&&inRange(it[9]));
    }
    if(rest&&state.animated&&!it[8])rest=false;
    if(rest&&state.hues.size&&!state.hues.has(it[7]))rest=false;
    let flags=true;
    for(const f of state.flags)if(!(it[5]&f)){flags=false;break}
    return {type:!state.types.size||state.types.has(it[2]),rest,flags};
  };
  const matches=(it,ignore,extraFlag)=>{
    const p=parts(it);
    return (ignore==='types'||p.type)&&p.rest&&(ignore==='flags'||p.flags)&&(!extraFlag||!!(it[5]&extraFlag));
  };
  const run=function*(allowSub){ /* v535: 12k scan in ~4ms slices, ITEMS order kept */
  const out=[],slice={t:performance.now()};
  for(let i=0;i<ITEMS.length;i++){
    const it=ITEMS[i];
    if(matches(it)){const sc=scoreCached(it,q,allowSub); if(sc>=0)out.push([sc,it])}
    if((i&255)===255)yield* sliceTick(slice);
  }
  return out;};
  let allowSub=false;
  const exactId=/^\d+$/.test(q)?byId.get(q):null;
  let out;
  if(exactId)out=matches(exactId)?[[1000,exactId]]:[]; /* exact ID: no 12k scan */
  else{out=yield* run(false);if(q&&out.length<10){allowSub=true;out=yield* run(true)}} /* v425: stopword-only query (color/de/رنگ) normalises to empty = no query, never zero results */
  facetCtx={q,allowSub,parts,emptyQuery:false,exactId:exactId||null};
  yield; /* v526 slice: 12k scan done, rail next */
  /* v525 search CLS (audit P1-02): hiding/showing the New-week rail
     moved resultbar+grid ~252px in one layout shift (0.2235, counted
     when the debounced render lands >500ms after input on a slow
     device). Final layout is unchanged; after the rebuild the
     siblings FLIP-slide the delta on transform only, which
     layout-shift never counts, so no reserved blank gap and no
     scroll change. Rollback: remove this capture and the slide. */
  const rbEl=$('#view-catalog .resultbar');
  const rbTopBefore=(!firstFilter&&!fromCurrency&&state.view==='catalog'&&rbEl)?rbEl.getBoundingClientRect().top:null;
  const rbScrollY=scrollY; /* v526: chunked boot yields; a scroll during slices must not become a FLIP delta */
  const stripWasHidden=$('#newWeek')?.hidden;
  const railIds=renderNewWeek();
  /* v274 return path: strip reappears in its final layout space and
     the grid below it is already final. Reveal the strip by clip
     only, so returning never pushes or smears the grid either. */
  if(stripWasHidden&&railIds&&!firstFilter&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const sec=$('#newWeek'),r=sec?.getBoundingClientRect();
    if(sec&&r&&r.bottom>0&&r.top<innerHeight&&sec.animate)
      sec.animate([{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0 0)'}],
        {duration:320,easing:'cubic-bezier(.22,1,.36,1)'});
  }
  yield; /* v526 slice: rail done, sort next */
  /* Currency selected: sort by THAT currency's price (dual-currency items
     must not sort by their cheaper other-currency price). */
  const val=it=>isSourceSort(state.sort)?sourceSortValue(it,state.currency):state.currency!==''?priceForCurrency(it,+state.currency):priceValue(it);
  if(state.sort==='price-asc'||state.sort==='price-desc'||isSourceSort(state.sort)){
    const slice={t:performance.now()};
    for(let i=0;i<out.length;i++){out[i][2]=val(out[i][1]);if((i&255)===255)yield* sliceTick(slice)} /* price key once, not per comparison */
  }
  const priceCmp=(dir)=>(a,b)=>{const va=a[2],vb=b[2];if(va===null&&vb===null)return nameCmp(a[1],b[1]);if(va===null)return 1;if(vb===null)return -1;return dir*(va-vb)||nameCmp(a[1],b[1])};
  const rank=it=>ITEM_RANK[it._i]||0;
  const by={ 'price-asc':priceCmp(1),
    'price-desc':priceCmp(-1),
    'source-asc':sourceCmp(1),
    'source-desc':sourceCmp(-1),
    'name':(a,b)=>nameCmp(a[1],b[1]),
    'name-desc':(a,b)=>nameCmp(b[1],a[1]),
    'new':(a,b)=>((b[1][5]&1)-(a[1][5]&1))||b[0]-a[0]||rank(a[1])-rank(b[1])||recencyCmp(a[1],b[1])||COLLATOR.compare(a[1][1],b[1][1])||a[1]._i-b[1]._i}; /* Owner 2026-12-31: flagged new drop first in the full catalog too, even though the rail above repeats it (reverses v641 rail dedup). v635: then the familiar curated rank groups, newest-to-oldest by id-rank recency INSIDE each group; Hype denominations ascending kept (v508) */
  if(state.sort==='name'||state.sort==='name-desc')yield* ensureNameRankGen(); /* v425: default New boot must not force the 12k name sort; nameCmp falls back to index until idle rank lands */
  yield* sortChunkedGen(out,by[state.sort]||by.new); /* v535: stable, same order as native sort */
  if(state.sortRev)out.reverse();
  filtered=out.map(x=>x[1]); shown=0; gridStart=0; const _g=$('#grid'); if(_g)_g.style.paddingTop='0px';
  $('#resultCount').textContent=`${fmt(filtered.length)} ${itemWord(filtered.length)}`;
  yield; /* v535 slice: sort done, chips/grid next (facet counts after paint) */
  const bits=[]; /* [kind,label]: removal by kind, never label matching */
  if(state.q)bits.push(['q',`“${state.q}”`]);
  if(state.currency!=='')bits.push(['currency',state.currency==='1'?t('pips'):t('coins')]);
  if(state.types.size)bits.push(['types',[...state.types].map(i=>typeLabel(DATA.types[i])).join(', ')]);
  if(min!==null||max!==null)bits.push(['price',`${min!==null?fmt(min):''}–${max!==null?fmt(max):''}`]);
  if(state.flags.size)bits.push(['flags',[...state.flags].map(f=>t('flag'+FLAG_DEFS.find(d=>d[0]===f)[1])).join(', ')]);
  if(state.hues.size)bits.push(['hues',[...state.hues].map(i=>hueLabel(DATA.hues[i])).join(', ')]);
  if(state.animated)bits.push(['animated',t('animated')]);
  const af=$('#activeFilters');
  af.innerHTML=bits.map(([kind,b],i)=>`<button type="button" class="filter-chip" data-chip="${i}" data-kind="${kind}" aria-label="${esc(t('remove'))}: ${esc(b)}"><span class="filter-chip-label">${esc(b)}</span> <span aria-hidden="true">✕</span></button>`).join('');
  af.querySelectorAll('.filter-chip').forEach(ch=>ch.onclick=()=>{
    const kind=ch.dataset.kind;
    if(kind==='q'){state.q='';$('#search').value=''}
    else if(kind==='currency'){state.currency='';$$('#currencySeg button').forEach((x,i)=>{x.classList.toggle('active',i===0);x.setAttribute('aria-pressed',String(i===0))});syncCurrencyThumb();syncSortNote()}
    else if(kind==='animated'){state.animated=false;$('#animatedOnly').checked=false}
    else if(kind==='price'){state.min='';state.max='';$('#priceMin').value='';$('#priceMax').value=''}
    else if(kind==='types'){state.types.clear();$$('#typeList input').forEach(el=>el.checked=false)}
    else if(kind==='flags'){state.flags.clear();$$('#flagList input').forEach(el=>el.checked=false)}
    else if(kind==='hues'){state.hues.clear();$$('#hueList .hue').forEach(el=>{el.classList.remove('active');el.setAttribute('aria-pressed','false')})}
    const chipIndex=+ch.dataset.chip;
    scheduleApplyFilters(false,24,()=>{ /* focus lands after the chunked rebuild */
      const chips=$$('#activeFilters .filter-chip');const next=chips[Math.min(chipIndex,chips.length-1)];
      if(next)next.focus({preventScroll:true});else $('#resultCount')?.focus({preventScroll:true});
    });
  });
  const fb=$('#filterBtn'); if(fb){fb.dataset.active=bits.length||'';fb.classList.toggle('has-filters',bits.length>0);fb.setAttribute('aria-label',t('filtersBtn')+(bits.length?' ('+fmt(bits.length)+')':''))} /* v410: count in accessible name, not CSS only */
  const dt=$('#desktopFilterToggle'); if(dt){dt.dataset.active=bits.length||'';dt.classList.toggle('has-filters',bits.length>0);const dc=dt.querySelector('.desktop-filter-count');if(dc){dc.textContent=bits.length?fmt(bits.length):'';dc.hidden=!bits.length}dt.setAttribute('aria-label',t(document.body.classList.contains('desktop-filters-hidden')?'showFilters':'hideFilters')+(bits.length?' ('+fmt(bits.length)+')':''))} const applyEl=$('#applyBtn');if(applyEl){const label=t('apply')+' · '+fmt(filtered.length)+' '+itemWord(filtered.length);applyEl.textContent=label;applyEl.setAttribute('aria-label',label)}
  const gridEl=$('#grid'); unwatchImgs(gridEl); gridEl.innerHTML=''; $('#empty').hidden=filtered.length>0; catalogStale=false;
  if(!keepScroll&&!firstFilter&&state.view==='catalog')window.scrollTo({top:0}); firstFilter=false;
  yield* renderMoreGen(); /* v526: card batches yield in chunked boot, sync otherwise */
  if(rbTopBefore!==null&&scrollY===rbScrollY&&rbTopBefore>-80&&rbTopBefore<innerHeight&&rbEl.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const dy=rbTopBefore-rbEl.getBoundingClientRect().top;
    if(Math.abs(dy)>1)for(const el of [rbEl,gridEl,$('#priceWarn'),$('#empty'),$('#loadMore')]){
      if(!el||el.hidden)continue;
      el.getAnimations?.().forEach(a=>a.cancel());
      el.animate([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],{duration:300,easing:'cubic-bezier(.22,1,.36,1)'});
    }
  }
  yield* updateFacetCountsGen(); /* v535: sidebar counts last, chunked, never delay the grid */
}
/* New this week: this week's drop (flag New) as a horizontal rail above
   the catalog, default view only. Capped at 16 cards for RAM; See all
   applies the New flag filter. Rebuilt only when language/cart changes. */
let newWeekSig='', newWeekVisible=false;
/* Experimental compact rail (owner, v194): compact is the new default,
   the head toggle switches back to the classic tall cards. Choice is
   stored locally so the revert sticks across visits. */
let newWeekLayout='compact';
try{const v=localStorage.getItem('plato-new-week-layout');if(v==='classic'||v==='compact')newWeekLayout=v}catch{}
function syncNewWeekLayout(){
  const sec=$('#newWeek'),btn=$('#newWeekLayout'); if(!sec)return;
  const compact=newWeekLayout==='compact';
  sec.classList.toggle('is-compact',compact);
  sec.classList.toggle('is-classic',!compact);
  if(btn){const target=compact?t('nwClassic'):t('nwCompact');btn.textContent=target;
    btn.removeAttribute('aria-pressed');
    btn.setAttribute('aria-label',t('nwLayout',{mode:compact?t('nwCompact'):t('nwClassic'),target}));
    btn.title=target}
}
function renderNewWeek(){
  const sec=$('#newWeek'); if(!sec||!DATA){newWeekVisible=false;return null}
  syncNewWeekLayout();
  const plain=!state.q&&!state.types.size&&!state.min&&!state.max&&!state.flags.size&&!state.hues.size&&!state.animated;
  const fresh=plain?(state.currency===''?NEW_ITEMS.slice().sort((a,b)=>(ITEM_RANK[a._i]||0)-(ITEM_RANK[b._i]||0)||recencyCmp(a,b)||COLLATOR.compare(a[1],b[1])):NEW_ITEMS.filter(it=>priceForCurrency(it,+state.currency)!==null).sort((a,b)=>(ITEM_RANK[a._i]||0)-(ITEM_RANK[b._i]||0)||recencyCmp(a,b)||COLLATOR.compare(a[1],b[1]))):[]; /* v653 rail tie-break = See-all before name rank */ /* v645 rail = See-all order */ /* 42 cached, no 12k scan per filter */
  if(!fresh.length){sec.hidden=true;sec.classList.add('nw-none');newWeekVisible=false;return null}
  sec.classList.remove('nw-none');
  const sig=lang+'|'+state.currency+'|'+fresh.length+'|'+fresh.slice(0,16).map(x=>x[0]).join(',');
  sec.hidden=false; newWeekVisible=true;
  $('#newWeekCount').textContent=fmt(fresh.length)+' '+itemWord(fresh.length);
  if(sig===newWeekSig&&$('#newWeekRow').children.length)return new Set(fresh.slice(0,16).map(x=>x[0])); newWeekSig=sig; /* v273 See all steals strip cards: empty row must rebuild, sig alone lied */
  const row=$('#newWeekRow'); unwatchImgs(row); row.innerHTML='';
  const frag=document.createDocumentFragment();
  fresh.slice(0,16).forEach((it,i)=>frag.appendChild(card(it,i<4)));
  row.appendChild(frag); watchAnim(row); /* observe after insertion: detached-card observation did not reliably fire */
  return new Set(fresh.slice(0,16).map(x=>x[0]));
}
let facetCtx=null;
function updateFacetCounts(){const g=updateFacetCountsGen();let r=g.next();while(!r.done)r=g.next()}
function* updateFacetCountsGen(){
  if(!filtersBuilt)return; /* sidebar DOM deferred until idle/open; counts rebuild then */
  /* Faceted counts in ONE pass: each dimension counts items matching
     every other active filter, ignoring only its own selection.
     Animated merges into the same loop (typeOk&&flagOk == all filters,
     and an animated item passes the animated check either way), and
     scores come from the cache applyFilters just filled. */
  const typeCounts=new Map(), flagCounts=new Map();
  let animatedCount=0;
  const ctx=facetCtx,slice={t:performance.now()};
  for(let i=0;i<ITEMS.length;i++){const it=ITEMS[i];
    if((i&255)===255)yield* sliceTick(slice); /* v535: facet scan sliced like the filter scan */
    if(ctx){
      if(ctx.emptyQuery)continue;
      if(ctx.exactId){if(it!==ctx.exactId)continue} /* v425: facet counts match the exact-ID result, not fuzzy digit hits */
      else if(scoreCached(it,ctx.q,ctx.allowSub)<0)continue;
      const p=ctx.parts(it), all=p.type&&p.rest&&p.flags;
      if(p.rest&&p.flags)typeCounts.set(it[2],(typeCounts.get(it[2])||0)+1);
      /* predictive: unchecked flag count = results after adding it */
      if(all)for(const [bit] of FLAG_DEFS) if(state.flags.has(bit)||(it[5]&bit))flagCounts.set(bit,(flagCounts.get(bit)||0)+1);
      if(it[8]&&all)animatedCount++;
    }else{
      typeCounts.set(it[2],(typeCounts.get(it[2])||0)+1);
      for(const [bit] of FLAG_DEFS) if(it[5]&bit)flagCounts.set(bit,(flagCounts.get(bit)||0)+1);
      if(it[8])animatedCount++;
    }
  }
  const dim=(el,count,checked)=>{el.classList.toggle('zero',count===0&&!checked)};
  $$('#typeList .check').forEach(el=>{const inp=el.querySelector('input'),c=typeCounts.get(+inp.dataset.type)||0,n=el.querySelector('.n');if(n)n.textContent=fmt(c);dim(el,c,inp.checked)});
  $$('#flagList .check').forEach(el=>{const inp=el.querySelector('input'),c=flagCounts.get(+inp.dataset.flag)||0,n=el.querySelector('.n');if(n)n.textContent=fmt(c);dim(el,c,inp.checked)});
  const an=$('#animatedCount');
  if(an){an.textContent=fmt(animatedCount);const row=$('#animatedRow');if(row)dim(row,animatedCount,$('#animatedOnly').checked)}
}
function badges(it){
  let h='';
  for(const [bit,label] of FLAG_DEFS) if(it[5]&bit) h+=`<span class="badge ${label.toLowerCase()}">${t('flag'+label)}</span>`;
  if(it[8])h+=`<span class="badge">${t('animatedBadge')}</span>`;
  return h;
}
const CART_SVG='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';
function syncQuickAdd(onlyId){
  refreshCartSet();const btns=onlyId?document.querySelectorAll('.quick-add[data-id="'+onlyId+'"]'):$$('.quick-add');btns.forEach(b=>{const inC=cartSet.has(b.dataset.id);if(b.classList.contains('in-cart')===inC&&b.dataset.syncedLang===lang)return;b.classList.toggle('in-cart',inC);b.innerHTML=inC?'✓':CART_SVG;b.setAttribute('aria-pressed',String(inC));const it=byId.get(b.dataset.id);b.setAttribute('aria-label',(inC?t('removeCart'):t('addCart'))+(it?': '+it[1]:''));b.dataset.syncedLang=lang});
}
/* v536 audit G3: every storage re-read canonicalizes aliases, not
   just first load/hash import. latestCart feeds toggle, remove/undo,
   clear/undo, share, import-merge, profile-set add and the storage
   event; without this an alias id written by an old tab/version
   re-entered beside its canonical id (byId resolves both to the same
   item, so count/totals doubled and toggle removed only one). */
function latestCart(){return [...new Set(arrStore('plato-cart').map(canonicalId))].slice(0,CART_MAX)}
function toggleCart(it){
  const before=latestCart(); cart=[...before]; /* another tab may have changed it since this tab loaded */
  refreshCartSet();
  if(cartSet.has(it[0]))cart=cart.filter(id=>id!==it[0]);
  else{
    if(cart.length>=CART_MAX){syncQuickAdd(it[0]);return}
    cart.push(it[0]);
  }
  /* v328: no toast at all outside the cart for quick add (owner).
     The button state and header badge are the whole feedback.
     A catalog tap paints only this item's quick-add buttons and
     the header badge (transform bump); the closed drawer's Add
     button is not touched and nothing forces layout. If saving
     fails the change rolls back silently to the stored cart. */
  refreshCartSet();syncQuickAdd(it[0]);if(!$('#drawer').hidden)syncCartBtn();syncCartCount();
  if(!saveCart()){cart=before;refreshCartSet();syncQuickAdd(it[0]);if(!$('#drawer').hidden)syncCartBtn();syncCartCount()}
  if(!$('#cartDrawer').hidden||pendingCartImport)renderCart();
}

/* Animated WebP: only decode/play near viewport. Offscreen src is dropped
   (frees the decoder, HTTP cache makes return instant); reduced-motion
   users get a frozen first frame via canvas (CDN sends CORS *). */
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
/* Pending thumbs show the light placeholder surface; the image fades
   in only once it has really loaded, never a black box first. */
document.addEventListener('load',e=>{const im=e.target;if(im&&im.tagName==='IMG')im.classList.add('img-loaded')},true);
document.addEventListener('error',e=>{const im=e.target;if(im&&im.tagName==='IMG')im.classList.remove('img-loaded')},true);
document.addEventListener('error',e=>{const im=e.target;
  if(im&&im.tagName==='IMG'&&im.closest&&im.closest('.cart-import-thumb')&&im.dataset.orig&&im.src!==im.dataset.orig&&!im.dataset.saverStatic)im.src=im.dataset.orig;
},true);
const reducedDataMq=matchMedia('(prefers-reduced-data: reduce)');
const saveData=()=>!!((navigator.connection&&navigator.connection.saveData)||reducedDataMq.matches);
try{localStorage.removeItem('plato-anim-paused')}catch(e){} /* v686 owner: pause button removed, clear old stuck state */
const animStill=()=>saveData()||reduceMotion.matches;
function freezeAnim(img){
  if(img.dataset.frozen||!img.naturalWidth)return;
  try{
    const scale=Math.min(1,480/img.naturalWidth),cv=document.createElement('canvas');
    cv.width=Math.max(1,Math.round(img.naturalWidth*scale));cv.height=Math.max(1,Math.round(img.naturalHeight*scale));
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    img.src=cv.toDataURL('image/png');img.dataset.frozen='1';animNear.delete(img);animGranted.delete(img);if(animIO)animIO.unobserve(img);cv.width=0;cv.height=0;
  }catch{/* tainted/failed: leave animated */}
}
/* v293 light animations (finalized v394, owner toggle in
   Filters): animated thumbs are the RAM cost, not the JS heap.
   Lab PSS: 6 animated +148.7MiB vs 6 static +87.7MiB over an empty
   tab. So: static first-frame poster for every animated thumb,
   full animation only for the ones truly on screen, capped at
   6 simultaneous on mobile / 12 on desktop (drawer/profile art
   first). Offscreen src is dropped, freeing the decoder. Toggle
   off = every visible thumb animates, as before. Data Saver or
   reduced-motion: static poster only, never the full animation
   (both together used to fall through to the animated download). */
try{localStorage.removeItem('plato-light-anim');localStorage.removeItem('plato-semantic-badges')}catch(e){} /* v398 finalized: always on, no toggles, stored off cannot disable */
const animNear=new Set(), animGranted=new Set();
const animPreloads=new WeakMap(); /* v450: cancellable animated preload handles; v528 F4: img -> shared entry {im,key,waiters} */
const animPreloadByKey=new Map(); /* v528 F4: one preload per animated URL+CORS mode; rail+grid copies of one card used to fetch the same animation up to 4x (preload no-cors vs card crossorigin=anonymous = separate cache entries, plus one preload per DOM copy) */
/* v699 decode stagger: granting 6-12 thumbs at once used to start
   6-12 animated fetch+decode jobs in the same frame (measured peak
   10 concurrent animated requests scrolling the animated filter),
   and their decode completions landed together as a frame spike.
   Posters already paint, so non-priority animation starts are
   released one per 90ms in grant order (nearest centre first);
   priority art (profile/drawer/first row) bypasses. Same URLs,
   same bytes, only start timing changes; a hung preload cannot
   starve the queue because release is time-based, not slot-based,
   and thumbs scrolled past while queued are dropped by
   cancelAnimPreload before they ever fetch. */
const animPreloadQueue=[];let animQueueTimer=0,animForceImg=null,animLastStart=0;
function pumpAnimPreloads(){
  if(animQueueTimer||!animPreloadQueue.length)return;
  const wait=Math.max(0,90-(Date.now()-animLastStart));
  animQueueTimer=setTimeout(()=>{animQueueTimer=0;
    while(animPreloadQueue.length){
      const img=animPreloadQueue.shift();
      if(!img.isConnected||img.dataset.frozen||!animGranted.has(img)||img.getAttribute('src')===img.dataset.animSrc||img.dataset.animLoading)continue;
      animLastStart=Date.now();animForceImg=img;applyAnimState(img);animForceImg=null;break;
    }
    pumpAnimPreloads();
  },wait);
}
function cancelAnimPreload(img){const qi=animPreloadQueue.indexOf(img);if(qi>=0)animPreloadQueue.splice(qi,1);
  const entry=animPreloads.get(img);if(!entry){pumpAnimPreloads();return}animPreloads.delete(img);if(img.dataset.animLoading)delete img.dataset.animLoading;
  entry.waiters.delete(img);if(entry.waiters.size)return; /* other copies still need this preload */
  if(animPreloadByKey.get(entry.key)===entry)animPreloadByKey.delete(entry.key);
  entry.im.onload=entry.im.onerror=null;entry.im.removeAttribute('src');pumpAnimPreloads()}
let animSchedTick=false,animSchedTimer=0;const animDetachedAt=new WeakMap();
function animPoster(img){
  const wasPoster=img.dataset.poster==='1';
  const st=weservStatic(img.dataset.animSrc);
  img.dataset.poster='1';
  if(st){if(img.getAttribute('src')!==st)img.src=st;img.classList.remove('anim-paused')} /* v409: poster is a real visible frame, not a paused blank. anim-paused{visibility:hidden} made every non-granted animated tile (and the preview) blank grey, then pop back when granted: the owner scroll ghost/disappear. */
  else if(wasPoster&&!animStill()&&img.getAttribute('src')){img.classList.remove('anim-paused')} /* v649 proxy down: keep animated original visible, never blank; saver/reduced still placeholder */
  else{if(img.getAttribute('src'))img.removeAttribute('src');img.classList.add('anim-paused')}
}
function applyAnimState(img){
  if(img.dataset.frozen)return;
  if(animStill()){
    cancelAnimPreload(img);animGranted.delete(img);
    const st=weservStatic(img.dataset.animSrc);
    if(st){img.dataset.frozen=saveData()?'saver':'reduce';img.dataset.saverStatic='1';delete img.dataset.poster;
      if(img.getAttribute('src')!==st)img.src=st;img.classList.remove('anim-paused');return}
    if(!saveData()){ /* proxy down: freeze first frame via canvas (reduced motion) */
      const freeze=()=>{if(!img.isConnected||!animStill())return;const wasFrozen=img.dataset.frozen;delete img.dataset.frozen;freezeAnim(img);if(img.dataset.frozen)img.dataset.frozen=wasFrozen||img.dataset.frozen};
      if(img.complete&&img.naturalWidth&&img.getAttribute('src')===img.dataset.animSrc)freeze();
      else if(img.getAttribute('src')!==img.dataset.animSrc){img.crossOrigin='anonymous';img.onload=()=>{img.onload=null;freeze()};img.src=img.dataset.animSrc}
      return;
    }
    animPoster(img);return; /* saver + proxy down: placeholder, not full animation */
  }
  if(animGranted.has(img)){
    if(img.dataset.prio)img.fetchPriority='high';
    const target=img.dataset.animSrc;
    if(img.getAttribute('src')===target){delete img.dataset.poster;img.classList.remove('anim-paused');return}
    if(img.dataset.animReady===target){delete img.dataset.poster;img.src=target;img.classList.remove('anim-paused');return}
    /* v409 poster-first: expensive animated banners are multi-MB
       (Gold Rush 3.7MB, Avarice 2.8MB). Swapping src straight to the
       animation blanked the preview/tile until it decoded, so the
       pick looked like it never applied. Keep the static poster
       painted, preload+decode the animation behind it, then swap
       in one frame only if still granted. */
    animPoster(img);
    if(img.dataset.animLoading!==target&&!(img.dataset.animFailedSrc===target&&Date.now()<Number(img.dataset.animRetryAt))){
      const key=target+'|'+(img.crossOrigin||'');
      let entry=animPreloadByKey.get(key);
      if(!entry&&!img.dataset.prio&&img!==animForceImg){
        if(!animPreloadQueue.includes(img))animPreloadQueue.push(img); /* v699: poster stays painted until its staggered start */
        pumpAnimPreloads();return;
      }
      img.dataset.animLoading=target;
      if(entry){entry.waiters.add(img);animPreloads.set(img,entry);if(img.dataset.prio)entry.im.fetchPriority='high'}
      else{
        const im=new Image(); im.decoding='async'; if(img.crossOrigin)im.crossOrigin=img.crossOrigin; /* v528 F4: match the card img CORS mode so preload and swap share one cache entry */
        im.fetchPriority=img.dataset.prio?'high':'low'; /* v699: animation is an enhancement over the painted poster; never outrank static thumbs/posters */
        entry={im,key,waiters:new Set([img])}; animPreloadByKey.set(key,entry); animPreloads.set(img,entry);
        const done=ok=>{const cur=animPreloads.get(img);if(!cur||(cur!==im&&cur.im!==im))return; /* stale callback for a superseded preload */
          const entry=cur.waiters?cur:Object.assign({waiters:new Set([img])});
          if(typeof animPreloadByKey!=='undefined'&&animPreloadByKey.get(entry.key)===entry)animPreloadByKey.delete(entry.key);
          for(const w of [...entry.waiters]){const stored=animPreloads.get(w);if(stored===entry||stored===im)animPreloads.delete(w);if(w.dataset.animLoading===target)delete w.dataset.animLoading;
            if(!ok){w.dataset.animFailedSrc=target;w.dataset.animRetryAt=String(Date.now()+10000);continue}
            delete w.dataset.animFailedSrc;delete w.dataset.animRetryAt;w.dataset.animReady=target;
            if(w.isConnected&&animGranted.has(w)&&w.dataset.animSrc===target)applyAnimState(w)}
          pumpAnimPreloads()}; /* v699: keep the stagger queue draining */
        im.onload=()=>{(im.decode?im.decode().catch(()=>{}):Promise.resolve()).then(()=>done(true))};
        im.onerror=()=>done(false); /* failed full load: keep poster, retry after bounded cooldown */
        im.src=target;
      }
    }
  }else if(animNear.has(img)){cancelAnimPreload(img);const st=weservStatic(img.dataset.animSrc);if(!(img.dataset.poster&&st&&img.getAttribute('src')===st))animPoster(img)} /* v425: skip unchanged poster writes */
  else{cancelAnimPreload(img);delete img.dataset.poster;if(img.getAttribute('src'))img.removeAttribute('src');if(!img.classList.contains('anim-paused'))img.classList.add('anim-paused')}
}
function scheduleAnim(){
  if(document.hidden||animSchedTick)return; animSchedTick=true;
  const run=()=>{
    if(!animSchedTick)return;
    if(document.hidden){animSchedTick=false;clearTimeout(animSchedTimer);animSchedTimer=0;return}
    if(performance.now()<gridFastUntil){clearTimeout(animSchedTimer);animSchedTimer=setTimeout(run,90);return} /* v438: cap scan waits out the fling */
    animSchedTick=false;clearTimeout(animSchedTimer);animSchedTimer=0;
    const cap=innerWidth<=700?6:12;
    const vh=innerHeight, scored=[];
    /* Mobile profile preview covers the upper viewport. Picker art
       hidden behind that opaque sticky card should keep its poster,
       not consume a full-animation grant. Catalog/preview unchanged. */
    const pbClipTop=state.view==='profile'&&document.body.classList.contains('pb-compact')
      ?Math.min(vh,Math.max(0,$('#view-profile .pb2-preview-wrap')?.getBoundingClientRect().bottom||0)):0;
    /* IO can miss the first delivery for cards observed while
       detached and moved through a fragment; a bounded DOM scan
       (windowed grid, ~100 nodes) on the same rAF keeps the cap
       honest even then. */
    /* v425: batch every rect read before any state write, so applying
       one thumb cannot force reflow for the next measurement. */
    const candidates=[];
    for(const img of document.querySelectorAll('img[data-anim-src]')){
      if(img.dataset.frozen||animNear.has(img))continue;
      candidates.push([img,img.getBoundingClientRect()]);
    }
    const nearRects=new Map();
    for(const img of animNear)if(img.isConnected)nearRects.set(img,img.getBoundingClientRect());
    for(const [img,r] of candidates){
      if(r.height>0&&r.bottom>-200&&r.top<vh+200&&r.right>0&&r.left<innerWidth){
        animNear.add(img); if(animIO)animIO.observe(img); applyAnimState(img);
        if(!nearRects.has(img))nearRects.set(img,r);
      }
    }
    for(const img of animNear){
      if(!img.isConnected){animGranted.delete(img);const t0=animDetachedAt.get(img)||Date.now();animDetachedAt.set(img,t0);if(Date.now()-t0>1000){animNear.delete(img);animDetachedAt.delete(img);if(animIO)animIO.unobserve(img)}continue} /* brief detach during rebuild is kept, permanent detach is freed */
      animDetachedAt.delete(img);
      const r=nearRects.get(img); if(!r)continue;
      const top=pbClipTop&&img.closest('.pb2-thumb')?pbClipTop:0;
      const visH=Math.min(r.bottom,vh)-Math.max(r.top,top);
      if(r.height>0&&visH>=Math.min(r.height*0.4,r.height))scored.push([img,Math.abs((r.top+r.bottom-vh-top)/2)]);
    }
    scored.sort((a,b)=>((b[0].dataset.prio?1:0)-(a[0].dataset.prio?1:0))||a[1]-b[1]);
    const next=new Set(scored.slice(0,cap).map(x=>x[0]));
    for(const img of [...animGranted])if(!next.has(img)){animGranted.delete(img);applyAnimState(img)}
    for(const img of next)if(!animGranted.has(img)){animGranted.add(img);applyAnimState(img)}
    for(const img of animNear)if(!animGranted.has(img))applyAnimState(img);
  };
  requestAnimationFrame(run); animSchedTimer=setTimeout(run,60); /* rAF can stall on an idle/background page; cap must still apply, run clears the timer */
}
const animIO=('IntersectionObserver' in window)?new IntersectionObserver(es=>{
  if(document.hidden)return;
  for(const e of es){
    const img=e.target;
    if(img.dataset.frozen)continue;
    if(e.isIntersecting){animNear.add(img);applyAnimState(img)}
    else if(img.closest&&img.closest('#pbBanner')&&state.view==='profile'&&!document.hidden){animNear.add(img);animGranted.add(img);applyAnimState(img)} /* sticky preview banner never blanks on full scroll; v410: never start its multi-MB animation while leaving Profile */
    else{animNear.delete(img);animGranted.delete(img);applyAnimState(img)}
  }
  scheduleAnim();
},{rootMargin:'200px 0px',threshold:[0,0.4]}):null;
addEventListener('scroll',()=>{if(animNear.size)scheduleAnim()},{passive:true});
function watchAnim(root){
  const roots=Array.isArray(root)?root:[root];
  const imgs=roots.flatMap(r=>r?(r.matches&&r.matches('img[data-anim-src]')?[r]:[...(r.querySelectorAll?r.querySelectorAll('img[data-anim-src]'):[])]):[]);
  if(!animIO){imgs.forEach(i=>{animNear.add(i);animGranted.add(i);applyAnimState(i)});return}
  imgs.forEach(i=>animIO.observe(i));
}
/* Cache-served thumbs can be complete before the load listener sees
   them and would stay at opacity 0; sweep a fresh batch once. */
function sweepLoadedImgs(root){
  if(!root||!root.querySelectorAll)return;
  root.querySelectorAll('img').forEach(im=>{if(im.complete&&im.naturalWidth)im.classList.add('img-loaded')});
}
function unwatchImgs(root){
  if(!root)return;
  if(pdxDeferredIO){
    const deferred=root.matches?.('img[data-deferred-src]')?[root]:[...(root.querySelectorAll?.('img[data-deferred-src]')||[])];
    for(const im of deferred){pdxDeferredIO.unobserve(im);delete im.dataset.deferredSrc}
  }
  const imgs=[];
  if(root.matches&&root.matches('img[data-anim-src]'))imgs.push(root);
  if(root.querySelectorAll)imgs.push(...root.querySelectorAll('img[data-anim-src]'));
  for(const im of imgs){cancelAnimPreload(im);if(animIO)animIO.unobserve(im);animNear.delete(im);animGranted.delete(im);im.removeAttribute('src')} /* drop decoder + observer before DOM removal */
  if(imgs.length)scheduleAnim();
}
document.addEventListener('visibilitychange',()=>{
  const imgs=$$('img[data-anim-src]');
  if(document.hidden){animSchedTick=false;clearTimeout(animSchedTimer);animSchedTimer=0;animGranted.clear();for(const im of imgs)cancelAnimPreload(im);for(const im of imgs)if(!im.dataset.frozen&&im.getAttribute('src')){im.removeAttribute('src');delete im.dataset.poster;im.classList.add('anim-paused')}}
  else if(animIO){for(const im of imgs)if(!im.dataset.frozen){animIO.unobserve(im);animIO.observe(im)}scheduleAnim()} /* re-observe: IO may not re-fire for still-intersecting imgs */
  else{for(const im of imgs)if(!im.dataset.frozen){animNear.add(im);animGranted.add(im);applyAnimState(im)}}
});
reduceMotion.addEventListener?.('change',()=>{
  $$('img[data-anim-src]').forEach(i=>{
    if(i.dataset.frozen==='1'&&reduceMotion.matches)return; /* canvas-frozen only while reduced motion stays on */
    delete i.dataset.frozen;delete i.dataset.saverStatic;delete i.dataset.poster;
    if(i.getAttribute('src'))i.removeAttribute('src');
    animGranted.delete(i);
    if(animIO){animIO.unobserve(i);animIO.observe(i)}else{animNear.add(i);animGranted.add(i);applyAnimState(i)}
  });
  scheduleAnim();
  if(state.view==='profile')renderProfile();
});

/* v211 adaptive smart titles (owner: full text, adaptive and smart).
   Every card title is measured with canvas at its real rendered width
   and given the largest readable size that shows the FULL name inside
   the fixed title box: short names stay at base size, long names step
   down in quarter pixels and may use a third line inside the same box
   height, so card heights and badge baselines never move. Minimums
   stay readable (11 classic, 10 compact/picker); ellipsis is only a
   safety net if a future name cannot fit even at the minimum.
   A length tier is inlined at creation so first paint is already
   close, then exact fit runs batched in rAF for added cards, on
   resize, on compact/classic toggle and when fonts arrive. */
const titleFitCache=new Map();
let fitGen=0; /* bumped when webfonts land: cached fits were measured with fallback metrics */
const titleMeasure=document.createElement('canvas').getContext('2d');
const titleTierCache=new Map();
function titleTier(name){
  let tier=titleTierCache.get(name);
  if(tier!==undefined)return tier;
  let w=0; for(const ch of name) w+='MW@%'.includes(ch)?1.35:"iljtf.,'’:|".includes(ch)?.55:1;
  tier=w<=27?15:w<=33?13.5:w<=39?12.5:w<=45?11.75:11;
  if(titleTierCache.size>4000)titleTierCache.clear();
  titleTierCache.set(name,tier);
  return tier;
}
const titleWordCache=new Map();
function titleLines(text,size,width){
  const fam=lang==='ar'?"'Noto Sans Arabic',Inter":lang==='fa'?'Vazirmatn,Inter':'Inter,Vazirmatn';
  titleMeasure.font=`700 100px ${fam},system-ui,sans-serif`;
  const measure=w=>{const k=lang+'|'+w;let v=titleWordCache.get(k);
    if(v===undefined){v=titleMeasure.measureText(w).width;
      if(titleWordCache.size>6000)titleWordCache.clear();titleWordCache.set(k,v)}
    return v*size/100};
  const space=measure(' ')*.92;
  let lines=1,line=0;
  for(const word of text.split(/\s+/).filter(Boolean)){
    let ww=measure(word)*.99; /* letter-spacing -.01em */
    if(ww>width){ /* one very long word: break it across lines */
      if(line>0){lines++;line=0}
      const per=Math.max(1,Math.floor(word.length*width/ww));
      lines+=Math.ceil(word.length/per)-1;
      line=ww%width||width; continue;
    }
    if(line>0&&line+space+ww>width){lines++;line=ww}
    else line+=line>0?space+ww:ww;
    if(lines>3)return lines;
  }
  return lines;
}
function fitTitle(el){
  const width=el.clientWidth, boxH=el.clientHeight;
  if(width<40||!boxH)return;
  const text=el.textContent.trim(); if(!text)return;
  const picker=el.classList.contains('pb2-item-name');
  const compact=!!el.closest('.new-week.is-compact');
  const base=picker?12:compact?12.5:15;
  const min=picker||compact?10:11;
  const rtlScript=/[\u0600-\u06FF]/.test(text);
  const key=fitGen+'|'+lang+'|'+text+'|'+Math.round(width)+'|'+base+'|'+boxH;
  let hit=titleFitCache.get(key);
  if(!hit){
    hit={size:min,ratio:rtlScript?1.4:1.18,lines:3};
    for(let size=base;size>=min-.001;size-=.25){
      const lines=titleLines(text,size,width);
      const ratio=rtlScript?1.45:lines>=3?1.2:1.3;
      if(lines<=3&&lines*size*ratio<=boxH+.5){hit={size,ratio,lines};break}
    }
    if(titleFitCache.size>2000)titleFitCache.clear();
    titleFitCache.set(key,hit);
  }
  /* Batched by queueFitTitles: all reads/canvas first, then all
     writes, then scrollHeight corrections. Interleaving read/write
     per card forced a reflow per card (layout thrashing). */
  const write=()=>{el.style.setProperty('--fit',hit.size+'px');
    el.style.lineHeight=String(hit.ratio);el.dataset.lines=String(hit.lines)};
  if(hit.corrected)return{write};
  /* Self-correct against real layout once per key (font metrics
     differ per language). */
  const correct=()=>{
    /* read phase first for every job, then writes: queueFitTitles
       calls correctRead for all, then correctWrite for all */
    let size=hit.size;const over=el.scrollHeight>boxH+1;
    return{over,apply(){if(over){while(size>min&&el.scrollHeight>boxH+1){size-=.5;el.style.setProperty('--fit',size+'px')}}titleFitCache.set(key,{...hit,size,corrected:true})}};
  };
  return{write,correct};
}
const fitQueue=new Set(); let fitRaf=0; let fitRetryT=0; let gridFastUntil=0; /* v438: exact text fit waits out a fast fling; inline tier already paints */
function queueFitTitles(root){
  if(!root)return;
  if(root.nodeType===1){
    if(root.matches?.('.card .name,.pb2-item-name,.card .sub,.card .price,.pb2-item-price,.card .badges'))fitQueue.add(root);
    root.querySelectorAll?.('.card .name,.pb2-item-name,.card .sub,.card .price,.pb2-item-price,.card .badges').forEach(el=>fitQueue.add(el));
  }
  if(fitQueue.size&&!fitRaf)fitRaf=requestAnimationFrame(()=>{
    fitRaf=0;
    if(performance.now()<gridFastUntil){fitQueue.clear(); /* v450: detached cards must not retain DOM/images during fling; body requeue after settle */ clearTimeout(fitRetryT); /* v463: one pending settle-retry only */ const fitRetry=()=>{if(performance.now()<gridFastUntil){fitRetryT=setTimeout(fitRetry,Math.max(16,gridFastUntil-performance.now()));return} fitRetryT=0;queueFitTitles(document.body)}; /* v464: wait out the fling deadline, re-check before the body scan */ fitRetryT=setTimeout(fitRetry,Math.max(16,gridFastUntil-performance.now()));return}
    const els=[...fitQueue]; fitQueue.clear();
    const jobs=[];
    for(const el of els){
      if(!el.isConnected||!el.getClientRects().length)continue; /* hidden view: no fit, no reads */
      const job=el.classList.contains('badges')?fitBadges(el)
        :el.classList.contains('sub')?fitSub(el)
        :(el.classList.contains('price')||el.classList.contains('pb2-item-price'))?fitPrice(el)
        :fitTitle(el);
      if(job)jobs.push(job);
    }
    for(const j of jobs)j.write();
    const fixes=jobs.filter(j=>j.correct).map(j=>j.correct());
    for(const f of fixes)if(f&&f.apply)f.apply();
  });
}
/* Fit targets are only ever created inside a card-wrap (catalog,
   rail, similar) or a pb2-item tile (picker). Observing every added
   node made cart rows, color buttons, toasts and menus each pay a
   subtree querySelectorAll for nothing. */
new MutationObserver(records=>{
  for(const r of records)for(const n of r.addedNodes)
    if(n.nodeType===1&&n.matches?.('.card-wrap,.pb2-item,#grid,.pb2-results,.new-week-row,.similar'))queueFitTitles(n);
}).observe(document.body,{childList:true,subtree:true});
let fitResizeT=0;
addEventListener('resize',()=>{clearTimeout(fitResizeT);
  fitResizeT=setTimeout(()=>{queueFitTitles(document.body);syncSortWidths()},120)},{passive:true});
if(document.fonts&&document.fonts.ready)
  document.fonts.ready.then(()=>{fitGen++;queueFitTitles(document.body)});


/* v218 adaptive layout, finalized by owner. Permanent behavior:
   1. Badge row: 3 badges shrink stepwise and stay one row instead
      of wrapping and stretching the card (115 items have 3).
   2. Type line: long type names shrink to fit one line instead of
      ellipsis, minimum stays readable.
   3. Price: long/dual prices shrink to fit before the cart button.
   4. Profile picker sort: pill width follows the real selected
      label + language, search keeps the rest, placeholder stays full.
   Rejected experiments are not redone: image stage and short-title
   card layout stay as they were. Header language untouched (v192
   balance is owner-approved). The old experiment choice is removed
   during migration so a stored off state cannot disable this. */

/* Set value glass finalized (owner v237): no experiment toggle,
   and a stored off choice from the experiment cannot disable it. */

/* v264 Liquid black profile glass finalized by owner: no experiment
   toggle, stored experiment choice removed at boot. */
function syncAdaptiveLayout(){queueFitTitles(document.body);syncSortWidths()}
const fitCache=new Map();
function fitOneLine(el,base,min,weight){
  const width=el.clientWidth; if(width<30)return;
  const text=el.textContent.trim(); if(!text)return;
  const fam=lang==='ar'?"'Noto Sans Arabic',Inter":lang==='fa'?'Vazirmatn,Inter':'Inter,Vazirmatn';
  titleMeasure.font=`${weight} ${base}px ${fam},system-ui,sans-serif`;
  const key='s|'+fitGen+'|'+lang+'|'+text+'|'+width+'|'+base;
  let size=fitCache.get(key);
  if(size===undefined){
    const tw=titleMeasure.measureText(text).width;
    size=Math.max(min,Math.min(base,base*width/Math.max(tw,1)));
    if(fitCache.size>2000)fitCache.clear();
    fitCache.set(key,size);
  }
  return{write:()=>{el.style.fontSize=size<base-.1?(Math.round(size*4)/4)+'px':'';
    el.style.textOverflow=size<=min+.01&&width<text.length*min*.45?'ellipsis':'clip'}};
}
function fitSub(el){
  const compact=!!el.closest('.new-week.is-compact');
  return fitOneLine(el,compact?11:12,compact?9.5:10,400);
}
function fitPrice(el){
  const picker=el.classList.contains('pb2-item-price');
  const compact=!!el.closest('.new-week.is-compact');
  const base=picker?12:compact?11.5:15, min=picker?10.5:compact?10:12;
  /* available = content box minus cart reserve padding; icons and
     gaps are fixed, only the digits scale */
  const padEnd=picker?0:compact?30:46;
  const avail=el.clientWidth-padEnd;
  if(avail<30)return;
  const dual=!!el.querySelector('.price-now.dual');
  if(dual)return{write:()=>{el.style.fontSize=''}}; /* v508: dual Hype price exactly normal card size/weight, never shrunk per-card */
  const icons=dual?1:el.querySelectorAll('.price-now img.curIcon').length; /* v497 source icon must not shrink status; v505 dual stacks, one icon per line */
  const iconW=icons*((picker?16:compact?14:21)+3+4); /* icon + margin + gap; v507 dual has no slash */
  /* v492: measure current price only; discount-line (old+percent) is
     line 2 and must not shrink line 1 below normal-card size/weight */
  const nowEl=el.querySelector('.price-now,.price-status');
  const text=nowEl?[...nowEl.childNodes].filter(n=>!(n.nodeType===1&&n.classList.contains('sr-only'))).map(n=>n.textContent).join('').trim():[...el.childNodes].filter(n=>!(n.nodeType===1&&(n.classList.contains('sr-only')||n.classList.contains('discount-line')||n.classList.contains('source-line')))).map(n=>n.textContent).join('').trim();
  const key='p|'+fitGen+'|'+lang+'|'+text+'|'+avail+'|'+icons+'|'+base;
  let size=fitCache.get(key);
  if(size===undefined){
    const fam=lang==='ar'?"'Noto Sans Arabic',Inter":lang==='fa'?'Vazirmatn,Inter':'Inter,Vazirmatn';
    titleMeasure.font=`800 ${base}px ${fam},system-ui,sans-serif`;
    const tw=titleMeasure.measureText(text).width;
    const room=avail-iconW;
    size=tw>room?Math.max(min,base*room/Math.max(tw,1)):base;
    if(fitCache.size>2000)fitCache.clear();
    fitCache.set(key,size);
  }
  return{write:()=>{el.style.fontSize=size<base-.1?(Math.round(size*4)/4)+'px':''}};
}
function fitBadges(el){
  const badges=[...el.children];
  const compact=!!el.closest('.new-week.is-compact');
  if(badges.length<3&&!(compact&&badges.length===2))return; /* v674 compact 2-badge long FR/ES labels clipped */
  const avail=el.clientWidth; if(avail<40)return; /* read before any write: no forced reflow */
  const base=badges.length===2?8:8.5,min=compact?6:6.5;
  const labels=badges.map(b=>b.textContent.trim().toUpperCase()).join('|');
  const key='b|'+fitGen+'|'+lang+'|'+labels;
  let total=fitCache.get(key);
  if(total===undefined){
    const fam=lang==='ar'?"'Noto Sans Arabic',Inter":lang==='fa'?'Vazirmatn,Inter':'Inter,Vazirmatn';
    titleMeasure.font=`800 ${base}px ${fam},system-ui,sans-serif`;
    total=badges.reduce((a,b)=>a+titleMeasure.measureText(b.textContent.trim().toUpperCase()).width*1.14+10,0)+3*(badges.length-1);
    if(fitCache.size>2000)fitCache.clear();
    fitCache.set(key,total);
  }
  const size=total<=avail?'':(Math.round(Math.max(min,base*avail/total)*4)/4)+'px';
  if(el.dataset.fitSize!==size)return{write:()=>{el.dataset.fitSize=size;badges.forEach(b=>b.style.fontSize=size)}};
}
function syncSortWidths(){
  $$('.pb2-picker-tools').forEach(tools=>{
    const sel=tools.querySelector('.pb2-sort'); if(!sel)return;
    const label=sel.options[sel.selectedIndex]?.text||'';
    const fam=lang==='ar'?"'Noto Sans Arabic',Inter":lang==='fa'?'Vazirmatn,Inter':'Inter,Vazirmatn';
    titleMeasure.font=`600 16px ${fam},system-ui,sans-serif`;
    const tw=titleMeasure.measureText(label).width;
    /* v523 optical balance: label + 14 outer + 8 gap + 12 chevron
       + 14 outer, so text+chevron is one centred group (owner New
       screenshot: 8px start pad stranded short labels left). */
    const desk=innerWidth>860;
    const w=Math.round(Math.max(80,Math.min(desk?170:150,tw+48)));
    tools.style.setProperty('--sort-w',w+'px');
  });
}
function card(it,prio){
  const wrap=document.createElement('div'); wrap.className='card-wrap';
  const b=document.createElement('button'); b.className='card type-'+(TYPE_SLUG[it[2]]||''); b.type='button';
  b.dataset.id=it[0]; b.dataset.type=it[2];
  b.innerHTML=`<span class="thumb"><img crossorigin="anonymous" ${prio?'loading="eager" fetchpriority="high"':'loading="lazy"'} decoding="async" alt="" ${it[8]?`class="anim anim-paused" data-anim-src="${esc(thumbUrl(it))}" data-orig="${esc(imgUrl(it))}"${prio?' data-prio="1"':''}`:`src="${esc(thumbUrl(it))}" data-orig="${esc(imgUrl(it))}"`}></span>
    <span class="body"><span class="name" dir="auto" style="--fit:${titleTier(it[1])}px" title="${esc(it[1])}"><bdi>${esc(it[1])}</bdi></span>
    <span class="sub">${esc(typeNameDisplay(it))}</span>
    <span class="badges">${badges(it)}</span>
    <span class="price ${it[4]?'pips':''}">${priceLabel(it,true,true,'card')}</span></span>`;
  const im=b.querySelector('.thumb img');
  if(im&&im.complete&&im.naturalWidth)im.classList.add('img-loaded'); /* v272 cache hit: no blank fade */
  const q=document.createElement('button'); q.type='button'; q.className='quick-add'; q.dataset.id=it[0];
  wrap.appendChild(b); wrap.appendChild(q);
  const inC=cartSet.has(it[0]); q.classList.toggle('in-cart',inC); q.innerHTML=inC?'✓':CART_SVG;
  q.setAttribute('aria-pressed',String(inC)); q.setAttribute('aria-label',(inC?t('removeCart'):t('addCart'))+': '+it[1]);
  return wrap;
}
/* Windowed grid: DOM stays capped however deep the user scrolls.
   Removed top rows become padding-top (scroll height preserved) and
   are rebuilt when scrolling back up near them. */
let gridStart=0;
const gridCap=()=>matchMedia('(max-width:700px)').matches?72:96;
const colsCache=new WeakMap();
const colsOf=el=>{if(!el)return 1;const w=el.clientWidth,hit=colsCache.get(el);
  if(hit&&hit.w===w)return hit.cols; /* column count only changes with container width */
  const cols=Math.max(1,getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length||1);
  colsCache.set(el,{w,cols});return cols};
const gridCols=()=>colsOf($('#grid'));
function syncLoadMore(){
  const b=$('#loadMore'); if(!b)return;
  b.hidden=filtered.length<=pageSize()||shown>=filtered.length;
  if(shown<filtered.length)b.textContent=`${t('loadMore')} (${fmt(filtered.length-shown)})`;
  /* v443: footer/Load more stay hidden until the true catalog
     end, without spacer architecture or a long rendered runway.
     Visibility only; no extra layout, image or DOM work. */
  document.body.classList.toggle('catalog-not-end',shown<filtered.length);
}
function capGrid(){
  const grid=$('#grid'); if(!grid)return;
  const cols=gridCols(), cap=Math.max(cols,Math.floor(gridCap()/cols)*cols);
  while(grid.children.length>cap&&gridStart<shown){
    /* whole rows only, page-sized batches, and never rows near the
       viewport: removing those leaves a visible empty spacer above
       the first card when the user is back at the top */
    let batch=Math.min(Math.ceil(pageSize()/cols)*cols,Math.ceil((grid.children.length-cap)/cols)*cols,grid.children.length-cols);
    if(batch<=0)break;
    const first=grid.children[0], keep=grid.children[batch];
    if(!first||!keep||keep.getBoundingClientRect().top>-400)break;
    const delta=keep.offsetTop-first.offsetTop;
    for(let i=0;i<batch;i++){const n=grid.children[0];unwatchImgs(n);n.remove()}
    gridStart+=batch;
    grid.style.paddingTop=(parseFloat(grid.style.paddingTop||0)+delta)+'px';
  }
}
function capGridBottom(){
  /* Prepending without trimming the bottom grew the DOM on every
     scroll-up cycle. Trim whole rows off the end (shown rewinds so
     renderMore can rebuild them), never rows near the viewport. */
  const grid=$('#grid'); if(!grid)return;
  const cols=gridCols(), cap=Math.max(cols,Math.floor(gridCap()/cols)*cols);
  while(grid.children.length>cap&&shown>gridStart){
    let batch=Math.min(Math.ceil(pageSize()/cols)*cols,Math.ceil((grid.children.length-cap)/cols)*cols,grid.children.length-cols);
    if(batch<=0)break;
    const firstRemoved=grid.children[grid.children.length-batch];
    if(firstRemoved&&firstRemoved.getBoundingClientRect().top<innerHeight+400)break;
    for(let i=0;i<batch;i++){const n=grid.lastElementChild;unwatchImgs(n);n.remove()}
    shown-=batch;
  }
}
/* How many prepend batches cover the -500px threshold, from one
   measurement: the old loop inserted, forced reflow, re-measured,
   up to 20 times per scroll frame. */
function prependBatches(container,first,cols,batchItems){
  if(!first)return 1;
  const gap=parseFloat(getComputedStyle(container).rowGap)||0;
  const batchH=Math.max(1,(batchItems/cols)*(first.offsetHeight+gap));
  return Math.max(1,Math.min(20,Math.ceil((first.getBoundingClientRect().top+500)/batchH)));
}
function prependGrid(batches=1){
  const grid=$('#grid');
  if(!grid||gridStart<=0||state.view!=='catalog')return;
  const cols=gridCols();
  const batch=Math.min(Math.ceil(pageSize()/cols)*cols*batches,gridStart);
  const anchor=grid.children[0], before=anchor?anchor.offsetTop:0;
  const frag=document.createDocumentFragment();
  for(let i=gridStart-batch;i<gridStart;i++)frag.appendChild(card(filtered[i]));
  const fresh=[...frag.children];grid.insertBefore(frag,grid.children[0]||null);watchAnim(fresh);scheduleAnim();
  gridStart-=batch;
  if(anchor)grid.style.paddingTop=Math.max(0,parseFloat(grid.style.paddingTop||0)-(anchor.offsetTop-before))+'px';
  if(gridStart===0)grid.style.paddingTop='0px';
  capGridBottom(); syncLoadMore();
}
let renderCap=0; /* v204 See all only: first paint small, rest chunked */
let reusePool=null; /* v272 See all: live card nodes moved, images stay painted */
function renderMore(fillDepth=0){const g=renderMoreGen(fillDepth);let r=g.next();while(!r.done)r=g.next()}
function* renderMoreGen(fillDepth=0){
  const grid=$('#grid');
  const startShown=shown, genFiltered=filtered;
  const end=Math.min(shown+(renderCap||pageSize()),filtered.length);
  const prioN=newWeekVisible?(innerWidth>860?6:2):(innerWidth>860?12:6);
  /* v526: 6-card batches (windowed caps 72/96 unchanged). Sync drive
     appends them in the same task as before; chunked boot yields
     between batches. A scroll/load-more/sync filter that filled
     ahead during a yield wins: shown/filtered no longer match. */
  for(let i=startShown;i<end;i+=6){
    if(i>startShown&&(shown!==i||filtered!==genFiltered))return;
    const frag=document.createDocumentFragment();
    for(let j=i;j<Math.min(i+6,end);j++){const key=String(filtered[j][0]),live=reusePool&&reusePool.get(key);if(live)reusePool.delete(key);frag.appendChild(live||card(filtered[j],startShown===0&&j<prioN))} /* first viewport: LCP priority */
    const fresh=[...frag.children];grid.appendChild(frag); shown=Math.min(i+6,end); watchAnim(fresh);
    if(i+6<end)yield;
  }
  if(shown!==end||filtered!==genFiltered)return;
  scheduleAnim();
  capGrid();
  syncLoadMore();
  scheduleCatalogPreload(); /* v444 experiment: next rows, low priority, fling-paused */
  /* Tall viewport / no scroll yet: keep filling until past the fold.
     This replaces the old sentinel observer, which duplicated this
     append path and could stall when it stayed intersecting. */
  /* v430 audit P0: unbounded recursion + scroll anchoring below
     the grid built the whole 12,320 list in one long task on a
     big wheel/jump. Fill a few batches per task, then yield a
     frame; anchoring below the grid is off in CSS. */
  if(!renderCap&&state.view==='catalog'&&shown<filtered.length&&grid.offsetHeight>0&&grid.getBoundingClientRect().bottom<innerHeight+300){
    if(fillDepth<4)yield* renderMoreGen(fillDepth+1); /* v430 fill bound kept, now yielded in chunked boot */
    else requestAnimationFrame(()=>{if(state.view==='catalog'&&shown<filtered.length&&grid.getBoundingClientRect().bottom<innerHeight+300)renderMore()});
  }
}
let gridRaf=0;
let lastGridScrollY=scrollY,lastGridScrollT=performance.now(),gridVelocity=0;
addEventListener('scroll',()=>{
  const nowS=performance.now(), dyS=scrollY-lastGridScrollY, dtS=Math.max(1,nowS-lastGridScrollT);
  lastGridScrollY=scrollY; lastGridScrollT=nowS;
  gridVelocity=gridVelocity*.6+(dyS/dtS*1000)*.4;
  if(Math.abs(gridVelocity)>1800){gridFastUntil=nowS+180;cancelCatalogPreload();if(typeof cancelPickerPreload==='function')cancelPickerPreload()} /* defer fit/anim churn + stop preload during fling */
  if(state.view==='catalog')scheduleCatalogPreload(300); /* resume only after velocity settles */
  scheduleImageQueuePriority(); /* v466: visible cards jump the download queue on settle */
  if(state.view==='profile'&&typeof schedulePickerPreload==='function')schedulePickerPreload(pbOpenSlot,300); /* v446 preload: resume picker preload after velocity settles */
  if(gridRaf||(state.view!=='catalog'&&state.view!=='profile'))return;
  gridRaf=requestAnimationFrame(()=>{gridRaf=0;
    if(state.view==='profile'){
      if(pbActiveTab!==pbOpenSlot)return; /* Identity/Your set: hidden picker must not append/download */
      const box=$('#results-'+pbOpenSlot), first=box&&box.children[0];
      if(box&&pbStart[pbOpenSlot]>0&&first&&(first.getBoundingClientRect().top>innerHeight+600||box.getBoundingClientRect().top>-100)){
        /* fast jump to top: rebuild first window, no black padding gap */
        unwatchImgs(box);box.innerHTML='';box.style.paddingTop='0px';delete box.dataset.sig;delete box.dataset.listSig;
        pbStart[pbOpenSlot]=0;pbShown[pbOpenSlot]=PB_PAGE;renderPicker(pbOpenSlot);return;
      }
      if(box&&pbStart[pbOpenSlot]>0&&box.children[0]&&box.children[0].getBoundingClientRect().top>-500)
        prependPicker(pbOpenSlot,prependBatches(box,box.children[0],colsOf(box),PB_PAGE));
      if(box&&box.getBoundingClientRect().bottom<innerHeight+900){let g2=0;while(box.getBoundingClientRect().bottom<innerHeight+900&&g2++<20){const before=pbShown[pbOpenSlot];appendPicker(pbOpenSlot);if(pbShown[pbOpenSlot]===before)break}}
      return;
    }
    const grid=$('#grid'); if(!grid||!filtered.length)return;
    /* First rendered card, not the grid: padding-top for trimmed rows
       keeps the grid top far above the viewport, so the old grid-top
       test never fired and scrolling up hit blank padding. */
    const first=grid.children[0];
    if(gridStart>0&&first&&first.getBoundingClientRect().top>innerHeight+600){
      /* fast jump to top: one prepend per scroll event left blank padding */
      unwatchImgs(grid);grid.innerHTML='';gridStart=0;shown=0;grid.style.paddingTop='0px';renderMore();return;
    }
    if(gridStart>0&&grid.children[0]&&grid.children[0].getBoundingClientRect().top>-500)
      prependGrid(prependBatches(grid,grid.children[0],gridCols(),pageSize()));
    if(shown<filtered.length&&grid.getBoundingClientRect().bottom<innerHeight+900)renderMore();
  });
},{passive:true});

/* ---------- drawer ---------- */
const similarCache=new Map();
function similar(it){
  const hit=similarCache.get(it[0]);
  if(hit){similarCache.delete(it[0]);similarCache.set(it[0],hit);return hit}
  /* Tokenize only this item's category, transiently: the old code
     split all 12,320 names on first drawer and retained the token
     arrays for the session. Top-12 kept by insertion, no full sort
     of every scored candidate. Scoring identical to before. */
  const toks=new Set((NORM_NAME[it._i]||'').split(' ').filter(t=>t.length>2));
  const itNfs=isNotForSale(it), itLog=Math.log10(it[3]+1), top=[];
  const better=(s,x,o)=>s>o[0]||(s===o[0]&&nameCmp(x,o[1])<0);
  for(const x of BY_TYPE[it[2]]||[]){
    if(x[0]===it[0])continue;
    let s=3,nameHit=false; /* same type by construction (BY_TYPE) */
    for(const t of (NORM_NAME[x._i]||'').split(' ')) if(toks.has(t)){s+=4;nameHit=true}
    const hueHit=x[7]===it[7];
    if(hueHit)s+=2; if(x[4]===it[4])s+=1;
    if(x[8]&&it[8])s+=1;
    if(!itNfs&&!isNotForSale(x)&&Math.abs(Math.log10(x[3]+1)-itLog)<0.4)s+=1;
    if(!(nameHit||hueHit)||s<5)continue;
    if(top.length===12&&!better(s,x,top[11]))continue;
    let i=top.length; top.push([s,x]);
    while(i>0&&better(s,x,top[i-1])){top[i]=top[i-1];i--}
    top[i]=[s,x]; if(top.length>12)top.pop();
  }
  const out=top.map(x=>x[1]);
  similarCache.set(it[0],out);
  while(similarCache.size>24)similarCache.delete(similarCache.keys().next().value);
  return out;
}
function slotFor(it){return {Banner:'banner',Frame:'frame',Chat:'bubble',Badge:'badge','Star Skins':'starskin'}[typeName(it)]||null}
let lastFocus=null, drawerStack=[], drawerDeep=false, drawerImgGen=0, drawerFullImg=null; /* v460: stale full-image swap guard */
const closeTimers=new WeakMap();
function syncDialogInert(){const dc=$('#darkConfirm');const modal=!$('#drawer').hidden||!$('#cartDrawer').hidden||!$('#avatarEditor')?.hidden||!$('#reportCenter')?.hidden||!!(dc&&!dc.hidden); /* v433 report center modal; v537 G6 darkConfirm counts, so a resize/scroll sync cannot un-inert behind it */const sheet=!!document.querySelector('#sidebar.open')&&innerWidth<=860;const top=$('.topbar');if(top){if(modal||sheet||top.classList.contains('hide'))top.setAttribute('inert','');else top.removeAttribute('inert')}const layout=$('.layout');if(layout){if(modal)layout.setAttribute('inert','');else layout.removeAttribute('inert')}const main=$('#mainContent');if(main&&!modal){if(sheet)main.setAttribute('inert','');else main.removeAttribute('inert')}
  /* v537 audit G6: body-level controls outside .topbar/.layout were
     tabbable/SR-reachable behind every modal. Toast stays live: its
     Undo belongs to the open cart drawer. */
  for(const el of document.querySelectorAll('.skip-link,#backTop,#installPrompt,#langMenu')){
    if(modal||sheet)el.setAttribute('inert','');else el.removeAttribute('inert')}
  if(modal){const lm=$('#langMenu');if(lm&&!lm.hidden){lm.hidden=true;$('#langBtn')?.setAttribute('aria-expanded','false')}}}
function showDrawer(el){if(el.id==='cartDrawer')$('#cartBtn')?.setAttribute('aria-expanded','true');const tm=closeTimers.get(el);const wasClosing=el.classList.contains('closing');if(tm){clearTimeout(tm);closeTimers.delete(el)}closeCallbacks.delete(el);el.classList.remove('closing');el.hidden=false;
  syncDialogInert();
  if(wasClosing&&!reduceMotion.matches){/* reopened mid-close: restart the soft open instead of snapping */
    for(const n of el.querySelectorAll('.drawer-panel,.drawer-scrim')){n.style.animation='none';void n.offsetWidth;n.style.animation=''}
  }}
const closeCallbacks=new WeakMap();
/* Callbacks run only AFTER the drawer is hidden and syncDialogInert has
   removed inert from .topbar/.layout. Restoring focus before that (the old
   behaviour) targeted an inert element, silently failed, and left focus
   on BODY. A second close while already closing queues its callback
   instead of dropping it; reopening mid-close cancels queued callbacks. */
function hideDrawer(el,after){
  if(el.id==='cartDrawer')$('#cartBtn')?.setAttribute('aria-expanded','false');
  if(after){const list=closeCallbacks.get(el)||[];list.push(after);closeCallbacks.set(el,list)}
  const run=()=>{const list=closeCallbacks.get(el)||[];closeCallbacks.delete(el);for(const fn of list)fn()};
  if(el.hidden){closeCallbacks.delete(el);return} /* already closed: a redundant close must not steal focus */
  if(el.classList.contains('closing'))return; /* queued: the running timer fires run() */
  if(reduceMotion.matches){el.hidden=true;el.classList.remove('closing');syncDialogInert();run();return}
  el.classList.add('closing');
  const tm=setTimeout(()=>{closeTimers.delete(el);el.hidden=true;el.classList.remove('closing');syncDialogInert();run()},340); /* matches .34s closing animation */
  closeTimers.set(el,tm);
}
/* Focus back to the opener, once it is no longer inert. If another drawer
   is still open, focus stays inside it; if the opener was re-rendered
   away, fall back to a stable control instead of BODY. */
function restoreLastFocus(fallbackSel){
  if(!$('#cartDrawer').hidden&&!$('#cartDrawer').classList.contains('closing')){$('#cartDrawer .close')?.focus({preventScroll:true});return}
  if(!$('#drawer').hidden&&!$('#drawer').classList.contains('closing')){$('#dBack')?.focus({preventScroll:true});return}
  const el=lastFocus;
  const reveal=target=>{if(target?.closest?.('.topbar')){$('.topbar')?.classList.remove('hide');syncDialogInert()}};
  if(el&&el!==document.body&&document.contains(el)&&!el.disabled&&!el.closest('#drawer,#cartDrawer')){reveal(el);el.focus({preventScroll:true});if(document.activeElement===el)return}
  if(fallbackSel){const fb=$(fallbackSel);if(fb&&!(fb.closest('.topbar')&&$('.topbar')?.classList.contains('hide')))fb.focus({preventScroll:true})}
}
function stopDrawerAudio(){$$('#dAudio audio').forEach(a=>{try{a.pause();a.currentTime=0}catch{}})}
function renderDrawerAudio(it){
  try{localStorage.removeItem('plato-audio-exp')}catch(e){}
  const box=$('#dAudio'); if(!box)return;
  let list=(detailFor(it)||{}).audio||[];
  if(typeof list==='string')list=list?[[t('audioSample'),list]]:[];
  if(Array.isArray(list)&&list.length&&typeof list[0]==='string')list=[list];
  list=(Array.isArray(list)?list:[]).filter(x=>Array.isArray(x)&&x[1]);
  if(!list.length){box.classList.remove('audio-hybrid-mode');box.innerHTML='';return}
  const pickedIndex=0;
  /* v477: raw sample names like start1/shoot1 display as Start 1 /
     Shoot 1 (capitalized, space before trailing number). Display
     only; the underlying name/file is untouched. */
  const fmtAudioLabel=n=>String(n).replace(/([A-Za-z])(\d+)$/,'$1 $2').replace(/^([a-z])/,c=>c.toUpperCase());
  const AUDIO_STEMS={start:'audioStart',shoot:'audioShoot',background:'audioBackground',drop:'audioDrop',matchwin:'audioMatchWin',hit:'audioHit',pocket:'audioPocket',roll:'audioRoll',swing:'audioSwing'};
  const label=i=>{const raw=list[i][0];if(!raw)return t('audioSample')+' '+fmt(i+1);
    const m=String(raw).match(/^([A-Za-z]+)(\d+)?$/),key=m&&AUDIO_STEMS[m[1].toLowerCase()];
    return key?t(key)+(m[2]?' '+fmt(+m[2]):''):fmtAudioLabel(raw)};
  const opts=list.map((x,i)=>`<button type="button" role="option" class="audio-hybrid-option" data-index="${i}" aria-selected="${i===pickedIndex}"><span>${esc(label(i))}</span>${i===pickedIndex?'<span class="audio-hybrid-check" aria-hidden="true">✓</span>':''}</button>`).join('');
  const player=`<div class="audio-player audio-player-hybrid"><button type="button" class="audio-play" aria-label="${esc(t('play'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.5 19 12 7.5 19.5Z" fill="currentColor"/></svg></button><input type="range" class="audio-seek" min="0" max="100" value="0" aria-label="${esc(t('audioSample'))}"><span class="audio-time">0:00 / 0:00</span><audio preload="none" src="${esc(DATA.meta.audio_base)}${esc(list[pickedIndex][1])}"></audio></div>`;
  box.classList.add('audio-hybrid-mode');
  /* v398 custom in-site sound selector: no native Android picker */
  box.innerHTML=`<div class="audio-hybrid-head"><span class="audio-hybrid-title">${esc(t('soundPreview'))}</span>${list.length>1?`<button type="button" id="dAudioSelBtn" class="audio-hybrid-sel" aria-haspopup="listbox" aria-expanded="false" aria-controls="dAudioMenu" aria-label="${esc(label(0))} · ${esc(t('audioSample'))}"><span class="audio-hybrid-sel-label">${esc(label(0))}</span><span class="audio-hybrid-chev" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></button>`:`<span class="audio-hybrid-kind">${esc(label(0))}</span>`}</div>${list.length>1?`<div id="dAudioMenu" class="audio-hybrid-menu" role="listbox" aria-label="${esc(t('audioSample'))}" hidden>${opts}</div>`:''}`+player;
  const selBtn=box.querySelector('#dAudioSelBtn'),menu=box.querySelector('#dAudioMenu');
  guardMenuTap(menu); /* v520 drag scrolls, tap selects */
  const a=box.querySelector('audio'),play=box.querySelector('.audio-play'),seek=box.querySelector('.audio-seek'),time=box.querySelector('.audio-time');
  const closeMenu=()=>{if(menu){menu.hidden=true;selBtn.setAttribute('aria-expanded','false')}};
  const openMenu=()=>{if(!menu)return;menu.hidden=false;selBtn.setAttribute('aria-expanded','true');
    menu.querySelector('[aria-selected="true"]')?.focus({preventScroll:true})};
  if(selBtn&&menu){
    selBtn.onclick=()=>menu.hidden?openMenu():closeMenu();
    selBtn.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();openMenu()}};
    menu.onclick=e=>{const opt=e.target.closest('.audio-hybrid-option');if(!opt)return;
      const picked=list[Number(opt.dataset.index)];if(!picked)return;
      stopDrawerAudio();a.src=DATA.meta.audio_base+picked[1];seek.value='0';seek.style.setProperty('--p','0%');time.textContent='0:00 / 0:00';
      selBtn.querySelector('.audio-hybrid-sel-label').textContent=label(Number(opt.dataset.index));selBtn.setAttribute('aria-label',label(Number(opt.dataset.index))+' · '+t('audioSample')); /* v672 */
      menu.querySelectorAll('.audio-hybrid-option').forEach(o=>{const on=o===opt;o.setAttribute('aria-selected',String(on));
        o.querySelector('.audio-hybrid-check')?.remove();
        if(on)o.insertAdjacentHTML('beforeend','<span class="audio-hybrid-check" aria-hidden="true">✓</span>')});
      closeMenu();selBtn.focus({preventScroll:true})};
    menu.onkeydown=e=>{const opts2=[...menu.querySelectorAll('.audio-hybrid-option')];
      const i=opts2.indexOf(document.activeElement);
      if(e.key==='Escape'){e.preventDefault();closeMenu();selBtn.focus({preventScroll:true})}
      else if(e.key==='ArrowDown'){e.preventDefault();opts2[Math.min(opts2.length-1,i+1)]?.focus()}
      else if(e.key==='ArrowUp'){e.preventDefault();opts2[Math.max(0,i-1)]?.focus()}
      else if(e.key==='Home'){e.preventDefault();opts2[0]?.focus()}
      else if(e.key==='End'){e.preventDefault();opts2[opts2.length-1]?.focus()}};
    box.onfocusout=e=>{if(!box.contains(e.relatedTarget))closeMenu()};
  }
 const fmtT=v=>{v=Number.isFinite(v)?Math.max(0,Math.floor(v)):0;return Math.floor(v/60)+':'+String(v%60).padStart(2,'0')};
 /* v426: current / total is one label for the whole life of the player.
    timeupdate used to write only the current time, so the total flashed
    in on metadata and then vanished (the ghost the owner filmed). The
    placeholder reserves the full width from the first paint too. */
 const syncTime=()=>{time.textContent=fmtT(a.currentTime)+' / '+fmtT(a.duration);if(seek)seek.setAttribute('aria-valuetext',time.textContent)}; /* v537 G4: seek announces clock time, not bare percent */
 if(play)play.onclick=()=>{if(a.paused)a.play().catch(()=>{});else a.pause()};
 if(a){a.onplay=()=>{play.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5.5" width="3.5" height="13" rx="1" fill="currentColor"/><rect x="14" y="5.5" width="3.5" height="13" rx="1" fill="currentColor"/></svg>';play.setAttribute('aria-label',t('pause'))};a.onpause=()=>{play.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.5 19 12 7.5 19.5Z" fill="currentColor"/></svg>';play.setAttribute('aria-label',t('play'))};a.ontimeupdate=()=>{if(a.duration){seek.value=String(a.currentTime/a.duration*100);seek.style.setProperty('--p',seek.value+'%')}syncTime()};a.onloadedmetadata=syncTime;a.ondurationchange=syncTime;a.onended=syncTime}
 if(seek)seek.oninput=()=>{seek.style.setProperty('--p',seek.value+'%');if(a.duration){a.currentTime=seek.value/100*a.duration;syncTime()}};
}
/* Item info is untrusted text: escape everything, then re-allow only
   platoapp.com anchors (65 Monsterpedia links) as real links with
   rel=noopener. Other tags/URLs stay visible escaped text; a '<3'
   heart is just text and survives untouched. */
function renderInfoHtml(raw){
  const line=s=>esc(s)
    .replace(/&lt;a\s+href=(?:&quot;|&#39;)(https:\/\/(?:www\.)?platoapp\.com(?:\/[A-Za-z0-9\-._~!$&()+,;=:@%#?/]*)?)(?:&quot;|&#39;)(?:\s+target=(?:&quot;|&#39;)_blank(?:&quot;|&#39;))?\s*&gt;([\s\S]*?)&lt;\/a&gt;/g,
      (m,url,text)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+text+'</a>')
    .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
  return String(raw||'').split(/\s*\|\s*/).map(s=>'<span class="d-info-line" dir="auto">'+line(s)+'</span>').join('');
}
function renderDrawerSource(it){
  const box=$('#dSource'); if(!box)return;
  if(itemPrices(it).length){box.hidden=true;box.innerHTML='';return}
  const parentId=DATA&&DATA.meta&&DATA.meta.bundleParents?DATA.meta.bundleParents[it[0]]:null;
  const parent=parentId?byId.get(parentId):null;
  let h=`<p class="d-source-line"><span class="d-source-label">${esc(t('sourceListing'))}</span>${sourceLineHtml(it)}</p><p class="d-source-note">${esc(t('sourcePriceNote'))}</p>`;
  if(parent)h+=`<p class="d-bundle-line"><a href="#item=${esc(parent[0])}" data-bundle-parent="${esc(parent[0])}">${tHtml('bundlePartOf',{name:parent[1].replace(/\*$/,'')})}</a><span class="d-bundle-price">${priceLabel(parent,true)}</span></p><p class="d-source-note">${esc(t('bundleAvailability'))}</p>`;
  box.innerHTML=h; box.hidden=false;
  const link=box.querySelector('[data-bundle-parent]');
  if(link)link.addEventListener('click',e=>{e.preventDefault();const p=byId.get(link.dataset.bundleParent);if(p)openDrawer(p,false,false,link)});
}
function openDrawer(it,keepFocus,fromHistory,opener){
  hideToast(); /* v329: cart Undo toast never follows into the item drawer */
  const changed=!current||current[0]!==it[0];
  if(changed)stopDrawerAudio();
  current=it;
  ensureDetails(it); /* load only this item's detail shard */
  const dImg=$('#dImg'); delete dImg.dataset.frozen; dImg.onload=null;
  const saverStatic=it[8]&&animStill();
  dImg.dataset.orig=imgUrl(it);
  dImg.fetchPriority='high'; const dSrc=saverStatic?weservStatic(imgUrl(it)):imgUrl(it);
  const needFreeze=it[8]&&reduceMotion.matches&&!saveData()&&dSrc===imgUrl(it); /* static weserv frame needs no canvas freeze */
  if(needFreeze){dImg.crossOrigin='anonymous';const myId=it[0];dImg.onload=()=>{dImg.onload=null;if(current&&current[0]===myId)freezeAnim(dImg)}}else dImg.removeAttribute('crossorigin');
  const poster=opener?.querySelector?.('img')?.currentSrc||opener?.querySelector?.('img')?.src||'';
  delete dImg.dataset.poster;
  if(dSrc&&poster&&poster!==dSrc){
    dImg.dataset.poster='1';dImg.src=poster;dImg.classList.add('img-loaded');
    if(drawerFullImg){drawerFullImg.onload=drawerFullImg.onerror=null;drawerFullImg.removeAttribute('src')}
    const full=new Image();drawerFullImg=full;if(needFreeze)full.crossOrigin='anonymous';
    const gen=++drawerImgGen;
    full.onerror=()=>{if(drawerFullImg===full)drawerFullImg=null}; /* poster stays painted, no broken swap */
    full.onload=()=>{const swap=()=>{if(gen===drawerImgGen&&current&&current[0]===it[0]&&dImg.dataset.poster&&!$('#drawer').hidden){delete dImg.dataset.poster;dImg.src=dSrc;dImg.classList.add('img-loaded');if(needFreeze){if(dImg.decode)dImg.decode().then(()=>{if(gen===drawerImgGen)freezeAnim(dImg)}).catch(()=>{});else freezeAnim(dImg)}}};if(full.decode)full.decode().then(swap).catch(swap);else swap()};
    full.src=dSrc;
  }else{
    if(dSrc&&dImg.getAttribute('src')!==dSrc)dImg.classList.remove('img-loaded');
    if(dSrc)dImg.src=dSrc;else{dImg.removeAttribute('src');dImg.classList.remove('img-loaded')}
    if(dImg.complete&&dImg.naturalWidth&&dImg.getAttribute('src')===dSrc)dImg.classList.add('img-loaded');
  }
  dImg.alt=it[1];
  $('#dName').textContent=it[1];
  $('#dMeta').innerHTML=`<span class="dmeta-type">${esc(typeNameDisplay(it))}</span><span class="dmeta-sep" aria-hidden="true">·</span><span class="dmeta-price">${priceLabel(it,false,true,'drawer')}</span><span class="dmeta-sep" aria-hidden="true">·</span><bdi class="dmeta-id">#${esc(it[0])}</bdi>`;
  const dTry=$('#dTry'); if(dTry)dTry.hidden=!slotFor(it);
  renderDrawerSource(it);
  $('#dInfo').innerHTML=renderInfoHtml((detailFor(it)||{}).info);
  renderDrawerAudio(it);
  $('#dFlags').innerHTML=badges(it);
  $('#dPlatopedia').href=`https://platopedia.com/items?id=${encodeURIComponent(it[0])}`;
  syncCartBtn();
  const sim=$('#dSimilar'); unwatchImgs(sim); sim.innerHTML='';
  const simItems=similar(it);
  simItems.forEach(x=>sim.appendChild(card(x)));watchAnim(sim);scheduleAnim();
  const simHead=sim.previousElementSibling; if(simHead)simHead.hidden=!simItems.length;
  const wasHidden=$('#drawer').hidden||$('#drawer').classList.contains('closing');
  showDrawer($('#drawer')); document.body.style.overflow='hidden';
  if(changed&&!wasHidden){const panel=$('#drawer .drawer-panel');if(panel)panel.scrollTop=0;$('#dBack')?.focus({preventScroll:true})}
  if(wasHidden)window.__drawerOpenedAt=performance.now();
  /* item-switch slide only after the soft open settled, details repaint must not restart it */
  if(!wasHidden&&!reduceMotion.matches&&performance.now()-(window.__drawerOpenedAt||0)>500){const panel=$('#drawer .drawer-panel');panel.classList.remove('item-in');void panel.offsetWidth;panel.classList.add('item-in')}
  if(wasHidden&&!keepFocus){lastFocus=opener||(document.activeElement!==document.body?document.activeElement:null);$('#dBack')?.focus({preventScroll:true})}
  if(fromHistory==='deep'){drawerStack=[it[0]];drawerDeep=true;history.replaceState({drawer:it[0],deep:1},'','#item='+it[0])}
  else if(!fromHistory&&!keepFocus&&drawerStack[drawerStack.length-1]!==it[0]){
    drawerStack.push(it[0]);history.pushState({drawer:it[0]},'','#item='+it[0]);
  }
}
function closeDrawerUI(){drawerImgGen++;if(drawerFullImg){drawerFullImg.onload=drawerFullImg.onerror=null;drawerFullImg.removeAttribute('src');drawerFullImg=null}stopDrawerAudio();hideDrawer($('#drawer'),()=>{const di=$('#dImg');if(di){di.removeAttribute('src');delete di.dataset.poster}const sim=$('#dSimilar');if(sim){unwatchImgs(sim);sim.innerHTML=''}if($('#cartDrawer').hidden)document.body.style.overflow='';restoreLastFocus('#search')})}
function closeDrawer(){
  if($('#drawer').hidden||$('#drawer').classList.contains('closing'))return; /* v567 A-02: second close must not history.back() again */
  if(drawerStack.length>1||(drawerStack.length&&!drawerDeep)){history.back()} /* popstate closes or shows previous item */
  else{/* deep-link entry: no in-site history below, close in place
          instead of backing out of the site */
    drawerStack=[];drawerDeep=false;closeDrawerUI();
    history.replaceState(null,'',location.pathname+location.search)}
}

/* ---------- cart ---------- */
/* v536 G3: save is the canonical choke point too, so no caller
   (profile-set ids, undo merges) can persist an alias or a
   canonical+alias duplicate even if it built cart by hand. */
function saveCart(){cart=[...new Set(cart.map(canonicalId))].slice(0,CART_MAX);refreshCartSet();return store.set('plato-cart',cart)}
function syncCartBtn(){const b=$('#dCart');if(!b||!current)return;refreshCartSet();const inC=cartSet.has(current[0]);b.textContent=inC?t('inCart'):t('addCart');b.classList.toggle('in-cart',inC);b.setAttribute('aria-pressed',String(inC));b.setAttribute('aria-label',(inC?t('inCart')+' ('+t('removeCart')+')':t('addCart'))+': '+current[1]) /* v672 label-in-name */}
function cartItems(){return cart.map(id=>byId.get(id)).filter(Boolean)}
function syncCartCount(){
  const cb=$('#cartBtn');if(!cb)return;
  const n=cart.length,prev=cb.dataset.count;
  if(+prev===n&&cb.dataset.countLang===lang)return;
  cb.dataset.count=n;cb.dataset.countLang=lang;
  cb.classList.toggle('has-items',n>0);
  cb.setAttribute('aria-label',t('cart')+' ('+fmt(n)+')');
  const c=$('#cartCount');if(c){c.hidden=n===0;c.textContent=fmt(n)}
  if(prev!==undefined&&+prev!==n&&!reduceMotion.matches){
    cb.classList.remove('bump');
    requestAnimationFrame(()=>{if(+cb.dataset.count===n)cb.classList.add('bump')});
  }
}
let cartTotalsAnim=0;
function animateCartTotals(from,to,fromCount,toCount){const token=++cartTotalsAnim;if(reduceMotion.matches||!from)return;const els=[...document.querySelectorAll('#cartTotals [data-count-kind]')];if(!els.length)return;const start=performance.now(),dur=380;const step=now=>{if(token!==cartTotalsAnim)return;const k=Math.min(1,(now-start)/dur),e=1-Math.pow(1-k,3);for(const el of els){const kind=el.dataset.countKind;const a=kind==='n'?fromCount:from[kind],b=kind==='n'?toCount:to[kind];if(a==null||b==null||!el.isConnected)continue;el.textContent=fmt(Math.round(a+(b-a)*e))}if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
function renderCart(restore){
  refreshCartSet();
  if(byId.size){const pruned=cart.filter(id=>byId.has(id));if(pruned.length!==cart.length){cart=pruned;saveCart()}}
  const items=cartItems();
  syncCartCount();
  const list=$('#cartList'); if(!list)return;
  if($('#cartDrawer').hidden&&!pendingCartImport){if(list.childElementCount){unwatchImgs(list);list.innerHTML=''}const ttEl=$('#cartTotals');if(ttEl&&ttEl.innerHTML)ttEl.innerHTML='';return}
  $('#cartEmpty').hidden=items.length>0||!!pendingCartImport;$('#cartList').hidden=!!pendingCartImport;document.querySelector('.cart-actions').hidden=!!pendingCartImport||items.length===0;
  unwatchImgs(list); list.innerHTML='';
  if(pendingCartImport){ /* v430 audit: preview built both 200-row lists; only the preview renders now */
    const ttEl=$('#cartTotals');if(ttEl){ttEl.hidden=true;ttEl.innerHTML=''}
    renderCartImport();$('#cartShare').disabled=items.length===0;$('#cartClear').disabled=items.length===0;return;
  }
  const restoreIds=restore&&restore.ids?new Set(restore.ids):null;let restoreIndex=0;
  let cartRowIndex=0;
  for(const it of items){
    const rowLoading=cartRowIndex++<20?'eager':'lazy'; /* v425: a 200-item cart must not eager-load every thumb */
    const row=document.createElement('div');row.className='cart-row'+(restoreIds&&restoreIds.has(it[0])&&!reduceMotion.matches?' cart-row-restoring':'');if(row.classList.contains('cart-row-restoring')){row.style.animationDelay=Math.min(restoreIndex++*75,300)+'ms';row.addEventListener('animationend',e=>{if(e.animationName==='cartRowRestoreGlow'){row.classList.remove('cart-row-restoring');row.style.animationDelay=''}})} /* v629 will-change layers must not persist */
    row.dataset.id=it[0];
    row.innerHTML=`<button type="button" class="cart-open"><span class="cart-thumb type-${esc(TYPE_SLUG[it[2]]||'')}"><img crossorigin="anonymous" loading="${rowLoading}" decoding="async" alt="" ${it[8]?`class="anim anim-paused" data-anim-src="${esc(thumbUrl(it,180))}" data-orig="${esc(imgUrl(it))}"`:`src="${esc(thumbUrl(it,180))}" data-orig="${esc(imgUrl(it))}"`}></span><span class="cart-main"><strong dir="auto"><bdi>${esc(it[1])}</bdi></strong><small>${esc(typeNameDisplay(it))} · <bdi>#${esc(it[0])}</bdi></small><span class="price ${it[4]?'pips':''}">${priceLabel(it)}</span></span></button><button type="button" class="ghost small cart-remove" aria-label="${esc(t('remove'))}: ${esc(it[1])}">✕</button>`;
    list.appendChild(row); if(it[8])watchAnim(row);
  }
  /* v265 cart blank thumbs root: thumbs stay opacity 0 until the
     load event adds img-loaded, but a cache-served image can be
     complete before that listener sees it, and a failed proxy thumb
     whose fallback also failed stayed blank forever. Sweep once:
     complete+decoded shows, complete+broken retries the original. */
  list.querySelectorAll('.cart-thumb img').forEach(im=>{
    if(im.complete&&im.naturalWidth)im.classList.add('img-loaded');
    else if(im.complete&&im.getAttribute('src')&&im.dataset.orig&&im.src!==im.dataset.orig)im.src=im.dataset.orig;
  });
  const tt=totals(new Set(cart));
  $('#cartTotals').hidden=items.length===0||!!pendingCartImport;
  $('#cartTotals').innerHTML=items.length?`
    ${tt.c>0?`<div class="cart-total-row"><span><img class="curIcon" src="assets/coin.png" alt=""> ${t('total')} ${t('coins')}</span><strong data-count-kind="c">${fmt(tt.c)}</strong></div>`:''}
    ${tt.p>0?`<div class="cart-total-row"><span><img class="curIcon" src="assets/pip.png" alt=""> ${t('total')} ${t('pips')}</span><strong data-count-kind="p">${fmt(tt.p)}</strong></div>`:''}
    <p class="cart-note"><span data-count-kind="n">${fmt(items.length)}</span> ${itemWord(items.length)}</p>`:'';
  if(restore)animateCartTotals(restore.from,tt,restore.fromCount,items.length);
  renderCartImport();
  $('#cartShare').disabled=items.length===0;
  $('#cartClear').disabled=items.length===0;
}
function openCart(fromHistory){
  hideToast();const wasHidden=$('#cartDrawer').hidden||$('#cartDrawer').classList.contains('closing');showDrawer($('#cartDrawer'));renderCart();document.body.style.overflow='hidden'; /* render AFTER unhide: renderCart empties a hidden cart to save RAM */
  if(wasHidden&&!fromHistory)lastFocus=document.activeElement;
  if(wasHidden)$('#cartDrawer .close')?.focus();
  if(!fromHistory&&!(history.state&&history.state.cart))history.pushState({cart:1},'','#cart');
}
function closeCartUI(){hideToast();const top=$('.topbar');if(top){top.classList.add('topbar-moving');setTimeout(()=>top.classList.remove('topbar-moving'),380)}hideDrawer($('#cartDrawer') /* v329: leaving the cart clears the Undo toast and its timer */,()=>{const list=$('#cartList');if(list){unwatchImgs(list);list.innerHTML=''}const tt=$('#cartTotals');if(tt)tt.innerHTML='';const il=$('#cartImportList');if(il){unwatchImgs(il);il.innerHTML=''};if($('#drawer').hidden)document.body.style.overflow='';restoreLastFocus('#cartBtn')})} /* closed cart frees its DOM/bitmaps; reopen rebuilds via renderCart */
let cartDeep=false;
function closeCart(){
  hideToast();
  if($('#cartDrawer').hidden||$('#cartDrawer').classList.contains('closing'))return; /* v567 A-02 */
  if(history.state&&history.state.cart&&!cartDeep){history.back()} /* popstate closes cart */
  else{cartDeep=false;closeCartUI();history.replaceState({view:state.view},'',location.pathname+location.search)} /* deep #cart entry: close in place, no stale hash */
}
let pendingCartImport=null; /* preview only: recipient cart untouched until merge/replace */
function renderCartImport(){
  const box=$('#cartImport'); if(!box)return;
  if(!pendingCartImport){box.hidden=true;const il=$('#cartImportList');if(il&&il.childElementCount){unwatchImgs(il);il.innerHTML=''}const itot=$('#cartImportTotals');if(itot)itot.innerHTML='';return} /* v430: cancel/close frees preview DOM */
  const {ids,dup,invalid}=pendingCartImport;
  refreshCartSet();
  const already=ids.filter(id=>cartSet.has(id)).length;
  box.hidden=false;
  $('#cartImportTitle').textContent=t('cartImportTitle');
  $('#cartImportText').textContent=tp('cartImportText',ids.length,{n:fmt(ids.length),new:fmt(ids.length-already),already:fmt(already),
    dup:dup?t('cartImportDup',{n:fmt(dup)}):'',invalid:invalid?t('cartImportInvalid',{n:fmt(invalid)}):''});
  const importList=$('#cartImportList');
  unwatchImgs(importList);
  importList.innerHTML=ids.slice(0,200).map(id=>{const it=byId.get(id);return `<div class="cart-import-row"><span class="cart-thumb cart-import-thumb type-${esc(TYPE_SLUG[it[2]]||'')}"><img crossorigin="anonymous" loading="lazy" decoding="async" alt="" ${it[8]?`class="anim anim-paused" data-anim-src="${esc(thumbUrl(it,180))}" data-orig="${esc(imgUrl(it))}"`:`src="${esc(thumbUrl(it,180))}" data-orig="${esc(imgUrl(it))}"`}></span><span class="cart-import-main"><strong dir="auto"><bdi>${esc(it[1])}</bdi></strong>${cartSet.has(id)?`<span class="dup">${esc(t('alreadyInCart'))}</span>`:''}</span><span class="price ${it[4]?'pips':''}">${priceLabel(it)}</span></div>`}).join('')+(ids.length>200?`<div class="cart-import-row"><strong>${tHtml('cartImportMore',{n:fmt(ids.length-200)})}</strong></div>`:'');
  watchAnim(importList);sweepLoadedImgs(importList);
  let itot=$('#cartImportTotals');if(!itot){itot=document.createElement('div');itot.id='cartImportTotals';itot.className='cart-import-totals';importList.after(itot)}const st=totals(new Set(ids));itot.innerHTML=`<span><img class="curIcon" src="assets/coin.png" alt=""> ${fmt(st.c)} ${t('coins')}</span><span><img class="curIcon" src="assets/pip.png" alt=""> ${fmt(st.p)} ${t('pips')}</span>`;$('#cartImportMerge').textContent=t('cartImportMerge');
  $('#cartImportReplace').textContent=t('cartImportReplace');
  $('#cartImportCancel').textContent=t('cartImportCancel');
}
function finishCartImport(mode){
  if(!pendingCartImport)return;
  const pending=pendingCartImport, {ids}=pending;
  if(mode==='cancel'){pendingCartImport=null;renderCart();return}
  const before=latestCart(); let next,added=0,skipped=0;
  if(mode==='merge'){
    next=[...before]; const have=new Set(next);
    for(const id of ids){if(have.has(id))continue;if(next.length>=CART_MAX){skipped++;continue}next.push(id);have.add(id);added++}
  }else{ /* replace */
    added=Math.min(ids.length,CART_MAX); skipped=ids.length-added; next=ids.slice(0,CART_MAX);
  }
  cart=next;
  if(!saveCart()){ /* v430 audit: quota failure lost the merge and
      Share then read the stored empty cart over it. Roll back,
      keep the preview open for retry. */
    cart=before; pendingCartImport=pending; refreshCartSet();
    renderCart(); toast(t('saveFailed')); return;
  }
  pendingCartImport=null;
  toast(mode==='merge'?tp('cartMerged',added,{added:fmt(added),skipped:skipped?t('cartSkipped',{n:fmt(skipped)}):''})
    :tp('cartReplaced',added,{added:fmt(added),skipped:skipped?t('cartSkipped',{n:fmt(skipped)}):''}));
  syncCartBtn();syncQuickAdd();renderCart();
}
function loadCartFromHash(){
  if(!location.hash.startsWith('#cart='))return false;
  /* Length guard: a real cart link holds at most CART_MAX ids (under
     1.4k chars). Cap the work before decode/split so an absurd pasted
     hash cannot jank a phone; legit links are never touched. */
  let raw=''; try{raw=decodeURIComponent(location.hash.slice(6,6+16384))}catch{history.replaceState(null,'',location.pathname+location.search);toast(t('cartImportNone'));return false} /* v569 audit P3: malformed % escape is reported like an empty/invalid cart link, not a silent no-op */
  const parts=raw.split(',').map(x=>toLatinDigits(x.trim())).filter(Boolean);
  const valid=parts.map(canonicalId).filter(id=>byId.has(id));
  const ids=[...new Set(valid)];
  history.replaceState(null,'',location.pathname+location.search);
  if(!ids.length){toast(t('cartImportNone'));return false}
  pendingCartImport={ids,dup:valid.length-ids.length,invalid:parts.length-valid.length};
  openCart(); /* preview in the cart drawer; merge/replace/cancel decide */
  requestAnimationFrame(()=>$('#cartImportMerge')?.focus());
  return true;
}
function totals(set){let c=0,p=0;for(const id of set){const it=byId.get(id);if(!it)continue;const ps=itemPrices(it);if(!ps.length)continue;const primary=ps.find(x=>x.cur===it[4])||ps[0];primary.cur?p+=primary.price:c+=primary.price}return{c,p}}
function addItemToTotals(tt,it){if(!it)return;const ps=itemPrices(it);if(!ps.length)return;const primary=ps.find(x=>x.cur===it[4])||ps[0];primary.cur?tt.p+=primary.price:tt.c+=primary.price}

