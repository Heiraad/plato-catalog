'use strict';
window.__pbJsLoaded=true; /* v544: loadProfile must never execute this file twice */
/* v538 lazy split: Profile Builder code, loaded on first profile open
   (or idle prefetch, never on the catalog cold path). Shared state and
   stubs live in assets/app-views.js; function declarations here replace
   the stubs when this file executes. Order inside is the exact original
   app-views order. */
/* ---------- profile builder (rebuilt: real in-game assets) ----------
   Catalog previews are flat marketing images. The builder uses
   data/profile-assets.json (lazy-loaded only when the tab opens):
   transparent 350x350 frames with over/under layer, 150x105 9-slice
   chat bubbles with text colour, transparent badges, light banner
   previews. Joined to catalog ids, so prices stay attached. */
let PB_ASSETS=null, pbAssetsPromise=null;
function loadPbAssets(){
  if(PB_ASSETS)return Promise.resolve(PB_ASSETS);
  if(!pbAssetsPromise)pbAssetsPromise=fetchJsonTimeout('data/profile-assets.json',4000) /* v646 > SW 2.5s race */
    .then(d=>{const uriOk=u=>typeof u==='string'&&!!u&&u.length<=300&&!u.includes('..')&&SAFE_URI_RE.test(u);
      const entryOk=v=>uriOk(v)||(Array.isArray(v)&&v.length>=1&&v.length<=3&&uriOk(v[0])
        &&(v[1]===undefined||v[1]===''||v[1]==='u'||uriOk(v[1]))
        &&(v[2]===undefined||v[2]===''||v[2]==='under'||v[2]==='over'||/^#[0-9a-f]{6}$/i.test(v[2]||'')));
      PB_ASSETS=d&&typeof d==='object'&&!Array.isArray(d)
      &&['banner','frame','bubble','badge'].every(k=>d[k]&&typeof d[k]==='object'&&!Array.isArray(d[k])
        &&Object.entries(d[k]).every(([id,v])=>/^\d{1,12}$/.test(id)&&entryOk(v)))?d:null;if(!PB_ASSETS)pbAssetsPromise=null;return PB_ASSETS}) /* P2-05: mirror SW validator before first-visit SW control; invalid shape resets for Retry */
    .catch(e=>{pbAssetsPromise=null;dbg('profile assets fail '+(e&&e.message));return null});
  return pbAssetsPromise;
}
function skinItemId(){const skin=STAR_SKINS.find(([k])=>k===profile.starskin);return skin?skin[3]:''}
function starSkinItem(){
  const skin=STAR_SKINS.find(([k])=>k===profile.starskin); if(!skin||!skin[0])return null;
  return (skin[3]&&byId.get(skin[3]))||null;
}
let PB_COLORS=[['Default White',PB_DEFAULT_COLOR]]; let pbColorsLoaded=false;
/* v623 audit P2-01: selector name keeps the selected color's hue, but
   dark colors are mixed toward white until readable (>=4.5:1) on the
   #0a0a0c selector. Swatch, hex and the profile ID color stay exact. */
function pbLabelColor(hex){
  const m=/^#([0-9a-f]{6})$/i.exec(String(hex||'')); if(!m)return hex;
  let rgb=[0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16));
  const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
  const bg=lum([10,10,12]);
  for(let i=0;i<20&&(lum(rgb)+.05)/(bg+.05)<4.5;i++)rgb=rgb.map(v=>Math.round(v+(255-v)*.18));
  return '#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');
}
const idColorsShapeOk=c=>Array.isArray(c)&&c.length>0&&c.length<=1000&&c.every(x=>Array.isArray(x)&&x.length===2&&typeof x[0]==='string'&&!!x[0].trim()&&x[0].length<=120&&/^#[0-9a-f]{6}$/i.test(x[1]||'')); /* v614 P3 mirror SW + cap; bump both together */
function loadPbColors(){
  if(pbColorsLoaded)return; pbColorsLoaded=true;
  fetchJsonTimeout('data/id-colors.json')
    .then(c=>{if(!idColorsShapeOk(c)){pbColorsLoaded=false;return}
      const seen=new Set(['default white|'+PB_DEFAULT_COLOR]);
      PB_COLORS=[['Default White',PB_DEFAULT_COLOR],...c.filter(x=>Array.isArray(x)&&/^#[0-9a-f]{6}$/i.test(String(x[1]||''))).map(([n,col])=>[String(n).trim(),String(col).toLowerCase()]).filter(([n,col])=>{const k=n.toLowerCase()+'|'+col;if(seen.has(k))return false;seen.add(k);return true})];
      if(state.view==='profile')renderPbIdentity();
    }).catch(()=>{pbColorsLoaded=false});
}
const pbQuery={banner:'',frame:'',bubble:'',badge:''};
const pbSort={banner:'new',frame:'new',bubble:'new',badge:'new'}; /* owner 2026-12-19: picker default is New (this week first), not Recommended */
const PB_DOM_CAP=96;
const pbLists={};
const pbPools={};
function pbPool(slot){
  if(!pbPools[slot]){
    const typeIdx=DATA.types.indexOf(slotType[slot]);
    pbPools[slot]=ITEMS.filter(it=>it[2]===typeIdx)
      .sort((a,b)=>((b[5]&1)-(a[5]&1))||nameCmp(a,b));
  }
  return pbPools[slot];
}
function pbAsset(slot,id){
  /* Normalise data/profile-assets.json to [uri,preview,third] | null:
     banner: only special entries kept ([asset,preview]), missing ->
       null so callers fall back to the catalog image it[6];
     frame: string = over layer, [uri,'u'] = under (legacy
       [uri,preview,'under'|'over'] also accepted);
     badge: plain string; bubble: [uri,preview,color] unchanged. */
  const raw=PB_ASSETS&&PB_ASSETS[slot]&&PB_ASSETS[slot][id];
  if(!raw){
    if(slot==='badge'){const it=byId.get(id);if(it&&it[6]&&it[6].includes('_preview.'))return [it[6].replace('_preview.','.'),'','']}
    /* v477: a frame missing from a stale profile-assets copy (weekly
       refresh reached items.json first) must never fall back to the
       catalog _preview marketing image, which paints a sample photo
       and name plate over the user's avatar in picker, preview and
       PNG. Derive the transparent 350x350 asset name instead; the
       service worker also fetches profile-assets network-first. */
    if(slot==='frame'){const it=byId.get(id);if(it&&it[6]&&/_preview(_\d+)?\./.test(it[6]))return [it[6].replace(/_preview(_\d+)?\./,'_350x350$1.'),'','over']}
    return null;
  }
  if(typeof raw==='string')return [raw,'',slot==='frame'?'over':''];
  if(Array.isArray(raw)&&typeof raw[0]==='string'&&raw[0]){
    if(slot==='frame')return [raw[0],'',(raw[1]==='u'||raw[1]==='under'||raw[2]==='under')?'under':'over'];
    return [raw[0],typeof raw[1]==='string'?raw[1]:'',typeof raw[2]==='string'?raw[2]:''];
  }
  return null;
}
const cdn=uri=>DATA.meta.image_base+uri;
/* picker thumbnail: light preview when one exists, else the asset itself */
function pbThumb(slot,it){
  const a=pbAsset(slot,it[0]);
  if(!a)return imgUrl(it);
  /* bubble/badge: full asset, 54px preview is blurry on 3x phones;
     banner keeps light preview (animated ones gated by animIO) */
  if(slot==='bubble')return imgUrl(it); /* catalog art: real bubble shape, sharp */
  return cdn(a[0]); /* banner full asset: preview has baked VIDEO label; badge full asset */
}
/* --- undo history (shuffle/select/clear are never destructive) --- */
const pbAvatarRegistry=new Map(); let pbAvatarTokenSeq=0;
function pbAvatarToken(str){
  if(!str)return '';
  for(const [tok,val] of pbAvatarRegistry)if(val.url===str)return tok;
  const tok='av'+(++pbAvatarTokenSeq); pbAvatarRegistry.set(tok,{url:str,blob:pbAvatarBlob,source:pbAvatarSourceBlob}); return tok;
} /* snapshots hold a token, never another copy of a multi-MB GIF */
function pbPruneAvatarRegistry(){
  const keep=new Set([...pbHistory,...pbRedoStack].map(x=>x&&x.pbAvatarToken).filter(Boolean)); /* v410: redo avatar blobs must not be revoked */
  if(pbAvatar)keep.add(pbAvatarToken(pbAvatar));
  for(const tok of [...pbAvatarRegistry.keys()])if(!keep.has(tok)){const v=pbAvatarRegistry.get(tok);if(v&&v.blob&&v.url.startsWith('blob:'))URL.revokeObjectURL(v.url);pbAvatarRegistry.delete(tok)}
}
function pbSnapshot(){return{profile:JSON.parse(JSON.stringify(profile)),pbUser,pbAvatarToken:pbAvatarToken(pbAvatar)}}
function syncUndoBtn(){const u=$('#pbUndo');if(u)u.disabled=!pbHistory.length||pbSharedView;const r=$('#pbRedo');if(r)r.disabled=!pbRedoStack.length||pbSharedView} /* v327: Undo/Redo live only in Your set */
const pbEffectiveAvatar=()=>pbSharedView?'':pbAvatar; /* shared link: default avatar, never the visitor's photo */
function pbGuardShared(){if(!pbSharedView)return false;toast(t('sharedCopyFirst'));return true}
function renderSharedBar(){
  const bar=$('#pbSharedBar'); if(!bar)return;
  bar.hidden=!pbSharedView;
  if(pbSharedView){$('#pbSharedText').textContent=t('sharedView');$('#pbCopyEdit').textContent=t('copyEdit')}
  syncSharedReadonly();
}
/* Shared view is read-only in the UI itself, not just guarded on edit:
   username/bio are readonly (still selectable), every identity control is
   disabled, and the copy-edit hint is the title/describedby. Copying the
   profile (pbCopyAndEdit -> renderProfile -> renderSharedBar) re-enables
   everything. Called from renderPbIdentity too, since it rebuilds the
   star/skin/color buttons. */
function syncSharedReadonly(){
  const shared=pbSharedView, hint=shared?t('sharedCopyFirst'):'';
  for(const id of ['#pbUsername','#pbBio']){const el=$(id);if(!el)continue;
    el.readOnly=shared; el.setAttribute('aria-readonly',String(shared));
    const errId=el.id==='pbUsername'?'pbUsernameError':'pbBioError';
    const ids=[shared?'pbSharedText':'',el.getAttribute('aria-invalid')==='true'?errId:''].filter(Boolean).join(' ');
    if(shared)el.title=hint;else el.removeAttribute('title');
    if(ids)el.setAttribute('aria-describedby',ids);else el.removeAttribute('aria-describedby')}
  for(const sel of ['#pbAvatar','#pbAvatarEdit','#pbAvatarClear','#pbStarSkinToggle','#pbColorToggle','#pbColorSearch',
      '#pbStarPicker button','#pbStarSkinPicker button','#pbColors button'])
    $$(sel).forEach(el=>{el.disabled=shared;if(shared)el.title=hint;else el.removeAttribute('title')});
  const label=document.querySelector('.filelabel');
  if(label){label.disabled=shared;label.setAttribute('aria-disabled',String(shared));
    if(shared)label.title=hint;else label.removeAttribute('title')}
  if(shared)for(const [popId,toggleId] of [['pbColorPop','pbColorToggle'],['pbStarSkinPop','pbStarSkinToggle']]){
    const pop=document.getElementById(popId); if(pop)pop.hidden=true;
    document.getElementById(toggleId)?.setAttribute('aria-expanded','false')}
}
function pbCopyAndEdit(){
  if(!pbSharedView)return;
  pbSharedView=false; pbSharedLeft=false;
  pbHistory.length=0; pbRedoStack.length=0; /* v425: redo from before the shared copy must not resurrect the old set */
  if(pbOwnBackup)pbHistory.push(pbOwnBackup); /* previous own set recoverable via Undo */
  pbOwnBackup=null; syncUndoBtn();
  const ok=store.set('plato-profile',profile)&&store.set('plato-pb-user',pbUser);
  renderProfile(); toast(ok?t('sharedReplace'):t('saveFailed'));
}
function pbTrimHistory(){
  if(pbHistory.length>40)pbHistory.splice(0,pbHistory.length-40);
  /* RAM cap: testing several 5-10MB GIF avatars must not pin them all in
     the undo registry; oldest steps drop until under ~8M chars. Current
     avatar is always kept (prune keeps it), so one big GIF still works. */
  pbPruneAvatarRegistry();
  let bytes=0; for(const v of pbAvatarRegistry.values())bytes+=(v.blob?v.blob.size:v.url.length)+(v.source&&v.source!==v.blob?v.source.size:0);
  while(bytes>8000000&&pbHistory.length>1){pbHistory.shift();pbPruneAvatarRegistry();
    bytes=0; for(const v of pbAvatarRegistry.values())bytes+=(v.blob?v.blob.size:v.url.length)+(v.source&&v.source!==v.blob?v.source.size:0)}
  pbPruneAvatarRegistry(); syncUndoBtn();
}
function pbPushHistory(snap){pbHistory.push(snap||pbSnapshot());pbRedoStack.length=0;pbTrimHistory()}
function pbApplySnapshot(prev){pbAvatarReq++;try{const s=typeof prev==='string'?JSON.parse(prev):prev;profile=sanitizeProfile(s.profile);pbUser=('pbUser' in s&&typeof s.pbUser==='string'?(s.pbUser===PB_DEFAULT_USER?'':pbCleanUsername(s.pbUser)):pbUser);pbSharedView=false;pbSharedLeft=false;if('pbAvatarToken' in s){const e=s.pbAvatarToken?pbAvatarRegistry.get(s.pbAvatarToken):null;if(e)setPbAvatar(e.url,e.blob,e.source||e.blob||null);else if(!s.pbAvatarToken)setPbAvatar('')}else if(typeof s.pbAvatar==='string')setPbAvatar(s.pbAvatar)}catch{return false}pbPruneAvatarRegistry();if(!store.set('plato-pb-user',pbUser))toast(t('saveFailed'));saveAvatar();syncUndoBtn();renderProfile();const un=$('#pbUsername');if(un)un.value=pbUser||'';const bi=$('#pbBio');if(bi)bi.value=profile.bio||'';return true}
function pbRedo(){const next=pbRedoStack.pop();if(!next)return;pbHistory.push(pbSnapshot());pbApplySnapshot(next)}
function pbUndo(){pbAvatarReq++;
  const prev=pbHistory.pop(); if(!prev)return; pbRedoStack.push(pbSnapshot());
  try{const s=typeof prev==='string'?JSON.parse(prev):prev;profile=sanitizeProfile(s.profile);pbUser=('pbUser' in s&&typeof s.pbUser==='string'?(s.pbUser===PB_DEFAULT_USER?'':pbCleanUsername(s.pbUser)):pbUser);pbSharedView=false;pbSharedLeft=false;
    if('pbAvatarToken' in s){const e=s.pbAvatarToken?pbAvatarRegistry.get(s.pbAvatarToken):null;if(e)setPbAvatar(e.url,e.blob,e.source||e.blob||null);else if(!s.pbAvatarToken)setPbAvatar('')}
    else if(typeof s.pbAvatar==='string')setPbAvatar(s.pbAvatar)}catch{return}
  pbPruneAvatarRegistry();
  if(!store.set('plato-pb-user',pbUser))toast(t('saveFailed'));saveAvatar();
  syncUndoBtn();
  renderProfile();
  const un=$('#pbUsername'); if(un)un.value=pbUser||''; const bi=$('#pbBio'); if(bi)bi.value=profile.bio||'';
}
function pbRestoreOwnProfile(){pbAvatarReq++;
  const saved=store.get('plato-profile',{});
  profile=sanitizeProfile(saved);
  pbUser=pbStoredUser();
  pbSharedView=false; pbSharedLeft=false; pbHistory.length=0; pbRedoStack.length=0; pbPruneAvatarRegistry(); /* v425: cross-tab/shared restore clears redo too */
  syncUndoBtn();
}
function pbSetSlot(slot,id,announce=true){
  if(pbGuardShared())return;
  if(typeof cancelPickerPreload==='function')cancelPickerPreload(); /* v446: preview apply wins, preload never blocks selection */
  if(!reduceMotion.matches){const c=$('#pbCard');if(c){c.classList.remove('pop');void c.offsetWidth;c.classList.add('pop')}}
  if(profile[slot]===id)return;
  pbPushHistory();
  profile[slot]=id;
  renderProfile();
}
function pbParams(shared){
  const o=shared?{share:1}:{}; for(const [k] of PB_SLOTS) if(profile[k]&&!(k==='badge'&&profile[k]===PB_DEFAULT_BADGE))o[k]=profile[k];
  if(pbUser&&pbUser!==PB_DEFAULT_USER)o.user=pbCleanUsername(pbUser);
  if(profile.stars!==0)o.stars=profile.stars; /* v534: 0 is the share-link default */
  if(profile.starskin)o.starskin=profile.starskin;
  if(profile.bio)o.bio=pbClip(profile.bio,PB_BIO_MAX);
  if(profile.color&&String(profile.color).toLowerCase()!==PB_DEFAULT_COLOR)o.color=profile.color;
  if(profile.colorName&&profile.colorName!=='Default White')o.cname=profile.colorName;

  return new URLSearchParams(o).toString();
}
/* v425: profile save/render may only rewrite its OWN history entry.
   With the cart/item drawer open the current entry is #cart/#item;
   replacing it with #profile broke Back and lost the overlay entry. */
function pbSyncHash(){
  if(state.view!=='profile')return;
  if(location.hash!=='#profile'&&!location.hash.startsWith('#profile?'))return;
  if(!$('#drawer')?.hidden||!$('#cartDrawer')?.hidden||pendingCartImport)return;
  const q=pbParams(pbSharedView); /* keep share=1 so refresh stays a shared view, even for an empty set */
  history.replaceState(pbSharedView?{view:'profile',sharedProfile:1}:{view:'profile',localProfile:1},'',q?'#profile?'+q:'#profile');
}
/* --- Platopedia exact bubble algorithm (tool-profilebuilder.js
   Tool_Profilebuilder_canvaschat, repeat_x 900, repeat_y 100):
   trim 1px border, stretch centre column by 900 then centre row by 100
   on a natural-size canvas (width+900 x height+100), smoothing off.
   CSS then scales it down to height 60 on their 390 card. Their
   right/bottom source offsets are asymmetric; kept exactly. --- */
function makeBubbleCanvas(img){
  const width=(img.naturalWidth||img.width)-2, height=(img.naturalHeight||img.height)-2;
  if(width<2||height<2)return null;
  const repeat_x=900, repeat_y=100;
  const left=Math.floor(width/2), right=width-left+1;
  const top=Math.floor(height/2), bottom=height-top;
  const horizontal=document.createElement('canvas');
  horizontal.width=width+repeat_x; horizontal.height=height;
  let context=horizontal.getContext('2d');
  context.imageSmoothingEnabled=false;
  context.drawImage(img,1,1,left,height,0,0,left,height);
  context.drawImage(img,right,1,1,height,left,0,repeat_x,height);
  context.drawImage(img,right,1,left,height,left+repeat_x,0,left,height);
  const canvas=document.createElement('canvas');
  canvas.width=horizontal.width; canvas.height=height+repeat_y;
  context=canvas.getContext('2d');
  context.imageSmoothingEnabled=false;
  context.drawImage(horizontal,0,0,canvas.width,top,0,0,canvas.width,top);
  context.drawImage(horizontal,0,bottom,canvas.width,1,0,top,canvas.width,repeat_y);
  context.drawImage(horizontal,0,bottom,canvas.width,top,0,top+repeat_y,canvas.width,top);
  horizontal.width=0;horizontal.height=0; /* free intermediate bitmap; geometry unchanged */
  return canvas;
}
function drawNineSlice(x,img,dx,dy,dw,dh){
  const c=makeBubbleCanvas(img); if(!c)return;
  x.drawImage(c,dx,dy,dw,dh); c.width=0;c.height=0;
}
let pbBubbleImg=null, pbBubbleSrc='';

/* v370 fixed Plato bubble: 78.53% x 18.52cqw always, no adaptive sizing. */
function renderPbBubble(){
  const bubble=byId.get(profile.bubble);
  const box=$('#pbBubble'), cv=$('#pbBubbleCanvas'), txt=$('#pbBioText');
  if(!box||!cv||!txt)return;
  txt.textContent=profile.bio||sampleBio();
  const a=bubble?pbAsset('bubble',bubble[0]):null;
  const mini=$('#pbMiniBubble'), miniSrc=a?cdn(a[1]||a[0]):'';
  if(mini&&mini.dataset.src!==miniSrc){mini.classList.remove('pb-reserve');mini.dataset.src=miniSrc;mini.innerHTML=a?`<img class="pb2-mini-bubble" decoding="async" fetchpriority="high" src="${esc(miniSrc)}" alt="" title="${esc(bubble[1])}">`:''}
  box.classList.toggle('has-art',!!a);
  txt.style.color=a?(a[2]||'#ffffff'):'';
  if(!a){cv.width=0;cv.height=0;pbBubbleSrc='';pbBubbleImg=null;pbBubbleCanvas=null;pbBubbleCanvasSrc='';pbBubblePaintedSrc='';return}
  const src=cdn(a[0]);
  const paint=()=>{
    if(!pbBubbleImg||pbBubbleSrc!==src)return;
    if(pbBubblePaintedSrc===src&&cv.width>0)return; /* already painted: no 9-slice rebuild per render */
    if(!pbBubbleCanvas||pbBubbleCanvasSrc!==src){pbBubbleCanvas=makeBubbleCanvas(pbBubbleImg);pbBubbleCanvasSrc=src}
    const c=pbBubbleCanvas; if(!c)return;
    cv.width=c.width; cv.height=c.height;
    const x=cv.getContext('2d'); x.imageSmoothingEnabled=false;
    x.clearRect(0,0,cv.width,cv.height);
    x.drawImage(c,0,0);
    c.width=0;c.height=0;pbBubbleCanvas=null;pbBubbleCanvasSrc=''; /* painted copy is the only bitmap kept */
    pbBubblePaintedSrc=src;
  };
  if(pbBubbleSrc===src&&pbBubbleImg){paint();return}
  pbBubbleSrc=src; pbBubbleImg=null; pbBubblePaintedSrc='';
  const im=new Image(); im.fetchPriority='high'; im.crossOrigin='anonymous';
  im.onload=()=>{if(pbBubbleSrc===src){pbBubbleImg=im;(im.decode?im.decode().catch(()=>{}):Promise.resolve()).then(()=>requestAnimationFrame(paint))}};
  im.onerror=()=>{if(pbBubbleSrc===src){box.classList.remove('has-art');txt.style.color=''}};
  im.src=src;
}
/* No ResizeObserver: the 9-slice canvas size comes from the source
   image alone (natural + 900x100) and CSS scales it, so box resizes
   never needed a rebuild. */
/* --- slot tabs: one panel at a time, preview stays in view --- */
let pbTabJustChanged=false,pbTabSwitchAt=0,pbTabSyncGen=0,pbTabRapid=false,pbTabDir=1;
function cancelPbGhostAnimations(){
  /* v325: one bar, one panel, no stale compositor layer. Rapid tab
     taps and compact toggles cancel every bar/panel animation before
     the new state paints, so an old label can never ride over the new
     Identity/Undo/Search/New controls or the Your set rows. */
  clearTimeout(pbAnimTimer);document.body.classList.remove('pb-animating','pb-morphing');
  document.querySelectorAll('.pb-bar,.pb-bar *,.pb2-panel,#pbSummary,#pbSummary *').forEach(el=>{
    if(el.classList&&el.classList.contains('pb-pill'))return; /* v330: pill slide survives, retargeted below */
    if(el.getAnimations)el.getAnimations().forEach(a=>a.cancel());
  });
  const pill=document.querySelector('.pb-pill');
  if(pill)pill.style.opacity='1'
}
/* v397 ghost root fix: revealing the compact bar must never run
   its hide/show transform transition at the same time as a layout
   change (tab switch to Identity, compact morph, search open/close,
   keyboard open). Two moving copies of the same bar/search/cards
   painted on Android. Reveal in one opaque frame instead; the
   scroll-direction hide/show transition itself is unchanged. */
function revealPbBarInstant(){
  if(!document.body.classList.contains('pb-bar-hide'))return;
  document.body.classList.add('pb-bar-instant');
  document.body.classList.remove('pb-bar-hide');
  requestAnimationFrame(()=>requestAnimationFrame(()=>document.body.classList.remove('pb-bar-instant')));
}
/* v399 search tap ghost/jump: opening or closing compact search is
   a layout change (tab strip hides, field expands, keyboard rises).
   Paint that change in one opaque, transition-free frame even when
   the bar was not hidden, so Android cannot composite the old
   Identity/Banner/Search/New layer over the expanded field. */
function pbSearchInstant(){
  document.body.classList.add('pb-bar-instant');
  document.body.classList.remove('pb-bar-hide');
  requestAnimationFrame(()=>requestAnimationFrame(()=>document.body.classList.remove('pb-bar-instant')));
}
/* v346 identity pop animation: grid-template-rows 0fr to 1fr
   with an inner min-height:0 clip. No guessed max-height, no
   padding transition, no opacity or transform, so closing stays
   fully opaque and content below cannot ghost through. Static
   padding lives inside the clipped child. 250ms both ways. */
function pbAnimatePop(pop,opening){
  if(!pop)return null;
  pop.classList.add('pb-pop-grid');
  pop.dataset.pbPopAnimating=opening?'opening':'closing';
  pop.style.pointerEvents=opening?'':'none';
  pop.getAnimations().forEach(a=>a.cancel());
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
    pop.classList.toggle('is-open',opening);
    delete pop.dataset.pbPopAnimating;
    pop.style.removeProperty('pointer-events');
    return null;
  }
  /* Grid 0fr/1fr is the layout/clip model; Chrome will not
     interpolate fr tracks in an auto-height pop, so WAAPI drives
     the measured pixel height of that same grid. Opaque surface,
     inner clip, static padding: no ghost, no guessed max-height. */
  const inner=pop.querySelector('.pb-pop-inner');
  let from,to;
  if(opening){
    pop.classList.add('is-open');
    to=Math.ceil(inner?inner.getBoundingClientRect().height:pop.scrollHeight);
    from=0;
  }else{
    from=Math.ceil(pop.getBoundingClientRect().height);
    to=0;
    pop.classList.remove('is-open');
  }
  const anim=pop.animate([
    {height:from+'px',marginTop:opening?'0px':'10px'},
    {height:to+'px',marginTop:opening?'10px':'0px'}
  ],{duration:250,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'});
  const finished=anim.finished.catch(()=>{}).then(()=>{
    if(pop.dataset.pbPopAnimating===(opening?'opening':'closing')){
      delete pop.dataset.pbPopAnimating;
      pop.style.removeProperty('pointer-events');
      anim.cancel();
    }
  });
  return {finished};
}
/* v348 Platopedia-style local avatar editor. The file never
   leaves the device: crop circle, drag/pinch/wheel zoom, rotate,
   flip, reset. Animated files can keep the original animation;
   otherwise Apply stores a cropped still frame. */
let avatarEditorState=null;
function avatarEditorCrop(){const st=$('#avatarStage');return st?st.clientWidth*0.78:0}
function avatarEditorClamp(){
  const e=avatarEditorState;if(!e||!e.img)return;
  const crop=avatarEditorCrop(),dw=e.img.naturalWidth*e.scale,dh=e.img.naturalHeight*e.scale;
  const c=Math.abs(Math.cos(e.rot*Math.PI/180)),sn=Math.abs(Math.sin(e.rot*Math.PI/180));
  const ew=dw*c+dh*sn,eh=dw*sn+dh*c;
  const mx=Math.max(0,ew/2-crop/2),my=Math.max(0,eh/2-crop/2);
  e.x=Math.max(-mx,Math.min(mx,e.x));e.y=Math.max(-my,Math.min(my,e.y));
}
function avatarEditorPaint(){
  const e=avatarEditorState,img=$('#avatarEditorImg');if(!e||!img||!e.img)return;
  avatarEditorClamp();
  img.style.width=(e.img.naturalWidth*e.scale)+'px';img.style.height=(e.img.naturalHeight*e.scale)+'px';
  img.style.transform=`translate(-50%,-50%) translate(${e.x}px,${e.y}px) rotate(${e.rot}deg) scale(${e.flipX},${e.flipY})`;
  const z=$('#avatarZoom');if(z)z.value=String(e.zoom);const zv=$('#avatarZoomValue');if(zv)zv.textContent=fmt(Math.round(e.zoom*100))+'%';
}
function avatarEditorReset(){
  const e=avatarEditorState;if(!e||!e.img)return;
  const crop=avatarEditorCrop();
  e.baseScale=Math.max(crop/e.img.naturalWidth,crop/e.img.naturalHeight);
  e.zoom=1;e.scale=e.baseScale;e.x=0;e.y=0;e.rot=0;e.flipX=1;e.flipY=1;
  avatarEditorPaint();
}
function closeAvatarEditor(){if(avatarEditorState&&avatarEditorState.applying)return;pbAvatarReq++;
  const box=$('#avatarEditor');if(box)box.hidden=true;
  const edImg=$('#avatarEditorImg');if(edImg)edImg.removeAttribute('src'); /* v410: release decoded bitmap retained in hidden DOM */
  syncDialogInert();
  if(avatarEditorState&&avatarEditorState.url)URL.revokeObjectURL(avatarEditorState.url);
  const back=avatarEditorState&&avatarEditorState.returnFocus;
  avatarEditorState=null;
  if(back&&document.contains(back))back.focus({preventScroll:true});
}
/* v425: animated is a property of the bytes, not the extension.
   A static WebP/GIF must crop/rotate/flip like any still, and an
   APNG must keep its motion. GIF: count image descriptors while
   skipping sub-blocks. WebP: ANIM chunk / VP8X animation flag.
   PNG: acTL chunk with more than one frame. */
async function avatarFileAnimated(file,_full){
  try{
    /* v462: header chunks decide animation; read a 256KB slice first.
       Inconclusive (chunk/frame beyond slice) falls back to full read. */
    const SLICE=262144, sliced=!_full&&file.size>SLICE;
    const b=new Uint8Array(await (sliced?file.slice(0,SLICE):file).arrayBuffer());
    const inconclusive=()=>sliced?avatarFileAnimated(file,true):false;
    const tag=(i,n)=>String.fromCharCode(...b.subarray(i,i+n));
    if(b.length>13&&tag(0,3)==='GIF'){
      let i=13; const packed=b[10];
      if(packed&0x80)i+=3*(1<<((packed&0x07)+1)); /* v430 audit: table is 3*2^(N+1), old shift skipped double */
      const skipSub=()=>{while(i<b.length){const n=b[i++];if(!n)break;i+=n}};
      let frames=0;
      while(i<b.length){
        const marker=b[i++];
        if(marker===0x3B)break;
        if(marker===0x21){i++;skipSub()}
        else if(marker===0x2C){
          frames++; if(frames>1)return true;
          const ip=b[i+8]; i+=9;
          if(ip&0x80)i+=3*(1<<((ip&0x07)+1));
          i++; skipSub(); /* LZW minimum code size, then data sub-blocks */
        }else break;
      }
      return inconclusive();
    }
    if(b.length>20&&tag(0,4)==='RIFF'&&tag(8,4)==='WEBP'){
      let i=12;
      while(i+8<=b.length){
        const type=tag(i,4), size=(b[i+4]|(b[i+5]<<8)|(b[i+6]<<16)|(b[i+7]<<24))>>>0;
        if(size+(size%2)>b.length-i-8)return sliced&&i+8+size+(size%2)<=file.size?inconclusive():false;
        if(type==='ANIM')return true;
        if(type==='VP8X'&&size>=1&&(b[i+8]&0x02))return true;
        i+=8+size+(size%2);
      }
      return inconclusive();
    }
    if(b.length>8&&b[0]===0x89&&tag(1,3)==='PNG'){
      let i=8;
      while(i+8<=b.length){
        const size=((b[i]<<24)|(b[i+1]<<16)|(b[i+2]<<8)|b[i+3])>>>0, type=tag(i+4,4);
        if(size>b.length-i-12)return sliced&&i+12+size<=file.size?inconclusive():false;
        if(type==='acTL'&&size>=4){
          const frames=(b[i+8]<<24)|(b[i+9]<<16)|(b[i+10]<<8)|b[i+11];
          return frames>1;
        }
        if(type==='IDAT')return false; /* acTL must precede IDAT: conclusive */
        i+=12+size;
      }
      return inconclusive();
    }
  }catch(e){}
  return false;
}
async function avatarFileKind(file){try{const b=new Uint8Array(await file.slice(0,12).arrayBuffer());const tag=(i,n)=>String.fromCharCode(...b.subarray(i,i+n));
 if(b.length>=8&&b[0]===0x89&&tag(1,3)==='PNG')return'image/png';
 if(b.length>=3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return'image/jpeg';
 if(tag(0,4)==='GIF8')return'image/gif';
 if(tag(0,4)==='RIFF'&&tag(8,4)==='WEBP')return'image/webp';}catch{}return''} /* v616 P3 magic bytes, not claimed MIME */
async function openAvatarEditor(file,returnFocus){
  if(!file||pbGuardShared())return;
  if(file.size>15*1024*1024){toast(t('avatarTooBig'));return}
  const req=++pbAvatarReq;
  const kind=await avatarFileKind(file);
  if(req!==pbAvatarReq)return;
  if(!kind){toast(t('avatarInvalid'));return}
  const animated=await avatarFileAnimated(file);
  if(req!==pbAvatarReq)return;
  if(animated&&file.size>10*1024*1024){toast(t('avatarTooBig'));return}
  const url=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{
    if(req!==pbAvatarReq){URL.revokeObjectURL(url);return}
    const maxSide=animated?4096:8192,maxPx=animated?16000000:40000000;
    if(im.naturalWidth>maxSide||im.naturalHeight>maxSide||im.naturalWidth*im.naturalHeight>maxPx){URL.revokeObjectURL(url);toast(t('avatarTooBig'));return}
    avatarEditorState={file,kind,url,img:im,animated,returnFocus,pointers:new Map(),pinchDist:0,zoom:1,scale:1,baseScale:1,x:0,y:0,rot:0,flipX:1,flipY:1};
    const box=$('#avatarEditor'),img=$('#avatarEditorImg');
    if(animated&&animStill()){try{const pc=document.createElement('canvas');pc.width=im.naturalWidth;pc.height=im.naturalHeight;pc.getContext('2d').drawImage(im,0,0);img.src=pc.toDataURL('image/png');pc.width=0}catch{img.src=url}}else img.src=url; /* v663 editor stage respects reduced motion; original bytes kept for apply */
    $('#avatarKeepGifRow').hidden=!animated;
    $('#avatarKeepGif').checked=animated; /* keep-motion defaults on only for a truly animated file */
    box.hidden=false;syncDialogInert();
    requestAnimationFrame(()=>{avatarEditorReset();$('#avatarStage')?.focus({preventScroll:true})});
  };
  im.onerror=()=>{URL.revokeObjectURL(url);if(req===pbAvatarReq)toast(t('avatarInvalid'))};
  im.src=url;
}
function avatarEditorCanvas(size){
  const e=avatarEditorState,cv=document.createElement('canvas');cv.width=size;cv.height=size;
  const x=cv.getContext('2d'),k=size/avatarEditorCrop();
  x.translate(size/2+e.x*k,size/2+e.y*k);
  x.rotate(e.rot*Math.PI/180);x.scale(e.flipX,e.flipY);
  const dw=e.img.naturalWidth*e.scale*k,dh=e.img.naturalHeight*e.scale*k;
  x.drawImage(e.img,-dw/2,-dh/2,dw,dh);
  return cv;
}
async function downloadAvatarEditor(){
  const e=avatarEditorState;if(!e)return;
  try{
    if(e.animated&&$('#avatarKeepGif').checked){ /* v685: the animated file itself, original bytes/format */
      const ext=e.kind.split('/')[1].replace('jpeg','jpg');
      const a=document.createElement('a');a.download='plato-avatar.'+ext;a.href=URL.createObjectURL(e.file);a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),4000);
      toast(t('avatarAnimatedDownloaded'));return;
    }
    const cv=avatarEditorCanvas(1024);pbWmEmbedCanvas(cv); /* v653 avatar download watermarked too */
    let blob=await Promise.race([new Promise(r=>cv.toBlob(r,'image/png')),new Promise(r=>setTimeout(()=>r(null),10000))]);if(blob)blob=await pbPngMeta(blob); /* v663 */cv.width=0;cv.height=0;
    if(!blob)throw new Error('no blob');
    const a=document.createElement('a');a.download='plato-avatar.png';a.href=URL.createObjectURL(blob);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    toast(t(e.animated?'avatarStillDownloaded':'avatarDownloaded')); /* v670: download is a still, say so */
  }catch(err){toast(t('downloadFailed'))}
}
async function applyAvatarEditor(){
  const e=avatarEditorState;if(!e||e.applying||pbGuardShared())return;
  e.applying=true;$('#avatarApply').disabled=true;$('#avatarCancel').disabled=true;
  const req=++pbAvatarReq;
  try{
  pbPushHistory();
  if(e.animated&&$('#avatarKeepGif').checked){
    const f=new File([e.file],'avatar.'+e.kind.split('/')[1],{type:e.kind}); /* sniffed MIME, not claimed */
    setPbAvatarBlob(f);pbAvatarSourceBlob=f;
  }else{
    const cv=avatarEditorCanvas(512);
    let data=cv.toDataURL('image/webp',0.92);
    if(!data.startsWith('data:image/webp'))data=cv.toDataURL('image/png');cv.width=0;cv.height=0;
    setPbAvatar(data,null,e.file); /* retain original for re-edit */
  }
  pbTrimHistory();
  const saved=await saveAvatar();
  if(req!==pbAvatarReq)return;
  e.applying=false;closeAvatarEditor();renderProfile();
  if(!saved)toast(t('avatarSaveFailed')); /* v512: updated avatar is visible */
  }catch{toast(t('avatarSaveFailed'))} /* editor stays open for retry/cancel */
  finally{if(avatarEditorState===e){e.applying=false;$('#avatarApply').disabled=false;$('#avatarCancel').disabled=false}}
}
function initAvatarEditor(){
  const stage=$('#avatarStage');if(!stage||stage.dataset.ready)return;stage.dataset.ready='1';
  $$('#avatarEditor [data-avatar-close]').forEach(el=>el.addEventListener('click',closeAvatarEditor));
  $('#avatarCancel').addEventListener('click',closeAvatarEditor);
  $('#avatarApply').addEventListener('click',applyAvatarEditor);
  $('#avatarReset').addEventListener('click',avatarEditorReset);
  $('#avatarDownload').addEventListener('click',downloadAvatarEditor);
  $('#avatarRotateLeft').addEventListener('click',()=>{if(avatarEditorState){avatarEditorState.rot-=5;avatarEditorPaint()}});
  $('#avatarRotateRight').addEventListener('click',()=>{if(avatarEditorState){avatarEditorState.rot+=5;avatarEditorPaint()}});
  $('#avatarFlipH').addEventListener('click',()=>{if(avatarEditorState){avatarEditorState.flipX*=-1;avatarEditorPaint()}});
  $('#avatarFlipV').addEventListener('click',()=>{if(avatarEditorState){avatarEditorState.flipY*=-1;avatarEditorPaint()}});
  $('#avatarZoom').addEventListener('input',ev=>{const e=avatarEditorState;if(!e)return;e.zoom=+ev.target.value;e.scale=e.baseScale*e.zoom;avatarEditorPaint()});
  stage.addEventListener('wheel',ev=>{const e=avatarEditorState;if(!e)return;ev.preventDefault();e.zoom=Math.max(1,Math.min(4,e.zoom*(ev.deltaY<0?1.08:0.92)));e.scale=e.baseScale*e.zoom;avatarEditorPaint()},{passive:false});
  stage.addEventListener('pointerdown',ev=>{const e=avatarEditorState;if(!e)return;stage.setPointerCapture(ev.pointerId);e.pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});if(e.pointers.size===2){const a=[...e.pointers.values()];e.pinchDist=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)}});
  stage.addEventListener('pointermove',ev=>{
    const e=avatarEditorState;if(!e||!e.pointers.has(ev.pointerId))return;
    const prev=e.pointers.get(ev.pointerId);e.pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
    if(e.pointers.size===1){e.x+=ev.clientX-prev.x;e.y+=ev.clientY-prev.y}
    else if(e.pointers.size===2){const a=[...e.pointers.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(e.pinchDist>0){e.zoom=Math.max(1,Math.min(4,e.zoom*d/e.pinchDist));e.scale=e.baseScale*e.zoom}e.pinchDist=d}
    avatarEditorPaint();
  });
  const end=ev=>{const e=avatarEditorState;if(e){e.pointers.delete(ev.pointerId);e.pinchDist=0}};
  stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',end);
  stage.addEventListener('keydown',ev=>{
    const e=avatarEditorState;if(!e)return;const step=ev.shiftKey?12:4;let used=true;
    if(ev.key==='ArrowLeft')e.x-=step;else if(ev.key==='ArrowRight')e.x+=step;
    else if(ev.key==='ArrowUp')e.y-=step;else if(ev.key==='ArrowDown')e.y+=step;
    else if(ev.key==='+'||ev.key==='='){e.zoom=Math.min(4,e.zoom*1.08);e.scale=e.baseScale*e.zoom}
    else if(ev.key==='-'||ev.key==='_'){e.zoom=Math.max(1,e.zoom*0.92);e.scale=e.baseScale*e.zoom}
    else used=false;
    if(used){ev.preventDefault();avatarEditorPaint()}
  });
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&avatarEditorState){ev.preventDefault();closeAvatarEditor()}});
  addEventListener('resize',()=>{
    /* v425: resize re-scales around the current edit instead of
       resetting zoom/position/rotate/flip away. */
    const e=avatarEditorState; if(!e||!e.img)return;
    const crop=avatarEditorCrop(); if(!crop)return;
    const oldBase=e.baseScale||1;
    e.baseScale=Math.max(crop/e.img.naturalWidth,crop/e.img.naturalHeight);
    const k=e.baseScale/oldBase;
    e.x*=k; e.y*=k; e.scale=e.baseScale*e.zoom;
    avatarEditorPaint();
  });
}
function pbCloseIdentityPop(popId,toggleId){
  const pop=document.getElementById(popId),tg=document.getElementById(toggleId);
  if(!pop||pop.hidden)return;
  tg?.setAttribute('aria-expanded','false');
  const anim=pbAnimatePop(pop,false);
  if(anim){const done=()=>{if(tg?.getAttribute('aria-expanded')==='false')pop.hidden=true};
    anim.finished.then(done).catch(done)}
  else pop.hidden=true;
}
function setPbTab(tab){
  if(tab===pbActiveTab)return; /* spam on the active tab is a no-op */
  if(typeof cancelPickerPreload==='function')cancelPickerPreload(); /* v446 preload: picker tab change cancels preload */
  const now=performance.now();
  pbTabJustChanged=true;
  pbTabRapid=now-pbTabSwitchAt<650;
  pbTabSwitchAt=now;
  const order=['identity','banner','frame','bubble','badge','set'];
  pbTabDir=(order.indexOf(tab)>=order.indexOf(pbActiveTab)?1:-1)*(document.documentElement.dir==='rtl'?-1:1);
  pbActiveTab=tab;
  if(PB_SLOTS.some(([k])=>k===tab))pbOpenSlot=tab;
  syncPbTabs();
}
function updatePbTabsFade(){
  const nav=$('.pb2-tabs'); if(!nav)return;
  const max=nav.scrollWidth-nav.clientWidth;
  const remaining=max-Math.abs(nav.scrollLeft);
  nav.classList.toggle('tabs-end',max<=2||remaining<=2);
}
function movePbPill(instant){
  const nav=document.querySelector('.pb2-tabs'),act=nav&&nav.querySelector('[data-pb-tab].active');
  if(!nav||!act||!act.offsetWidth)return;
  let pill=nav.querySelector('.pb-pill');
  if(!pill){pill=document.createElement('span');pill.className='pb-pill';pill.setAttribute('aria-hidden','true');nav.prepend(pill)}
  const nr=nav.getBoundingClientRect(),ar=act.getBoundingClientRect();
  const x=ar.left-nr.left-nav.clientLeft+nav.scrollLeft,y=act.offsetTop;
  const w=act.offsetWidth,h=act.offsetHeight;
  if(w<40||h<20)return; /* never size the pill from a collapsed mid-morph tab */
  const first=!pill.dataset.ready;
  const px=parseFloat(pill.dataset.x||'NaN'),py=parseFloat(pill.dataset.y||'NaN');
  const pw=parseFloat(pill.dataset.w||'NaN'),ph=parseFloat(pill.dataset.h||'NaN');
  if(!first&&Math.abs(px-x)<.5&&Math.abs(py-y)<.5&&Math.abs(pw-w)<.5&&Math.abs(ph-h)<.5)return;
  /* v225: transform-only pill motion. Width/height are set to final
     once, old size is replayed with scale, so no layout/paint width
     animation and no ghost copy of tab labels under the pill. */
  let fromX=px,fromY=py,fromSx=Number.isFinite(pw)&&w?pw/w:1,fromSy=Number.isFinite(ph)&&h?ph/h:1;
  if(pill._pbPillAnim){
    /* v330 rapid switch: start from where the pill visually is now,
       not its last target, so cancelling never snaps or ghosts. */
    try{const m=new DOMMatrixReadOnly(getComputedStyle(pill).transform);fromX=m.e;fromY=m.f;fromSx=m.a;fromSy=m.d}catch(e){}
    pill._pbPillAnim.cancel();pill._pbPillAnim=null}
  pill.style.width=w+'px';pill.style.height=h+'px';
  pill.style.transform=`translate3d(${x}px,${y}px,0)`;
  pill.dataset.x=x;pill.dataset.y=y;pill.dataset.w=w;pill.dataset.h=h;pill.dataset.ready='1';
  if(first||instant||matchMedia('(prefers-reduced-motion: reduce)').matches||!Number.isFinite(fromX))return;
  const anim=pill.animate([
    {transform:`translate3d(${fromX}px,${fromY}px,0) scale(${fromSx},${fromSy})`,opacity:1},
    {transform:`translate3d(${x}px,${y}px,0) scale(1,1)`,opacity:1}
  ],{duration:340,easing:'cubic-bezier(.22,1,.36,1)'});
  pill._pbPillAnim=anim;
  anim.onfinish=()=>{if(pill._pbPillAnim===anim)pill._pbPillAnim=null};
  anim.oncancel=()=>{if(pill._pbPillAnim===anim)pill._pbPillAnim=null};
}
addEventListener('resize',()=>{if(state.view==='profile')requestAnimationFrame(movePbPill)},{passive:true});
/* v175 compact sticky bar (owner experiment 2026-12-19): on mobile the
   2-row slot tabs + search/sort row collapse into one slim glass bar
   once scrolled, full layout returns near the top. Hysteresis stops
   flicker at the threshold; CSS compensates flow heights so content
   below never jumps. */
let pbCompactTick=false,pbCompactLockUntil=0,pbCompactRecheck=0,pbAnimTimer=0,pbKeyboardTimer=0,pbKbClosing=false;
let pbBarLastY=Math.max(0,scrollY),pbBarAcc=0,pbBarTick=false; /* v402 scroll-hide state, reset on compact toggle */
function scrollActivePbTab(instant){
  const nav=$('.pb2-tabs'),act=nav&&nav.querySelector('[data-pb-tab].active');
  if(!nav||!act)return;
  /* v183: rect-based minimal scroll. Tab viewport ends before the
     controls, Identity stays fully visible at the start, active tab
     never clipped, no centering, RTL-safe by construction. */
  const nr=nav.getBoundingClientRect(),ar=act.getBoundingClientRect();
  if(ar.left>=nr.left+2&&ar.right<=nr.right-2)return;
  const delta=ar.left<nr.left+2?ar.left-nr.left-6:ar.right-nr.right+6;
  nav.scrollBy({left:delta,behavior:instant||matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
function syncPbBar(){
  const bar=document.querySelector('.pb-bar'); if(!bar)return;
  /* v192 root fix: once tools live in the bar they are no longer inside
     [data-picker], so the old selector found nothing on the next sync
     (item select -> renderProfile -> syncPbTabs) and evicted the tools
     back into the picker, where the grey tools box overlapped the
     sticky capsule. Find tools by slot wherever they currently live. */
  const active=document.querySelector(`.pb2-picker-tools [data-slot="${pbActiveTab}"]`)?.closest('.pb2-picker-tools');
  document.querySelectorAll('.pb-bar .pb2-picker-tools').forEach(tools=>{
    if(tools!==active||!pbCompact){const home=document.querySelector(`[data-picker="${tools.querySelector('[data-slot]')?.dataset.slot}"] .pb2-picker-body`); if(home)home.prepend(tools)}
  });
  if(pbCompact&&active&&active.parentElement!==bar)bar.appendChild(active);
}
function updatePbCompact(){
  if(pbKeyboard||pbKbClosing||document.body.classList.contains('pb-kb-settle'))return; /* v558: no compact morph until keyboard resize settles */
  /* v326 flip-flop root fix (owner video): toggling compact moves
     the anchor and this function scrollBy()s to compensate. That
     programmatic scroll fired the scroll listener, crossed the
     opposite threshold and toggled straight back every ~250ms,
     restarting the bar paint forever. Two locks stop it: a 360ms
     guard ignores scroll events caused by our own adjustment
     (one recheck is queued so a real user scroll in that window
     is not lost), and the hysteresis band is now 190px
     (enter >260, exit <=70), wider than the full expanded vs
     compact height difference including Undo/Redo, so even after
     the guard expires the compensated scrollY can never land in
     the return zone. */
  if(performance.now()<pbCompactLockUntil){
    if(!pbCompactRecheck)pbCompactRecheck=setTimeout(()=>{pbCompactRecheck=0;updatePbCompact()},Math.max(0,pbCompactLockUntil-performance.now())+16);
    return;
  }
  if(state.view==='profile'&&innerWidth<=860&&pbCompact&&document.querySelector('.pb-bar .search-open'))return;
  const on=state.view==='profile'&&innerWidth<=860&&(pbCompact?scrollY>70:scrollY>260);
  if(on===pbCompact)return;
  /* Smooth both ways, no jump (owner): the tab buttons + gold pill
     FLIP from their current visual spots to the new layout in 340ms.
     Tools fade/slide (scaling them would distort the sort label).
     No spacer is kept inside the picker for the tools that move into
     the compact bar: that spacer was the empty box above the item
     count. Instead the count line is anchored across the toggle and
     scroll is adjusted by its exact shift (scroll anchoring already
     does this in some browsers; then the measured shift is zero).
     The 190px hysteresis exceeds the shift, so the adjustment cannot
     toggle straight back. Reduced motion and desktop stay instant.
     Text jitter root fix (owner phone): one motion clock only. The
     tab strip layout itself never transitions, the active tab is
     scrolled into place instantly before measuring, FLIP offsets are
     whole pixels on their own layer, and the tools only fade. Before,
     layout transition + smooth tab scroll + fractional transforms
     stacked and the labels shimmered a fraction of a pixel a frame. */
  cancelPbGhostAnimations();
  /* v249: anchor on the results grid, not the count line. The count
     hides in compact (it rested half-clipped under the glass bar in
     owner video), so anchoring on it kept that clipped position. */
  const anchor=document.querySelector(`[data-picker="${pbActiveTab}"] .pb2-results`);
  const anchorTop=anchor&&anchor.offsetParent!==null?anchor.getBoundingClientRect().top:null;
  /* v332 compact controller animation: capture tab strip and tools
     positions before the layout flips, FLIP them to the new spots
     on transform only after. The 360ms lock above means the
     animation scroll can never retrigger the toggle (no loop),
     and opacity stays 1 on an opaque bar (no ghost). */
  /* v522 smooth compact morph (owner video): transform-only.
     The old height morph (min/max-height keyframes) forced layout
     + paint of the whole editor every frame, stacked on a whole-
     strip FLIP, a tools fade from .35 (the ghost) and a smooth
     tab-strip scroll: three clocks, laggy frames. Now the final
     layout paints once, each tab button + pill + tools FLIP from
     their old spots on translate3d only, fully opaque, one 280ms
     clock, and body.pb-morphing drops the backdrop blur for the
     flight (blur over scrolling cards was the other frame cost).
     No height/width/padding keyframes anywhere. */
  const flipEls=[...document.querySelectorAll('.pb2-tabs [data-pb-tab]'),
    document.querySelector(`.pb2-picker-tools [data-slot="${pbActiveTab}"]`)?.closest('.pb2-picker-tools')]
    .filter(el=>el&&el.offsetParent!==null)
    .map(el=>({el,r:el.getBoundingClientRect(),active:el.classList.contains('active')}));
  document.body.classList.add('pb-morphing'); /* v544: blur off before layout flip, not after first frame */
  pbCompactLockUntil=performance.now()+360;
  pbCompact=on;document.body.classList.toggle('pb-compact',on);pbBarAcc=0;pbBarLastY=Math.max(0,scrollY);revealPbBarInstant();syncPbBar();
  if(anchorTop!==null){const shift=anchor.getBoundingClientRect().top-anchorTop;
    if(Math.abs(shift)>.5)scrollBy(0,Math.round(shift))} /* v448: anchor compensation only keeps content stationary */
  if(!on)$$('.pb2-picker-tools.search-open').forEach(x=>x.classList.remove('search-open'));
  if(innerWidth<=860)scrollActivePbTab(true); /* instant: a smooth strip scroll was a second clock */
  movePbPill(true);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const anims=[];
    for(const {el,r,active} of flipEls){
      if(!el.isConnected||el.offsetParent===null)continue;
      const nr=el.getBoundingClientRect();
      const dx=Math.round(r.left-nr.left),dy=Math.round(r.top-nr.top);
      if(!dx&&!dy)continue;
      el.getAnimations().forEach(a=>a.cancel());
      anims.push(el.animate([
        {transform:`translate3d(${dx}px,${dy}px,0)`,opacity:1},
        {transform:'translate3d(0,0,0)',opacity:1}
      ],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'}));
      if(active){
        const pill=document.querySelector('.pb-pill');
        const px=parseFloat(pill?.dataset.x),py=parseFloat(pill?.dataset.y);
        if(pill&&Number.isFinite(px)&&Number.isFinite(py)){
          pill.getAnimations().forEach(a=>a.cancel());
          anims.push(pill.animate([
            {transform:`translate3d(${px+dx}px,${py+dy}px,0)`,opacity:1},
            {transform:`translate3d(${px}px,${py}px,0)`,opacity:1}
          ],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'}));
        }
      }
    }
    if(anims.length){
      let left=anims.length;
      const settle=()=>{if(--left<=0)document.body.classList.remove('pb-morphing')};
      anims.forEach(a=>{a.onfinish=settle;a.oncancel=settle});
    }else document.body.classList.remove('pb-morphing');
  }else document.body.classList.remove('pb-morphing');
}
addEventListener('scroll',()=>{if(pbCompactTick)return;pbCompactTick=true;requestAnimationFrame(()=>{pbCompactTick=false;updatePbCompact()})},{passive:true});
/* v393/v396: compact toolbar only hides on a deliberate scroll
   down in Banner, Frame, Bubble, Badge and Your set, and
   returns on scroll up. Identity never hides it.
   Search, keyboard, focus, menus and modals hold it visible;
   transform/opacity keep it smooth. */
addEventListener('scroll',()=>{if(pbBarTick)return;pbBarTick=true;requestAnimationFrame(()=>{pbBarTick=false;
  const y=Math.max(0,scrollY),dy=y-pbBarLastY;pbBarLastY=y;
  const ae=document.activeElement;
  /* v402: a tapped tab/search/sort BUTTON keeps focus inside the bar
     forever on Android, and the old any-focus hold meant scroll-hide
     never worked until the tab was reselected. Only real text entry
     holds the bar now. Scroll distance also accumulates through the
     compact lock and the top band instead of being thrown away, so
     hiding starts immediately on the first deliberate scroll down. */
  const textHold=ae&&ae.closest&&ae.closest('.pb-bar')&&ae.matches&&(ae.matches('input,select,textarea,[contenteditable="true"]')||ae.matches(':focus-visible')); /* v410: keyboard focus holds bar, tapped button focus does not */
  const hold=state.view!=='profile'||innerWidth>860||!pbCompact||!['banner','frame','bubble','badge','set'].includes(pbActiveTab)||pbKeyboard||pbKbClosing||
    document.querySelector('.pb-bar .search-open,.sort-menu')||textHold||
    !$('#drawer').hidden||!$('#cartDrawer').hidden||document.querySelector('#sidebar')?.classList.contains('open');
  if(hold){pbBarAcc=0;document.body.classList.remove('pb-bar-hide');return}
  if(!dy)return;
  pbBarAcc=(pbBarAcc*dy<0)?dy:Math.max(-120,Math.min(120,pbBarAcc+dy));
  if(pbBarAcc>18&&y>300&&performance.now()>=pbCompactLockUntil){pbBarAcc=0;document.body.classList.add('pb-bar-hide')}
  else if(pbBarAcc<-12){pbBarAcc=0;document.body.classList.remove('pb-bar-hide')}
})},{passive:true});
/* v288 owner screenshots: v286 kept the preview sticky while the
   tabs unstuck, so the keyboard scroll painted the Identity bar
   across the avatar. While a profile text field is focused,
   compact state is frozen and bar animations are cancelled. CSS
   unsticks preview, tabs and tools together in expanded state so
   the page scrolls in flow with no layer over another, and keeps
   the compact sticky stack in place, solid with no blur. */
const pbTextField=el=>el&&el.matches&&el.matches('#pbUsername,#pbBio,#pbColorSearch,.pb2-search');
const pbIdentityField=el=>!!(el&&el.matches&&el.matches('#pbUsername,#pbBio')); /* v447: Identity typing never gets keyboard pad or pin-to-bottom */
/* v552: interactive-widget=resizes-content (owner Chrome+Brave
   screenshots: resizes-visual left a flat #0a0a0c band cutting
   across live card borders, taller in Brave with its bottom
   toolbar, matching visual-viewport/IME compositor desync).
   Layout viewport now shrinks with the keyboard and native focus
   scroll (scroll-margin on the fields) frames Identity; JS never
   scrolls Username/Bio. v465: no keyboard pad under Profile
   Builder (it only painted empty space below short results). */
let pbBaseVH=Math.max(innerHeight,window.visualViewport?visualViewport.height:innerHeight);
let pbKbSeenOpen=false,pbLastField=null;
/* v299 exact restore kept: save scrollY on closed to open only
   (direct Username to Bio switch keeps the original), restore
   that pixel on close unless the user scrolled while typing.
   v300: restore glides smooth with the keyboard slide, and the
   pb-keyboard class plus pad come off only after it settles. */
let pbPreKbScrollY=null,pbUserScrolledInKb=false,pbKbTouchY=null,pbKbManualField=null,pbKbTouchMoveAt=0;
let pbKbSettleTimer=0,pbAlignTimer=0,pbFocusAt=0,pbKbSettleClassTimer=0,pbAligningUntil=0,pbCompactAfterSettle=false; /* v552: no Identity align state, native focus scroll only */
/* v405: Chrome native IME scroll still moved the page after
   preventScroll focus, dropping the compact search bar to the
   middle/bottom while the keyboard rose (owner video). Hold the
   exact pre-tap scrollY through the keyboard slide; a real finger
   scroll cancels the hold at once. */
let pbSearchHoldY=null,pbSearchHoldUntil=0;
function pbHoldCompactSearch(){
  if(pbSearchHoldY===null||performance.now()>pbSearchHoldUntil||pbUserScrolledInKb)return;
  if(Math.abs(scrollY-pbSearchHoldY)>1){pbAligningUntil=performance.now()+160;scrollTo(0,pbSearchHoldY)}
}
function pbArmSearchHold(){
  pbSearchHoldY=scrollY;pbSearchHoldUntil=performance.now()+1200;
  [0,90,250,500,900].forEach(ms=>setTimeout(pbHoldCompactSearch,ms));
}
function pbFullVH(){return Math.max(innerHeight,pbBaseVH,window.visualViewport?visualViewport.height:0)}
/* v303 debounced absolute align. Relative scrollBy on every
   visualViewport resize frame doubled Chrome native focus scroll
   and overshot, losing the preview / clipping Bio at top. Now:
   pinBottom (keyboard settled / field switch) seats the field
   bottom 22px above the keyboard so the whole field and the live
   name/bio preview stay visible; input only fixes real clipping;
   touch cancels pending align so manual scroll is never fought.
   Coordinates subtract visualViewport.offsetTop. */
function alignPbField(el,pinBottom){
  if(pbIdentityField(el))return; /* v552: Username/Bio native focus scroll only, JS never scrolls them */
  if(innerWidth>1100)return; /* desktop: no keyboard align */
  if(!el||!el.isConnected||!pbKeyboard||pbKbManualField===el||(pbUserScrolledInKb&&pbKbManualField===el))return; /* v397: manual scroll to the card wins, typing never pulls back down */
  const vv=window.visualViewport;
  const vh=vv?vv.height:innerHeight,vOff=vv?vv.offsetTop:0;
  const r=el.getBoundingClientRect();
  const visTop=r.top-vOff,visBot=r.bottom-vOff;
  /* v381: compact search docks fully at the top (CSS sticky), so a
     fully visible field is never pinBottom-scrolled back down to
     the keyboard; that scroll undocked and clipped the bar. Only
     a genuinely clipped field is aligned. */
  /* v405 owner video: compact search stays exactly where it was
     tapped. pinBottom seated it just above the keyboard, so the
     bar dropped to the bottom/middle of the screen on tap. The
     sticky bar under the preview is already above the keyboard;
     never align it at all. */
  if(el.classList.contains('pb2-search')&&document.body.classList.contains('pb-compact')&&el.closest('.pb-bar .pb2-picker-tools.search-open'))return;
  const padBot=22,padTop=12;
  const needFix=pinBottom||(visBot>vh-padBot+4)||(visTop<padTop);
  if(!needFix)return;
  let delta=visBot-(vh-padBot);
  if(visTop-delta<padTop)delta=visTop-padTop;
  if(delta>0)return; /* v448: never force the page down, only fix top clipping upward */
  if(Math.abs(delta)<3)return;
  const targetY=Math.max(0,Math.round(scrollY+delta));
  if(Math.abs(targetY-scrollY)<2)return;
  /* v304 instant: smooth scroll during keyboard slide ghosted
     preview/tabs/fields on Android Chrome compositing. */
  pbAligningUntil=performance.now()+160;
  scrollTo({top:targetY,behavior:'auto'});
}
function schedulePbAlign(el,pinBottom,delay){
  if(pbIdentityField(el)){cancelPbAlign();return} /* v552: never schedule Identity align */
  if(pbKbManualField===el||(pbUserScrolledInKb&&pbKbManualField===el)){cancelPbAlign();return}
  clearTimeout(pbAlignTimer);
  pbAlignTimer=setTimeout(()=>{pbAlignTimer=0;
    if(pbKeyboard&&document.activeElement===el)alignPbField(el,pinBottom)},delay);
}
function cancelPbAlign(){clearTimeout(pbAlignTimer);pbAlignTimer=0}
/* v558: a keyboard-close resize burst must never compete with compact
   FLIP. Extend the guard on each resize, then evaluate once after quiet.
   Manual scrolling retains v331's no-forced-reposition behavior. */
function settlePbKeyboardLayout(){
  clearTimeout(pbKbSettleClassTimer);
  pbKbSettleClassTimer=setTimeout(()=>{
    document.body.classList.remove('pb-kb-settle');
    const update=pbCompactAfterSettle;pbCompactAfterSettle=false;
    if(update&&!pbKeyboard&&state.view==='profile')requestAnimationFrame(updatePbCompact);
  },450);
}
function finishPbKeyboardClose(reveal,keepScroll){
  clearTimeout(pbKbSettleTimer);pbKbSettleTimer=0;pbKbClosing=false;
  if(pbKeyboard)return;
  document.body.classList.remove('pb-keyboard');
  /* v304: keep transitions/backdrop off briefly while sticky
     returns, so Android Chrome does not paint doubled layers. */
  document.body.classList.add('pb-kb-settle');
  pbCompactAfterSettle=!keepScroll;settlePbKeyboardLayout();
  document.documentElement.style.removeProperty('--pb-kb-pad');
  /* v447: keyboard close always restores the active Identity panel
     in flow (no collapsed panel/footer pulled under the tabs). */
  if(pbActiveTab==='identity'){const panel=document.querySelector('[data-pb-panel="identity"]');
    if(panel){panel.hidden=false;panel.style.removeProperty('height');panel.style.removeProperty('min-height')}}
  pbBaseVH=Math.max(innerHeight,window.visualViewport?visualViewport.height:innerHeight);
  /* v331: a manual scroll up while typing is final. Closing the
     keyboard must not toggle compact (its anchor scrollBy pulled
     the page back down) and must not reveal-scroll either. The
     next real user scroll re-evaluates compact under the lock. */
  /* compact updates now run only after the quiet viewport settle */
  /* v552: no reveal scroll after keyboard close for Identity */
}
function setPbKeyboard(on){
  if(on&&innerWidth>1100)return; /* desktop: no keyboard layout logic */
  clearTimeout(pbKeyboardTimer);cancelPbAlign();
  if(on&&pbKbClosing){/* retap during close: keep class, never scroll (v552) */
    clearTimeout(pbKbSettleTimer);pbKbSettleTimer=0;pbKbClosing=false}
  if(on===pbKeyboard)return;
  if(on){
    pbBaseVH=pbFullVH();
    if(pbPreKbScrollY===null)pbPreKbScrollY=scrollY;
    pbUserScrolledInKb=false;pbKbManualField=null;pbKbSeenOpen=false;pbKeyboard=true;
    clearTimeout(pbKbSettleClassTimer);pbCompactAfterSettle=false;document.body.classList.remove('pb-kb-settle');
    document.body.classList.add('pb-keyboard');
    document.body.classList.remove('pb-animating');
    revealPbBarInstant(); /* v397: Identity typing never hides/fades the bar */
    document.querySelectorAll('#view-profile .pb2-preview-wrap,#view-profile .pb-bar,#view-profile .pb-bar *,#view-profile .pb2-editor,#view-profile .pb2-panel,#pbUsername,#pbBio')
      .forEach(el=>{if(el.getAnimations)el.getAnimations().forEach(a=>a.cancel())});
    /* No scroll here: layout work inside focusin cancelled the
       Android IME on first tap. visualViewport resize frames
       the field once the keyboard is really opening. */
    return;
  }
  pbKeyboard=false;pbKbSeenOpen=false;
  /* v383 owner model: Android Back/keyboard-down in compact search
     only closes the keyboard. It never restores the pre-keyboard
     pixel, toggles compact, or pulls the page back up; the docked
     search bar and current scroll stay exactly where they are. */
  const compactSearch=!!(pbLastField&&pbLastField.classList&&pbLastField.classList.contains('pb2-search')&&document.body.classList.contains('pb-compact')&&pbLastField.closest('.pb-bar .pb2-picker-tools.search-open'));
  const keepScroll=compactSearch||pbUserScrolledInKb; /* v448/v552: closing keyboard never pulls scroll back */
  pbPreKbScrollY=null;pbUserScrolledInKb=false;pbKbManualField=null;
  finishPbKeyboardClose(false,keepScroll);
}
/* User scroll during keyboard cancels exact restore. 24px
   threshold ignores touch jitter; scrolling inside the
   color/star lists is not page scrolling and does not count.
   A touch during the close glide settles it at once. */
addEventListener('touchstart',e=>{
  cancelPbAlign(); /* v551: any touch wins immediately */
  if(pbKbClosing)finishPbKeyboardClose(false);
  if(!pbKeyboard||!e.touches||!e.touches.length)return;
  if(e.target&&e.target.closest&&e.target.closest('#pbColors,#pbStarSkinPop'))return;
  pbKbTouchY=e.touches[0].clientY;
},{passive:true});
addEventListener('touchmove',e=>{
  if(!pbKeyboard||pbKbTouchY===null||!e.touches||!e.touches.length)return;
  if(Math.abs(e.touches[0].clientY-pbKbTouchY)>8){pbKbTouchMoveAt=performance.now();
    /* v318: manual scroll wins for this field and keyboard
       session. Cancel pending align and never let typing or a
       viewport resize pull the page back down. Only a new tap
       on a field re-enables one align. */
    pbUserScrolledInKb=true;pbKbManualField=document.activeElement;cancelPbAlign();pbSearchHoldY=null;
  }
},{passive:true});
addEventListener('touchend',()=>{pbKbTouchY=null},{passive:true});
/* v558: keep native Identity focus during manual scroll. The v553
   touchmove+scroll blur handler closed the IME abruptly and triggered
   another viewport resize. Explicit Enter/Back/focus-out still work. */
/* v331: momentum scroll after the finger lifts counts too. Any
   page scroll while the keyboard is open that our own align did
   not cause (160ms guard) locks manual mode for the session. */
addEventListener('scroll',()=>{
  if(pbSearchHoldY!==null&&performance.now()<=pbSearchHoldUntil&&!pbUserScrolledInKb){pbHoldCompactSearch();return}
  if(!pbKeyboard||!pbKbSeenOpen||performance.now()<pbAligningUntil)return;
  if(pbTextField(document.activeElement)){
    pbUserScrolledInKb=true;pbKbManualField=document.activeElement;cancelPbAlign();
  }
},{passive:true});
addEventListener('wheel',e=>{
  cancelPbAlign();
  if(pbKbClosing)finishPbKeyboardClose(false);
  if(pbKeyboard&&!(e.target&&e.target.closest&&e.target.closest('#pbColors,#pbStarSkinPop'))){
    pbUserScrolledInKb=true;pbKbManualField=document.activeElement;cancelPbAlign();
  }
},{passive:true});
document.addEventListener('focusin',e=>{
  if(!pbTextField(e.target)||document.activeElement!==e.target)return; /* v383: stale focusin after Back cannot reopen keyboard state */
  if(pbKeyboard&&pbKbSeenOpen&&pbUserScrolledInKb)pbKbManualField=e.target;else pbKbManualField=null; /* v447: manual scroll survives Username/Bio switch */
  pbLastField=e.target;pbFocusAt=performance.now();
  if(e.target.classList.contains('pb2-search')&&document.body.classList.contains('pb-compact')&&e.target.closest('.pb-bar .pb2-picker-tools.search-open')&&!(pbSearchHoldY!==null&&performance.now()<=pbSearchHoldUntil))pbArmSearchHold();
  const alreadyOpen=pbKeyboard&&pbKbSeenOpen;
  setPbKeyboard(true);
  /* First tap: defer to visualViewport resize so the IME is not
     cancelled. Direct Username to Bio switch with keyboard
     already open: search fields align, Identity never does (v552). */
  if(alreadyOpen&&!pbIdentityField(e.target))schedulePbAlign(e.target,true,70); /* v552: field switch never scrolls Identity */
});
document.addEventListener('input',e=>{
  /* v331: typing never re-aligns and cancels any pending align,
     so a resize timer queued before the keystroke cannot pull
     the page down after a manual scroll up. */
  if(pbTextField(e.target)){cancelPbAlign();if(pbUserScrolledInKb)pbKbManualField=e.target}
});
document.addEventListener('click',e=>{
  /* v331: tapping the already focused field to place the cursor
     never re-aligns. Manual scroll position stays put. */
  if(pbTextField(e.target))pbLastField=e.target;
});
const pbFocusOut=e=>{
  if(!pbTextField(e.target))return;
  if(e.relatedTarget&&e.relatedTarget!==e.target&&pbTextField(e.relatedTarget))return; /* v383: self relatedTarget is still a blur */
  clearTimeout(pbKeyboardTimer);cancelPbAlign();
  if(e.relatedTarget){setPbKeyboard(false);return}
  pbKeyboardTimer=setTimeout(()=>{if(!pbTextField(document.activeElement)||document.activeElement!==pbLastField)setPbKeyboard(false)},50); /* v383: stale hidden field focus cannot hold keyboard state */
};
document.addEventListener('focusout',pbFocusOut);
document.addEventListener('blur',pbFocusOut,true); /* v383: some Android/headless blurs skip focusout */
function pbDebugKb(){if(!(location.search.includes('debug')||location.hash.includes('debug')))return;const vv=window.visualViewport,bio=document.querySelector('#pbBio'),panel=document.querySelector('#pb-panel-identity');dbg('kb innerHeight='+innerHeight+' vv.height='+(vv?vv.height:'n/a')+' vv.offsetTop='+(vv?vv.offsetTop:'n/a')+' scrollY='+scrollY+' bioBottom='+(bio?bio.getBoundingClientRect().bottom:'n/a')+' identityBottom='+(panel?panel.getBoundingClientRect().bottom:'n/a'))}
if(window.visualViewport)visualViewport.addEventListener('resize',()=>{
  pbDebugKb();
  const vh=visualViewport.height,fullH=pbFullVH();
  if(!pbKeyboard){if(vh>=innerHeight-40)pbBaseVH=Math.max(innerHeight,vh);if(document.body.classList.contains('pb-kb-settle'))settlePbKeyboardLayout();return}
  const ae=document.activeElement;
  if(!pbTextField(ae))return;
  /* Shrink marks keyboard seen open and sizes the scroll pad.
     Grow back to full means Android Back closed it without
     blur: blur now so the native caret handle disappears, and
     glide back to the pre-keyboard pixel. The 250ms guard
     ignores the resize burst right after first focus. */
  if(vh<fullH-120){pbKbSeenOpen=true;
    pbHoldCompactSearch(); /* v405: keyboard slide never drops the search bar */
    /* v465: no keyboard pad for any field. Since v448 align never
       forces the page down, the full keyboard-height pad under
       Profile Builder only painted a giant empty black area below
       short picker results (owner v465 Banner search "Gold", two
       cards then empty space to the keyboard, tabs floating over
       it). v447 removed it for Identity; picker/color search now
       match. Footer follows the results directly. */
    document.documentElement.style.removeProperty('--pb-kb-pad');
    if(pbKbManualField===ae||pbUserScrolledInKb){cancelPbAlign();return} /* v331: resize never pulls a manual scroll */
    if(!pbIdentityField(ae))schedulePbAlign(ae,true,90)} /* v552: resize never scrolls Identity */
  else if(pbKbSeenOpen&&vh>=fullH-60&&performance.now()-pbFocusAt>250){
    pbKbSeenOpen=false;ae.blur();setPbKeyboard(false)}
},{passive:true});
addEventListener('orientationchange',()=>{
  cancelPbAlign();pbKbSeenOpen=false;pbPreKbScrollY=null;pbUserScrolledInKb=true;pbKbManualField=document.activeElement;
  if(pbKbClosing)finishPbKeyboardClose(false);
  setTimeout(()=>{if(!pbKeyboard)pbBaseVH=Math.max(innerHeight,window.visualViewport?visualViewport.height:innerHeight)},250);
},{passive:true});
/* v296 caret guard: floating/external keyboard with no viewport
   shrink, or focus left behind after close. If a focused field
   scrolls under the sticky preview/bar stack, blur it so the
   Android caret handle cannot float over the card or Identity. */
let pbCaretTick=false;
addEventListener('scroll',()=>{
  if(pbCaretTick||pbKeyboard||state.view!=='profile')return;
  const ae=document.activeElement;
  if(!pbTextField(ae))return;
  pbCaretTick=true;
  requestAnimationFrame(()=>{
    pbCaretTick=false;
    if(pbKeyboard||document.activeElement!==ae)return;
    let coverBottom=0;
    for(const sel of ['#view-profile .pb2-preview-wrap','#view-profile .pb-bar','#view-profile .pb2-tabs']){
      const el=document.querySelector(sel);
      if(!el||el.offsetParent===null)continue;
      const pos=getComputedStyle(el).position;
      if(pos==='sticky'||pos==='fixed')coverBottom=Math.max(coverBottom,el.getBoundingClientRect().bottom);
    }
    if(coverBottom>0&&ae.getBoundingClientRect().top<coverBottom+4)ae.blur();
  });
},{passive:true});
addEventListener('resize',()=>{if(document.body.classList.contains('pb-kb-settle'))settlePbKeyboardLayout();else if(!pbKeyboard&&!pbCompactTick){pbCompactTick=true;requestAnimationFrame(()=>{pbCompactTick=false;updatePbCompact()})}},{passive:true});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(state.view==='profile')requestAnimationFrame(movePbPill)});
function syncPbTabs(){
  const syncGen=++pbTabSyncGen;
  cancelPbGhostAnimations();
  /* v249: swapping picker panels can snap scroll to top in Chrome
     when the outgoing tall panel hides before the incoming one is
     measured. Capture and restore around the swap; the settle
     below then makes the only intentional scroll change. */
  const tabScrollY=pbTabJustChanged?scrollY:null;
  document.body.classList.toggle('pb-no-tools',!['banner','frame','bubble','badge'].includes(pbActiveTab));
  if(pbActiveTab==='identity')revealPbBarInstant(); /* v564: Identity bar always visible; Your set hides like picker tabs */
  $$('[data-pb-tab]').forEach(b=>{
    const on=b.dataset.pbTab===pbActiveTab;
    b.classList.toggle('active',on); b.setAttribute('aria-selected',String(on)); b.tabIndex=on?0:-1; b.classList.toggle('has-slot',!!profile[b.dataset.pbTab]||(b.dataset.pbTab==='set'&&PB_SLOTS.some(([k])=>profile[k])));
    if(!b.id)b.id='pb-tab-'+b.dataset.pbTab;
    const panel=document.querySelector(`[data-pb-panel="${b.dataset.pbTab}"]`);
    if(panel){if(!panel.id)panel.id='pb-panel-'+b.dataset.pbTab;b.setAttribute('aria-controls',panel.id);panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',b.id)}
  });
  requestAnimationFrame(()=>{if(syncGen!==pbTabSyncGen)return;movePbPill(false);if(innerWidth<=860)scrollActivePbTab(false)}); /* v330: smooth pill slide both ways, mobile included */
  /* v225: outgoing panel is hard-hidden and its animations cancelled
     in the same frame the incoming panel shows. No crossfade layer,
     no semi-transparent copy under the glass tab bar. */
  $$('[data-pb-panel]').forEach(sec=>{
    const show=sec.dataset.pbPanel===pbActiveTab;
    if(!show&&sec.getAnimations)sec.getAnimations({subtree:true}).forEach(a=>a.cancel());
    sec.hidden=!show;
  });
  updatePbTabsFade();
  syncPbBar();
  syncPbPickers();
  cancelPbGhostAnimations();
  if(pbTabJustChanged){
    pbTabJustChanged=false;
    /* v330 content transition: incoming panel slides in on transform
       only, opacity stays 1 the whole way, outgoing panel is already
       hard-hidden above so no double-exposure ghost can form. A rapid
       next tap cancels this cleanly in cancelPbGhostAnimations. */
    const inPanel=document.querySelector(`[data-pb-panel="${pbActiveTab}"]`);
    if(inPanel&&inPanel.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      inPanel.getAnimations().forEach(a=>a.cancel());
      inPanel.animate([
        {transform:`translate3d(${pbTabDir*18}px,0,0)`,opacity:1},
        {transform:'translate3d(0,0,0)',opacity:1}
      ],{duration:260,easing:'cubic-bezier(.22,1,.36,1)'});
    }
    /* New panel starts below the sticky glass tabs, never underneath
       them. Without this, a shorter panel (Your set) left its first
       gold button ghosting through the translucent tab bar.
       v249: measure after syncPbBar/syncPbPickers, when the incoming
       panel body is shown and its tools are in the capsule. Before,
       the hidden body measured as a zero-height panel far under the
       preview, so the correction yanked scroll up past the expand
       threshold and the compact bar popped open on tab switch.
       Measure from the whole capsule bottom, not the inner strip,
       and never let a tab switch alone expand the compact bar. */
    const nav=$('.pb2-tabs'),panel=document.querySelector(`[data-pb-panel="${pbActiveTab}"]`);
    if(tabScrollY!==null&&Math.abs(scrollY-tabScrollY)>2)scrollTo(0,tabScrollY);
    if(nav&&panel&&state.view==='profile'){
      const bar=pbCompact?document.querySelector('.pb-bar'):null;
      const stackBottom=(bar||nav).getBoundingClientRect().bottom;
      let delta=panel.getBoundingClientRect().top-stackBottom-10;
      if(pbCompact)delta=Math.max(delta,126-scrollY);
      if(delta<-2)scrollBy({top:delta,behavior:'auto'});
    }
  }
}
/* v446 preload: same conservative preload for Profile Builder
   picker tiles (Banner/Frame/Chat Bubble/Badge). Prices are local
   text and need no network. Only static thumbs for the next few
   unrendered rows, max 2 concurrent low priority, paused/cancelled
   during a fast fling, cancelled on picker tab/search/sort/view
   change, skipped under Data Saver/reduced data. Tiles stay lazy,
   weserv path and animated behavior unchanged, DOM cap/document
   height/design/compact bar unchanged. Rollback = remove this
   block and its call sites to return to exact v444 behavior. */
const PB_PRELOAD_ROWS=3,PB_PRELOAD_MAX=12,PB_PRELOAD_CONCURRENCY=2;
let pbPreloadGen=0,pbPreloadQueue=[],pbPreloadActive=0,pbPreloadTimer=0,pbPreloadSlot='';
const pbPreloadSeen=new Set(),pbPreloadImages=new Set();
function cancelPickerPreload(){
  pbPreloadGen++;pbPreloadQueue=[];pbPreloadSlot='';
  if(pbPreloadTimer){clearTimeout(pbPreloadTimer);pbPreloadTimer=0}
  for(const im of pbPreloadImages){pbPreloadSeen.delete(im.getAttribute('src'));im.onload=im.onerror=null;im.removeAttribute('src')} /* v449: cancelled preload may retry */
  pbPreloadImages.clear();pbPreloadActive=0;
}
function schedulePickerPreload(slot,delay=350){
  if(!slot)return;
  if(pbPreloadSlot&&pbPreloadSlot!==slot)cancelPickerPreload();
  pbPreloadSlot=slot;
  if(pbPreloadTimer)clearTimeout(pbPreloadTimer);
  const gen=pbPreloadGen;
  pbPreloadTimer=setTimeout(()=>{pbPreloadTimer=0;if(gen===pbPreloadGen)pumpPickerPreload(slot,gen)},delay);
}
function pumpPickerPreload(slot,gen){
  const list=pbLists[slot],box=$('#results-'+slot);
  if(gen!==pbPreloadGen||state.view!=='profile'||document.hidden||saveData()||pbActiveTab!==slot||pbOpenSlot!==slot||!list||!box)return;
  if(performance.now()<gridFastUntil){schedulePickerPreload(slot,240);return} /* pause during fast fling */
  if(!pbPreloadQueue.length){
    const cols=Math.max(1,colsOf(box)),count=Math.min(PB_PRELOAD_MAX,cols*PB_PRELOAD_ROWS);
    const inDom=domImageUrls(); /* v528 F4: same DOM-skip as catalog pump */
    for(let i=pbShown[slot];i<Math.min(list.length,pbShown[slot]+count);i++){
      const it=list[i]; if(!it)continue;
      const thumb=pbThumb(slot,it);
      if(it[8]||pbThumbAnimated(thumb))continue; /* static thumbs only; animated path unchanged */
      const url=weserv(thumb,360); if(!pbPreloadSeen.has(url)&&!inDom.has(url))pbPreloadQueue.push(url);
    }
  }
  while(pbPreloadActive<PB_PRELOAD_CONCURRENCY&&pbPreloadQueue.length){
    if(performance.now()<gridFastUntil){schedulePickerPreload(slot,240);return}
    const url=pbPreloadQueue.shift();
    if(pbPreloadSeen.has(url)||domImageUrls().has(url))continue;
    if(pbPreloadSeen.size>600)pbPreloadSeen.clear();
    pbPreloadSeen.add(url);
    const im=new Image(); im.decoding='async'; im.fetchPriority='low'; im.crossOrigin='anonymous';
    pbPreloadImages.add(im); pbPreloadActive++;
    const done=()=>{if(!pbPreloadImages.delete(im))return;pbPreloadActive=Math.max(0,pbPreloadActive-1);
      if(gen===pbPreloadGen&&(pbPreloadQueue.length||pbShown[slot]<(pbLists[slot]||[]).length))schedulePickerPreload(slot,60)};
    im.onload=done; im.onerror=done; im.src=url;
  }
}
/* --- pickers (only the open slot renders; windowed DOM, cap ~160) --- */
let pbLoadMoreIO=null;
function buildPbPickers(){
  const host=$('#pbPickers'); if(!host||(host.dataset.built&&host.dataset.lang===lang))return;
  host.dataset.built=1; host.dataset.lang=lang;
  unwatchImgs(host);
  document.querySelectorAll('.pb-bar .pb2-picker-tools').forEach(x=>x.remove()); /* v249: tools moved into bar survive host rebuild and duplicate */
  if(pbLoadMoreIO){pbLoadMoreIO.disconnect();pbLoadMoreIO=null} /* previous build's observer leaked on language switch */
  host.innerHTML=PB_SLOTS.map(([slot])=>{const label=t({banner:'banner',frame:'frame',bubble:'chatBubble',badge:'badge'}[slot]);return `
    <section class="pb2-picker pb2-panel" id="pb-panel-${slot}" role="tabpanel" aria-labelledby="pb-tab-${slot}" data-picker="${slot}" data-pb-panel="${slot}" ${slot===pbActiveTab?'':'hidden'}>
      <div class="pb2-picker-body" ${slot===pbOpenSlot?'':'hidden'}>
        <div class="pb2-picker-tools">
          <button type="button" class="pb2-search-toggle" data-slot="${slot}" aria-label="${esc(t({banner:'searchBanner',frame:'searchFrame',bubble:'searchBubble',badge:'searchBadge'}[slot]))}" aria-expanded="false" aria-controls="pbSearch-${slot}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg></button>
          <input type="search" maxlength="200" class="pb2-search" id="pbSearch-${slot}" data-slot="${slot}" value="${esc(pbQuery[slot]||'')}" placeholder="${esc(t({banner:'searchBanner',frame:'searchFrame',bubble:'searchBubble',badge:'searchBadge'}[slot]))}" aria-label="${esc(t({banner:'searchBanner',frame:'searchFrame',bubble:'searchBubble',badge:'searchBadge'}[slot]))}" autocomplete="off">
          <button type="button" class="pb2-search-close" data-slot="${slot}" aria-label="${esc(t('close'))}">✕</button>
          <select class="pb2-sort" data-slot="${slot}" aria-label="${esc(t('sort'))} ${esc(label)}">
            
            <option value="new" ${pbSort[slot]==='new'?'selected':''}>${t('sortNew')}</option>
            <option value="price-desc" ${pbSort[slot]==='price-desc'?'selected':''}>${t('sortPriceDesc')}</option>
            <option value="price-asc" ${pbSort[slot]==='price-asc'?'selected':''}>${t('sortPriceAsc')}</option>
            <option value="source-desc" ${pbSort[slot]==='source-desc'?'selected':''}>${t('sortRawDesc')}</option>
            <option value="source-asc" ${pbSort[slot]==='source-asc'?'selected':''}>${t('sortRawAsc')}</option>
            <option value="name" ${pbSort[slot]==='name'?'selected':''}>${t('sortName')}</option>
            <option value="name-desc" ${pbSort[slot]==='name-desc'?'selected':''}>${t('sortNameDesc')}</option>
          </select>
          <button type="button" class="ghost small pb2-shuffle" data-slot="${slot}" aria-label="${esc(t('shuffle'))} ${esc(label)}"><span class="pb2-shuffle-icon" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg></span><span class="pb2-shuffle-label">${t('shuffle')}</span></button>
        </div>
        <p class="pb2-sort-note" id="sortnote-${slot}" ${isSourceSort(pbSort[slot])?'':'hidden'}>${t('sourceSortNote')}</p>
        <div class="pb2-count" id="count-${slot}" role="status" aria-live="polite" aria-atomic="true"></div>
        <div class="pb2-results" id="results-${slot}"></div><button type="button" class="ghost pb2-loadmore" id="more-${slot}" hidden></button>
      </div>
    </section>`}).join('');
  const deb={};
  host.querySelectorAll('.pb2-search').forEach(inp=>inp.addEventListener('input',()=>{
    const slot=inp.dataset.slot;clearTimeout(deb[slot]);
    deb[slot]=setTimeout(()=>{cancelPickerPreload(); /* v446 preload: picker search cancels preload */pbQuery[slot]=inp.value;pbShown[slot]=PB_PAGE;pbStart[slot]=0;const r=$('#results-'+slot);if(r){r.scrollTop=0;r.style.paddingTop='0px'}renderPicker(slot)},130);
  }));
  host.querySelectorAll('.pb2-sort').forEach(sel=>sel.addEventListener('change',()=>{cancelPickerPreload(); /* v446 preload: picker sort cancels preload */pbSort[sel.dataset.slot]=sel.value;const _n=$('#sortnote-'+sel.dataset.slot);if(_n)_n.hidden=!isSourceSort(sel.value);pbShown[sel.dataset.slot]=PB_PAGE;pbStart[sel.dataset.slot]=0;renderPicker(sel.dataset.slot);syncSortWidths()}));
  host.querySelectorAll('.pb2-shuffle').forEach(b=>b.addEventListener('click',()=>randomSlot(b.dataset.slot)));
  syncSortWidths();
  host.querySelectorAll('.pb2-search-toggle').forEach(b=>b.addEventListener('click',()=>{
    const tools=b.closest('.pb2-picker-tools'),inp=tools.querySelector('.pb2-search');
    cancelPbGhostAnimations();pbSearchInstant();pbArmSearchHold();tools.classList.add('search-open');b.setAttribute('aria-expanded','true');inp.focus({preventScroll:true}); /* v406: capture scroll before dock geometry changes, hold it through IME slide */
  }));
  host.querySelectorAll('.pb2-search-close').forEach(b=>b.addEventListener('click',()=>{
    const tools=b.closest('.pb2-picker-tools'),inp=tools.querySelector('.pb2-search');
    if(inp.value){inp.value='';inp.dispatchEvent(new Event('input',{bubbles:true}))}
    cancelPbGhostAnimations();pbSearchInstant();pbSearchHoldY=null;tools.classList.remove('search-open');tools.querySelector('.pb2-search-toggle').setAttribute('aria-expanded','false');
    tools.querySelector('.pb2-search-toggle').focus({preventScroll:true});
  }));
  host.querySelectorAll('.pb2-search').forEach(inp=>inp.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&inp.closest('.pb2-picker-tools').classList.contains('search-open'))
      inp.closest('.pb2-picker-tools').querySelector('.pb2-search-close').click();
  }));
  host.querySelectorAll('.pb2-loadmore').forEach(b=>b.addEventListener('click',()=>{appendPicker(b.id.slice(5));if(b.hidden)$('#count-'+b.id.slice(5))?.setAttribute('tabindex','-1'),$('#count-'+b.id.slice(5))?.focus({preventScroll:true})}));
  host.querySelectorAll('.pb2-results').forEach(box=>box.addEventListener('scroll',()=>{const slot=box.id.slice(8);
      if(box.scrollTop<80&&pbStart[slot]>0){unwatchImgs(box);box.innerHTML='';box.style.paddingTop='0px';delete box.dataset.sig;delete box.dataset.listSig;pbStart[slot]=0;pbShown[slot]=PB_PAGE;renderPicker(slot);return}
      if(box.scrollTop<500&&pbStart[slot]>0)prependPicker(slot);if(box.scrollTop+box.clientHeight>box.scrollHeight-700)appendPicker(slot)},{passive:true}));
  /* page-flow infinite: picker grid no longer traps scroll on mobile,
     so append when the load-more button nears the viewport instead */
  if('IntersectionObserver' in window){
    pbLoadMoreIO=new IntersectionObserver(es=>{for(const en of es){if(en.isIntersecting&&!en.target.hidden)appendPicker(en.target.id.slice(5))}},{rootMargin:'700px'});
    host.querySelectorAll('.pb2-loadmore').forEach(b=>pbLoadMoreIO.observe(b));
  }
  if(document.body.dataset.pbTabsBound){syncPbTabs();return}
  document.body.dataset.pbTabsBound=1;
  $$('[data-pb-tab]').forEach(b=>b.addEventListener('click',()=>setPbTab(b.dataset.pbTab)));
  const tabNav=$('.pb2-tabs');
  if(tabNav){tabNav.addEventListener('scroll',updatePbTabsFade,{passive:true});addEventListener('resize',updatePbTabsFade,{passive:true});}
  const tabs=$$('[data-pb-tab]');
  tabs.forEach((b,i)=>b.addEventListener('keydown',e=>{
    const rtl=document.documentElement.dir==='rtl';
    let idx=null;
    if(e.key==='ArrowRight')idx=i+(rtl?-1:1);
    else if(e.key==='ArrowLeft')idx=i+(rtl?1:-1);
    else if(e.key==='Home')idx=0;
    else if(e.key==='End')idx=tabs.length-1;
    if(idx===null)return;
    e.preventDefault();
    const next=tabs[(idx+tabs.length)%tabs.length];
    setPbTab(next.dataset.pbTab); next.focus();
  }));
  syncPbTabs();
}
function syncPbPickers(){
  $$('#pbPickers .pb2-picker').forEach(sec=>{
    const open=sec.dataset.picker===pbActiveTab; /* Identity/Your set frees picker DOM+bitmaps */
    if(!open){ /* free inactive picker DOM/bitmaps; query+sort survive, tiles rebuild on return */
      const box=sec.querySelector('.pb2-results');
      if(box&&box.children.length){unwatchImgs(box);box.innerHTML='';box.style.paddingTop='0px';delete box.dataset.sig;delete box.dataset.listSig;pbStart[sec.dataset.picker]=0;pbShown[sec.dataset.picker]=PB_PAGE}
    }
    sec.querySelector('.pb2-picker-body').hidden=!open;
    sec.classList.toggle('open',open);
  });
  if(pbActiveTab===pbOpenSlot)renderPicker(pbOpenSlot);
}
/* v460: '_anim' alone false-positives animal/anime/animemo names;
   real animated art is _anim, _anim2, _anim3 before _ or . */
function pbThumbAnimated(thumb){return /_anim\d*(?:_|\.)/.test(thumb)}
function pbTile(slot,it){
  const thumb=pbThumb(slot,it), animated=it[8]||pbThumbAnimated(thumb);
  return `<button type="button" class="pb2-item ${profile[slot]===it[0]?'selected':''}" data-slot="${slot}" data-id="${esc(it[0])}" title="${esc(it[1])}" aria-pressed="${profile[slot]===it[0]}">
    <span class="pb2-thumb pb2-thumb-${slot}"><img crossorigin="anonymous" loading="lazy" decoding="async" ${animated?`class="anim anim-paused" data-anim-src="${esc(weservAnim(thumb,360))}" data-orig="${esc(thumb)}"`:`src="${esc(weserv(thumb,360))}" data-orig="${esc(thumb)}"`} alt="">${animated?'<em class="pb2-video">'+esc(t('video'))+'</em>':''}</span>
    <span class="pb2-item-name" dir="auto" style="--fit:${titleTier(it[1])}px"><bdi>${esc(it[1])}</bdi></span>${it[5]&1?'<em class="pb2-new">'+t('flagNew')+'</em>':''}
    <span class="pb2-item-price ${it[4]?'pips':''}">${priceLabel(it,true,false,'card')}</span></button>`;
}
function pbBindTiles(box){if(box.dataset.delegated)return;box.dataset.delegated=1;box.addEventListener('click',e=>{const b=e.target.closest('.pb2-item');if(!b||!box.contains(b))return;const slot=b.dataset.slot,id=b.dataset.id;if(profile[slot]===id){pbSetSlot(slot,'',false)}else pbSetSlot(slot,id)})}
const pbListCache=new Map();
function pbPickerList(slot){
  const cacheKey=slot+'|'+(pbQuery[slot]||'')+'|'+pbSort[slot]+'|'+(PB_ASSETS?1:0);
  const cached=pbListCache.get(cacheKey);
  if(cached){pbListCache.delete(cacheKey);pbListCache.set(cacheKey,cached);return cached}
  const pool=pbPool(slot), raw=(pbQuery[slot]||'').trim(); let q=norm(faQueryToEn(raw)); if(/^\d+$/.test(q))q=q.replace(/^0+(?=\d)/,'');
  let list;
  if(!q)list=pool.map(it=>[0,it]); /* v425: stopword-only picker query = empty query (unknown non-Latin still maps to zzunknownzz) */
  else{
    list=pool.map(it=>[score(it,q,false),it]).filter(x=>x[0]>=0);
    if(list.length<10)list=pool.map(it=>[score(it,q,true),it]).filter(x=>x[0]>=0);
  }
  if(pbSort[slot]==='price-asc'||pbSort[slot]==='price-desc')
    for(const x of list)x[2]=priceValue(x[1]);
  if(isSourceSort(pbSort[slot])) /* v501: exact catalog raw behaviour, no currency conversion */
    for(const x of list)x[2]=sourceSortValue(x[1],'');
  const priceCmp=dir=>(a,b)=>{const va=a[2],vb=b[2];if(va===null&&vb===null)return nameCmp(a[1],b[1]);if(va===null)return 1;if(vb===null)return -1;return dir*(va-vb)||nameCmp(a[1],b[1])};
  const by={'price-asc':priceCmp(1),
    'price-desc':priceCmp(-1),
    'source-asc':sourceCmp(1), /* v687: same raw order as catalog, ranked NFS by season/tier */
    'source-desc':sourceCmp(-1),
    'name':(a,b)=>nameCmp(a[1],b[1]),
    'name-desc':(a,b)=>nameCmp(b[1],a[1]),
    /* New (v632): this week's drop (flag bit 1) first, then search
       score, then new-to-old by id-rank recency (ids are sequential
       inside a type), name only as tie-break. Before this the order
       after the flagged drop was discounted-then-A-Z, which read as
       Name A-Z, not New. Owner 2026-12-31: raw not-for-sale items
       (placeholder price, e.g. S23 frames) stay in the picker but
       sink below every sellable item at the same score, newest
       first among themselves. */
    'new':(a,b)=>((b[1][5]&1)-(a[1][5]&1))||b[0]-a[0]||(isNotForSale(a[1])-isNotForSale(b[1]))||recencyCmp(a[1],b[1])||nameCmp(a[1],b[1])};
  if(pbSort[slot]==='name'||pbSort[slot]==='name-desc')ensureNameRank(); /* v425: New picker sort does not force the name rank */
  const result=list.sort(by[pbSort[slot]]||by.new).map(x=>x[1]);
  pbListCache.set(cacheKey,result);
  while(pbListCache.size>8)pbListCache.delete(pbListCache.keys().next().value);
  return result;
}
function pbUpdateCount(slot){
  const total=(pbLists[slot]||[]).length, shown=Math.min(pbShown[slot],total);
  const count=$('#count-'+slot);
  if(count)count.textContent=tp('itemsShowing',total,{total:fmt(total),show:fmt(shown)});
  const more=$('#more-'+slot);
  if(more){more.hidden=shown>=total;more.textContent=t('loadMore')+' ('+fmt(total-shown)+')'}
}
function pbPickerSig(slot){return (pbQuery[slot]||'')+'|'+pbSort[slot]+'|'+pbStart[slot]+'|'+pbShown[slot]+'|'+lang+'|'+(PB_ASSETS?1:0)}
function capPickerTop(slot){
  const box=$('#results-'+slot); if(!box)return;
  const cols=colsOf(box), cap=Math.max(cols,Math.floor(PB_DOM_CAP/cols)*cols);
  while(box.children.length>cap){
    /* page batches only, never rows near the viewport (see capGrid):
       the tall-viewport append used to cap the top rows while the
       count line was on screen, leaving huge empty space above the
       first tile under the 1,898 items line */
    let batch=Math.min(Math.ceil(PB_PAGE/cols)*cols,Math.ceil((box.children.length-cap)/cols)*cols,box.children.length-cols);
    if(batch<=0)break;
    const first=box.children[0], keep=box.children[batch];
    if(!first||!keep||keep.getBoundingClientRect().top>-400)break;
    const delta=keep.offsetTop-first.offsetTop;
    for(let i=0;i<batch;i++){const n=box.children[0];unwatchImgs(n);n.remove()}
    pbStart[slot]+=batch;
    box.style.paddingTop=(parseFloat(box.style.paddingTop||0)+delta)+'px';
  }
  box.dataset.sig=pbPickerSig(slot);
}
function capPickerBottom(slot){
  const box=$('#results-'+slot); if(!box)return;
  const cols=colsOf(box), cap=Math.max(cols,Math.floor(PB_DOM_CAP/cols)*cols);
  while(box.children.length>cap&&pbShown[slot]>pbStart[slot]){
    let batch=Math.min(Math.ceil(PB_PAGE/cols)*cols,Math.ceil((box.children.length-cap)/cols)*cols,box.children.length-cols);
    if(batch<=0)break;
    const firstRemoved=box.children[box.children.length-batch];
    if(firstRemoved&&firstRemoved.getBoundingClientRect().top<innerHeight+400)break;
    for(let i=0;i<batch;i++){const n=box.lastElementChild;unwatchImgs(n);n.remove()}
    pbShown[slot]-=batch;
  }
  box.dataset.sig=pbPickerSig(slot);
}
function prependPicker(slot,batches=1){
  const box=$('#results-'+slot), list=pbLists[slot];
  if(!box||!list||slot!==pbOpenSlot||pbStart[slot]<=0)return;
  const cols=colsOf(box);
  const batch=Math.min(Math.ceil(PB_PAGE/cols)*cols*batches,pbStart[slot]);
  const anchor=box.children[0], before=anchor?anchor.offsetTop:0;
  box.insertAdjacentHTML('afterbegin',list.slice(pbStart[slot]-batch,pbStart[slot]).map(it=>pbTile(slot,it)).join(''));
  pbStart[slot]-=batch;
  if(anchor)box.style.paddingTop=Math.max(0,parseFloat(box.style.paddingTop||0)-(anchor.offsetTop-before))+'px';
  if(pbStart[slot]===0)box.style.paddingTop='0px';
  pbBindTiles(box); watchAnim([...box.children].slice(0,batch)); sweepLoadedImgs(box);
  capPickerBottom(slot);
  box.dataset.sig=pbPickerSig(slot);
  pbUpdateCount(slot);
}
function renderPicker(slot){
  const box=$('#results-'+slot); if(!box||!DATA||slot!==pbOpenSlot)return;
  const listSig=(pbQuery[slot]||'')+'|'+pbSort[slot]+'|'+lang;
  if(box.dataset.listSig!==listSig){box.dataset.listSig=listSig;pbStart[slot]=0;pbShown[slot]=PB_PAGE;box.style.paddingTop='0px'}
  const sig=pbPickerSig(slot);
  if(box.dataset.sig===sig&&box.children.length&&pbLists[slot]){
    /* same tiles: only move the selected ring. Rebuilding innerHTML on
       every pick reloaded every thumbnail and made scroll jump/stick. */
    box.querySelectorAll('.pb2-item').forEach(b=>{
      const on=profile[slot]===b.dataset.id;
      b.classList.toggle('selected',on); b.setAttribute('aria-pressed',String(on));
    });
    pbUpdateCount(slot); schedulePickerPreload(slot); return;
  }
  const list=pbPickerList(slot); pbLists[slot]=list;
  box.dataset.sig=sig;
  const show=list.slice(pbStart[slot],pbShown[slot]);
  unwatchImgs(box);
  box.innerHTML=show.length?show.map(it=>pbTile(slot,it)).join(''):`<div class="pb2-no-results">${t('noResults')}</div>`;
  pbBindTiles(box); watchAnim(box); sweepLoadedImgs(box); pbUpdateCount(slot); schedulePickerPreload(slot); /* v446 preload: next picker rows */
}
function appendPicker(slot){
  const box=$('#results-'+slot), list=pbLists[slot];
  if(!box||!list||slot!==pbOpenSlot||pbShown[slot]>=list.length)return;
  const from=pbShown[slot]; pbShown[slot]=Math.min(list.length,from+PB_PAGE);
  box.insertAdjacentHTML('beforeend',list.slice(from,pbShown[slot]).map(it=>pbTile(slot,it)).join(''));
  capPickerTop(slot); /* DOM cap: top rows become padding, prepend rebuilds them */
  box.dataset.sig=pbPickerSig(slot);
  pbBindTiles(box); watchAnim([...box.children].slice(-(pbShown[slot]-from))); sweepLoadedImgs(box); pbUpdateCount(slot); schedulePickerPreload(slot); /* v446 preload: next picker rows */
}
function renderPbIdentity(){
  const ac=$('#pbAvatarClear'); if(ac)ac.hidden=!pbAvatar||pbSharedView; const ae=$('#pbAvatarEdit'); if(ae)ae.hidden=!pbAvatar||pbSharedView;
  const stars=Number.isFinite(+profile.stars)&&profile.stars!==null&&profile.stars!==''?Math.max(0,Math.min(5,Math.round(+profile.stars))):0; profile.stars=stars; /* v534: no stars by default */
  if(!/^#[0-9a-f]{6}$/i.test(profile.color||''))profile.color=PB_DEFAULT_COLOR;
  const skin=STAR_SKINS.find(([k])=>k===profile.starskin);
  const starUri=(skin&&skin[2])||PB_GOLD_STAR;
  /* v219 smooth stars: keep the same picker buttons and preview
     images in the DOM so the selected state can transition instead
     of snapping after an innerHTML rebuild. Rebuild only when the
     skin or language actually changes. */
  const starsEl0=$('#pbStars');
  if(starsEl0){
    /* v221: five persistent star nodes. Count changes (5 to 3, 5 to 1,
       1 to 5, any direction) animate every affected star with a
       stagger instead of rebuilding innerHTML, which made removed
       stars vanish instantly and snapped the centered name row. */
    if(starsEl0.children.length!==5){
      starsEl0.innerHTML=Array.from({length:5},(_,i)=>`<img class="pb2-starskin-img" style="--i:${i}" alt="" aria-hidden="true">`).join(''); /* v430 audit: container announces the count */
      starsEl0.dataset.count=String(stars);
      starsEl0.classList.add('pb2-stars-init');
      requestAnimationFrame(()=>requestAnimationFrame(()=>starsEl0.classList.remove('pb2-stars-init')));
    }
    const prev=+starsEl0.dataset.count||0, up=stars>=prev;
    /* v225 root fix (owner videos): no width or margin animation
       anywhere in the name row. Final layout is applied in one frame,
       then the whole username + stars + badge unit is FLIP-translated
       rigidly to its new centre. Username box and glyphs never resize,
       squeeze, reflow or paint a second copy, so letters cannot
       overlap. Removed stars become an absolute overlay in their old
       slots and only fade/scale; added stars fade/scale in place. */
    const nameEl=$('#pbName'), rowEl=nameEl&&nameEl.parentElement;
    const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animateStars=prev!==stars&&!reduceMotion&&starsEl0.isConnected&&rowEl;
    /* FLIP from the username's old left edge: the centred unit's
       centre is identical before and after, so centre math gives
       dx=0 and no motion. Name-left delta is the real travel. */
    const oldNameLeft=animateStars&&nameEl?nameEl.getBoundingClientRect().left:null;
    const starGap=parseFloat(getComputedStyle(starsEl0).columnGap)||0;
    const starW=starsEl0.getBoundingClientRect().height||(starsEl0.children[0]?starsEl0.children[0].getBoundingClientRect().width:0);
    if(rowEl&&rowEl._pbStarAnim){rowEl._pbStarAnim.cancel();rowEl._pbStarAnim=null;rowEl.style.transform=''}
    if(starsEl0._pbStarAnim){starsEl0._pbStarAnim.cancel();starsEl0._pbStarAnim=null}
    starsEl0.style.width=''; starsEl0.style.marginInlineStart='';
    if(nameEl){nameEl.classList.remove('pb2-name-locked');nameEl.style.width=''}
    starsEl0.dataset.count=String(stars);
    [...starsEl0.children].forEach((img,i)=>{
      const on=i<stars, was=i<prev;
      const src=cdn(starUri); if(img.getAttribute('src')!==src)img.src=src;
      img.title=skin?(skin[0]===''?t('defaultSkin'):skin[1]):t('defaultSkin'); /* v679 */
      img.style.setProperty('--d',(on!==was?(up?Math.max(0,i-prev)*10:Math.max(0,prev-1-i)*10):0)+'ms');
      img.style.insetInlineStart=(!on&&animateStars&&starW)?(i*(starW+starGap))+'px':'';
      if(animateStars&&on!==was){
        /* Seed the exact starting paint, including 0 to any count:
           full slot width from frame one, only opacity/scale move,
           so a star can never appear half-clipped while expanding. */
        img.style.opacity=on?'0':'1';
        img.style.transform=on?'translateY(1px) scale(.55)':'none';
      }
      img.classList.toggle('pb2-star-off',!on);
      img.setAttribute('aria-hidden',String(!on));
    });
    if(animateStars){
      const token=(starsEl0._pbStarToken||0)+1; starsEl0._pbStarToken=token;
      starsEl0.classList.add('pb2-stars-animating');
      rowEl.classList.add('pb2-name-row-animating');
      void starsEl0.offsetWidth; /* commit seeded star paint */
      [...starsEl0.children].forEach(img=>{img.style.opacity='';img.style.transform=''});
      const dx=oldNameLeft!==null&&nameEl?oldNameLeft-nameEl.getBoundingClientRect().left:0;
      const settle=()=>{
        if(starsEl0._pbStarToken!==token)return;
        rowEl._pbStarAnim=null; rowEl.style.transform='';
        rowEl.classList.remove('pb2-name-row-animating');
        starsEl0.classList.remove('pb2-stars-animating');
        [...starsEl0.children].forEach(img=>{img.style.insetInlineStart='';img.style.opacity='';img.style.transform=''});
      };
      if(Math.abs(dx)>.25){
        const anim=rowEl.animate([
          {transform:`translate3d(${dx}px,0,0)`},
          {transform:'translate3d(0,0,0)'}
        ],{duration:360,easing:'cubic-bezier(.22,1,.36,1)'});
        rowEl._pbStarAnim=anim;
        anim.onfinish=settle; anim.oncancel=settle;
      }else{
        const anim=starsEl0.animate([{opacity:1},{opacity:1}],{duration:360});
        starsEl0._pbStarAnim=anim;
        anim.onfinish=settle; anim.oncancel=settle;
      }
    }else if(prev!==stars||!starsEl0.classList.contains('pb2-stars-animating')){
      /* A same-count re-render during the animation must not cancel
         it or snap removed stars to width 0 mid-fade. */
      starsEl0.classList.remove('pb2-stars-animating');
      if(rowEl){rowEl.classList.remove('pb2-name-row-animating');rowEl.style.transform=''}
      [...starsEl0.children].forEach(img=>{img.style.insetInlineStart='';img.style.opacity='';img.style.transform=''});
    }
    starsEl0.setAttribute('aria-label',t('editSlot',{name:t('stars')})+': '+fmt(stars));
  }
  const starPicker=$('#pbStarPicker');
  if(starPicker){
    const pickSig=starUri+'|'+lang;
    if(starPicker.dataset.sig!==pickSig||!starPicker.children.length){
      starPicker.dataset.sig=pickSig;
      starPicker.innerHTML=[0,1,2,3,4,5].map(n=>`<button type="button" class="pb2-star-btn ${n===stars?'active':''}" data-stars="${n}" role="radio" tabindex="${n===stars?0:-1}" aria-checked="${n===stars}" aria-label="${n} ${t('stars')}"><span class="pb2-star-preview">${n===0?`<span class="pb2-star-none">${t('none')}</span>`:Array.from({length:n},(_,i)=>`<img style="--i:${i}" src="${esc(cdn(starUri))}" alt="">`).join('')}</span><span class="pb2-star-count">${n}</span></button>`).join('');
      starPicker.querySelectorAll('.pb2-star-btn').forEach(b=>b.onclick=()=>{const n=+b.dataset.stars;if(n===profile.stars||pbGuardShared())return;pbPushHistory();profile.stars=n;renderProfile()});
    }else{
      starPicker.querySelectorAll('.pb2-star-btn').forEach(b=>{
        const on=+b.dataset.stars===stars;
        b.classList.toggle('active',on); b.setAttribute('aria-checked',String(on)); b.tabIndex=on?0:-1;
      });
    }
  }
  const skinPicker=$('#pbStarSkinPicker');
  if(skinPicker){
    /* Rebuild only on language change; rebuilding on every star-count
       click stole frames from the star animation. */
    if(skinPicker.dataset.sig!==lang||!skinPicker.children.length){
      skinPicker.dataset.sig=lang;
      skinPicker.innerHTML=STAR_SKINS.map(([k,name,uri])=>`<button type="button" class="pb2-starskin-btn ${profile.starskin===k?'active':''}" data-starskin="${k}" role="radio" tabindex="${profile.starskin===k?0:-1}" aria-checked="${profile.starskin===k}" title="${esc(k===''?t('defaultSkin'):name)}">${uri?`<img src="${cdn(uri)}" alt="">`:'<span class="pb2-default-star">★</span>'}<span>${k===''?t('defaultSkin'):esc(name)}</span></button>`).join('');
      skinPicker.querySelectorAll('.pb2-starskin-btn').forEach(b=>b.onclick=e=>{e.stopPropagation();if(b.dataset.starskin!==profile.starskin&&!pbGuardShared()){pbPushHistory();profile.starskin=b.dataset.starskin;renderProfile()}pbCloseIdentityPop('pbStarSkinPop','pbStarSkinToggle');$('#pbStarSkinToggle')?.focus({preventScroll:true})});
    }else{
      skinPicker.querySelectorAll('.pb2-starskin-btn').forEach(b=>{
        const on=b.dataset.starskin===profile.starskin;
        b.classList.toggle('active',on); b.setAttribute('aria-checked',String(on)); b.tabIndex=on?0:-1;
      });
    }
  }
  const skinName=$('#pbStarSkinName'); if(skinName)skinName.textContent=skin?(skin[0]===''?t('defaultSkin'):skin[1]):t('defaultSkin');
  const skinIcon=$('#pbStarSkinIcon'); if(skinIcon&&skinIcon.getAttribute('src')!==cdn(starUri))skinIcon.src=cdn(starUri);
  const bioIn=$('#pbBio'); if(bioIn&&document.activeElement!==bioIn)bioIn.value=profile.bio||'';
  const curColor=String(profile.color||PB_DEFAULT_COLOR).toLowerCase();
  const colorsBox=$('#pbColors');if(colorsBox){colorsBox.setAttribute('role','radiogroup');colorsBox.setAttribute('aria-label',t('idColor'))} /* v663 roving tabindex, one tab stop */
  if(colorsBox){
    const cols=PB_COLORS.filter(([n,c])=>!pbColorQuery||n.toLowerCase().includes(pbColorQuery)||String(c).toLowerCase().includes(pbColorQuery));
    const sig=pbColorQuery+'|'+PB_COLORS.length+'|'+lang;
    if(colorsBox.dataset.sig===sig&&colorsBox.children.length){
      /* same list: update selection in place. Rebuilding innerHTML here
         detached the clicked button, so the document outside-click handler
         saw e.target outside #pbColorPop and closed the palette, and the
         palette scroll position reset on every pick. */
      colorsBox.querySelectorAll('.pb2-color').forEach(b=>{
        const on=String(b.dataset.color).toLowerCase()===curColor&&(!profile.colorName||b.dataset.name===profile.colorName);
        b.classList.toggle('active',on); b.setAttribute('aria-checked',String(on)); b.tabIndex=on?0:-1;
      });
    }else{
    colorsBox.dataset.sig=sig;
    const groups=new Map();
    for(const entry of cols){const g=entry[0].includes(' - ')?entry[0].split(' - ')[0]:'Default';if(!groups.has(g))groups.set(g,[]);groups.get(g).push(entry)}
    colorsBox.innerHTML=cols.length?[...groups].map(([group,list])=>`<div class="pb2-color-group"><h4>${esc(group)}</h4><div class="pb2-color-grid">${list.map(([name,col])=>{const short=name==='Default White'?t('defaultWhite'):(name.includes(' - ')?name.split(' - ').slice(1).join(' - '):name);const disp=name==='Default White'?t('defaultWhite'):name;const on=curColor===String(col).toLowerCase()&&(!profile.colorName||name===profile.colorName);return /* duplicate hexes: name decides */ `<button type="button" class="pb2-color ${on?'active':''}" data-color="${esc(col)}" data-name="${esc(name)}" title="${esc(disp)} ${esc(col)}" aria-label="${t('idColor')} ${esc(disp)}" role="radio" aria-checked="${on}" tabindex="${on?0:-1}"><span class="pb2-color-dot" style="background:${esc(col)}"></span><span class="pb2-color-name">${esc(short)}</span></button>`}).join('')}</div></div>`).join('')
      :`<div class="pb2-no-results">${t('noResults')}</div>`;
    colorsBox.querySelectorAll('.pb2-color').forEach(b=>b.onclick=e=>{
      e.stopPropagation();
      const cur=String(profile.color||PB_DEFAULT_COLOR).toLowerCase();
      if((String(b.dataset.color).toLowerCase()!==cur||profile.colorName!==b.dataset.name)&&!pbGuardShared()){pbPushHistory();profile.color=b.dataset.color;profile.colorName=b.dataset.name}
      renderProfile(); /* stay open: live preview, close on outside/Esc/toggle */
    });
    }
  }
  if(colorsBox&&colorsBox.querySelector('.pb2-color')&&!colorsBox.querySelector('.pb2-color[tabindex="0"]'))colorsBox.querySelector('.pb2-color').tabIndex=0; /* v663 filtered-out selection keeps one tab stop */
  const cur=PB_COLORS.find(([n,c])=>String(c).toLowerCase()===curColor&&(!profile.colorName||n===profile.colorName))||PB_COLORS.find(([,c])=>String(c).toLowerCase()===curColor);
  const colorName=$('#pbColorName'); if(colorName){colorName.textContent=cur?(cur[0]==='Default White'?t('defaultWhite'):(cur[0].includes(' - ')?cur[0].split(' - ').slice(1).join(' - '):cur[0])):(profile.color||PB_DEFAULT_COLOR);colorName.title=cur?cur[0]:'';colorName.style.color=pbLabelColor(curColor)}
  const colorHex=$('#pbColorHex'); if(colorHex)colorHex.textContent=curColor;
  const sw=$('#pbColorSwatch'); if(sw)sw.style.background=profile.color||PB_DEFAULT_COLOR;
  const pbNameEl=$('#pbName');pbNameEl.textContent=pbUser||PB_DEFAULT_USER;pbNameEl.setAttribute('aria-label',t('editSlot',{name:t('username')})+': '+(pbUser||PB_DEFAULT_USER));pbNameEl.style.color=profile.color||PB_DEFAULT_COLOR;
  const un=$('#pbUsername'); if(un&&document.activeElement!==un)un.value=pbUser||'';const uc=$('#pbUsernameCount');if(uc)uc.textContent=fmt(pbTextLen(pbUser||''))+'/'+fmt(PB_USERNAME_MAX);const bc=$('#pbBioCount');if(bc)bc.textContent=fmt(pbTextLen(profile.bio||''))+'/'+fmt(PB_BIO_MAX);
  syncSharedReadonly(); /* rebuilt star/skin/color buttons inherit the shared lock */
}
let lastFrameSig='', lastBannerSig='', lastBadgeSig='';
/* Shuffle flicker fix: decode the incoming art before swapping it in,
   so the old frame/banner/badge stays painted until the new one is
   ready. A token per container makes rapid Shuffle clicks land on the
   last pick only. First paint (empty container) swaps immediately. */
const pbArtTokens=new WeakMap();
/* v658: an uploaded animated avatar is a direct blob:/data: src, so it
   kept animating under reduced-motion/saver while every catalog layer
   froze. Freeze its first frame to a still (display only; exports
   still read the original avatar bytes). Failure leaves it as-is. */
function pbMaybeFreezeAvatar(root){
  if(!animStill()||!pbEffectiveAvatar())return;
  const img=root&&root.querySelector&&root.querySelector('img.pb2-avatarImg');
  if(!img||img.dataset.pbFrozen)return;
  const freeze=()=>{if(img.dataset.pbFrozen||!img.naturalWidth)return;
    try{const scale=Math.min(1,512/img.naturalWidth),cv=document.createElement('canvas');
      cv.width=Math.max(1,Math.round(img.naturalWidth*scale));cv.height=Math.max(1,Math.round(img.naturalHeight*scale));
      cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
      img.src=cv.toDataURL('image/png');img.dataset.pbFrozen='1';cv.width=0;cv.height=0}catch{}};
  if(img.complete&&img.naturalWidth)freeze();else img.addEventListener('load',freeze,{once:true});
}
function pbSwapArt(el,html,srcs){
  if(!el)return;
  const token=(pbArtTokens.get(el)||0)+1; pbArtTokens.set(el,token);
  /* v250 refresh: boot script already painted the saved art; swapping
     in an identical img would restart the animation and blank it. */
  const bootImg=el.querySelector('img[data-boot-art]');
  if(bootImg&&(srcs||[]).includes(bootImg.dataset.bootArt)){
    if(html.includes('class="anim')){bootImg.classList.add('anim');bootImg.dataset.animSrc=bootImg.dataset.bootArt;bootImg.dataset.prio='1';if(bootImg.getAttribute('src')&&bootImg.getAttribute('src')!==bootImg.dataset.bootArt)bootImg.dataset.poster='1';else if(bootImg.complete&&bootImg.naturalWidth)bootImg.dataset.animReady=bootImg.dataset.bootArt;watchAnim(el);pbMaybeFreezeAvatar(el)} /* v409: never remove the boot src, that blanked the saved animated banner on refresh/scroll */
    return}
  const apply=()=>{if(pbArtTokens.get(el)===token){el.classList.remove('pb-reserve');el.innerHTML=html;watchAnim(el);pbMaybeFreezeAvatar(el)}};
  let urls=(srcs||[]).filter(Boolean);
  if(html.includes('class="anim')&&animStill())
    urls=urls.map(u=>weservStatic(u)).filter(Boolean); /* preload poster, never full animation in saver/reduced */
  if(!urls.length||!el.querySelector('img')){apply();return}
  /* v409: animated preview html already carries a visible static
     poster, so apply in the same frame. Waiting for the multi-MB
     animation decode left the old/empty Banner label painted and
     the expensive pick looked unapplied. Other art keeps the
     decode-first swap, capped so a stalled file cannot pin it. */
  if(html.includes('data-prio="1"')){apply();return}
  Promise.race([
    Promise.all(urls.map(u=>new Promise(res=>{
      const im=new Image(); im.fetchPriority='high';
      im.onload=()=>{(im.decode?im.decode().catch(()=>{}):Promise.resolve()).then(res)};
      im.onerror=res; im.src=u;
    }))),
    new Promise(res=>setTimeout(res,600))
  ]).then(apply);
}
function renderProfile(){
  if(!DATA)return;
  buildPbPickers();
  const tt={c:0,p:0};
  for(const [key] of PB_SLOTS)addItemToTotals(tt,byId.get(profile[key]));
  const skinItem=starSkinItem(); if(profile.stars>0)addItemToTotals(tt,skinItem);
  let c=tt.c,p=tt.p;
  const setValHtml=`${t('setValue')} <img class="curIcon" src="assets/coin.png" alt=""> ${fmt(c)} ${t('coins')} · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(p)} ${t('pips')}`;const pill=$('#pbSetValuePill');if(pill&&pill.innerHTML!==setValHtml)pill.innerHTML=setValHtml; /* v410: no duplicate icon announcement, no live-region rewrite on unrelated edits */
  const banner=byId.get(profile.banner), frame=byId.get(profile.frame), badge=byId.get(profile.badge);
  const bannerAsset=banner?pbAsset('banner',banner[0]):null;
  const bannerSig=banner?banner[0]+'|'+(bannerAsset?cdn(bannerAsset[0]):imgUrl(banner)):'none|'+lang;
  if(bannerSig!==lastBannerSig){ /* rewriting innerHTML restarted animated banner/frame (GIF avatar included) on every render */
    lastBannerSig=bannerSig;
    const bannerUrl=banner?(bannerAsset?cdn(bannerAsset[0]):imgUrl(banner)):'';
    const bannerPoster=banner&&banner[8]?(weservStatic(bannerUrl)||(animStill()?'':bannerUrl)):bannerUrl; /* v567 F-01: saver/reduced + proxy down = no animated original as poster */
    pbSwapArt($('#pbBanner'),banner
      ?`<img decoding="async" ${banner[8]?`class="anim${bannerPoster?'':' anim-paused'}" data-prio="1" data-poster="1" fetchpriority="high" data-anim-src="${esc(bannerUrl)}"${bannerPoster?` src="${esc(bannerPoster)}"`:``}`:`fetchpriority="high" src="${esc(bannerUrl)}"`} alt="">`
      :`<span>${t('banner')}</span>`,banner?[bannerUrl]:[]);
  }
  const frameAsset=frame?pbAsset('frame',frame[0]):null;
  const layer=frameAsset?(frameAsset[2]||'over'):'over';
  const frameSig=(frame?frame[0]+'|'+(frameAsset?cdn(frameAsset[0]):imgUrl(frame))+'|'+layer:'none')+'|avatar:'+(pbSharedView?'shared-default':pbAvatarVer)+(pbEffectiveAvatar()?'|motion:'+(animStill()?'still':'anim'):''); /* v658 freeze follows reduced-motion/saver */
  if(frameSig!==lastFrameSig){
    lastFrameSig=frameSig;
    const avatarHtml=`<img class="pb2-avatarImg" decoding="async" src="${esc(pbEffectiveAvatar()||PB_DEFAULT_AVATAR)}" alt="">`;
    const frameHtml=frame?`<img class="pb2-frameImg" decoding="async" fetchpriority="high" src="${esc(frameAsset?cdn(frameAsset[0]):imgUrl(frame))}" alt="">`:'';
    pbSwapArt($('#pbFrame'),layer==='under'?frameHtml+avatarHtml:avatarHtml+frameHtml,
      [frame?(frameAsset?cdn(frameAsset[0]):imgUrl(frame)):'',pbEffectiveAvatar()||PB_DEFAULT_AVATAR]);
  }
  const badgeAsset=badge?pbAsset('badge',badge[0]):null;
  const badgeSig=badge?badge[0]+'|'+(badgeAsset?cdn(badgeAsset[0]):imgUrl(badge)):'none';
  if(badgeSig!==lastBadgeSig){
    lastBadgeSig=badgeSig;
    const badgeUrl=badge?(badgeAsset?cdn(badgeAsset[0]):imgUrl(badge)):'';
    const badgePoster=badge&&badge[8]?(weservStatic(badgeUrl)||(animStill()?'':badgeUrl)):badgeUrl;
    pbSwapArt($('#pbBadgeArt'),badge
      ?(badge[8]?`<img decoding="async" class="pb2-badgeImg anim${badgePoster?'':' anim-paused'}" data-prio="1" data-poster="1" fetchpriority="high" data-anim-src="${esc(badgeUrl)}"${badgePoster?` src="${esc(badgePoster)}"`:''} alt="" title="${esc(badge[1])}">`:`<img decoding="async" class="pb2-badgeImg" fetchpriority="high" src="${esc(badgeUrl)}" alt="" title="${esc(badge[1])}">`):'',
      badge?[badgeAsset?cdn(badgeAsset[0]):imgUrl(badge)]:[]);
  }
  /* v250: remember exact preview art so the boot script can preload
     and paint it on refresh before data loads, no blank banner. */
  if(!pbSharedView)try{store.set('plato-pb-preview-art',{bannerAnim:banner?!!banner[8]:false,banner:banner?(bannerAsset?cdn(bannerAsset[0]):imgUrl(banner)):'',frame:frame?(frameAsset?cdn(frameAsset[0]):imgUrl(frame)):'',badge:badge?(badgeAsset?cdn(badgeAsset[0]):imgUrl(badge)):'',stars:profile.stars,badgeOn:!!badge,bubbleOn:!!profile.bubble,user:pbUser||PB_DEFAULT_USER,color:profile.color||PB_DEFAULT_COLOR,bio:profile.bio||''})}catch(e){}
  renderPbIdentity();
  renderPbBubble();
  syncPbTabs();
  /* v559 Your set stage 1 only: larger thumb, slot+name+price stacked,
     explicit Change/Choose and Remove, empty hint. Total stays in normal
     flow (no sticky overlap); buttons/error/banner are later stages. */
  const pbSetEmpty=!PB_SLOTS.some(([key])=>profile[key])&&!(profile.starskin&&skinItem);
  const pbSummaryRow=(slot,label,it,clearCls,clearAttr)=>`<div class="pb2-summary-row${it?'':' is-empty'}" data-summary-slot="${slot}"><span class="pb2-summary-thumb">${it?(it[8]?`<img loading="lazy" decoding="async" alt="" class="anim anim-paused" crossorigin="anonymous" data-anim-src="${esc(thumbUrl(it,180))}" data-orig="${esc(imgUrl(it))}">`:`<img loading="lazy" decoding="async" alt="" src="${esc(thumbUrl(it,288))}" data-orig="${esc(imgUrl(it))}">`):'<span class="pb2-summary-plus" aria-hidden="true">+</span>'}</span><span class="pb2-summary-main"><span class="pb2-summary-slot">${label}</span><strong dir="auto">${it?'<bdi>'+esc(it[1])+'</bdi>':t('none')}</strong><span class="pb2-summary-price ${it&&it[4]?'pips':''}">${it?priceLabel(it):''}</span></span><span class="pb2-summary-actions"><button type="button" class="pb2-summary-go pb2-summary-change" aria-label="${esc(it?t('change'):t('choose'))}: ${esc(label)}${it?': '+esc(it[1]):''}">${it?t('change'):t('choose')}</button>${it?`<button type="button" class="${clearCls} pb2-summary-remove" ${clearAttr} aria-label="${esc(t('remove'))}: ${esc(it[1])}">${t('remove')}</button>`:''}</span></div>`;
  unwatchImgs($('#pbSummary')); $('#pbSummary').innerHTML=(pbSetEmpty?`<p class="pb2-summary-hint">${t('setEmptyHint')}</p>`:'')+PB_SLOTS.map(([key])=>{
    const it=byId.get(profile[key]);
    return pbSummaryRow(key,t({banner:'banner',frame:'frame',bubble:'chatBubble',badge:'badge'}[key]),it,'pb2-clear-slot',`data-slot="${key}"`);
  }).join('')+(profile.starskin&&skinItem?pbSummaryRow('identity',t('starSkin'),skinItem,'pb2-clear-skin',''):'')+`<div class="pb2-summary-row total"><span></span><span>${t('total')}</span><strong></strong><span class="pb2-total-value"><span class="pb2-total-part"><img class="curIcon" src="assets/coin.png" alt="${t('coins')}"><span>${fmt(c)}</span><span>${t('coins')}</span></span><span class="pb2-total-dot" aria-hidden="true">·</span><span class="pb2-total-part"><img class="curIcon" src="assets/pip.png" alt="${t('pips')}"><span>${fmt(p)}</span><span>${t('pips')}</span></span></span><span></span></div>`;
  watchAnim($('#pbSummary'));scheduleAnim();
  $$('#pbSummary .pb2-clear-slot').forEach(b=>b.onclick=e=>{e.stopPropagation();const slot=b.dataset.slot;pbSetSlot(slot,'',false);document.querySelector('[data-pb-tab="'+slot+'"]')?.focus({preventScroll:true})});
  const clearSkin=$('#pbSummary .pb2-clear-skin');if(clearSkin)clearSkin.onclick=e=>{e.stopPropagation();if(pbGuardShared())return;pbPushHistory();profile.starskin='';renderProfile();document.querySelector('[data-pb-tab="identity"]')?.focus({preventScroll:true})};
  /* v530 audit P2-01: no nested interactive. Row is plain, label is a
     real button (native Enter/Space), clear is its sibling; whole-row
     mouse tap still navigates. */
  $$('#pbSummary [data-summary-slot]').forEach(row=>{row.onclick=e=>{if(e.target.closest('button'))return;setPbTab(row.dataset.summarySlot)}});
  $$('#pbSummary .pb2-summary-go').forEach(b=>b.onclick=e=>{e.stopPropagation();setPbTab(b.closest('[data-summary-slot]').dataset.summarySlot)});
  renderSharedBar();
  if(!pbSharedView){const okSave=store.set('plato-profile',profile);if(okSave){renderProfile._warned=false;store.set('plato-profile-local-sig',pbParams())}else if(!renderProfile._warned){renderProfile._warned=true;toast(t('saveFailed'))}} /* v532 audit P3: warn again after a later failure, sig only on success */
  syncPreviewHotspotLabels(); /* v694 P2-09: labels carry current values */
  pbSyncHash();
}
let pbPreviewRO=null;
function watchPbPreview(){
  const wrap=$('.pb2-preview-wrap'); if(!wrap||pbPreviewRO)return;
  const tabs=$('.pb2-tabs');
  const set=()=>{document.documentElement.style.setProperty('--pb-preview-h',wrap.offsetHeight+'px'); /* v545 exact, see app-views */
    if(tabs&&!pbCompact){document.documentElement.style.setProperty('--pb-tabs-h',tabs.offsetHeight+'px');
      document.documentElement.style.setProperty('--pb-tabs-full-h',tabs.offsetHeight+'px')}};
  set(); pbPreviewRO=new ResizeObserver(set); pbPreviewRO.observe(wrap);
  if(tabs)pbPreviewRO.observe(tabs); /* sticky search/sort sits under the glass tabs */
}
function openProfile(){
  if(!DATA)return;
  watchPbPreview();
  loadPbColors();
  renderProfile();
  document.body.classList.add('profile-ready');
  if(!PB_ASSETS)loadPbAssets().then(d=>{
    const old=$('#pbAssetsError'); if(old)old.remove();
    if(d){if(state.view==='profile')renderProfile();return}
    if(state.view!=='profile')return;
    const box=document.createElement('div');box.id='pbAssetsError';box.className='error-card';box.setAttribute('role','alert');
    box.innerHTML=`<svg class="load-error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg><span>${t('loadFailed')}</span><button type="button" class="primary" id="pbAssetsRetry">${t('retry')}</button>`;
    $('.pb2-layout')?.before(box);
    box.querySelector('#pbAssetsRetry')?.addEventListener('click',()=>openProfile());
  });
}
function randomSlot(slot){
  const pool=pbPool(slot); if(!pool.length)return;
  let it=pool[Math.floor(Math.random()*pool.length)];
  if(pool.length>1&&it[0]===profile[slot])it=pool[(pool.indexOf(it)+1)%pool.length];
  pbSetSlot(slot,it[0]);
}
/* --- PNG export: full in-game card, real assets --- */
function roundRectPath(x,px,py,w,h,r){
  x.beginPath();
  if(x.roundRect){x.roundRect(px,py,w,h,r);return}
  const rr=Array.isArray(r)?r:[r,r,r,r]; /* older Safari: manual corners */
  x.moveTo(px+rr[0],py);x.lineTo(px+w-rr[1],py);x.arcTo(px+w,py,px+w,py+rr[1],rr[1]);
  x.lineTo(px+w,py+h-rr[2]);x.arcTo(px+w,py+h,px+w-rr[2],py+h,rr[2]);
  x.lineTo(px+rr[3],py+h);x.arcTo(px,py+h,px,py+h-rr[3],rr[3]);
  x.lineTo(px,py+rr[0]);x.arcTo(px,py,px+rr[0],py,rr[0]);x.closePath();
}
const firstStrongDir=s=>{const m=String(s||'').match(/[A-Za-z\u00C0-\u024F]|[\u0590-\u08FF]/);return m&&/[\u0590-\u08FF]/.test(m[0])?'rtl':'ltr'};
async function pbExportScene(onProgress,weight,signal){ /* v671 cancel */ /* v669 progress: layer loads fill 0..weight */
  /* v425: without profile-assets the frame/bubble/badge would fall
     back to flat catalog previews and silently export a wrong PNG. */
  if(!PB_ASSETS&&(profile.banner||profile.frame||profile.bubble||profile.badge))
    return{missing:t('profile')};
  const snapProfile={...profile,bio:pbClip(profile.bio,PB_BIO_MAX)},snapUser=pbCleanUsername(pbUser),snapAvatar=pbEffectiveAvatar();
  /* v634: the PNG is the preview card itself, drawn in the preview's
     own cqw geometry (u = 1cqw) at 1800px wide. The old export used
     its own layout: 900x880 canvas, name-row icons ~31% larger than
     preview, bubble 2.7cqw too high, square corners, flat black body
     and a footer line the preview never shows, so the download did
     not look like the preview and upscaled soft on phones. Card
     height 93.28cqw = banner 36 + frame 37.52-13.64 overlap + .31
     margin - .39 name margin + 6.67 name row + 3.29 bubble margin +
     18.52 bubble + 5 body padding. Animated art exports its first
     frame; a PNG cannot carry the preview animation. */
  const load=async u=>{if(!u||(typeof signal!=='undefined'&&signal?.aborted))return null; /* v671 */const once=src=>new Promise(r=>{const im=new Image();let done=false;const fin=v=>{if(!done){done=true;clearTimeout(timer);r(v)}};const timer=setTimeout(()=>fin(null),10000);im.crossOrigin='anonymous';im.onload=()=>fin(im);im.onerror=()=>fin(null);im.src=src});let im=await once(u);if(im)return im;try{const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),10000);if(typeof signal!=='undefined'&&signal)signal.addEventListener('abort',()=>ctl.abort(),{once:true});const res=await fetch(u,{mode:'cors',signal:ctl.signal}); /* v671 */if(!res.ok){clearTimeout(timer);return null}const blob=await res.blob();clearTimeout(timer);const url=URL.createObjectURL(blob);try{im=await once(url)}finally{URL.revokeObjectURL(url)}return im}catch{return null}}; /* v425: a stalled image must not pin the download button forever */
  const assetUrl=(slot,id,preview=false)=>{const a=pbAsset(slot,id);const it=byId.get(id);return a?cdn(preview?(a[1]||a[0]):a[0]):(it?imgUrl(it):null)};
  /* v537 audit G6: every layer load starts together (Promise.all) and
     overlaps the font wait; serial awaits made worst-case export the
     SUM of seven 10s timeouts. Draw order and missing-layer priority
     below are unchanged from the serial version. */
  const pngStars=Math.max(0,Math.min(5,+snapProfile.stars||0));
  const pngSkin=STAR_SKINS.find(([k])=>k===snapProfile.starskin);
  let loadedLayers=0;const track=pr=>Promise.resolve(pr).then(v=>{loadedLayers++;if(onProgress)onProgress(loadedLayers/7*(weight||40));return v});
  const loadsP=Promise.all([
    track(load(assetUrl('banner',snapProfile.banner))),
    track(load(assetUrl('frame',snapProfile.frame))),
    track(load(snapAvatar||PB_DEFAULT_AVATAR)),
    track(pngStars?load(cdn((pngSkin&&pngSkin[2])||PB_GOLD_STAR)):null),
    track(load(assetUrl('badge',snapProfile.badge))),
    track(snapProfile.bubble?load(assetUrl('bubble',snapProfile.bubble,true)):null),
    track(load(assetUrl('bubble',snapProfile.bubble)))]);
  try{await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,3000))])}catch{}
  const [bannerIm,frameIm,avatarIm,sim,badgeIm,miniIm,bubbleIm]=await loadsP;
  let missing='';
  if(snapProfile.banner&&!bannerIm)missing=t('banner');
  else if(snapProfile.frame&&!frameIm)missing=t('frame');
  else if(!avatarIm)missing=snapAvatar?t('uploadAvatar'):t('avatar');
  else if(pngStars&&!sim)missing=t('stars');
  else if(snapProfile.badge&&!badgeIm)missing=t('badge');
  else if(snapProfile.bubble&&!miniIm)missing=t('chatBubble');
  else if(snapProfile.bubble&&!bubbleIm)missing=t('chatBubble');
  const urls={banner:assetUrl('banner',snapProfile.banner),frame:assetUrl('frame',snapProfile.frame),avatar:snapAvatar||PB_DEFAULT_AVATAR,badge:assetUrl('badge',snapProfile.badge),mini:snapProfile.bubble?assetUrl('bubble',snapProfile.bubble,true):null,bubble:assetUrl('bubble',snapProfile.bubble)};
  return{snapProfile,snapUser,snapAvatar,avatarBlob:snapAvatar?(pbAvatarBlob||dataUrlToBlob(snapAvatar)):null,pngStars,missing,urls,ims:{banner:bannerIm,frame:frameIm,avatar:avatarIm,star:sim,badge:badgeIm,mini:miniIm,bubble:bubbleIm}};
}
/* v636: one card renderer for PNG + video. No set-value pill in
   downloads (owner: pill stays preview-only). ims values may be
   HTMLImageElement (PNG) or ImageBitmap frames (video). */
function pbDrawCard(x,W,scene,ims){
  const u=W/100,H=Math.round(93.28*u);
  const {snapProfile,snapUser,pngStars}=scene;
  x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';
  const drawCover=(im,dx,dy,dw,dh)=>{
    const iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height;
    const scale=Math.max(dw/iw,dh/ih), sw=dw/scale, sh=dh/scale;
    x.drawImage(im,(iw-sw)/2,(ih-sh)/2,sw,sh,dx,dy,dw,dh);
  };
  const drawContain=(im,dx,dy,dw,dh)=>{ /* preview uses object-fit:contain; stretching distorted non-square art */
    const iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height;
    const scale=Math.min(dw/iw,dh/ih), w=iw*scale, h=ih*scale;
    x.drawImage(im,dx+(dw-w)/2,dy+(dh-h)/2,w,h);
  };
  /* card shell: 7cqw radius, black body with the preview radial glow */
  x.save();roundRectPath(x,0,0,W,H,7*u);x.clip();
  x.fillStyle='#000';x.fillRect(0,0,W,H);
  const glow=x.createRadialGradient(W/2,36*u,0,W/2,36*u,70*u);
  glow.addColorStop(0,'rgba(255,255,255,.055)');glow.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=glow;x.fillRect(0,36*u,W,H-36*u);
  if(ims.banner)drawCover(ims.banner,0,0,W,36*u);
  else{const g=x.createLinearGradient(0,0,W,36*u);g.addColorStop(0,'#232329');g.addColorStop(1,'#17171c');
    x.fillStyle=g;x.fillRect(0,0,W,36*u);
    x.fillStyle='#9a9aa3';x.textAlign='center';x.textBaseline='middle';
    x.font=`400 ${3.4*u}px Inter,Vazirmatn,"Noto Sans Arabic",sans-serif`;
    x.fillText(t('banner'),W/2,18*u);}
  const frameSize=37.52*u,fx=(W-frameSize)/2,fy=22.36*u; /* v366: 30.4% pfp on banner, 69.6% below */
  const avatarSize=26.13*u,ax=(W-avatarSize)/2,ay=fy+(frameSize-avatarSize)/2;
  const frameAsset=pbAsset('frame',snapProfile.frame);
  const layer=frameAsset?(frameAsset[2]||'over'):'over';
  const drawAvatar=()=>{ /* GIF avatar: canvas draws first frame */
    x.save();x.beginPath();x.arc(W/2,ay+avatarSize/2,avatarSize/2,0,Math.PI*2);x.clip();
    if(ims.avatar)drawCover(ims.avatar,ax,ay,avatarSize,avatarSize);
    else{x.fillStyle='#1b1b20';x.fillRect(ax,ay,avatarSize,avatarSize)}
    x.restore();
  };
  if(layer==='under'&&ims.frame)drawContain(ims.frame,fx,fy,frameSize,frameSize);
  drawAvatar();
  if(layer!=='under'&&ims.frame)drawContain(ims.frame,fx,fy,frameSize,frameSize);
  /* name row: preview 5.8cqw/600, icons 4.75cqw, gaps 1/.75cqw,
     row centre 63.14cqw; shrink as one unit only if it overflows */
  const name=snapUser||PB_DEFAULT_USER,stars=pngStars,nameCy=63.14*u;
  let k=1,nameW=0,starsW=0,badgeW=0,miniW=0,groupW=0;
  for(;;){
    x.font=`600 ${5.8*u*k}px Inter,Vazirmatn,"Noto Sans Arabic",sans-serif`;
    nameW=x.measureText(name).width;
    starsW=ims.star&&stars?(stars*4.75+(stars-1)*.25)*u*k:0;
    badgeW=ims.badge?4.75*u*k:0; miniW=ims.mini?4.75*u*k:0;
    groupW=nameW+(starsW?1*u*k+starsW:0)+(badgeW?.75*u*k+badgeW:0)+(miniW?.75*u*k+miniW:0);
    if(groupW<=92*u||k<=.45)break;
    k-=.03;
  }
  x.fillStyle=snapProfile.color||PB_DEFAULT_COLOR;x.direction=firstStrongDir(name);
  x.textAlign='left';x.textBaseline='middle';
  let sx=(W-groupW)/2;
  x.fillText(name,sx,nameCy); sx+=nameW;
  if(starsW){sx+=1*u*k;for(let i=0;i<stars;i++){drawContain(ims.star,sx,nameCy-2.375*u*k,4.75*u*k,4.75*u*k);sx+=5*u*k}sx-=.25*u*k}
  if(ims.badge){sx+=.75*u*k;drawContain(ims.badge,sx,nameCy-2.375*u*k,badgeW,badgeW);sx+=badgeW}
  if(ims.mini){sx+=.75*u*k;drawContain(ims.mini,sx,nameCy-2.375*u*k,miniW,miniW)}
  x.textAlign='center';
  const bioText=snapProfile.bio||sampleBio();
  const bw=88*u,bh2=18.52*u,bx=(W-bw)/2,by=69.76*u; /* v372 fixed wider Plato bubble 88% x 18.52cqw */
  if(ims.bubble)drawNineSlice(x,ims.bubble,bx,by,bw,bh2);
  else{x.fillStyle='#232329';roundRectPath(x,bx,by,bw,bh2,4.5*u);x.fill()}
  const bubbleAsset=pbAsset('bubble',snapProfile.bubble);
  x.fillStyle=bubbleAsset?(bubbleAsset[2]||'#ffffff'):'#EAE8EF'; /* owner: default bio text exact #EAE8EF */
  /* direction from the drawn text: empty bio draws the fa/ar sample */
  x.direction=firstStrongDir(bioText);
  /* Preview bubble text is fixed 4.59cqw, balanced wrap, two-line
     clamp with ellipsis; export now matches instead of shrinking. */
  const seg=window.Intl&&Intl.Segmenter?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
  const graphemesOf=w=>seg?[...seg.segment(w)].map(z=>z.segment):[...w];
  const bioPx=4.59*u,maxW=bw*.81;
  x.font=`400 ${bioPx}px Roboto,Vazirmatn,"Noto Sans Arabic",Arial,sans-serif`;
  const words=bioText.split(/\s+/).filter(Boolean);
  let lines=[];let line='';
  const pushWord=w=>{
    const next=line?line+' '+w:w;
    if(line&&x.measureText(next).width>maxW){lines.push(line);line=w}else line=next;
    while(x.measureText(line).width>maxW){ /* one over-wide word */
      let cut=''; for(const g of graphemesOf(line)){if(cut&&x.measureText(cut+g).width>maxW)break;cut+=g}
      if(!cut)break; lines.push(cut); line=line.slice(cut.length);
    }
  };
  for(const w of words)pushWord(w);
  if(line)lines.push(line);
  if(lines.length===2&&words.length>1){ /* text-wrap:balance */
    let best=null;
    for(let i=1;i<words.length;i++){
      const a=words.slice(0,i).join(' '),b=words.slice(i).join(' ');
      const wa=x.measureText(a).width,wb=x.measureText(b).width;
      if(wa<=maxW&&wb<=maxW&&(!best||Math.max(wa,wb)<best[0]))best=[Math.max(wa,wb),a,b];
    }
    if(best)lines=[best[1],best[2]];
  }
  if(lines.length>2){lines=lines.slice(0,2);lines[1]=lines[1].replace(/\s*$/,'')+'…'}
  const faAr=/[\u0590-\u08FF]/.test(bioText);
  const lineH=bioPx*(faAr?1.45:1.28);
  x.textBaseline='middle';
  lines.forEach((l,i)=>x.fillText(l,W/2,by+bh2/2+(i-(lines.length-1)/2)*lineH+(faAr?.16:.10)*u));
  x.restore(); /* card clip */
  x.save();roundRectPath(x,.5,.5,W-1,H-1,7*u);
  x.strokeStyle='#1c1c22';x.lineWidth=1;x.stroke();x.restore();
}

/* v637: hidden watermark on every profile download (PNG + video).
   Invisible, three layers, no visible mark:
   1) Block-mean layer (robust): the card is split into a 40x24 grid;
      each block's mean blue value is nudged (at most +-4/255) so it
      sits on an even or odd step of 8, encoding one payload bit.
      Survives metadata stripping, mild recompression and resizing;
      decoded by majority vote over 12 repeats of the payload.
   2) LSB layer (exact): payload bits hidden in the least significant
      bit of the blue channel at pseudo-random pixel positions,
      5 repeats. Invisible (+-1/255), survives lossless PNG copies.
   3) PNG tEXt metadata chunk naming PlatoDex (strippable, so it is
      only a bonus; layers 1-2 live in the pixels themselves).
   Payload: "PDX1" + creation time (minutes) + CRC16. No username,
   no personal data. tools/verify_watermark.py reads it back. */
/*WM-BEGIN*/
function pbWmCrc16(bytes){let crc=0xFFFF;for(const b of bytes){crc^=b<<8;for(let i=0;i<8;i++)crc=(crc&0x8000)?((crc<<1)^0x1021)&0xFFFF:(crc<<1)&0xFFFF}return crc}
function pbWmPayload(nowMs){
  const mins=Math.floor((nowMs||Date.now())/60000)>>>0;
  const body=[0x50,0x44,0x58,0x31,(mins>>>24)&255,(mins>>>16)&255,(mins>>>8)&255,mins&255];
  const crc=pbWmCrc16(body);return [...body,(crc>>8)&255,crc&255];
}
function pbWmBits(payload){const bits=[];for(const b of payload)for(let i=7;i>=0;i--)bits.push((b>>i)&1);return bits}
function pbWmEmbedData(data,W,H,payload){
  const bits=pbWmBits(payload),cols=40,rows=24;
  /* layer 1: block-mean blue quantization, step 8, offset 0 or 4 */
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const bit=bits[(r*cols+c)%bits.length];
    const bw=W/cols,bh=H/rows; /* inner 50% only: survives resize bleed */
    const x0=Math.floor((c+.25)*bw),x1=Math.floor((c+.75)*bw);
    const y0=Math.floor((r+.25)*bh),y1=Math.floor((r+.75)*bh);
    let sum=0,n=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*4;if(data[i+3]>200){sum+=data[i+2];n++}}
    if(n<((x1-x0)*(y1-y0))/2)continue;
    const mean=sum/n,off=bit?4:0;
    const target=Math.round((mean-off)/8)*8+off;
    const delta=Math.max(-4,Math.min(4,target-mean));
    if(!delta)continue;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*4;if(data[i+3]>200)data[i+2]+=delta}
  }
  /* layer 2: blue LSB at seeded pseudo-random positions, 5 repeats */
  let seed=0x50445831;const rnd=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
  const used=new Set(),total=W*H;
  for(let rep=0;rep<5;rep++)for(let k=0;k<bits.length;k++){
    let pos;do{pos=Math.floor(rnd()*total)}while(used.has(pos));
    used.add(pos);const i=pos*4;
    if(data[i+3]>200)data[i+2]=(data[i+2]&0xFE)|bits[k];
  }
}
function pbWmDecodeData(data,W,H){
  const cols=40,rows=24,nbits=80,votes=new Array(nbits).fill(0);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const bw=W/cols,bh=H/rows; /* inner 50% only: survives resize bleed */
    const x0=Math.floor((c+.25)*bw),x1=Math.floor((c+.75)*bw);
    const y0=Math.floor((r+.25)*bh),y1=Math.floor((r+.75)*bh);
    let sum=0,n=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*4;if(data[i+3]>200){sum+=data[i+2];n++}}
    if(n<((x1-x0)*(y1-y0))/2)continue;
    const m=((sum/n)%8+8)%8,bit=(m>2&&m<6)?1:0;
    votes[(r*cols+c)%nbits]+=bit?1:-1;
  }
  const bytes=[];
  for(let k=0;k<nbits;k+=8){let b=0;for(let i=0;i<8;i++)b=(b<<1)|(votes[k+i]>0?1:0);bytes.push(b)}
  if(bytes[0]!==0x50||bytes[1]!==0x44||bytes[2]!==0x58||bytes[3]!==0x31)return null;
  if(pbWmCrc16(bytes.slice(0,8))!==((bytes[8]<<8)|bytes[9]))return null;
  return bytes;
}
/*WM-END*/
function pbWmEmbedCanvas(cv,payload){
  const x=cv.getContext('2d');
  const img=x.getImageData(0,0,cv.width,cv.height);
  pbWmEmbedData(img.data,cv.width,cv.height,payload||pbWmPayload());
  x.putImageData(img,0,0);
}
const PB_WM_CRC_TABLE=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t.push(c>>>0)}return t})();
async function pbPngMeta(blob){
  try{
    const buf=new Uint8Array(await blob.arrayBuffer());
    if(buf.length<33||buf[0]!==0x89||buf[1]!==0x50)return blob;
    const text='PlatoDex\0PlatoDex by Heiraad - hidden watermark PDX1 - '+new Date().toISOString();
    const body=new TextEncoder().encode(text);
    const chunk=new Uint8Array(12+body.length);
    const dv=new DataView(chunk.buffer);
    dv.setUint32(0,body.length);chunk.set([0x74,0x45,0x58,0x74],4);chunk.set(body,8);
    let crc=0xFFFFFFFF;
    for(let i=4;i<8+body.length;i++)crc=PB_WM_CRC_TABLE[(crc^chunk[i])&255]^(crc>>>8);
    dv.setUint32(8+body.length,(crc^0xFFFFFFFF)>>>0);
    const ihdrEnd=8+12+13; /* signature + IHDR chunk */
    return new Blob([buf.slice(0,ihdrEnd),chunk,buf.slice(ihdrEnd)],{type:'image/png'});
  }catch{return blob}
}
/* v638: fast per-frame watermark for video. The PNG embed reads the
   whole 1080px frame back (getImageData) every frame, which dropped
   the recording well under its frame rate. Here block means come
   from a 40x24 GPU downscale (tiny readback) and the same +-4 blue
   nudge is painted as grouped lighter/multiply rects, so a frame
   costs ~1ms and 60fps capture stays smooth. Block layer only:
   video compression destroys LSBs anyway. */
let pbWmSmall=null;
function pbWmEmbedVideo(cv,payload){
  const W=cv.width,H=cv.height,cols=40,rows=24;
  /* v641: 320x192 readback, inner-50% block means — the same region
     the decoder reads; whole-block means disagreed with it. */
  if(!pbWmSmall){pbWmSmall=document.createElement('canvas');pbWmSmall.width=320;pbWmSmall.height=192}
  const sx=pbWmSmall.getContext('2d',{willReadFrequently:true});
  sx.imageSmoothingEnabled=true;sx.imageSmoothingQuality='high';
  sx.drawImage(cv,0,0,320,192);
  const px=sx.getImageData(0,0,320,192).data;
  const innerMean=(c,r)=>{let sum=0,n=0;for(let y=r*8+2;y<r*8+6;y++)for(let x=c*8+2;x<c*8+6;x++){const i=(y*320+x)*4;if(px[i+3]>200){sum+=px[i+2];n++}}return n?sum/n:0};
  const bits=pbWmBits(payload||pbWmPayload());
  const paths={},pathsNeg={};
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const mean=innerMean(c,r),off=bits[(r*cols+c)%bits.length]?4:0;
    const delta=Math.round(Math.max(-4,Math.min(4,Math.round((mean-off)/8)*8+off-mean))); /* v655 integer: <=8 path groups, predictable shift */
    if(!delta)continue;
    const bw=W/cols,bh=H/rows;
    if(delta>0)(paths[delta]||(paths[delta]=new Path2D())).rect((c+.25)*bw,(r+.25)*bh,bw/2,bh/2);
    else{
      /* v658 clamped subtraction: 'difference' computed |B-|d||, so
         dark pixels in a near-black block moved UP and could flip
         the decoder vote. Multiply scales blue by (mean+delta)/mean
         (red/green x1, canvas is opaque): the block mean lands on
         mean+delta and no pixel can cross below 0. Near-0 mean with
         a negative delta has nothing to subtract: skip the block. */
      if(!(mean>0))continue;
      const k=Math.max(0,Math.min(255,Math.round(255*Math.max(0,mean+delta)/mean)));
      if(k<255)(pathsNeg[k]||(pathsNeg[k]=new Path2D())).rect((c+.25)*bw,(r+.25)*bh,bw/2,bh/2);
    }
  }
  const x=cv.getContext('2d');
  x.save();roundRectPath(x,0,0,W,H,7*W/100);x.clip();
  for(const d in paths){
    x.globalCompositeOperation='lighter';
    x.fillStyle=`rgb(0,0,${d})`;x.fill(paths[d]);
  }
  for(const k in pathsNeg){
    x.globalCompositeOperation='multiply';
    x.fillStyle=`rgb(255,255,${k})`;x.fill(pathsNeg[k]);
  }
  x.restore();x.globalCompositeOperation='source-over';
}
async function downloadProfilePng(onProgress,signal){ /* v671 cancel */
  if(signal?.aborted)return{ok:false,cancelled:true};
  const scene=await pbExportScene(onProgress,40,signal);
  if(signal?.aborted)return{ok:false,cancelled:true};if(onProgress)onProgress(55);
  if(scene.missing){dbg('PNG FAIL missing '+scene.missing);return{ok:false,missing:scene.missing}}
  const W=1800,cv=document.createElement('canvas');cv.width=W;cv.height=Math.round(93.28*W/100);
  try{
    pbDrawCard(cv.getContext('2d'),W,scene,scene.ims);
    pbWmEmbedCanvas(cv); /* v637 hidden watermark */ if(onProgress)onProgress(80);
    /* v639 size: same 1800px card, WebP q.96 instead of PNG. PNG is
       lossless but a photo banner makes it ~1MB+; WebP at .96 is
       visually identical (same pixels geometry, alpha kept, block
       watermark survives lossy encode) at a fraction of the bytes.
       Browsers without canvas WebP fall back to PNG + metadata. */
    let blob=await Promise.race([new Promise(r=>cv.toBlob(r,'image/webp',0.96)),new Promise(r=>setTimeout(()=>r(null),10000))]); /* v663 toBlob timeout */
    let ext='webp';
    if(!blob||blob.type!=='image/webp'){
      blob=await Promise.race([new Promise(r=>cv.toBlob(r,'image/png')),new Promise(r=>setTimeout(()=>r(null),10000))]);ext='png';
      if(blob)blob=await pbPngMeta(blob);
    }
    cv.width=0;cv.height=0;
    if(!blob)return{ok:false,missing:''};
    if(signal?.aborted)return{ok:false,cancelled:true}; /* v671 no file after cancel */
    if(onProgress)onProgress(100);
    const a=document.createElement('a');a.download='plato-profile.'+ext;a.href=URL.createObjectURL(blob);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);return{ok:true};
  }catch(e){dbg('PNG FAIL '+(e&&e.message));cv.width=0;cv.height=0;return{ok:false,missing:''}}
}
/* v636: animated download. Frames decoded with ImageDecoder
   (GIF/WebP/APNG), composited on the same card renderer and recorded
   with MediaRecorder: MP4 where supported (Safari/new Chrome), else
   WebM. No library, no server. Static set -> {none:true}. */
async function pbDecodeFrames(url,maxW,blob,shareBytes,signal){ /* v671 cancel */
  if(!url&&!blob)return null; /* no layer at all: truly nothing to animate */
  const deadline=Date.now()+15000; /* v655 deadline covers fetch+decode */
  /* v658: every await in the video path races the same deadline, so a
     hung arrayBuffer/isTypeSupported/tracks.ready/decode/
     createImageBitmap cannot pin the Download button past it. The
     catch-swallow keeps a late rejection of the losing promise from
     surfacing as unhandled. */
  const raceDeadline=p=>{let timer;const q=Promise.resolve(p);q.catch(()=>{});
    return Promise.race([q,new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error('pb decode deadline')),Math.max(1,deadline-Date.now()))})]).finally(()=>clearTimeout(timer))};
  const frames=[];let dec=null;
  try{
    /* v640 P1-01: uploaded avatar bytes go straight to ImageDecoder;
       fetch(blob:/data:) is CSP-blocked, so a GIF avatar never animated. */
    let buf,type;
    if(blob){buf=await raceDeadline(blob.arrayBuffer());type=(blob.type||'').split(';')[0]}
    else if(url.startsWith('data:')){const b=dataUrlToBlob(url);if(!b)return{failed:true};buf=await raceDeadline(b.arrayBuffer());type=b.type}
    else{const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),10000);if(signal)signal.addEventListener('abort',()=>ctl.abort(),{once:true}); /* v671 */
      try{const res=await raceDeadline(fetch(url,{mode:'cors',signal:ctl.signal}));if(!res.ok)return{failed:true};
      buf=await raceDeadline(res.arrayBuffer());type=(res.headers.get('content-type')||'').split(';')[0]}finally{clearTimeout(timer)}}
    const sniffedKind=typeof avatarFileKind==='function'?await raceDeadline(avatarFileKind(new Blob([buf]))).catch(()=> ''):'';if(sniffedKind)type=sniffedKind; /* v663 magic bytes beat mislabelled MIME */
    type=type||'image/webp';
    /* v658: an unsupported codec is only "static" when the bytes really
       are. An animated layer this browser cannot decode is a failed
       (degraded) layer, never "Nothing animated"; null is reserved
       for truly static layers. Sniffing reuses the avatar byte check. */
    const sniffAnimated=()=>raceDeadline(avatarFileAnimated(new Blob([buf],{type})));
    if(typeof ImageDecoder==='undefined'||!(await raceDeadline(ImageDecoder.isTypeSupported(type).catch(()=>false))))
      return (await sniffAnimated())?{failed:true}:null;
    dec=new ImageDecoder({data:buf,type});
    await raceDeadline(dec.tracks.ready);
    const track=dec.tracks.selectedTrack;
    if(!track)return (await sniffAnimated())?{failed:true}:null;
    if(track.frameCount<2){dec.close();dec=null;return null} /* truly static */
    const total=track.frameCount;let step=Math.max(1,Math.ceil(total/120)),stepAdjusted=false;let retained=0; /* v663 decimate to byte cap */
    let dur=0;
    for(let i=0;i<total;i+=step){
      if(signal?.aborted)throw new Error('pb cancelled'); /* v671 */
      if(Date.now()>deadline)throw new Error('pb decode deadline');
      let image=null,decodeLate=false;
      const decodeP=dec.decode({frameIndex:i}).then(r=>{if(decodeLate)r.image.close?.();return r});
      try{({image}=await raceDeadline(decodeP))}catch(e){decodeLate=true;throw e}
      try{
        let d=Math.max(20,(image.duration||100000)/1000)*step;
        /* v658 transient cap: a single full-size frame is bounded
           before it is materialised as a retained bitmap or any
           later frame is decoded (a 4096px avatar, 16Mpx, stays
           inside; the 96MiB retained share cap below is unchanged).
           The track exposes no dimensions, so this first-frame
           check is the earliest point displayWidth exists. */
        if(!(image.displayWidth>0&&image.displayHeight>0)||image.displayWidth*image.displayHeight*4>64*1024*1024)
          throw new Error('pb frame oversize');
        const scale=maxW&&image.displayWidth>maxW?maxW/image.displayWidth:1;
        const projected=Math.ceil(image.displayWidth*scale)*Math.ceil(image.displayHeight*scale)*4;
        if(!stepAdjusted){stepAdjusted=true;const cap=shareBytes||96*1024*1024,maxFrames=Math.max(2,Math.floor(cap/Math.max(1,projected)));if(Math.ceil(total/step)>maxFrames)step=Math.max(step,Math.ceil(total/maxFrames))} /* v663 fewer frames, not a static layer */
        d=Math.max(20,(image.duration||100000)/1000)*step;
        if(retained+projected>(shareBytes||96*1024*1024))throw new Error('pb retained cap');
        let bmp=null,bmpLate=false;
        const bmpP=createImageBitmap(image,maxW&&image.displayWidth>maxW?{resizeWidth:maxW,resizeQuality:'high'}:undefined)
          .then(b=>{if(bmpLate)b.close?.();else bmp=b;return b});
        try{await raceDeadline(bmpP)}catch(e){bmpLate=true;throw e}
        retained+=bmp.width*bmp.height*4;
        if(retained>(shareBytes||96*1024*1024)){bmp.close?.();throw new Error('pb retained cap')} /* v646 global share cap */
        frames.push({bmp,dur:d}); dur+=d;
      }finally{image.close?.()}
    }
    dec.close();dec=null;
    if(frames.length<2)throw new Error('pb animated track yielded under 2 frames');
    return{frames,dur};
  }catch{
    /* v658: no bitmap or decoder leaks out of a failed layer */
    for(const f of frames)f.bmp.close?.();
    try{dec?.close()}catch{}
    return{failed:true};
  }
}
async function downloadProfileVideo(onProgress,signal){ /* v671 cancel */
  if(typeof MediaRecorder==='undefined'||typeof ImageDecoder==='undefined'||!HTMLCanvasElement.prototype.captureStream)
    return{ok:false,unsupported:true};
  if(signal?.aborted)return{ok:false,cancelled:true};
  const scene=await pbExportScene(onProgress,25,signal);
  if(signal?.aborted)return{ok:false,cancelled:true};
  if(scene.missing)return{ok:false,missing:scene.missing};
  const layers=['banner','frame','avatar','badge','mini','bubble'];
  const anim={};
  const layerW={banner:1080,frame:420,avatar:300,badge:64,mini:64,bubble:960};
  const share={banner:40,frame:20,avatar:16,bubble:12,badge:4,mini:4}; /* MiB, sums 96 */
  let decodedLayers=0;await Promise.all(layers.map(async k=>{anim[k]=await pbDecodeFrames(scene.urls[k],layerW[k],k==='avatar'?scene.avatarBlob:null,share[k]*1024*1024,signal); /* v671 */decodedLayers++;if(onProgress)onProgress(25+decodedLayers/layers.length*35)})); /* v669 */
  if(signal?.aborted){for(const k of layers)if(anim[k]?.frames)for(const f of anim[k].frames)f.bmp.close?.();return{ok:false,cancelled:true}} /* v671 free decoded frames */
  const degraded=layers.filter(k=>anim[k]&&!anim[k].frames);
  for(const k of degraded)anim[k]=null; /* v655 one bad layer must not crash/leak the rest */
  const active=layers.filter(k=>anim[k]&&anim[k].frames);
  if(!active.length)return degraded.length?{ok:false,missing:''}:{ok:false,none:true};
  const durMs=Math.min(6000,Math.max(1500,...active.map(k=>anim[k].dur)));
  const W=1080,cv=document.createElement('canvas');cv.width=W;cv.height=1008; /* even height for AVC */
  const x=cv.getContext('2d',{alpha:false,desynchronized:true});
  /* v638 smooth 60fps: sequential frame pointers (no per-frame scan),
     reused ims object, fast watermark, opaque desync canvas. */
  const ptr={};for(const k of layers)ptr[k]={i:0,end:anim[k]?.frames[0].dur??0};
  const frameAt=(k,t)=>{const a=anim[k];if(!a)return scene.ims[k];
    const tt=t%a.dur,p=ptr[k];
    if(tt<p.end-a.frames[p.i].dur){p.i=0;p.end=a.frames[0].dur}
    while(tt>=p.end&&p.i<a.frames.length-1){p.i++;p.end+=a.frames[p.i].dur}
    return a.frames[p.i].bmp};
  const wmPayload=pbWmPayload(),ims={...scene.ims};
  const drawAt=t=>{for(const k of layers)ims[k]=frameAt(k,t);pbDrawCard(x,W,scene,ims);pbWmEmbedVideo(cv,wmPayload)};
  let stream=null,track=null,rec=null;
  try{
    drawAt(0);
    const mime=['video/mp4;codecs=avc1.640034','video/mp4;codecs=avc1.640028','video/mp4','video/webm;codecs=vp9','video/webm']
      .find(m=>MediaRecorder.isTypeSupported(m));
    if(!mime){for(const k of active)for(const f of anim[k].frames)f.bmp.close?.();return{ok:false,unsupported:true}} /* v671 no frame leak */
    /* manual frame capture: every drawn frame is recorded exactly
       once at its real timestamp (no duplicate/drop judder) */
    stream=cv.captureStream(0);track=stream.getVideoTracks()[0];
    if(track&&!track.requestFrame){stream.getTracks().forEach(t=>t.stop());stream=cv.captureStream(60);track=stream.getVideoTracks()[0]}
    if(!track)return{ok:false,missing:''};
    /* v639 size: 16Mbps was far above what a mostly-static 1080px
       card needs; 9Mbps AVC / 7Mbps VP9 keeps the same resolution,
       60fps capture and visual quality at ~45% fewer bytes. */
    rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:mime.includes('vp9')?7000000:9000000});
    const chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    const done=new Promise((res,rej)=>{rec.onstop=res;rec.onerror=e=>rej(e.error||new Error('recorder'))});
    done.catch(()=>{}); /* v658: a stop-timeout win must not leave a late recorder error unhandled */
    rec.start(200);
    const t0=performance.now();
    await new Promise((resolve,reject)=>{
      let gen=0;
      const schedule=()=>{const g=++gen;if(document.hidden)setTimeout(()=>tick(g),50);else requestAnimationFrame(()=>tick(g))};
      const onVis=()=>schedule();
      const tick=g=>{if(g!==gen)return;try{const t=performance.now()-t0;drawAt(Math.min(t,durMs-1));track.requestFrame?.();if(onProgress)onProgress(60+Math.min(1,t/durMs)*40); /* v669 record progress */
        if(t>=durMs){document.removeEventListener('visibilitychange',onVis);resolve();return}schedule()}catch(e){document.removeEventListener('visibilitychange',onVis);reject(e)}};
      const onAbort=()=>{document.removeEventListener('visibilitychange',onVis);reject(new Error('pb cancelled'))}; /* v671 */
      if(signal){if(signal.aborted){onAbort();return}signal.addEventListener('abort',onAbort,{once:true})}
      document.addEventListener('visibilitychange',onVis);schedule(); /* v655 hidden at start or mid-frame still finishes */
    });
    if(rec.state!=='inactive')rec.stop();
    /* v658: a recorder that never fires onstop must not pin Download */
    await Promise.race([done,new Promise((_,rej)=>setTimeout(()=>rej(new Error('recorder stop timeout')),5000))]);
    if(!chunks.length)return{ok:false,missing:''};
    const ext=mime.startsWith('video/mp4')?'mp4':'webm';
    const blob=new Blob(chunks,{type:mime.split(';')[0]});
    const a=document.createElement('a');a.download='plato-profile.'+ext;a.href=URL.createObjectURL(blob);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    return{ok:true,ext,degraded};
  }catch(e){if(signal?.aborted||(e&&e.message)==='pb cancelled')return{ok:false,cancelled:true};dbg('VIDEO FAIL '+(e&&e.message));return{ok:false,missing:''}} /* v671 */
  finally{ /* v658: recorder + capture tracks always released */
    try{if(rec&&rec.state!=='inactive')rec.stop()}catch{}
    try{stream?.getTracks().forEach(t=>t.stop())}catch{}
    for(const k of active)for(const f of anim[k].frames)f.bmp.close?.();cv.width=0;cv.height=0}
}
