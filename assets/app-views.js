'use strict';
try{localStorage.removeItem('plato-pb-live-exp')}catch(e){} /* v316 owner rejected live-card experiment */
/* v250 split: profile/events/filters/bind/init, loaded defer after
   app.js in exact original order. Chunks live under assets/ so the
   existing deploy staging copies them with no workflow change. */
/* ---------- profile builder (rebuilt: real in-game assets) ----------
   Catalog previews are flat marketing images. The builder uses
   data/profile-assets.json (lazy-loaded only when the tab opens):
   transparent 350x350 frames with over/under layer, 150x105 9-slice
   chat bubbles with text colour, transparent badges, light banner
   previews. Joined to catalog ids, so prices stay attached. */
/* v452: secondary JSON fetches time out so a stalled network cannot
   poison a cached promise forever; callers clear their cache on failure. */
function fetchJsonTimeout(url,ms=12000){
  const ctl=(typeof AbortController!=='undefined')?new AbortController():null;
  const timer=ctl?setTimeout(()=>ctl.abort(),ms):0;
  return fetch(url,ctl?{signal:ctl.signal}:undefined)
    .then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})
    .finally(()=>{if(timer)clearTimeout(timer)});
}
const PB_SLOTS=[['banner','Banner'],['frame','Frame'],['bubble','Chat Bubble'],['badge','Badge']];
const slotType={banner:'Banner',frame:'Frame',bubble:'Chat',badge:'Badge'};
const PB_PAGE=48;
let PB_ASSETS=null, pbAssetsPromise=null;
function loadPbAssets(){
  if(PB_ASSETS)return Promise.resolve(PB_ASSETS);
  if(!pbAssetsPromise)pbAssetsPromise=fetchJsonTimeout('data/profile-assets.json')
    .then(d=>{PB_ASSETS=d&&typeof d==='object'&&!Array.isArray(d)
      &&['banner','frame','bubble','badge'].every(k=>!d[k]||(typeof d[k]==='object'&&!Array.isArray(d[k])))?d:null;if(!PB_ASSETS)pbAssetsPromise=null;return PB_ASSETS}) /* v430 audit: invalid JSON shape cached a resolved null, Retry did nothing */
    .catch(e=>{pbAssetsPromise=null;dbg('profile assets fail '+(e&&e.message));return null});
  return pbAssetsPromise;
}
const PB_SAMPLE_BIOS={en:'Hey! This is my profile, what do you think?',fa:'سلام! این پروفایل منه، نظرت چیه؟',ar:'مرحبًا! هذا ملفي الشخصي، ما رأيك؟',es:'¡Hola! Este es mi perfil, ¿qué te parece?',fr:'Salut ! Voici mon profil, tu en penses quoi ?'};
const sampleBio=()=>PB_SAMPLE_BIOS[lang]||PB_SAMPLE_BIOS.en;
const STAR_SKINS=[['','Default',PB_GOLD_STAR,''],['snowflake','Snowflake Star','star_skins/iap_star_snowflake2_54x54.webp','70008'],['fuzzy','Fuzzy Star','star_skins/iap_badge_fuzzystar_54x54.webp','70007'],['birthday','Birthday Star','star_skins/iap_badge_birthdaystar2_54x54.webp','70004'],['black','Black Star','star_skins/iap_badge_blackstar_54x54.webp','70001'],['og-gold','OG Gold Star','star_skins/iap_badge_oggoldstar_54x54.webp','70003'],['plato-blue','Plato Blue Star','star_skins/iap_badge_platobluestar2_54x54.webp','70005'],['verified','Verified Star','star_skins/iap_badge_verifiedstar_54x54.webp','70006']];
function skinItemId(){const skin=STAR_SKINS.find(([k])=>k===profile.starskin);return skin?skin[3]:''}
function starSkinItem(){
  const skin=STAR_SKINS.find(([k])=>k===profile.starskin); if(!skin||!skin[0])return null;
  return (skin[3]&&byId.get(skin[3]))||null;
}
let PB_COLORS=[['Default White',PB_DEFAULT_COLOR]]; let pbColorQuery='', pbColorsLoaded=false;
function loadPbColors(){
  if(pbColorsLoaded)return; pbColorsLoaded=true;
  fetchJsonTimeout('data/id-colors.json')
    .then(c=>{
      const seen=new Set(['default white|'+PB_DEFAULT_COLOR]);
      PB_COLORS=[['Default White',PB_DEFAULT_COLOR],...c.filter(x=>Array.isArray(x)&&/^#[0-9a-f]{6}$/i.test(String(x[1]||''))).map(([n,col])=>[String(n).trim(),String(col).toLowerCase()]).filter(([n,col])=>{const k=n.toLowerCase()+'|'+col;if(seen.has(k))return false;seen.add(k);return true})];
      if(state.view==='profile')renderPbIdentity();
    }).catch(()=>{pbColorsLoaded=false});
}
const pbQuery={banner:'',frame:'',bubble:'',badge:''};
const pbSort={banner:'new',frame:'new',bubble:'new',badge:'new'}; /* owner 2026-12-19: picker default is New (this week first), not Recommended */
const pbShown={banner:PB_PAGE,frame:PB_PAGE,bubble:PB_PAGE,badge:PB_PAGE};
const pbStart={banner:0,frame:0,bubble:0,badge:0}; /* windowed picker DOM, like the catalog grid */
const PB_DOM_CAP=96;
const pbLists={};
let pbOpenSlot='banner';
let pbActiveTab='identity'; /* v376: Profile Builder opens on Identity */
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
const pbHistory=[];const pbRedoStack=[];
let pbSharedView=false, pbSharedLeft=false, pbOwnBackup=null; /* viewing someone else's shared link: do not
  overwrite the visitor's own saved profile/user until they edit;
  leaving to the catalog and coming back restores their own set */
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
    if(shared){el.title=hint;el.setAttribute('aria-describedby','pbSharedText')}
    else{el.removeAttribute('title');el.removeAttribute('aria-describedby')}}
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
function pbApplySnapshot(prev){try{const s=typeof prev==='string'?JSON.parse(prev):prev;profile=sanitizeProfile(s.profile);pbUser=('pbUser' in s&&typeof s.pbUser==='string'?(s.pbUser===PB_DEFAULT_USER?'':pbClip(pbCleanText(s.pbUser),PB_USERNAME_MAX)):pbUser);pbSharedView=false;pbSharedLeft=false;if('pbAvatarToken' in s){const e=s.pbAvatarToken?pbAvatarRegistry.get(s.pbAvatarToken):null;if(e)setPbAvatar(e.url,e.blob,e.source||e.blob||null);else if(!s.pbAvatarToken)setPbAvatar('')}else if(typeof s.pbAvatar==='string')setPbAvatar(s.pbAvatar)}catch{return false}pbPruneAvatarRegistry();if(!store.set('plato-pb-user',pbUser))toast(t('saveFailed'));saveAvatar();syncUndoBtn();renderProfile();const un=$('#pbUsername');if(un)un.value=pbUser||'';const bi=$('#pbBio');if(bi)bi.value=profile.bio||'';return true}
function pbRedo(){const next=pbRedoStack.pop();if(!next)return;pbHistory.push(pbSnapshot());pbApplySnapshot(next)}
function pbUndo(){
  const prev=pbHistory.pop(); if(!prev)return; pbRedoStack.push(pbSnapshot());
  try{const s=typeof prev==='string'?JSON.parse(prev):prev;profile=sanitizeProfile(s.profile);pbUser=('pbUser' in s&&typeof s.pbUser==='string'?(s.pbUser===PB_DEFAULT_USER?'':pbClip(pbCleanText(s.pbUser),PB_USERNAME_MAX)):pbUser);pbSharedView=false;pbSharedLeft=false;
    if('pbAvatarToken' in s){const e=s.pbAvatarToken?pbAvatarRegistry.get(s.pbAvatarToken):null;if(e)setPbAvatar(e.url,e.blob,e.source||e.blob||null);else if(!s.pbAvatarToken)setPbAvatar('')}
    else if(typeof s.pbAvatar==='string')setPbAvatar(s.pbAvatar)}catch{return}
  pbPruneAvatarRegistry();
  if(!store.set('plato-pb-user',pbUser))toast(t('saveFailed'));saveAvatar();
  syncUndoBtn();
  renderProfile();
  const un=$('#pbUsername'); if(un)un.value=pbUser||''; const bi=$('#pbBio'); if(bi)bi.value=profile.bio||'';
}
function pbRestoreOwnProfile(){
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
  if(pbUser&&pbUser!==PB_DEFAULT_USER)o.user=pbClip(pbUser,PB_USERNAME_MAX);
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
let pbBubbleImg=null, pbBubbleSrc='', pbBubbleCanvas=null, pbBubbleCanvasSrc='', pbBubblePaintedSrc='';

/* v370 fixed Plato bubble: 78.53% x 18.52cqw always, no adaptive sizing. */
function renderPbBubble(){
  const bubble=byId.get(profile.bubble);
  const box=$('#pbBubble'), cv=$('#pbBubbleCanvas'), txt=$('#pbBioText');
  if(!box||!cv||!txt)return;
  txt.textContent=profile.bio||sampleBio();
  const a=bubble?pbAsset('bubble',bubble[0]):null;
  const mini=$('#pbMiniBubble'), miniSrc=a?cdn(a[1]||a[0]):'';
  if(mini&&mini.dataset.src!==miniSrc){mini.classList.remove('pb-reserve');mini.dataset.src=miniSrc;mini.innerHTML=a?`<img class="pb2-mini-bubble" fetchpriority="high" src="${esc(miniSrc)}" alt="" title="${esc(bubble[1])}">`:''}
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
function closeAvatarEditor(){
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
async function openAvatarEditor(file,returnFocus){
  if(!file||pbGuardShared())return;
  if(file.size>15*1024*1024){toast(t('avatarTooBig'));return}
  const req0=++pbAvatarReq;
  const animated=await avatarFileAnimated(file);
  if(req0!==pbAvatarReq)return;
  if(animated&&file.size>10*1024*1024){toast(t('avatarTooBig'));return}
  const req=++pbAvatarReq,url=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{
    if(req!==pbAvatarReq){URL.revokeObjectURL(url);return}
    const maxSide=animated?4096:8192,maxPx=animated?16000000:40000000;
    if(im.naturalWidth>maxSide||im.naturalHeight>maxSide||im.naturalWidth*im.naturalHeight>maxPx){URL.revokeObjectURL(url);toast(t('avatarTooBig'));return}
    avatarEditorState={file,url,img:im,animated,returnFocus,pointers:new Map(),pinchDist:0,zoom:1,scale:1,baseScale:1,x:0,y:0,rot:0,flipX:1,flipY:1};
    const box=$('#avatarEditor'),img=$('#avatarEditorImg');
    img.src=url;
    $('#avatarKeepGifRow').hidden=!animated;
    $('#avatarKeepGif').checked=animated; /* keep-motion defaults on only for a truly animated file */
    box.hidden=false;syncDialogInert();
    requestAnimationFrame(()=>{avatarEditorReset();$('#avatarStage')?.focus({preventScroll:true})});
  };
  im.onerror=()=>{URL.revokeObjectURL(url);if(req===pbAvatarReq)toast(t('downloadFailed'))};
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
    const cv=avatarEditorCanvas(1024);
    const blob=await new Promise(r=>cv.toBlob(r,'image/png'));cv.width=0;cv.height=0;
    if(!blob)throw new Error('no blob');
    const a=document.createElement('a');a.download='plato-avatar.png';a.href=URL.createObjectURL(blob);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    toast(t('avatarDownloaded'));
  }catch(err){toast(t('downloadFailed'))}
}
async function applyAvatarEditor(){
  const e=avatarEditorState;if(!e||pbGuardShared())return;
  const req=++pbAvatarReq;
  pbPushHistory();
  if(e.animated&&$('#avatarKeepGif').checked){
    setPbAvatarBlob(e.file);pbAvatarSourceBlob=e.file;
  }else{
    const cv=avatarEditorCanvas(512);
    let data=cv.toDataURL('image/webp',0.92);
    if(!data.startsWith('data:image/webp'))data=cv.toDataURL('image/png');cv.width=0;cv.height=0;
    setPbAvatar(data,null,e.file); /* retain original for re-edit */
  }
  pbTrimHistory();
  const saved=await saveAvatar();
  if(req!==pbAvatarReq)return;
  closeAvatarEditor();renderProfile();
  if(!saved)toast(t('avatarSaveFailed')); /* v512: updated avatar is visible */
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
let pbCompact=false,pbCompactTick=false,pbCompactLockUntil=0,pbCompactRecheck=0,pbAnimTimer=0,pbKeyboard=false,pbKeyboardTimer=0,pbKbClosing=false;
let pbBarLastY=Math.max(0,scrollY),pbBarAcc=0,pbBarTick=false; /* v402 scroll-hide state, reset on compact toggle */
function scrollActivePbTab(instant){
  const nav=$('.pb2-tabs'),act=nav&&nav.querySelector('[data-pb-tab].active');
  if(!nav||!act)return;
  /* v183: rect-based minimal scroll. Tab viewport ends before the
     controls, Identity stays fully visible at the start, active tab
     never clipped, no centering, RTL-safe by construction. */
  const nr=nav.getBoundingClientRect(),ar=act.getBoundingClientRect();
  if(['identity','banner'].includes(pbActiveTab)){if(Math.abs(nav.scrollLeft)>1)nav.scrollTo({left:0,behavior:'auto'});return}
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
  if(pbKeyboard||pbKbClosing)return; /* v286/v300: freeze compact while keyboard open or closing */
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
  pbCompactLockUntil=performance.now()+360;
  pbCompact=on;document.body.classList.toggle('pb-compact',on);pbBarAcc=0;pbBarLastY=Math.max(0,scrollY);revealPbBarInstant();syncPbBar();
  if(anchorTop!==null){const shift=anchor.getBoundingClientRect().top-anchorTop;
    if(Math.abs(shift)>.5)scrollBy(0,Math.round(shift))} /* v448: anchor compensation only keeps content stationary */
  if(!on)$$('.pb2-picker-tools.search-open').forEach(x=>x.classList.remove('search-open'));
  if(on)scrollActivePbTab(true); /* instant: a smooth strip scroll was a second clock */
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
      document.body.classList.add('pb-morphing');
      let left=anims.length;
      const settle=()=>{if(--left<=0)document.body.classList.remove('pb-morphing')};
      anims.forEach(a=>{a.onfinish=settle;a.oncancel=settle});
    }
  }
}
addEventListener('scroll',()=>{if(pbCompactTick)return;pbCompactTick=true;requestAnimationFrame(()=>{pbCompactTick=false;updatePbCompact()})},{passive:true});
/* v393/v396: compact toolbar only hides on a deliberate scroll
   down in the item picker tabs (Banner, Frame, Bubble, Badge)
   and returns on scroll up. Identity and Your set never hide it.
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
  const hold=state.view!=='profile'||innerWidth>860||!pbCompact||!['banner','frame','bubble','badge'].includes(pbActiveTab)||pbKeyboard||pbKbClosing||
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
/* v300: interactive-widget=resizes-visual. Layout height stays
   full behind the keyboard, so closing it paints the real page
   (Bio, Undo, Upload, Stars) instead of the black hole that
   resizes-content left for ~220ms. The visual viewport alone
   shrinks. v465: no keyboard pad under Profile Builder (it only
   painted empty space below short results; see resize handler). */
let pbBaseVH=Math.max(innerHeight,window.visualViewport?visualViewport.height:innerHeight);
let pbKbSeenOpen=false,pbLastField=null;
/* v299 exact restore kept: save scrollY on closed to open only
   (direct Username to Bio switch keeps the original), restore
   that pixel on close unless the user scrolled while typing.
   v300: restore glides smooth with the keyboard slide, and the
   pb-keyboard class plus pad come off only after it settles. */
let pbPreKbScrollY=null,pbUserScrolledInKb=false,pbKbTouchY=null,pbKbManualField=null,pbKbTouchMoveAt=0;
let pbKbSettleTimer=0,pbAlignTimer=0,pbFocusAt=0,pbKbSettleClassTimer=0,pbAligningUntil=0;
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
  if(pbIdentityField(el))pinBottom=false; /* v447: only fix real clipping, never force Identity down */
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
  if(pbKbManualField===el||(pbUserScrolledInKb&&pbKbManualField===el)){cancelPbAlign();return}
  clearTimeout(pbAlignTimer);
  pbAlignTimer=setTimeout(()=>{pbAlignTimer=0;
    if(pbKeyboard&&document.activeElement===el)alignPbField(el,pinBottom)},delay);
}
function cancelPbAlign(){clearTimeout(pbAlignTimer);pbAlignTimer=0}
/* v297: after sticky stack returns, reveal the edited field just
   below it (user-scrolled case). v300: glide, do not snap. */
function revealFieldAfterKeyboard(){
  const target=pbLastField;
  if(!target||!target.isConnected||innerWidth>1100)return;
  if(!target.matches('#pbUsername,#pbBio'))return;
  const bar=document.querySelector(pbCompact?'#view-profile .pb-bar':'#view-profile .pb2-tabs');
  let stickyBottom=0;
  for(const el of [document.querySelector('#view-profile .pb2-preview-wrap'),bar]){
    if(!el||el.offsetParent===null)continue;
    const pos=getComputedStyle(el).position;
    if(pos==='sticky'||pos==='fixed')stickyBottom=Math.max(stickyBottom,Math.ceil(el.getBoundingClientRect().bottom));
  }
  const anchor=target.closest('.pb2-label')||target;
  const top=anchor.getBoundingClientRect().top;
  if(stickyBottom>0&&top<stickyBottom+12)
    scrollBy({top:Math.round(top-(stickyBottom+12)),behavior:'auto'});
}
function finishPbKeyboardClose(reveal,keepScroll){
  clearTimeout(pbKbSettleTimer);pbKbSettleTimer=0;pbKbClosing=false;
  if(pbKeyboard)return;
  document.body.classList.remove('pb-keyboard');
  /* v304: keep transitions/backdrop off briefly while sticky
     returns, so Android Chrome does not paint doubled layers. */
  document.body.classList.add('pb-kb-settle');
  clearTimeout(pbKbSettleClassTimer);
  pbKbSettleClassTimer=setTimeout(()=>document.body.classList.remove('pb-kb-settle'),450);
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
  if(!keepScroll)updatePbCompact();
  if(reveal&&!keepScroll)revealFieldAfterKeyboard();
}
function setPbKeyboard(on){
  if(on&&innerWidth>1100)return; /* desktop: no keyboard layout logic */
  clearTimeout(pbKeyboardTimer);cancelPbAlign();
  if(on&&pbKbClosing){/* retap during the close glide: stop the
       restore scroll where it is, keep the class and pad */
    clearTimeout(pbKbSettleTimer);pbKbSettleTimer=0;pbKbClosing=false;
    scrollTo(0,scrollY)}
  if(on===pbKeyboard)return;
  if(on){
    pbBaseVH=pbFullVH();
    if(pbPreKbScrollY===null)pbPreKbScrollY=scrollY;
    pbUserScrolledInKb=false;pbKbManualField=null;pbKbSeenOpen=false;pbKeyboard=true;
    clearTimeout(pbKbSettleClassTimer);document.body.classList.remove('pb-kb-settle');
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
  const restoreY=null; /* v448: closing keyboard never pulls scroll back in any tab */
  const reveal=false;const keepScroll=compactSearch||pbUserScrolledInKb;
  pbPreKbScrollY=null;pbUserScrolledInKb=false;pbKbManualField=null;
  if(restoreY!==null&&Math.abs(scrollY-restoreY)>2){
    /* v304 instant restore: smooth glide ghosted doubled text. */
    scrollTo(0,restoreY);finishPbKeyboardClose(false,false);
  }else finishPbKeyboardClose(reveal,keepScroll);
}
/* User scroll during keyboard cancels exact restore. 24px
   threshold ignores touch jitter; scrolling inside the
   color/star lists is not page scrolling and does not count.
   A touch during the close glide settles it at once. */
addEventListener('touchstart',e=>{
  cancelPbAlign();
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
/* v331: momentum scroll after the finger lifts counts too. Any
   page scroll while the keyboard is open that our own align did
   not cause (160ms guard) locks manual mode for the session. */
addEventListener('scroll',()=>{
  if(pbSearchHoldY!==null&&performance.now()<=pbSearchHoldUntil&&!pbUserScrolledInKb){pbHoldCompactSearch();return}
  if(!pbKeyboard||!pbKbSeenOpen||performance.now()<pbAligningUntil)return;
  if(performance.now()-pbFocusAt<700&&performance.now()-pbKbTouchMoveAt>1500)return; /* native focus scroll is not manual; a real finger scroll is, even right after focus */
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
     already open: glide the new field into place. */
  if(alreadyOpen)schedulePbAlign(e.target,!pbIdentityField(e.target),70);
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
if(window.visualViewport)visualViewport.addEventListener('resize',()=>{
  const vh=visualViewport.height,fullH=pbFullVH();
  if(!pbKeyboard){if(vh>=innerHeight-40)pbBaseVH=Math.max(innerHeight,vh);return}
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
    schedulePbAlign(ae,!pbIdentityField(ae),90)}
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
addEventListener('resize',()=>requestAnimationFrame(updatePbCompact),{passive:true});
/* Header pill (owner fast-switch check): motion starts in the same
   frame as the tap, from wherever the pill visually is right now,
   transform-only WAAPI at 260ms. Rapid taps retarget from the
   current frame instead of queueing behind a .38s CSS transition
   that started after the heavy view render, so the pill never sits
   on the wrong tab. v253: the pill is a plain white layer and
   each tab label exists exactly once, inverted by difference
   blending where the pill passes under it. No duplicate dark
   label layer, so no outlined double can appear in any frame. */
function moveTopPill(){
  const nav=document.querySelector('.topbar .tabs'),act=nav&&nav.querySelector('.tab.active');
  if(!nav||!act||!act.offsetWidth)return;
  let ov=nav.querySelector('.top-pill-text');
  if(!ov){ov=document.createElement('span');ov.className='top-pill-text';ov.setAttribute('aria-hidden','true');nav.appendChild(ov)}
  if(ov.firstChild)ov.textContent='';
  const oldPill=nav.querySelector('.top-pill');if(oldPill)oldPill.remove();
  const navRect=nav.getBoundingClientRect();
  const nr=navRect,ar=act.getBoundingClientRect();
  const x=ar.left-nr.left-nav.clientLeft+nav.scrollLeft,y=act.offsetTop;
  const w=act.offsetWidth,h=act.offsetHeight,navW=nav.clientWidth,navH=nav.clientHeight;
  if(w<40||h<20)return;
  const target=[y,navW-(x+w),navH-(y+h),x].map(n=>Math.max(0,n));
  const targetKey=target.map(n=>Math.round(n*10)/10).join(',');
  if(ov._topAnim&&ov.dataset.target===targetKey)return;
  const first=!ov.dataset.ready;
  const clip=a=>`inset(${a[0]}px ${a[1]}px ${a[2]}px ${a[3]}px round 999px)`;
  let from=target;
  if(!first){const nums=(getComputedStyle(ov).clipPath.match(/-?\d+(?:\.\d+)?/g)||[]).map(Number);if(nums.length>=4)from=nums.slice(0,4)}
  if(ov._topAnim){ov._topAnim.cancel();ov._topAnim=null}
  ov.dataset.target=targetKey;ov.dataset.ready='1';
  ov.style.width=navW+'px';ov.style.height=navH+'px';ov.style.transform='none';
  ov.style.clipPath=clip(target);document.body.classList.add('top-pill-ready');
  if(first||matchMedia('(prefers-reduced-motion: reduce)').matches||!ov.animate)return;
  if(from.every((n,i)=>Math.abs(n-target[i])<.5))return;
  ov._topAnim=ov.animate([{clipPath:clip(from)},{clipPath:clip(target)}],
    {duration:420,easing:'cubic-bezier(.25,.1,.25,1)'});
  const done=()=>{if(ov._topAnim)ov._topAnim=null};
  ov._topAnim.onfinish=done;ov._topAnim.oncancel=done;
}
addEventListener('resize',()=>requestAnimationFrame(moveTopPill),{passive:true});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>requestAnimationFrame(moveTopPill));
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
  if(!['banner','frame','bubble','badge'].includes(pbActiveTab))revealPbBarInstant(); /* v396/v397: Identity/Your set bar always visible, no ghost transition */
  $$('[data-pb-tab]').forEach(b=>{
    const on=b.dataset.pbTab===pbActiveTab;
    b.classList.toggle('active',on); b.setAttribute('aria-selected',String(on)); b.tabIndex=on?0:-1; b.classList.toggle('has-slot',!!profile[b.dataset.pbTab]||(b.dataset.pbTab==='set'&&PB_SLOTS.some(([k])=>profile[k])));
    if(!b.id)b.id='pb-tab-'+b.dataset.pbTab;
    const panel=document.querySelector(`[data-pb-panel="${b.dataset.pbTab}"]`);
    if(panel){if(!panel.id)panel.id='pb-panel-'+b.dataset.pbTab;b.setAttribute('aria-controls',panel.id);panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',b.id)}
  });
  requestAnimationFrame(()=>{if(syncGen!==pbTabSyncGen)return;movePbPill(false);if(pbCompact)scrollActivePbTab(false)}); /* v330: smooth pill slide both ways, mobile included */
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
          <button type="button" class="pb2-search-toggle" data-slot="${slot}" aria-label="${esc(t({banner:'searchBanner',frame:'searchFrame',bubble:'searchBubble',badge:'searchBadge'}[slot]))}" aria-expanded="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg></button>
          <input type="search" maxlength="200" class="pb2-search" data-slot="${slot}" value="${esc(pbQuery[slot]||'')}" placeholder="${esc(t({banner:'searchBanner',frame:'searchFrame',bubble:'searchBubble',badge:'searchBadge'}[slot]))}" aria-label="${esc(t({banner:'searchBanner',frame:'searchFrame',bubble:'searchBubble',badge:'searchBadge'}[slot]))}" autocomplete="off">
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
    cancelPbGhostAnimations();pbSearchInstant();tools.classList.remove('search-open');tools.querySelector('.pb2-search-toggle').setAttribute('aria-expanded','false');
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
    'source-asc':priceCmp(1),
    'source-desc':priceCmp(-1),
    'name':(a,b)=>nameCmp(a[1],b[1]),
    'name-desc':(a,b)=>nameCmp(b[1],a[1]),
    /* New: this week's drop (flag bit 1) first, then search score, then
       discounted, then name. No per-item date exists in the data. */
    'new':(a,b)=>((b[1][5]&1)-(a[1][5]&1))||b[0]-a[0]||((b[1][5]&2)-(a[1][5]&2))||nameCmp(a[1],b[1])};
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
      img.title=skin?skin[1]:'Gold Star';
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
    starsEl0.setAttribute('aria-label',stars+' '+t('stars'));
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
      skinPicker.innerHTML=STAR_SKINS.map(([k,name,uri])=>`<button type="button" class="pb2-starskin-btn ${profile.starskin===k?'active':''}" data-starskin="${k}" role="radio" tabindex="${profile.starskin===k?0:-1}" aria-checked="${profile.starskin===k}" title="${esc(name)}">${uri?`<img src="${cdn(uri)}" alt="">`:'<span class="pb2-default-star">★</span>'}<span>${k===''?t('defaultSkin'):esc(name)}</span></button>`).join('');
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
  const colorsBox=$('#pbColors');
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
        b.classList.toggle('active',on); b.setAttribute('aria-pressed',String(on));
      });
    }else{
    colorsBox.dataset.sig=sig;
    const groups=new Map();
    for(const entry of cols){const g=entry[0].includes(' - ')?entry[0].split(' - ')[0]:'Default';if(!groups.has(g))groups.set(g,[]);groups.get(g).push(entry)}
    colorsBox.innerHTML=cols.length?[...groups].map(([group,list])=>`<div class="pb2-color-group"><h4>${esc(group)}</h4><div class="pb2-color-grid">${list.map(([name,col])=>{const short=name.includes(' - ')?name.split(' - ').slice(1).join(' - '):name;const on=curColor===String(col).toLowerCase()&&(!profile.colorName||name===profile.colorName);return /* duplicate hexes: name decides */ `<button type="button" class="pb2-color ${on?'active':''}" data-color="${esc(col)}" data-name="${esc(name)}" title="${esc(name)} ${esc(col)}" aria-label="${t('idColor')} ${esc(name)}" aria-pressed="${on}"><span class="pb2-color-dot" style="background:${esc(col)}"></span><span class="pb2-color-name">${esc(short)}</span></button>`}).join('')}</div></div>`).join('')
      :`<div class="pb2-no-results">${t('noResults')}</div>`;
    colorsBox.querySelectorAll('.pb2-color').forEach(b=>b.onclick=e=>{
      e.stopPropagation();
      const cur=String(profile.color||PB_DEFAULT_COLOR).toLowerCase();
      if((String(b.dataset.color).toLowerCase()!==cur||profile.colorName!==b.dataset.name)&&!pbGuardShared()){pbPushHistory();profile.color=b.dataset.color;profile.colorName=b.dataset.name}
      renderProfile(); /* stay open: live preview, close on outside/Esc/toggle */
    });
    }
  }
  const cur=PB_COLORS.find(([n,c])=>String(c).toLowerCase()===curColor&&(!profile.colorName||n===profile.colorName))||PB_COLORS.find(([,c])=>String(c).toLowerCase()===curColor);
  const colorName=$('#pbColorName'); if(colorName){colorName.textContent=cur?(cur[0]==='Default White'?t('defaultWhite'):(cur[0].includes(' - ')?cur[0].split(' - ').slice(1).join(' - '):cur[0])):(profile.color||PB_DEFAULT_COLOR);colorName.title=cur?cur[0]:''}
  const colorHex=$('#pbColorHex'); if(colorHex)colorHex.textContent=curColor;
  const sw=$('#pbColorSwatch'); if(sw)sw.style.background=profile.color||PB_DEFAULT_COLOR;
  const starsEl=$('#pbStars'); if(starsEl)starsEl.setAttribute('aria-label',stars+' '+t('stars'));
  $('#pbName').textContent=pbUser||PB_DEFAULT_USER;
  $('#pbName').style.color=profile.color||PB_DEFAULT_COLOR;
  const un=$('#pbUsername'); if(un&&document.activeElement!==un)un.value=pbUser||'';const uc=$('#pbUsernameCount');if(uc)uc.textContent=fmt(pbTextLen(pbUser||''))+'/'+fmt(PB_USERNAME_MAX);const bc=$('#pbBioCount');if(bc)bc.textContent=fmt(pbTextLen(profile.bio||''))+'/'+fmt(PB_BIO_MAX);
  syncSharedReadonly(); /* rebuilt star/skin/color buttons inherit the shared lock */
}
let lastFrameSig='', lastBannerSig='', lastBadgeSig='';
/* Shuffle flicker fix: decode the incoming art before swapping it in,
   so the old frame/banner/badge stays painted until the new one is
   ready. A token per container makes rapid Shuffle clicks land on the
   last pick only. First paint (empty container) swaps immediately. */
const pbArtTokens=new WeakMap();
function pbSwapArt(el,html,srcs){
  if(!el)return;
  const token=(pbArtTokens.get(el)||0)+1; pbArtTokens.set(el,token);
  /* v250 refresh: boot script already painted the saved art; swapping
     in an identical img would restart the animation and blank it. */
  const bootImg=el.querySelector('img[data-boot-art]');
  if(bootImg&&(srcs||[]).includes(bootImg.dataset.bootArt)){
    if(html.includes('class="anim')){bootImg.classList.add('anim');bootImg.dataset.animSrc=bootImg.dataset.bootArt;bootImg.dataset.prio='1';if(bootImg.getAttribute('src')&&bootImg.getAttribute('src')!==bootImg.dataset.bootArt)bootImg.dataset.poster='1';else if(bootImg.complete&&bootImg.naturalWidth)bootImg.dataset.animReady=bootImg.dataset.bootArt;watchAnim(el)} /* v409: never remove the boot src, that blanked the saved animated banner on refresh/scroll */
    return}
  const apply=()=>{if(pbArtTokens.get(el)===token){el.classList.remove('pb-reserve');el.innerHTML=html;watchAnim(el)}};
  let urls=(srcs||[]).filter(Boolean);
  if(html.includes('class="anim')&&(saveData()||reduceMotion.matches))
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
    const bannerPoster=banner&&banner[8]?(weservStatic(bannerUrl)||bannerUrl):bannerUrl;
    pbSwapArt($('#pbBanner'),banner
      ?`<img ${banner[8]?`class="anim" data-prio="1" data-poster="1" fetchpriority="high" data-anim-src="${esc(bannerUrl)}" src="${esc(bannerPoster)}"`:`fetchpriority="high" src="${esc(bannerUrl)}"`} alt="">`
      :`<span>${t('banner')}</span>`,banner?[bannerUrl]:[]);
  }
  const frameAsset=frame?pbAsset('frame',frame[0]):null;
  const layer=frameAsset?(frameAsset[2]||'over'):'over';
  const frameSig=(frame?frame[0]+'|'+(frameAsset?cdn(frameAsset[0]):imgUrl(frame))+'|'+layer:'none')+'|avatar:'+(pbSharedView?'shared-default':pbAvatarVer);
  if(frameSig!==lastFrameSig){
    lastFrameSig=frameSig;
    const avatarHtml=`<img class="pb2-avatarImg" src="${esc(pbEffectiveAvatar()||PB_DEFAULT_AVATAR)}" alt="">`;
    const frameHtml=frame?`<img class="pb2-frameImg" fetchpriority="high" src="${esc(frameAsset?cdn(frameAsset[0]):imgUrl(frame))}" alt="">`:'';
    pbSwapArt($('#pbFrame'),layer==='under'?frameHtml+avatarHtml:avatarHtml+frameHtml,
      [frame?(frameAsset?cdn(frameAsset[0]):imgUrl(frame)):'',pbEffectiveAvatar()||PB_DEFAULT_AVATAR]);
  }
  const badgeAsset=badge?pbAsset('badge',badge[0]):null;
  const badgeSig=badge?badge[0]+'|'+(badgeAsset?cdn(badgeAsset[0]):imgUrl(badge)):'none';
  if(badgeSig!==lastBadgeSig){
    lastBadgeSig=badgeSig;
    pbSwapArt($('#pbBadgeArt'),badge
      ?`<img class="pb2-badgeImg" fetchpriority="high" src="${esc(badgeAsset?cdn(badgeAsset[0]):imgUrl(badge))}" alt="" title="${esc(badge[1])}">`:'',
      badge?[badgeAsset?cdn(badgeAsset[0]):imgUrl(badge)]:[]);
  }
  /* v250: remember exact preview art so the boot script can preload
     and paint it on refresh before data loads, no blank banner. */
  if(!pbSharedView)try{store.set('plato-pb-preview-art',{bannerAnim:banner?!!banner[8]:false,banner:banner?(bannerAsset?cdn(bannerAsset[0]):imgUrl(banner)):'',frame:frame?(frameAsset?cdn(frameAsset[0]):imgUrl(frame)):'',badge:badge?(badgeAsset?cdn(badgeAsset[0]):imgUrl(badge)):'',stars:profile.stars,badgeOn:!!badge,bubbleOn:!!profile.bubble,user:pbUser||PB_DEFAULT_USER,color:profile.color||PB_DEFAULT_COLOR,bio:profile.bio||''})}catch(e){}
  renderPbIdentity();
  renderPbBubble();
  syncPbTabs();
  $('#pbSummary').innerHTML=PB_SLOTS.map(([key])=>{
    const it=byId.get(profile[key]);
    return `<div class="pb2-summary-row" data-summary-slot="${key}"><span class="pb2-summary-thumb">${it?`<img loading="lazy" decoding="async" alt="" src="${esc(thumbUrl(it,180))}" data-orig="${esc(imgUrl(it))}">`:''}</span><button type="button" class="pb2-summary-go" aria-label="${esc(t({banner:'banner',frame:'frame',bubble:'chatBubble',badge:'badge'}[key]))}${it?': '+esc(it[1]):''}">${t({banner:'banner',frame:'frame',bubble:'chatBubble',badge:'badge'}[key])}</button><strong dir="auto">${it?'<bdi>'+esc(it[1])+'</bdi>':t('none')}</strong><span class="${it&&it[4]?'pips':''}">${it?priceLabel(it):''}</span>${it?`<button type="button" class="pb2-clear-slot" data-slot="${key}" aria-label="${esc(t('remove'))}: ${esc(it[1])}">✕</button>`:'<span></span>'}</div>`;
  }).join('')+(profile.starskin&&skinItem?`<div class="pb2-summary-row" data-summary-slot="identity"><span class="pb2-summary-thumb"><img loading="lazy" decoding="async" alt="" src="${esc(thumbUrl(skinItem,180))}" data-orig="${esc(imgUrl(skinItem))}"></span><button type="button" class="pb2-summary-go" aria-label="${esc(t('starSkin'))}: ${esc(skinItem[1])}">${t('starSkin')}</button><strong dir="auto"><bdi>${esc(skinItem[1])}</bdi></strong><span class="${skinItem[4]?'pips':''}">${priceLabel(skinItem)}</span><button type="button" class="pb2-clear-skin" aria-label="${esc(t('remove'))}: ${esc(skinItem[1])}">✕</button></div>`:'')+`<div class="pb2-summary-row total"><span></span><span>${t('total')}</span><strong></strong><span class="pb2-total-value"><span class="pb2-total-part"><img class="curIcon" src="assets/coin.png" alt="${t('coins')}"><span>${fmt(c)}</span><span>${t('coins')}</span></span><span class="pb2-total-dot" aria-hidden="true">·</span><span class="pb2-total-part"><img class="curIcon" src="assets/pip.png" alt="${t('pips')}"><span>${fmt(p)}</span><span>${t('pips')}</span></span></span><span></span></div>`;
  $$('#pbSummary .pb2-clear-slot').forEach(b=>b.onclick=e=>{e.stopPropagation();const slot=b.dataset.slot;pbSetSlot(slot,'',false);document.querySelector('[data-pb-tab="'+slot+'"]')?.focus({preventScroll:true})});
  const clearSkin=$('#pbSummary .pb2-clear-skin');if(clearSkin)clearSkin.onclick=e=>{e.stopPropagation();if(pbGuardShared())return;pbPushHistory();profile.starskin='';renderProfile();document.querySelector('[data-pb-tab="identity"]')?.focus({preventScroll:true})};
  /* v530 audit P2-01: no nested interactive. Row is plain, label is a
     real button (native Enter/Space), clear is its sibling; whole-row
     mouse tap still navigates. */
  $$('#pbSummary [data-summary-slot]').forEach(row=>{row.onclick=e=>{if(e.target.closest('button'))return;setPbTab(row.dataset.summarySlot)}});
  $$('#pbSummary .pb2-summary-go').forEach(b=>b.onclick=e=>{e.stopPropagation();setPbTab(b.closest('[data-summary-slot]').dataset.summarySlot)});
  renderSharedBar();
  if(!pbSharedView){const okSave=store.set('plato-profile',profile);if(okSave){renderProfile._warned=false;store.set('plato-profile-local-sig',pbParams())}else if(!renderProfile._warned){renderProfile._warned=true;toast(t('saveFailed'))}} /* v532 audit P3: warn again after a later failure, sig only on success */
  pbSyncHash();
}
let pbPreviewRO=null;
function watchPbPreview(){
  const wrap=$('.pb2-preview-wrap'); if(!wrap||pbPreviewRO)return;
  const tabs=$('.pb2-tabs');
  const set=()=>{document.documentElement.style.setProperty('--pb-preview-h',wrap.offsetHeight+'px');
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
    const box=document.createElement('div');box.id='pbAssetsError';box.className='empty';box.setAttribute('role','alert');
    box.innerHTML=`${t('loadFailed')} <button type="button" class="primary" id="pbAssetsRetry">${t('retry')}</button>`;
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
async function downloadProfilePng(){
  /* v425: without profile-assets the frame/bubble/badge would fall
     back to flat catalog previews and silently export a wrong PNG. */
  if(!PB_ASSETS&&(profile.banner||profile.frame||profile.bubble||profile.badge))
    return{ok:false,missing:t('profile')};
  const snapProfile={...profile,bio:pbClip(profile.bio,PB_BIO_MAX)},snapUser=pbClip(pbUser,PB_USERNAME_MAX),snapAvatar=pbEffectiveAvatar();
  const W=900,H=880,cv=document.createElement('canvas');cv.width=W;cv.height=H; /* fixed Plato bubble, fixed PNG */
  const x=cv.getContext('2d');
  const load=async u=>{if(!u)return null;const once=src=>new Promise(r=>{const im=new Image();let done=false;const fin=v=>{if(!done){done=true;clearTimeout(timer);r(v)}};const timer=setTimeout(()=>fin(null),10000);im.crossOrigin='anonymous';im.onload=()=>fin(im);im.onerror=()=>fin(null);im.src=src});let im=await once(u);if(im)return im;try{const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),10000);const res=await fetch(u,{mode:'cors',signal:ctl.signal});if(!res.ok){clearTimeout(timer);return null}const blob=await res.blob();clearTimeout(timer);const url=URL.createObjectURL(blob);try{im=await once(url)}finally{URL.revokeObjectURL(url)}return im}catch{return null}}; /* v425: a stalled image must not pin the download button forever */
  const assetUrl=(slot,id,preview=false)=>{const a=pbAsset(slot,id);const it=byId.get(id);return a?cdn(preview?(a[1]||a[0]):a[0]):(it?imgUrl(it):null)};
  x.fillStyle='#000';x.fillRect(0,0,W,H);
  /* v537 audit G6: every layer load starts together (Promise.all) and
     overlaps the font wait; serial awaits made worst-case export the
     SUM of seven 10s timeouts. Draw order and missing-layer priority
     below are unchanged from the serial version. */
  const pngStars=Math.max(0,Math.min(5,+snapProfile.stars||0));
  const pngSkin=STAR_SKINS.find(([k])=>k===snapProfile.starskin);
  const loadsP=Promise.all([
    load(assetUrl('banner',snapProfile.banner)),
    load(assetUrl('frame',snapProfile.frame)),
    load(snapAvatar||PB_DEFAULT_AVATAR),
    pngStars?load(cdn((pngSkin&&pngSkin[2])||PB_GOLD_STAR)):null,
    load(assetUrl('badge',snapProfile.badge)),
    snapProfile.bubble?load(assetUrl('bubble',snapProfile.bubble,true)):null,
    load(assetUrl('bubble',snapProfile.bubble))]);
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
  const drawCover=(im,dx,dy,dw,dh)=>{
    const iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height;
    const scale=Math.max(dw/iw,dh/ih), sw=dw/scale, sh=dh/scale;
    x.drawImage(im,(iw-sw)/2,(ih-sh)/2,sw,sh,dx,dy,dw,dh);
  };
  if(bannerIm){
    const bh=Math.round(W*0.36); /* v372: taller Plato banner space, 36% card width */
    x.save();roundRectPath(x,0,0,W,bh,[28,28,0,0]);x.clip();
    drawCover(bannerIm,0,0,W,bh);x.restore();
  }
  const frameSize=Math.round(W*0.3752),fx=(W-frameSize)/2,fy=Math.round(W*0.36-W*0.1876+W*0.0512); /* v366: 30.4% pfp on banner, 69.6% below */
  const avatarSize=Math.round(W*0.2613),ax=(W-avatarSize)/2,ay=fy+(frameSize-avatarSize)/2;
  const frameAsset=pbAsset('frame',snapProfile.frame);
  const layer=frameAsset?(frameAsset[2]||'over'):'over';
  const drawAvatar=()=>{ /* GIF avatar: canvas draws first frame */
    x.save();x.beginPath();x.arc(W/2,ay+avatarSize/2,avatarSize/2,0,Math.PI*2);x.clip();
    if(avatarIm)drawCover(avatarIm,ax,ay,avatarSize,avatarSize);
    else{x.fillStyle='#1b1b20';x.fillRect(ax,ay,avatarSize,avatarSize)}
    x.restore();
  };
  if(layer==='under'&&frameIm)x.drawImage(frameIm,fx,fy,frameSize,frameSize);
  drawAvatar();
  if(layer!=='under'&&frameIm)x.drawImage(frameIm,fx,fy,frameSize,frameSize);
  let y=fy+frameSize+Math.round(W*0.0487)-Math.round(W*0.0069)-Math.round(W*0.01)-Math.round(W*0.007); /* v376: name and bubble up another .7cqw toward pfp */
  x.textAlign='center';
  const name=snapUser||PB_DEFAULT_USER;
  const stars=pngStars;
  /* shrink the whole name row to fit long usernames inside the card */
  let fontPx=50, nameW=0, starsW=0, badgeW=0, miniW=0, groupW=0;
  for(;;){
    x.font=`700 ${fontPx}px Inter,Vazirmatn,"Noto Sans Arabic",sans-serif`;
    nameW=x.measureText(name).width;
    const k=fontPx/50;
    starsW=sim&&stars?(stars*48-3)*k:0; badgeW=badgeIm?56*k:0; miniW=miniIm?56*k:0;
    groupW=nameW+(starsW?16*k+starsW:0)+(badgeW?16*k+badgeW:0)+(miniW?(badgeW?12:16)*k+miniW:0);
    if(groupW<=W-80||fontPx<=24)break;
    fontPx-=2;
  }
  const k=fontPx/50;
  x.fillStyle=snapProfile.color||PB_DEFAULT_COLOR;x.direction=firstStrongDir(name);
  let sx=(W-groupW)/2;
  x.textAlign='left'; x.fillText(name,sx,y); sx+=nameW;
  if(starsW){sx+=16*k;for(let i=0;i<stars;i++){x.drawImage(sim,sx,y-40*k,45*k,45*k);sx+=48*k}sx-=3*k}
  if(badgeIm){sx+=16*k;x.drawImage(badgeIm,sx,y-48*k,56*k,56*k);sx+=56*k}
  if(miniIm){sx+=(badgeIm?12:16)*k;x.drawImage(miniIm,sx,y-48*k,56*k,56*k)}
  x.textAlign='center';
  y+=Math.round(W*0.0399)+Math.round(W*0.0069); /* v401: bubble a few px lower, matches CSS margin 3.29cqw */
  const bioText=snapProfile.bio||sampleBio();
  const bw=Math.round(W*0.88),bh2=Math.round(W*0.1852),bx=(W-bw)/2; /* v372 fixed wider Plato bubble 88% x 18.52% */
  if(bubbleIm)drawNineSlice(x,bubbleIm,bx,y,bw,bh2);
  else{x.fillStyle='#26262c';roundRectPath(x,bx,y,bw,bh2,24);x.fill()}
  const bubbleAsset=pbAsset('bubble',snapProfile.bubble);
  x.fillStyle=bubbleAsset?(bubbleAsset[2]||'#ffffff'):'#ffffff';
  /* direction from the drawn text: empty bio draws the fa/ar sample */
  x.direction=firstStrongDir(bioText);
  /* Wrap on word boundaries (Persian letter joins survive); only a single
     word wider than the bubble falls back to grapheme splitting. */
  const seg=window.Intl&&Intl.Segmenter?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
  const graphemesOf=w=>seg?[...seg.segment(w)].map(z=>z.segment):[...w];
  let bioPx=Math.round(W*0.0459),lines=[]; /* fixed Roboto size; only long text shrinks to stay in fixed bubble */
  for(;bioPx>=22;bioPx-=2){
    x.font=`400 ${bioPx}px Roboto,Vazirmatn,"Noto Sans Arabic",Arial,sans-serif`;
    lines=[];let line='';
    const pushWord=w=>{
      const next=line?line+' '+w:w;
      if(line&&x.measureText(next).width>bw*0.81){lines.push(line);line=w}else line=next;
      while(x.measureText(line).width>bw*0.81){ /* one over-wide word */
        let cut=''; for(const g of graphemesOf(line)){if(cut&&x.measureText(cut+g).width>bw*0.81)break;cut+=g}
        if(!cut)break; lines.push(cut); line=line.slice(cut.length);
      }
    };
    for(const w of bioText.split(/\s+/).filter(Boolean))pushWord(w);
    if(line)lines.push(line);
    if(lines.length<=2)break;
  }
  if(lines.length>2){lines=lines.slice(0,2);lines[1]=lines[1].replace(/\s*$/,'')+'…'}
  const lineH=Math.round(bioPx*1.28); /* v373: matches CSS line box */
  lines.forEach((l,i)=>{const m=x.measureText(l),asc=m.actualBoundingBoxAscent||bioPx*0.72,desc=m.actualBoundingBoxDescent||bioPx*0.21,cy=y+bh2/2+(i-(lines.length-1)/2)*lineH+bioPx*0.022;x.fillText(l,W/2,cy+(asc-desc)/2)}); /* v373: glyph-box optical centre */
  x.direction='ltr';x.fillStyle='#9a9aa3';x.font='24px Inter,Vazirmatn,sans-serif';
  x.fillText('PlatoDex by Heiraad',W/2,Math.min(H-28,y+bh2+52));
  if(missing){dbg('PNG FAIL missing '+missing);cv.width=0;cv.height=0;return{ok:false,missing}}
  try{
    const blob=await new Promise(r=>cv.toBlob(r,'image/png'));cv.width=0;cv.height=0;
    if(!blob)return{ok:false,missing:''};
    const a=document.createElement('a');a.download='plato-profile.png';a.href=URL.createObjectURL(blob);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);return{ok:true};
  }catch(e){dbg('PNG FAIL '+(e&&e.message));cv.width=0;cv.height=0;return{ok:false,missing:''}}
}
/* ---------- Events: official Plato calendar, local timezone, smart countdown ---------- */
let EVENTS=null, eventsPromise=null, eventsTimer=0, eventsTick=null;
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInterval(eventsTimer);eventsTimer=0}else if(state.view==='events'&&eventsTick&&!eventsTimer){eventsTick();if(eventsTick&&!eventsTimer)eventsTimer=setInterval(eventsTick,1000)}});
const EV_ICONS={
 ranked:'<path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1"/>',
 monster:'<path d="M5 21v-8a7 7 0 0 1 14 0v8l-2.3-2L14.4 21l-2.4-2-2.4 2-2.3-2L5 21Z"/><circle cx="9.5" cy="12" r=".6" fill="currentColor"/><circle cx="14.5" cy="12" r=".6" fill="currentColor"/>',
 robot:'<rect x="5" y="9" width="14" height="10" rx="2"/><path d="M12 9V5M8 5h8"/><circle cx="9.5" cy="14" r=".6" fill="currentColor"/><circle cx="14.5" cy="14" r=".6" fill="currentColor"/><path d="M9 17h6"/>',
 nature:'<path d="M12 21v-8"/><path d="M12 13C12 9 9 5 4 5c0 5 3 8 8 8ZM12 11c0-4 3-7 8-7 0 4-3 7-8 7Z"/>',
 thread:'<circle cx="12" cy="12" r="8"/><path d="M5 9c4 2 10 2 14 0M5 15c4-2 10-2 14 0M9 4.5c-2 5-2 10 0 15M15 4.5c2 5 2 10 0 15"/>',
 winter:'<path d="M12 3v18M5 7l14 10M19 7L5 17M12 3l-2 2m2-2 2 2M12 21l-2-2m2 2 2-2"/>',
 spark:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>'
};
function evKind(title){
 const x=title.toLowerCase();
 if(/ranked|season|tournament|league/.test(x))return['ranked','#f5c451'];
 if(/monster|werewolf|zombie|ghost|halloween/.test(x))return['monster','#a78bfa'];
 if(/brawlbot|robot|bot\b|tank/.test(x))return['robot','#4db2ff'];
 if(/winter|snow|christmas|holiday/.test(x))return['winter','#7dd3fc'];
 if(/evergreen|garden|forest|spring|bloom|nature/.test(x))return['nature','#34d399'];
 if(/thread|stitch|sew|knit/.test(x))return['thread','#f472b6'];
 return['spark','#d8c690'];
}
const evIcon=(title,cls)=>{const[kind,color]=evKind(title);return `<span class="${cls}" data-kind="${kind}" style="--ev:${color}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${EV_ICONS[kind]}</svg></span>`};
function evStart(ev,hourUtc){const[y,m,d]=ev.date.split('-').map(Number);return Date.UTC(y,m-1,d,hourUtc??17)}
function evLocale(){return lang==='fa'?'fa-IR-u-ca-persian':LANGS[lang].locale+'-u-ca-gregory'} /* fa: Shamsi/Jalali dates */
function evWhen(ts){
 if(lang==='fa'){ /* natural Shamsi order: weekday day month year, time */
  const parts=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Tehran'}).formatToParts(ts);
  const g=type=>(parts.find(x=>x.type===type)||{}).value||'';
  return `${g('weekday')} ${g('day')} ${g('month')} ${g('year')}، ${g('hour')}:${g('minute')}`;
 }
 return new Intl.DateTimeFormat(evLocale(),{weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}).format(ts);
}
function evRel(ts){
 const day=864e5;
 let da,db;
 if(lang==='fa'){ /* relative day in Tehran, matching fa times */
  const ymd=t=>{const q={};new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(t).forEach(x=>q[x.type]=+x.value);return Date.UTC(q.year,q.month-1,q.day)};
  da=ymd(ts);db=ymd(Date.now());
 }else{
  const a=new Date(ts), b=new Date();
  da=new Date(a.getFullYear(),a.getMonth(),a.getDate());db=new Date(b.getFullYear(),b.getMonth(),b.getDate());
 }
 const diff=Math.round((da-db)/day);
 if(lang==='fa'&&diff>2)return fmt(diff)+' روز دیگه'; /* natural owner wording */
 try{return new Intl.RelativeTimeFormat(evLocale(),{numeric:'auto'}).format(diff,'day')}catch{return ''}
}
function loadEvents(){
 if(EVENTS)return Promise.resolve(EVENTS);
 if(!eventsPromise)eventsPromise=fetchJsonTimeout('data/events.json')
  .then(d=>{EVENTS=d;return d}).catch(e=>{eventsPromise=null;dbg('events fail '+(e&&e.message));return null});
 return eventsPromise;
}
function evCard(ev,hourUtc,past){
 const ts=evStart(ev,hourUtc);
 return `<article class="ev-card${past?' past':''}">${evIcon(ev.title,'ev-ico')}<div class="ev-main"><strong><bdi>${esc(ev.title)}</bdi></strong><span><span class="ev-approx" title="${esc(t('approx'))}">≈</span> <time datetime="${new Date(ts).toISOString()}">${esc(evWhen(ts))}</time></span></div><span class="ev-rel ev-pill">${esc(evRel(ts))}</span></article>`;
}
/* v474: hero title fully on one line, no ellipsis for realistic titles
   (owner v473 phone 384px: "New Winter Match Mons..." truncated; the
   scrollWidth-only fit never shrank it). Measure the real text width on
   canvas with the computed font/weight/letter-spacing instead of trusting
   scrollWidth of the ellipsized box (and pre-font-swap layout), scale
   down proportionally, floor 12px, ellipsis only past that floor. Refit
   after document.fonts.ready in renderEvents: the Inter/Vazirmatn/Noto
   swap can widen the title after the first fit. Same rule all languages;
   the date stays under the title in normal block flow. */
function fitEvHeroTitle(root){
 const el=(root||document).querySelector('.ev-hero-title'); if(!el)return;
 el.style.fontSize='';
 const avail=el.clientWidth; if(!avail)return;
 const cs=getComputedStyle(el), base=parseFloat(cs.fontSize)||24;
 let need=el.scrollWidth;
 try{
  const ctx=fitEvHeroTitle._ctx||(fitEvHeroTitle._ctx=document.createElement('canvas').getContext('2d'));
  if(ctx){
   ctx.font=cs.fontStyle+' '+cs.fontWeight+' '+base+'px '+cs.fontFamily;
   const text=el.textContent||'', ls=parseFloat(cs.letterSpacing)||0;
   need=Math.max(need,ctx.measureText(text).width+ls*Math.max(0,text.length-1));
  }
 }catch(e){}
 if(need<=avail)return;
 let size=Math.max(12,Math.floor(base*(avail-1)/need*10)/10);
 el.style.fontSize=size+'px';
 while(el.scrollWidth>avail&&size>12){size=Math.max(12,Math.round((size-0.5)*10)/10);el.style.fontSize=size+'px'}
}
let evFitResizeT=0;
addEventListener('resize',()=>{clearTimeout(evFitResizeT);evFitResizeT=setTimeout(()=>{if(state.view==='events')fitEvHeroTitle($('#eventsRoot'))},120)},{passive:true});
let eventsRenderGen=0;
async function renderEvents(){
 const root=$('#eventsRoot'); if(!root)return;
 const gen=++eventsRenderGen;
 clearInterval(eventsTimer); eventsTimer=0; eventsTick=null;
 const data=await loadEvents();
 if(state.view!=='events'||gen!==eventsRenderGen)return;
 if(!data||!Array.isArray(data.events)){root.innerHTML=`<div class="empty" role="alert">${t('eventsLoadFail')} <button type="button" class="primary" id="eventsRetry">${t('retry')}</button></div>`;root.querySelector('#eventsRetry')?.addEventListener('click',()=>renderEvents());return}
 const hourUtc=Number.isInteger(data.releaseHourUtc)&&data.releaseHourUtc>=0&&data.releaseHourUtc<=23?data.releaseHourUtc:17;
 const now=Date.now();
 const all=data.events.filter(e=>e&&typeof e.title==='string'&&e.title
  &&/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')
  &&(()=>{const[y,m,d]=e.date.split('-').map(Number);const dt=new Date(Date.UTC(y,m-1,d));
    return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d})())
  .map(e=>({...e,ts:evStart(e,hourUtc)})).sort((a,b)=>a.ts-b.ts);
 const next=all.find(e=>e.ts>now);
 /* release-day: estimated hour passed but the official date is still
    today (UTC) — show "releasing today", not past */
 const liveSet=new Set(all.filter(e=>e.ts<=now&&now<Date.UTC(+e.date.slice(0,4),+e.date.slice(5,7)-1,+e.date.slice(8,10)+1)));
 const live=all.find(e=>liveSet.has(e)); /* v425: every same-day event is live/today, the second one is not Past */
 const heroEv=live||next;
 const upcoming=all.filter(e=>e!==heroEv&&(e.ts>now||liveSet.has(e)));
 const past=all.filter(e=>e.ts<=now&&!liveSet.has(e)).reverse();
 const tzRaw=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
 /* fa times are always Tehran (evWhen/evRel), so the note must name
    Tehran and the Tehran release clock, not the visitor's city. */
 const tz=lang==='fa'?'تهران':(tzRaw.split('/').pop().replace(/_/g,' ')||tzRaw);
 const _now=new Date(), refTs=heroEv?heroEv.ts:Date.UTC(_now.getUTCFullYear(),_now.getUTCMonth(),_now.getUTCDate(),hourUtc);
 const time=new Intl.DateTimeFormat(evLocale(),{hour:'numeric',minute:'2-digit',...(lang==='fa'?{timeZone:'Asia/Tehran',hourCycle:'h23'}:{})}).format(refTs);
 let hero='';
 if(heroEv){
  hero=`<article class="ev-hero" style="--ev:${evKind(heroEv.title)[1]}">
   <div class="ev-hero-top">${evIcon(heroEv.title,'ev-ico big')}<div><span class="ev-kicker">${t('nextEvent')} · ${esc(live?t('evToday'):evRel(heroEv.ts))}</span><h3 class="ev-hero-title"><bdi>${esc(heroEv.title)}</bdi></h3><p><span class="ev-approx" title="${esc(t('approx'))}">≈</span> <time datetime="${new Date(heroEv.ts).toISOString()}">${esc(evWhen(heroEv.ts))}</time></p></div></div>
   ${live?`<div class="ev-today">${t('evToday')}</div>`:`
   <div class="ev-count-label">${t('startsIn')} <span class="ev-approx">(${t('approx')})</span></div>
   <div class="ev-count" role="timer" aria-label="${esc(t('startsIn'))} ${esc(heroEv.title)}">
    ${[['evDays','d'],['evHours','h'],['evMins','m'],['evSecs','s']].map(([k,u])=>`<div class="ev-unit"><strong data-ev="${u}">–</strong><span>${t(k)}</span></div>`).join('')}
   </div>`}</article>`;
 }else hero=`<div class="empty">${t('noUpcoming')}</div>`;
 root.innerHTML=hero
  +(upcoming.length?`<h3 class="ev-h">${t('upcoming')}</h3><div class="ev-list">${upcoming.map(e=>evCard(e,hourUtc,false)).join('')}</div>`:'')
  +(past.length?`<h3 class="ev-h">${t('pastEvents')}</h3><div class="ev-list">${past.map(e=>evCard(e,hourUtc,true)).join('')}</div>`:'')
  +`<p class="ev-note">${esc(t('eventsNote',{tz,time})).replace(esc(tz),`<bdi>${esc(tz)}</bdi>`).replace(esc(time),`<bdi>${esc(time)}</bdi>`)}</p>` /* v537 audit G6: FA note substitutes the Tehran release clock from releaseHourUtc, never a hardcoded 20:30 */
  +(data.updated?`<p class="ev-sync">${esc(t('eventsSync',{date:fmtSyncDate(data.updated)}))}</p>`:'');
 fitEvHeroTitle(root);
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(state.view==='events')fitEvHeroTitle(root)});
 const dayFmt=(()=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:lang==='fa'?'Asia/Tehran':undefined,year:'numeric',month:'2-digit',day:'2-digit'})}catch{return null}})();
 const dayKey=()=>dayFmt?dayFmt.format(Date.now()):new Date().toDateString();
 const tickEls={};root.querySelectorAll('[data-ev]').forEach(el=>tickEls[el.dataset.ev]=el);
 const countEl=root.querySelector('.ev-count');
 const renderedDay=dayKey(); let lastDayCheck=Date.now(),lastAriaMin=-1; const lastVals={};
 const tick=()=>{
   if(state.view!=='events'||document.hidden){clearInterval(eventsTimer);eventsTimer=0;if(state.view!=='events')eventsTick=null;return}
   if(Date.now()-lastDayCheck>=15000){lastDayCheck=Date.now(); /* v425: cached day check, not an Intl format every second */
     if(dayKey()!==renderedDay){clearInterval(eventsTimer);eventsTimer=0;eventsTick=null;renderEvents();return}}
   if(!next||live)return;
   let diff=next.ts-Date.now();
   if(diff<=0){clearInterval(eventsTimer);eventsTimer=0;eventsTick=null;renderEvents();return}
   const vals={d:Math.floor(diff/864e5),h:Math.floor(diff/36e5)%24,m:Math.floor(diff/6e4)%60,s:Math.floor(diff/1e3)%60};
   for(const u in vals){if(lastVals[u]===vals[u])continue;lastVals[u]=vals[u];const el=tickEls[u];if(el)el.textContent=fmt(vals[u])} /* v425: write changed units only */
   const totalMin=Math.floor(diff/6e4);
   if(countEl&&totalMin!==lastAriaMin){lastAriaMin=totalMin; /* aria-label carries remaining time, refreshed per minute, no live chatter */
     countEl.setAttribute('aria-label',t('startsIn')+' '+next.title+': '+vals.d+' '+t('evDays')+', '+vals.h+' '+t('evHours')+', '+vals.m+' '+t('evMins'))}
 };
 document.body.classList.add('events-ready');
 eventsTick=tick; if(!document.hidden){tick(); if(eventsTick)eventsTimer=setInterval(tick,1000)}
}

/* v235 root fix (owner: tab animation invisible): the entrance used
   to start AFTER the heavy profile/events render, so on a real phone
   the main thread was busy building the view and the fade was mostly
   over before the first painted frame. The entrance now starts in
   the same frame the view unhides, before any render work, and the
   calm model is clearly visible: 340ms, opacity held low through
   the middle, scale .982 to 1 around the top of the viewport, no
   directional slide. Outgoing view hard-hides (no ghost); scroll
   is remembered. */
const viewScroll={catalog:0,profile:0,events:0};
let viewBooted=false;
let viewRenderToken=0;let morphAnims=[];let switchGuardTimer=0;
let searchDeb=0; /* v425: a pending search debounce must not yank the user back to Catalog after a view switch */
function switchView(v,fromHistory){
  if(!['profile','events'].includes(v))v='catalog';
  const prevView=state.view;
  if(prevView!==v&&searchDeb){clearTimeout(searchDeb);searchDeb=0;
    /* v430 audit: typed query sat in the box while the grid kept
       all 12,320 on return. Flush it into state and rebuild on
       return instead of dropping the debounce. */
    const qv=$('#search')?.value??''; if(qv!==state.q){state.q=qv;catalogStale=true}}
  if(prevView!==v&&typeof hideToast==='function')hideToast(); /* v329: no toast crosses a view switch */
  if(prevView==='catalog'&&v!=='catalog'&&typeof cancelCurrencyGrid==='function')cancelCurrencyGrid();
  if(prevView==='catalog'&&v!=='catalog'&&typeof cancelApplyFilters==='function'&&cancelApplyFilters())catalogStale=true; /* v535: pending sort/filter rebuilds on return, never renders hidden */
  if(prevView!==v&&typeof cancelCatalogPreload==='function')cancelCatalogPreload(); /* v444 experiment: tab change cancels preload */
  if(prevView!==v&&typeof cancelPickerPreload==='function')cancelPickerPreload(); /* v446 preload: view change cancels picker preload */
  /* v250 rapid-switch ghost root: a morph still in flight left the
     header at the old height with the search row forced visible, so
     the next switch measured a fake height and the search ghosted
     under Profile/Events while EN/cart sat in implicit grid columns.
     Cancel and clear morph state before measuring anything. */
  if(morphAnims.length){morphAnims.forEach(a=>{try{a.cancel()}catch(e){}});morphAnims=[]}
  const bar0=$('.topbar');
  if(bar0&&bar0.classList.contains('header-morph')){bar0.classList.remove('header-morph');bar0.style.height='';const s0=bar0.querySelector('.searchwrap');if(s0){s0.style.display='';s0.getAnimations().forEach(a=>a.cancel())}}
  const headerBefore=bar0?.getBoundingClientRect();
  if(prevView!==v)viewScroll[prevView]=scrollY;
  if(v!=='profile'&&pbSharedView)pbSharedLeft=true;
  if(v==='profile'&&pbSharedView&&pbSharedLeft)pbRestoreOwnProfile(); /* shared link was left behind: own saved set, not the shared lock */
  if(prevView==='profile'&&v!=='profile'){const bc=$('#pbBubbleCanvas');if(bc){bc.width=0;bc.height=0}pbBubblePaintedSrc='';if(pbBubbleCanvas){pbBubbleCanvas.width=0;pbBubbleCanvas.height=0;pbBubbleCanvas=null;pbBubbleCanvasSrc=''}}
  state.view=v;document.body.dataset.view=v;document.documentElement.dataset.bootView=v;
  if(typeof syncDesktopFilterToggle==='function')syncDesktopFilterToggle(); /* v431: inline desktop-hide geometry is catalog-only */
  /* v259 ghost root: while the switch runs, glass stops sampling
     the backdrop (stale outgoing-view snapshot on Android Chrome). */
  if(viewBooted&&prevView!==v){document.body.classList.add('view-switching');clearTimeout(switchGuardTimer);switchGuardTimer=setTimeout(()=>document.body.classList.remove('view-switching'),400)}
  $$('.tab').forEach(el=>{const on=el.dataset.view===v;el.classList.toggle('active',on);el.setAttribute('aria-selected',String(on));el.tabIndex=on?0:-1});
  const switchT0=performance.now();
  moveTopPill(); /* pill starts now, before the heavy render below */
  if(viewBooted&&prevView!==v&&!fromHistory){
    const url=v==='events'?'#events':v==='profile'?'#profile':location.pathname+location.search;
    history.pushState({view:v},'',url); /* back returns to the previous tab */
  }
  for(const name of ['catalog','profile','events']){
    const sec=$('#view-'+name);
    if(name!==v&&!sec.hidden){
      /* cancel entrance/sticky compositing animations in the view being
         hidden so no ghost of it paints over the next view */
      try{sec.getAnimations({subtree:true}).forEach(a=>a.cancel())}catch(e){}
    }
    sec.hidden=name!==v;
  }
  /* Mobile header morph: catalog header is 50px taller (search row).
     Instant height change made header/content/footer jump and the
     white pill look lagging. Clip the header and translate main on
     the compositor instead; layout height changes only at the end,
     when the visual position already matches. */
  if(viewBooted&&prevView!==v&&innerWidth<=860&&headerBefore&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const bar=$('.topbar'),main=$('#mainContent'),search=$('.topbar .searchwrap');
    const newH=bar.getBoundingClientRect().height,delta=headerBefore.height-newH;
    if(Math.abs(delta)>.5&&bar.animate&&main){
      morphAnims.forEach(a=>{try{a.cancel()}catch(e){}});morphAnims=[];
      const leaving=delta>0;
      bar.classList.add('header-morph');
      let searchAnim=null;
      /* v264 header ghost root (owner rapid-switch video): the
         search/Filters row stayed painted through the morph, fading
         over Profile/Events on the way out and sliding ghosted
         under the tabs on the way back. It now never paints
         outside Catalog: hidden in the same frame as the swap when
         leaving, and fading in place at its final position (no
         travel) when entering. Only the header clip moves. */
      if(leaving){bar.style.height=headerBefore.height+'px';if(search)search.style.display='none'}
      else if(search)searchAnim=search.animate([{opacity:0},{opacity:1}],{duration:300,easing:'cubic-bezier(.22,1,.36,1)'});
      /* v259: search morph was untracked, so a rapid second switch
         left its fill-forwards ghost over the next view. Track it. */
      const opt={duration:340,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'};
      const clipAnim=bar.animate(leaving?[{clipPath:'inset(0 0 0 0)'},{clipPath:`inset(0 0 ${delta}px 0)`}]:[{clipPath:`inset(0 0 ${-delta}px 0)`},{clipPath:'inset(0 0 0 0)'}],opt);
      /* v264 jump root (owner: profile switch ghost + jump): main
         used to travel the full 50px header delta while the header
         clipped, so the whole incoming view slid and read as a
         jump. Main now sits at its FINAL visual position from the
         first frame (leaving: counter-translated by the full delta
         while the forced header height animates away underneath;
         entering: layout is already final, no transform at all).
         Only the header clip and search row move. Content is still. */
      const mainAnim=main.animate(leaving?[{transform:`translate3d(0,${-delta}px,0)`},{transform:`translate3d(0,${-delta}px,0)`}]:[{transform:'translate3d(0,0,0)'},{transform:'translate3d(0,0,0)'}],opt);
      morphAnims=[clipAnim,mainAnim,...(searchAnim?[searchAnim]:[])];
      const cleanup=()=>{if(morphAnims[0]!==clipAnim)return;morphAnims=[];bar.classList.remove('header-morph');bar.style.height='';if(search)search.style.display='';try{clipAnim.cancel();mainAnim.cancel();searchAnim?.cancel()}catch(e){}moveTopPill()};
      Promise.allSettled([clipAnim.finished,mainAnim.finished]).then(cleanup);
      setTimeout(cleanup,450);
    }
  }
  if(v!=='events'){clearInterval(eventsTimer);eventsTimer=0;eventsTick=null}
  if(v!=='profile'&&pbBubbleCanvas){pbBubbleCanvas=null;pbBubbleCanvasSrc='';pbBubblePaintedSrc=''} /* free 9-slice canvas RAM outside builder */
  let rebuilt=!!(v==='catalog'&&catalogStale&&DATA);
  const token=++viewRenderToken;
  const render=()=>{
    if(token!==viewRenderToken||state.view!==v)return;
    if(v==='profile')openProfile();
    else if(v==='events')renderEvents();
    else if(catalogStale&&DATA){buildFilters();applyFilters(true)}
    window.scrollTo({top:viewScroll[v]||0,behavior:'auto'});
    /* Settle header/compact state in the same task, before paint:
       the old rAF settle painted one frame with the wrong header
       and compact state, then popped. */
    moveTopPill();updatePbCompact();if(typeof syncTopbarScroll==='function')syncTopbarScroll(true);
    /* v265 desktop pill lag root: the synchronous render blocks the
       main thread, so the pill WAAPI created before it had not
       visibly moved when the first frame painted and looked like it
       lagged behind the Events view. Shift its timeline back by the
       render time so the pill position matches real elapsed time. */
    const ov=document.querySelector('.topbar .top-pill-text');
    if(ov&&ov._topAnim&&ov._topAnim.startTime!=null)ov._topAnim.startTime-=Math.max(0,performance.now()-switchT0);
  };
  /* v264 ghost root (owner video, frame proof): render was deferred
     two frames after unhiding, so the first painted frames showed
     the unrendered profile shell (empty Banner box, no avatar, no
     picker) semi-transparent over the outgoing catalog ghost, at
     the old scroll position, then the real view popped in 50px
     higher. Render synchronously in the tap task instead: the
     first painted frame is the complete incoming view at its
     final scroll and layout. The pill WAAPI started above keeps
     its timeline through the render, so it never lags the view. */
  render();
  /* Entrance fade on the complete view; render above ran in the
     same task before any paint (v264). */
  if(viewBooted&&prevView!==v&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const sec=$('#view-'+v);
    if(sec&&sec.animate){
      try{sec.getAnimations({subtree:true}).forEach(a=>a.cancel())}catch(e){}
      sec.style.willChange='opacity';
      /* v259: no scale transform on the whole view. A transforming
         view under sticky backdrop-filter glass is exactly what
         left the outgoing ghost snapshot. Calm fade stays. */
      const anim=sec.animate(
        [{opacity:.62,offset:0},{opacity:.88,offset:.45},{opacity:1,offset:1}],
        {duration:340,easing:'cubic-bezier(.25,.1,.25,1)',fill:'both'});
      const done=()=>{sec.style.willChange='';try{anim.cancel()}catch(e){}};
      anim.finished.then(done).catch(done);
    }
  }
  return rebuilt;
}

/* ---------- filters UI ---------- */
/* v269 smart adaptive filter sheet and reveal, finalized by
   owner. Rows height, sheet height and scrollTop share one clock
   below, so closing Games while scrolled cannot shrink or jump
   the sheet, and opening a section glides just enough to reveal
   its first options. */
let filtersBuilt=false, filtersTimer=0, warmScheduled=false;
function scheduleFilters(){
  if(filtersTimer||warmScheduled)return; warmScheduled=true; /* v430: filters may already be built sync; warm still runs once */
  const run=()=>{filtersTimer=0;if(DATA&&!filtersBuilt)buildFilters();
    /* Warm Profile/Events in idle time so the first tab switch does
       not block frames and make the white pill look lagging. */
    const warm=()=>{if(!DATA||state.view!=='catalog'||navigator.connection?.saveData)return;loadEvents();loadPbAssets()}; /* data only: hidden render cost TBT and DOM on catalog */
    if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:4000});else setTimeout(warm,2500)};
  if('requestIdleCallback' in window)filtersTimer=requestIdleCallback(run,{timeout:700});
  else filtersTimer=setTimeout(run,350);
}
let filtersGen=0; /* v526: sync rebuild supersedes a chunked boot build */
function buildFilters(){filtersGen++;const g=buildFiltersGen();let r=g.next();while(!r.done)r=g.next()}
async function buildFiltersChunked(){
  const gen=++filtersGen,g=buildFiltersGen();let r=g.next();
  while(!r.done){await yieldTask();if(gen!==filtersGen)return false;r=g.next()}
  return true;
}
function* buildFiltersGen(){
  if(!DATA)return; filtersBuilt=true;
  const typeCounts=new Map(), hueCounts=new Map(), flagCounts=new Map();
  {const slice={t:performance.now()};for(let i=0;i<ITEMS.length;i++){const it=ITEMS[i];typeCounts.set(it[2],(typeCounts.get(it[2])||0)+1);hueCounts.set(it[7],(hueCounts.get(it[7])||0)+1);for(const [bit] of FLAG_DEFS)if(it[5]&bit)flagCounts.set(bit,(flagCounts.get(bit)||0)+1);if((i&255)===255)yield* sliceTick(slice)}} /* v535: counts sliced */
  yield; /* v526 slice: counts done, type list next */
  const idx=name=>DATA.types.indexOf(name);
  const row=name=>{const i=idx(name);return i<0?'':`<label class="check"><input type="checkbox" data-type="${i}" ${state.types.has(i)?'checked':''}> ${esc(typeLabel(name).replace(/^Game - /,''))}<span class="n">${fmt(typeCounts.get(i)||0)}</span></label>`};
  const sec=(key,rows,open=true)=>`<div class="type-group"><button type="button" class="type-sec" aria-expanded="${open}">${t(key)}<svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="type-rows" ${open?'':'hidden'}>${rows.join('')}</div></div>`;
  const sub=(game,names)=>`<div class="type-sub">${esc(typeLabel(game))}</div>`+names.map(row).join('');
  const grouped=[
    sec('secProfile',['Banner','Frame','Chat','Badge','Star Skins'].map(row)),
    sec('secCollection',['Bundle','Hype'].map(row)),
    sec('secGames',[
      sub('Pool',['Game - Pool (Cue)','Game - Pool (Table)','Game - Pool (Effect)']),
      sub('Table Soccer',['Game - Table Soccer (Team)','Game - Table Soccer (Stadium)']),
      sub('Carrom',['Game - Carrom (Striker)','Game - Carrom (Table)']),
      sub('Dominoes',['Game - Dominoes (Tile)','Game - Dominoes (Mat)']),
      sub('Skeeball',['Game - Skeeball (Ball)','Game - Skeeball (Theme)']),
      sub('4 in a Row',['Game - 4 in a Row (Token)','Game - 4 in a Row (Theme)']),
      `<div class="type-sub">${t('secMoreGames')}</div>`+['Game - Ocho','Game - Bowling','Game - Ludo','Game - Match Monsters','Game - Cup Pong','Game - Dice Party','Game - Basketball','Game - Bingo','Game - Card','Game - Brawlbots','Game - Legions','Game - Archery','Game - Werewolf'].map(row).join('')
    ],false)
  ];
  const placed=new Set(['Banner','Frame','Chat','Badge','Star Skins','Bundle','Game - Card','Hype','Game - Pool (Cue)','Game - Pool (Table)','Game - Pool (Effect)','Game - Table Soccer (Team)','Game - Table Soccer (Stadium)','Game - Carrom (Striker)','Game - Carrom (Table)','Game - Dominoes (Tile)','Game - Dominoes (Mat)','Game - Skeeball (Ball)','Game - Skeeball (Theme)','Game - 4 in a Row (Token)','Game - 4 in a Row (Theme)','Game - Ocho','Game - Bowling','Game - Ludo','Game - Match Monsters','Game - Cup Pong','Game - Dice Party','Game - Basketball','Game - Bingo','Game - Card','Game - Brawlbots','Game - Legions','Game - Archery','Game - Werewolf']);
  const leftovers=DATA.types.filter(name=>!placed.has(name));
  if(leftovers.length)grouped.push(sec('secMoreGames',leftovers.map(row)));
  $('#typeList').innerHTML=grouped.join('');
  /* v223 accordions, fast with no ghost: the old cancel handler ran
     after a rapid second tap had already started the next animation,
     cleared overflow mid-flight and let the rows spill over the next
     section heading. A token now owns each animation, rows stay fully
     opaque and clipped inside their own box, and motion starts from
     the current height. 180 to 260ms, chevron on the same curve. */
  /* Smart adaptive model: rows height, sheet height and
     scrollTop share one rAF clock and one eased progress, so the
     scroll range and the scroll position reach their final values
     together and the browser never clamps mid-flight. Final sheet
     height adapts to final content (full height while content is
     tall, content height when it fits), final scrollTop is the
     header-anchored value clamped to the final range, and rows
     stay fully opaque, so no faded sliver can pin above Apply. */
  const smartEase=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2; /* gentle in-out, low peak speed */
  const smartToggle=(b,rows,open)=>{
    const aside=$('#sidebar .side-scroll')||$('#sidebar'),sheet=$('#sidebar');
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const token=(rows._animToken||0)+1; rows._animToken=token;
    if(rows._markCleanup){rows._markCleanup();rows._markCleanup=null} /* v533 audit P3: superseded toggle must not leak wheel/touchmove pair */
    if(rows._anim){rows._anim.cancel();rows._anim=null}
    if(rows._smartRaf){cancelAnimationFrame(rows._smartRaf);rows._smartRaf=0}
    if(sheet&&sheet._hAnim){sheet._hAnim.cancel();sheet._hAnim=null}
    const wasHidden=rows.hidden;
    const currentH=wasHidden?0:rows.getBoundingClientRect().height;
    if(open)rows.hidden=false;
    const fullH=rows.scrollHeight;
    const fromH=open?currentH:currentH||fullH,toH=open?fullH:0;
    const startScroll=aside?aside.scrollTop:0;
    const startSheetH=sheet?sheet.getBoundingClientRect().height:0;
    const startClient=aside?aside.clientHeight:0;
    const chrome=Math.max(0,startSheetH-startClient);
    /* Games rows carry a 12px top margin against the header 8px
       bottom margin. That net 4px appears on open and disappears
       when hidden on close, so include it in final scroll height.
       Without it the browser clamped scrollTop by 4px at settle
       and the header jumped after the animation. */
    const externalGap=Math.max(0,
      (parseFloat(getComputedStyle(rows).marginTop)||0)-
      (parseFloat(getComputedStyle(b).marginBottom)||0));
    const gapDelta=open?(wasHidden?externalGap:0):-externalGap;
    const finalScrollH=aside?Math.max(0,aside.scrollHeight+(toH-fromH)+gapDelta):0;
    let sheetMax=startSheetH;
    if(sheet){const mh=getComputedStyle(sheet).maxHeight;
      sheetMax=(/dvh|vh$/.test(mh)?innerHeight*parseFloat(mh)/100:parseFloat(mh))||startSheetH}
    const finalSheetH=sheet?Math.min(sheetMax,Math.max(Math.min(240,sheetMax),finalScrollH+chrome)):startSheetH;
    const finalClient=Math.max(0,finalSheetH-chrome);
    const finalMaxScroll=Math.max(0,finalScrollH-finalClient);
    const baseTargetScroll=startScroll+(finalSheetH-startSheetH);
    /* Smart reveal: opening a section glides the sheet down just
       enough to show its first options when they would land below
       the fold. The header never moves above a 64px context line,
       the glide is capped at 160px, and closing never auto scrolls. */
    let revealScroll=0;
    if(open&&aside){
      const asideRect=aside.getBoundingClientRect(),headRect=b.getBoundingClientRect();
      const finalHeadTop=(headRect.top-asideRect.top)-(baseTargetScroll-startScroll);
      const revealRows=Math.min(176,Math.max(96,finalClient*.32));
      const wanted=finalHeadTop+headRect.height+revealRows-finalClient;
      if(wanted>0)revealScroll=Math.min(160,wanted,Math.max(0,finalHeadTop-64));
    }
    const targetScroll=Math.min(finalMaxScroll,Math.max(0,baseTargetScroll+revealScroll));
    let userScrolled=false;
    const markUser=()=>{userScrolled=true};
    if(aside){aside.addEventListener('wheel',markUser,{once:true,passive:true});
      aside.addEventListener('touchmove',markUser,{once:true,passive:true});
      rows._markCleanup=()=>{aside.removeEventListener('wheel',markUser);aside.removeEventListener('touchmove',markUser)}}
    const settle=()=>{
      if(rows._markCleanup){rows._markCleanup();rows._markCleanup=null}
      if(rows._animToken!==token)return;
      rows._smartRaf=0;rows.classList.remove('animating');
      rows.style.height='';rows.style.opacity='';
      if(!open)rows.hidden=true; rows.inert=!open;
      if(sheet)sheet.style.height='';
      if(aside&&!userScrolled)aside.scrollTop=targetScroll;
    };
    rows.inert=!open;
    if(reduce){if(sheet)sheet.style.height=finalSheetH+'px';
      rows.style.height=toH+'px';settle();return}
    const dist=Math.abs(toH-fromH);
    const dur=Math.round(Math.min(820,Math.max(360,360+dist*.32)));
    const chev=b.querySelector('.chev');
    if(chev)chev.style.transitionDuration=dur+'ms';
    rows.classList.add('animating');
    rows.style.height=fromH+'px';rows.style.opacity='1';
    if(sheet)sheet.style.height=startSheetH+'px';
    let startT=0;
    const frame=now=>{
      if(rows._animToken!==token)return;
      if(!startT)startT=now;
      const p=Math.min(1,(now-startT)/dur),e=smartEase(p);
      rows.style.height=(fromH+(toH-fromH)*e)+'px';
      if(sheet)sheet.style.height=(startSheetH+(finalSheetH-startSheetH)*e)+'px';
      if(aside&&!userScrolled)aside.scrollTop=startScroll+(targetScroll-startScroll)*e;
      if(p<1)rows._smartRaf=requestAnimationFrame(frame);
      else settle();
    };
    rows._smartRaf=requestAnimationFrame(frame);
  };
  $$('#typeList .type-sec').forEach(b=>b.addEventListener('click',()=>{
    const rows=b.nextElementSibling,open=b.getAttribute('aria-expanded')!=='true';
    b.setAttribute('aria-expanded',String(open));
    smartToggle(b,rows,open);
  }));
  yield; /* v526 slice: type list done, flag/hue lists next */
  $('#flagList').innerHTML=FLAG_DEFS.map(([bit,label])=>
    `<label class="check"><input type="checkbox" data-flag="${bit}" ${state.flags.has(bit)?'checked':''}> ${t('flag'+label)}<span class="n">${fmt(flagCounts.get(bit)||0)}</span></label>`).join('');
  $('#hueList').innerHTML=DATA.hues.map((h,i)=>
    `<button type="button" class="hue ${state.hues.has(i)?'active':''}" data-hue="${i}" aria-pressed="${state.hues.has(i)}" title="${esc(hueLabel(h))} (${fmt(hueCounts.get(i)||0)})" aria-label="${esc(hueLabel(h))} (${fmt(hueCounts.get(i)||0)})" style="background:${HUE_COLORS[h]||'#888'}"></button>`).join('');
  $$('#typeList input').forEach(el=>el.addEventListener('change',()=>{el.checked?state.types.add(+el.dataset.type):state.types.delete(+el.dataset.type);scheduleApplyFilters()}));
  $$('#flagList input').forEach(el=>el.addEventListener('change',()=>{el.checked?state.flags.add(+el.dataset.flag):state.flags.delete(+el.dataset.flag);scheduleApplyFilters()}));
  $$('#hueList .hue').forEach(el=>el.addEventListener('click',()=>{const i=+el.dataset.hue;state.hues.has(i)?state.hues.delete(i):state.hues.add(i);el.classList.toggle('active',state.hues.has(i));el.setAttribute('aria-pressed',String(state.hues.has(i)));scheduleApplyFilters()}));
  yield; /* v526 slice: lists done, facet counts next */
  yield* updateFacetCountsGen();
}

function syncHueSelected(){const el=$('#hueSelected');if(!el||!DATA)return;const names=[...state.hues].map(i=>hueLabel(DATA.hues[i]));el.textContent=names.length?t('selectedColors')+': '+names.join(', '):''}
function initUx316(){
 document.body.classList.add('semantic-badges'); /* v398 finalized always on, no toggle */
 const btn=$('#langBtn'),menu=$('#langMenu'),sel=$('#langSel');
 const LANG_NAMES={fa:'فارسی',en:'English',ar:'العربية',es:'Español',fr:'Français'};
 const syncLang=()=>{const code=btn&&btn.querySelector('.lang-code');if(code)code.textContent=lang.toUpperCase();if(btn)btn.setAttribute('aria-label',lang.toUpperCase()+' · Language / زبان / Idioma / Langue / اللغة: '+LANG_NAMES[lang]) /* v430 audit: visible code in accessible name */;if(menu)menu.querySelectorAll('button').forEach(b=>{const on=b.dataset.lang===lang;b.classList.toggle('active',on);b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1})};
 if(btn&&menu&&sel){menu.innerHTML=['fa','en','ar','es','fr'].map(l=>`<button type="button" role="menuitemradio" aria-checked="false" tabindex="-1" data-lang="${l}" lang="${l}" aria-label="${LANG_NAMES[l]}">${l.toUpperCase()}</button>`).join('');
  /* v519: menu lived inside .topbar, whose backdrop-filter makes it
     the containing block + stacking context for fixed descendants;
     in Profile Builder it clipped to the first item (FA only).
     Portal to body and anchor to the button, adaptive up/down. */
  document.body.appendChild(menu); guardMenuTap(menu); /* v520 */
  const placeLangMenu=()=>{const r=btn.getBoundingClientRect();const vh=(window.visualViewport?visualViewport.height:innerHeight);menu.style.maxHeight='';const mh=menu.offsetHeight,mw=menu.offsetWidth;const spaceBelow=vh-r.bottom-14,spaceAbove=r.top-14;const openUp=spaceBelow<Math.min(mh,180)&&spaceAbove>spaceBelow;const avail=Math.max(120,openUp?spaceAbove:spaceBelow);menu.style.maxHeight=avail+'px';menu.classList.toggle('open-up',openUp);menu.style.top=(openUp?Math.max(8,r.top-6-Math.min(mh,avail)):r.bottom+6)+'px';let left=document.documentElement.dir==='rtl'?r.left:r.right-mw;left=Math.max(8,Math.min(innerWidth-mw-8,left));menu.style.left=left+'px';menu.style.right='auto'};
  const openMenu=()=>{menu.hidden=false;btn.setAttribute('aria-expanded','true');syncLang();placeLangMenu()};
  const closeMenu=focusBtn=>{menu.hidden=true;btn.setAttribute('aria-expanded','false');if(focusBtn)btn.focus({preventScroll:true})};
  btn.onclick=e=>{e.stopPropagation();if(menu.hidden)openMenu();else closeMenu(false)};
  addEventListener('scroll',e=>{if(!menu.hidden&&e.target!==menu&&!(e.target instanceof Node&&menu.contains(e.target)))closeMenu(false)},{passive:true,capture:true}); /* v520 internal menu scroll stays open */
  addEventListener('resize',()=>{if(!menu.hidden)placeLangMenu()});
  btn.onkeydown=e=>{if(e.key==='Escape'&&!menu.hidden){e.preventDefault();closeMenu(true)}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();openMenu();const items=[...menu.querySelectorAll('button')];const target=e.key==='ArrowUp'?items[items.length-1]:(items.find(b=>b.dataset.lang===lang)||items[0]);items.forEach(b=>b.tabIndex=b===target?0:-1);target?.focus()}}; /* v425: Escape closes from the button too; ArrowUp opens on the last item */
  menu.onclick=e=>{const b=e.target.closest('[data-lang]');if(!b)return;closeMenu(false);sel.value=b.dataset.lang;sel.dispatchEvent(new Event('change',{bubbles:true}));syncLang()};
  menu.onkeydown=e=>{const items=[...menu.querySelectorAll('button')];const idx=items.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();closeMenu(true)}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=items[(idx+(e.key==='ArrowDown'?1:-1)+items.length)%items.length];items.forEach(b=>b.tabIndex=b===n?0:-1);n.focus()}else if(e.key==='Home'||e.key==='End'){e.preventDefault();const n=e.key==='Home'?items[0]:items[items.length-1];items.forEach(b=>b.tabIndex=b===n?0:-1);n.focus()}else if(e.key==='Tab'){closeMenu(false)}};
  document.addEventListener('click',e=>{if(!menu.hidden&&!e.target.closest('#langMenu,#langBtn'))closeMenu(false)});
  sel.addEventListener('change',syncLang);syncLang()} /* v410: language menu keyboard/name/current state */
 const top=$('#backTop');if(top){addEventListener('scroll',()=>{top.hidden=scrollY<900||state.view!=='catalog'},{passive:true});top.onclick=()=>scrollTo({top:0,behavior:reduceMotion.matches?'auto':'smooth'})}
 const swipe=(el,close)=>{if(!el)return;let x0=null,y0=null;el.addEventListener('pointerdown',e=>{if(e.target.closest('input,textarea,select,.cart-import-list,.cart-list'))return;x0=e.clientX;y0=e.clientY},{passive:true});el.addEventListener('pointerup',e=>{if(x0===null)return;const dx=e.clientX-x0,dy=e.clientY-y0;x0=null;if(Math.abs(dx)>90&&Math.abs(dx)>Math.abs(dy)*1.6)close()},{passive:true})};
 swipe($('#sidebar'),()=>setSide(false));swipe($('#drawer .drawer-panel'),()=>closeDrawer());swipe($('#cartDrawer .drawer-panel'),()=>closeCart());
 syncHueSelected();
}
function bind(){initUx316();
  document.addEventListener('pointerdown',e=>{
    if(e.target.closest('.quick-add'))return; /* v325: cart tap never preloads drawer details */
    const cardEl=e.target.closest('.card[data-id]');const open=e.target.closest('.cart-open');
    const id=cardEl?.dataset.id||open?.closest('.cart-row')?.dataset.id;const it=id&&byId.get(id);
    if(it)ensureDetails(it);
  },{passive:true});
  /* One delegated listener for every card/quick-add/cart row, however deep
     the windowed grid scrolls: listeners stay flat instead of 2 per card. */
  document.addEventListener('error',e=>{
    const im=e.target;
    if(!im||im.tagName!=='IMG')return;
    if(im.src&&im.src.includes('images.weserv.nl'))weservFail(); /* timed breaker: future thumbs skip the dead proxy for 60s */
    if(im.dataset.saverStatic||im.dataset.poster){ /* saver/poster: never fall back to the full animated original, that bypassed the light-animation cap for every card when the proxy hiccuped */
      if(im.dataset.poster){im.removeAttribute('src');im.classList.add('anim-paused')} return}
    if(im.dataset.orig&&im.src!==im.dataset.orig){if(im.dataset.animSrc)im.dataset.animSrc=im.dataset.orig;im.src=im.dataset.orig;return} /* v430 audit: static fallback gained data-anim-src and joined the animation queue */
    if(im.dataset.imgFallback==='dim')im.style.opacity=.15;
  },true);
  document.addEventListener('click',e=>{
    const q=e.target.closest('.quick-add');
    if(q){e.stopPropagation();const it=byId.get(q.dataset.id);if(it)toggleCart(it);return}
    const cardEl=e.target.closest('.card[data-id]');
    if(cardEl){const it=byId.get(cardEl.dataset.id);if(it)openDrawer(it,false,false,cardEl);return}
    const open=e.target.closest('.cart-open');
    if(open){const row=open.closest('.cart-row'),it=row&&byId.get(row.dataset.id);if(it){closeCartUI();openDrawer(it,false,false,open)}return}
    const rem=e.target.closest('.cart-remove');
    if(rem){const row=rem.closest('.cart-row'),it=row&&byId.get(row.dataset.id);if(!row||!it||row.classList.contains('leaving'))return;const done=()=>{const beforeRemove=latestCart();cart=beforeRemove.filter(id=>id!==it[0]);
      if(!saveCart()){cart=beforeRemove;renderCart();syncCartBtn();syncQuickAdd();toast(t('saveFailed'));return} /* v425: failed save rolls back and says so */
      renderCart();syncCartBtn();syncQuickAdd();toast('✕ '+it[1],t('undo'),()=>{
        cart=latestCart();const from=totals(new Set(cart)),fromCount=cart.length;
        if(!cart.includes(it[0])){
          if(cart.length>=CART_MAX){toast(t('cartFull'));renderCart();return} /* v425: undo respects the 200 cap */
          cart.push(it[0]);
          if(!saveCart()){cart=cart.filter(id=>id!==it[0]);renderCart();syncCartBtn();syncQuickAdd();toast(t('saveFailed'));return}
        }
        renderCart({ids:[it[0]],from,fromCount});syncCartBtn();syncQuickAdd()});$('#cartDrawer .close')?.focus()};if(reduceMotion.matches)done();else{row.classList.add('leaving');setTimeout(done,300)}}
  });
  $('.skip-link')?.addEventListener('click',e=>{e.preventDefault();$('#mainContent')?.focus({preventScroll:false})});
  $('#newWeekLayout')?.addEventListener('click',()=>{
    /* v207 no ghost: never scale cards (scaled text collided with
       neighbours) and never translate the grid over the section.
       Only the section box morphs height, clipped, cards stay opaque
       at final layout inside it, grid below moves with the box. */
    const sec=$('#newWeek'),row=$('#newWeekRow'),y=scrollY;
    if(!sec||sec.dataset.morphing)return;
    const firstH=sec.getBoundingClientRect().height;
    const rowX=row?row.scrollLeft:0;
    newWeekLayout=newWeekLayout==='compact'?'classic':'compact';
    try{localStorage.setItem('plato-new-week-layout',newWeekLayout)}catch{}
    syncNewWeekLayout(); queueFitTitles(sec); scrollTo(0,y); if(row)row.scrollLeft=rowX;
    if(reduceMotion.matches)return;
    const lastH=sec.getBoundingClientRect().height;
    if(Math.abs(lastH-firstH)<2)return;
    sec.dataset.morphing='1'; sec.classList.add('nw-morphing');
    sec.style.height=firstH+'px';
    const anim=sec.animate([{height:firstH+'px'},{height:lastH+'px'}],
      {duration:380,easing:'cubic-bezier(.22,1,.36,1)'});
    const done=()=>{sec.style.height='';sec.classList.remove('nw-morphing');
      delete sec.dataset.morphing;scrollTo(0,y);if(row)row.scrollLeft=rowX};
    anim.onfinish=done; anim.oncancel=done;
  });
  $('#newWeekAll')?.addEventListener('click',()=>{
    cancelApplyFilters(); /* v535: See-all transition owns the grid */
    const sec=$('#newWeek');
    if(sec&&sec.dataset.leaving)return;
    state.flags=new Set([1]);
    $$('#flagList input').forEach(el=>el.checked=+el.dataset.flag===1);
    const y=scrollY;
    if(reduceMotion.matches){applyFilters();scrollTo(0,y);$('#resultCount')?.focus({preventScroll:true});return}
    /* v270 owner video, desktop layout: fading the whole grid to
       black read as a ghost and the swapped grid then jumped up.
       Never fade the grid. Apply at once with opaque cards, then
       collapse the emptied strip box so results slide up with it. */
    const plain=!state.q&&!state.types.size&&state.currency===''&&!state.min&&!state.max&&!state.hues.size&&!state.animated&&state.sort==='new'&&!state.sortRev;
    /* v274 owner video frame proof: collapsing the strip in layout
       dragged the whole result grid 260px upward for 380ms. On his
       phone that moving grid smeared into a ghost. Clone the strip
       as a fixed overlay instead: results take their final place in
       the first painted frame and never move, only the overlay is
       clipped away above them. No fade, no moving cards. */
    let stripGhost=null;
    if(sec&&!sec.hidden){
      const r=sec.getBoundingClientRect();
      if(r.height>2&&r.bottom>0&&r.top<innerHeight){
        stripGhost=sec.cloneNode(true);
        stripGhost.removeAttribute('id');stripGhost.removeAttribute('aria-labelledby');
        stripGhost.classList.add('nw-leaving');stripGhost.setAttribute('aria-hidden','true');
        stripGhost.inert=true;
        Object.assign(stripGhost.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
        document.body.appendChild(stripGhost);sec.dataset.leaving='1';
      }
    }
    /* v272 owner videos: rebuilding every card restarted each thumb
       at opacity 0, so loaded images went black for a beat and read
       as ghost overlap. Detach the live strip/grid cards first and
       move them into the result grid; only missing items are built. */
    reusePool=new Map();newWeekSig=''; /* v273 strip cards move to grid, next render must rebuild strip */
    for(const root of [$('#newWeekRow'),$('#grid')])root?.querySelectorAll('.card-wrap').forEach(w=>{const id=w.querySelector('.card')?.dataset.id;if(id&&!reusePool.has(id)){reusePool.set(id,w);w.remove()}});
    if(plain&&DATA){ /* fast path: 42 fresh items, no 12k scan */
      ensureNameRank();
      filtered=NEW_ITEMS.slice().sort((a,b)=>(ITEM_RANK[a._i]||0)-(ITEM_RANK[b._i]||0)||nameCmp(a,b));
      shown=0;gridStart=0;newWeekVisible=false;if(sec){sec.hidden=true;sec.classList.add('nw-none')}
      $('#resultCount').textContent=`${fmt(filtered.length)} ${itemWord(filtered.length)}`;
      const applyEl=$('#applyBtn');if(applyEl){const label=t('apply')+' · '+fmt(filtered.length)+' '+itemWord(filtered.length);applyEl.textContent=label;applyEl.setAttribute('aria-label',label)}
      const af=$('#activeFilters');af.innerHTML=`<button type="button" class="filter-chip" aria-label="${esc(t('remove'))}: ${esc(t('flagNew'))}"><span class="filter-chip-label">${esc(t('flagNew'))}</span> <span aria-hidden="true">✕</span></button>`;
      af.querySelector('.filter-chip').onclick=()=>{state.flags.clear();$$('#flagList input').forEach(el=>el.checked=false);scheduleApplyFilters(false,24,()=>$('#resultCount')?.focus({preventScroll:true}))};
      const fb=$('#filterBtn');if(fb){fb.dataset.active=1;fb.classList.add('has-filters')}
      facetCtx={q:'',allowSub:false,emptyQuery:false,parts:it=>({type:true,rest:true,flags:!!(it[5]&1)}),matches:(it,ignore,extra)=>{if(ignore!=='flags'&&!(it[5]&1))return false;if(extra&&!(it[5]&extra))return false;return true}};
      if(window.requestIdleCallback)requestIdleCallback(()=>updateFacetCounts(),{timeout:600});else setTimeout(()=>updateFacetCounts(),600);
      const g=$('#grid');unwatchImgs(g);g.innerHTML='';g.style.paddingTop='0px';$('#empty').hidden=filtered.length>0;catalogStale=false;
      renderCap=12;renderMore();renderCap=0;
    }else{renderCap=12;applyFilters();renderCap=0}
    for(const w of reusePool.values())unwatchImgs(w);
    reusePool=null;
    scrollTo(0,y);
    if(stripGhost){
      const done=()=>{stripGhost.remove();if(sec)delete sec.dataset.leaving};
      const anim=stripGhost.animate(
        [{clipPath:'inset(0 0 0 0)'},{clipPath:'inset(0 0 100% 0)'}],
        {duration:320,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});
      anim.onfinish=done;anim.oncancel=done;
    }
    $('#resultCount')?.focus({preventScroll:true});
    const target=Math.min(pageSize(),filtered.length),genFiltered=filtered;
    const step=()=>{if(filtered!==genFiltered||shown>=target)return;renderCap=14;renderMore();renderCap=0;requestAnimationFrame(step)};
    setTimeout(()=>requestAnimationFrame(step),360);
  });
  $('#search').addEventListener('input',e=>{clearTimeout(searchDeb); /* detail shard only on drawer open */searchDeb=setTimeout(()=>{searchDeb=0;state.q=e.target.value;const rebuilt=state.view!=='catalog'?switchView('catalog'):false;if(!rebuilt)scheduleApplyFilters(false,0)},120)}); /* v535: 120ms typing debounce, then chunked */
  $$('#currencySeg button').forEach(b=>b.addEventListener('click',()=>{$$('#currencySeg button').forEach(x=>{x.classList.remove('active');x.setAttribute('aria-pressed','false')});b.classList.add('active');b.setAttribute('aria-pressed','true');state.currency=b.dataset.cur;cancelApplyFilters();syncCurrencyThumb();syncSortNote();clearTimeout(window._curT);window._curT=setTimeout(animateCurrencyGrid,60) /* calm: grid moves with the pill, no dead wait */}));
  requestAnimationFrame(()=>syncCurrencyThumb(true));
  for(const [id,key] of [['#priceMin','min'],['#priceMax','max']])
    $(id).addEventListener('input',e=>{
      const el=e.target, caret=el.selectionStart??el.value.length;
      const digitsBefore=parsePrice(el.value.slice(0,caret)).length;
      state[key]=parsePrice(el.value); syncPriceValidity();
      el.value=formatPrice(state[key]);
      let pos=0,seen=0;
      while(pos<el.value.length&&seen<digitsBefore){if(/\d|[۰-۹]|[٠-٩]/.test(el.value[pos]))seen++;pos++}
      try{el.setSelectionRange(pos,pos)}catch{}
      clearTimeout(el._deb);el._deb=setTimeout(()=>scheduleApplyFilters(false,0),150); /* v535: price debounce, then chunked */
    });
  $('#animatedOnly').addEventListener('change',e=>{state.animated=e.target.checked;scheduleApplyFilters()});
  const syncReverseBtn=()=>{const rb=$('#reverseSort');if(!rb)return;if(['price-asc','price-desc','source-asc','source-desc','name','name-desc'].includes(state.sort))rb.removeAttribute('aria-pressed');else rb.setAttribute('aria-pressed',String(state.sortRev))};syncReverseBtn();
  $('#sort').addEventListener('change',e=>{state.sort=e.target.value;state.sortRev=false;syncReverseBtn();syncSortNote();scheduleApplyFilters()}); /* explicit sort clears a reverse left over from New, else price-asc rendered desc with placeholders first */
  $('#reverseSort')?.addEventListener('click',()=>{
    const pair={'price-asc':'price-desc','price-desc':'price-asc','source-asc':'source-desc','source-desc':'source-asc','name':'name-desc','name-desc':'name'};
    if(pair[state.sort]){state.sort=pair[state.sort];state.sortRev=false;$('#sort').value=state.sort}
    else state.sortRev=!state.sortRev;
    syncReverseBtn();syncSortNote();scheduleApplyFilters();
  });
  $('#clearFilters').addEventListener('click',()=>{
    Object.assign(state,{q:'',currency:'',min:'',max:'',animated:false,sort:'new',sortRev:false});syncReverseBtn();
    state.types.clear();state.flags.clear();state.hues.clear();
    $('#search').value='';$('#priceMin').value='';$('#priceMax').value='';$('#animatedOnly').checked=false;$('#sort').value='new';
    $$('#sidebar input[type=checkbox]').forEach(el=>el.checked=false);
    $$('#hueList .hue').forEach(el=>{el.classList.remove('active');el.setAttribute('aria-pressed','false')});
    $$('#currencySeg button').forEach((x,i)=>{x.classList.toggle('active',i===0);x.setAttribute('aria-pressed',String(i===0))});syncCurrencyThumb();syncSortNote();
    syncHueSelected();scheduleApplyFilters(); /* v513: no Filters-cleared Undo toast (owner) */
  });
  $('#loadMore').addEventListener('click',e=>{renderMore();if(e.currentTarget.hidden)$('#resultCount')?.focus({preventScroll:true})});
  $('#emptyClear')?.addEventListener('click',()=>{$('#clearFilters')?.click();$('#resultCount')?.focus({preventScroll:true})});
  $$('#categoryNav a[data-category]').forEach(a=>a.addEventListener('click',e=>{
    /* href points at the real categories/<slug>.html page: modified /
       middle clicks open it (new tab); a plain click filters in place. */
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
    if(!DATA)return; /* not loaded yet: follow the category page link */
    e.preventDefault();
    const idx=DATA.types.indexOf(a.dataset.category); if(idx<0)return;
    state.types=new Set([idx]);
    $$('#typeList input').forEach(el=>el.checked=+el.dataset.type===idx);
    switchView('catalog'); scheduleApplyFilters();
  }));
  $('#langSel').addEventListener('change',e=>{if(!['en','fa','es','fr','ar'].includes(e.target.value))return;lang=e.target.value;applyLang(true);requestAnimationFrame(()=>syncCurrencyThumb(true))}); /* v512: language change is visible in UI, no toast */
  /* v203 owner: EN ring only. Tapping anywhere outside the language
     select (an item included) blurs it so its pretty single ring goes
     away once done. Card focus/ring styles are untouched. */
  document.addEventListener('pointerdown',e=>{const sel=$('#langSel');if(sel&&document.activeElement===sel&&e.target!==sel)sel.blur()},true);
  /* infinite scroll: one mechanism only, the rAF scroll listener (prepend + append + tall-viewport fill in renderMore) */
  const mainTabs=$$('.tab');
  mainTabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>switchView(tab.dataset.view));
    tab.addEventListener('keydown',e=>{
      const rtl=document.documentElement.dir==='rtl';
      let idx=null;
      if(e.key==='ArrowRight')idx=i+(rtl?-1:1);
      else if(e.key==='ArrowLeft')idx=i+(rtl?1:-1);
      else if(e.key==='Home')idx=0;
      else if(e.key==='End')idx=mainTabs.length-1;
      if(idx===null)return;
      e.preventDefault();
      const next=mainTabs[(idx+mainTabs.length)%mainTabs.length];
      switchView(next.dataset.view); next.focus({preventScroll:true});
    });
  });
  const side=$('#sidebar'), scrim=$('#scrim');
  /* Desktop filter hide/show (added v427, finalized v435): the same
     button shows the column again, hiding never loses filter state,
     and the choice is remembered on this device. Mobile keeps the
     bottom sheet. */
  let desktopFiltersHidden=store.get('plato-desktop-filters-hidden',false)===true;
  window.syncDesktopFilterToggle=()=>{
    document.body.classList.toggle('desktop-filters-hidden',desktopFiltersHidden);
    const btn=$('#desktopFilterToggle');
    if(btn){btn.setAttribute('aria-expanded',String(!desktopFiltersHidden));const label=btn.querySelector('.desktop-filter-label');if(label)label.textContent=t(desktopFiltersHidden?'showFilters':'hideFilters');const n=+btn.dataset.active||0;btn.setAttribute('aria-label',t(desktopFiltersHidden?'showFilters':'hideFilters')+(n?' ('+fmt(n)+')':''))}
    const hideNow=desktopFiltersHidden&&innerWidth>860&&state.view==='catalog';
    /* v431 Opera: do not leave closing to the grid-track/visibility
       transition alone. Opera could keep the column painted after
       Hide filters even though the class and label had flipped.
       Inline final geometry collapses it in every engine; the CSS
       transition still animates opacity/transform/grid, and every
       inline value is cleared on Show and at mobile widths so the
       bottom sheet is untouched. */
    const layout=side.parentElement;
    if(hideNow){
      side.setAttribute('inert','');side.setAttribute('aria-hidden','true');
      side.style.opacity='0';side.style.pointerEvents='none';
      side.style.transform=document.documentElement.dir==='rtl'?'translateX(14px)':'translateX(-14px)';
      if(layout){layout.style.gridTemplateColumns='0px minmax(0,1fr)';layout.style.gap='0px'}
    }else{
      side.removeAttribute('inert');side.removeAttribute('aria-hidden');
      side.style.removeProperty('opacity');side.style.removeProperty('pointer-events');
      side.style.removeProperty('transform');
      if(layout){layout.style.removeProperty('grid-template-columns');layout.style.removeProperty('gap')}
    }
  };
  $('#desktopFilterToggle')?.addEventListener('click',()=>{
    desktopFiltersHidden=!desktopFiltersHidden;
    store.set('plato-desktop-filters-hidden',desktopFiltersHidden);
    syncDesktopFilterToggle();
    if(!desktopFiltersHidden&&DATA&&!filtersBuilt)buildFilters();
  });
  syncDesktopFilterToggle();
  let sheetMoveTimer=0;
  /* v431 Opera: closing the mobile sheet used to wait for
     history.back() + popstate before touching the DOM. If Opera
     delayed or dropped that traversal, X/Apply/scrim looked dead.
     Close the UI immediately, then traverse; the flags below keep
     a fast reopen from being closed again by the late popstate. */
  let filterBackPending=false,filterReopened=false;
  const setSide=(open,fromHistory)=>{
    const was=side.classList.contains('open');
    /* v284: lighter backdrop blur only while the phone sheet
       slides, exact liquid surface back at rest. */
    if(innerWidth<=860&&was!==open&&!reduceMotion.matches){
      side.classList.add('sheet-moving');
      clearTimeout(sheetMoveTimer);
      sheetMoveTimer=setTimeout(()=>side.classList.remove('sheet-moving'),420);
    }
    let traverseBack=false;
    if(open&&innerWidth<=860&&!fromHistory){
      if(filterBackPending)filterReopened=true; /* popstate re-pushes below */
      else if(!was)history.pushState({filter:1},'',location.pathname+location.search+location.hash);
    }
    if(!open&&!fromHistory){
      if(filterBackPending)filterReopened=false; /* closed again before popstate */
      else if(was&&history.state&&history.state.filter){filterBackPending=true;traverseBack=true}
    }
    if(!open){const sc=side.querySelector('.side-scroll');if(sc){sc.style.removeProperty('padding-bottom');side.style.removeProperty('height')}}
    side.classList.toggle('open',open);scrim.hidden=!open;$('#filterBtn')?.setAttribute('aria-expanded',String(open));
    if(open)requestAnimationFrame(()=>syncCurrencyThumb(true)); /* v377: sheet was hidden, thumb had width 0 */
    const sheet=open&&innerWidth<=860;
    if(sheet){side.setAttribute('role','dialog');side.setAttribute('aria-modal','true')}else{side.removeAttribute('role');side.removeAttribute('aria-modal')}
    document.body.style.overflow=sheet?'hidden':'';
    syncDialogInert();
    /* v284: focusing mid-slide forced a full style and layout
       pass on the phone. Focus lands when the sheet settles. */
    if(sheet){const focusClose=()=>{if(side.classList.contains('open'))$('#closeSidebar')?.focus({preventScroll:true})};
      if(reduceMotion.matches)requestAnimationFrame(focusClose);else setTimeout(focusClose,520)}
    if(was&&!open&&innerWidth<=860&&side.contains(document.activeElement))$('#filterBtn')?.focus({preventScroll:true});
    if(traverseBack)history.back(); /* UI already closed above */
  };
  $('#filterBtn').addEventListener('click',()=>{
    const opening=!side.classList.contains('open');
    setSide(opening);
    /* v284: never build the filter DOM in the tap handler. The
       sheet starts sliding in the same frame and the lists fill
       in during the slide if idle prewarm has not run yet. */
    if(opening&&DATA&&!filtersBuilt)requestAnimationFrame(()=>requestAnimationFrame(()=>{if(DATA&&!filtersBuilt)buildFilters()}));
  });
  $('#closeSidebar').addEventListener('click',()=>setSide(false));
  const af=$('#applyBtn'); if(af)af.addEventListener('click',()=>setSide(false));
  scrim.addEventListener('click',()=>setSide(false));
  addEventListener('resize',()=>{syncDesktopFilterToggle();if(innerWidth>860){side.removeAttribute('role');side.removeAttribute('aria-modal');if(side.classList.contains('open')){setSide(false,true);if(history.state&&history.state.filter)history.replaceState({view:state.view},'',location.pathname+location.search+location.hash)}syncDialogInert()}else if(side.classList.contains('open')){side.setAttribute('role','dialog');side.setAttribute('aria-modal','true');document.body.style.overflow='hidden';syncDialogInert()}},{passive:true});
  document.addEventListener('keydown',e=>{
    const btn=e.target.closest&&e.target.closest('[role="radiogroup"] [role="radio"]');
    if(!btn||btn.disabled)return;
    const group=btn.closest('[role="radiogroup"]');
    const items=[...group.querySelectorAll('[role="radio"]')].filter(x=>!x.disabled);
    const i=items.indexOf(btn),rtl=document.documentElement.dir==='rtl';
    let n=null;
    if(e.key==='ArrowRight'||e.key==='ArrowDown')n=i+((e.key==='ArrowRight'&&rtl)?-1:1);
    else if(e.key==='ArrowLeft'||e.key==='ArrowUp')n=i+((e.key==='ArrowLeft'&&rtl)?1:-1);
    else if(e.key==='Home')n=0;
    else if(e.key==='End')n=items.length-1;
    if(n===null)return;
    e.preventDefault();
    const next=items[(n+items.length)%items.length];
    items.forEach(x=>x.tabIndex=x===next?0:-1);
    next.focus({preventScroll:true});next.click();
  });
  /* v479: in-app notice, dismissible for 30 days, copy-link action;
     upload/download taps re-show it (non-blocking: the action still
     tries, unlike Arcade's static dead-end warning). */
  const inApp=isInAppBrowser(navigator.userAgent);
  const showInAppNotice=()=>{const n=$('#pbInAppNotice');if(n&&inApp)n.hidden=false};
  if(inApp){const d=+store.get('plato-inapp-dismissed',0)||0;if(Date.now()-d>30*864e5)showInAppNotice()}
  $('#pbInAppDismiss')?.addEventListener('click',()=>{store.set('plato-inapp-dismissed',Date.now());const n=$('#pbInAppNotice');if(n)n.hidden=true});
  $('#pbInAppCopy')?.addEventListener('click',async()=>{const url=location.origin+location.pathname+'#profile';try{await navigator.clipboard.writeText(url);toast(t('inAppCopied'))}catch{toast(url)}});
  const avatarLabel=document.querySelector('.filelabel');
  if(avatarLabel)avatarLabel.addEventListener('click',()=>{if(pbSharedView){pbGuardShared();return}showInAppNotice();$('#pbAvatar')?.click()}); /* v430 audit: real button, no role=button on a label */
  addEventListener('storage',e=>{
    if(e.key==='plato-cart'){cart=latestCart();renderCart();syncCartBtn();syncQuickAdd()}
    if((e.key==='plato-profile'||e.key==='plato-pb-user')&&!pbSharedView){pbRestoreOwnProfile();if(state.view==='profile'&&DATA)renderProfile()}
    if(e.key==='plato-lang'){const v=store.get('plato-lang',lang);if(['en','fa','es','fr','ar'].includes(v)&&v!==lang){lang=v;applyLang()}}
  });
  addEventListener('offline',syncOfflineBar);addEventListener('online',syncOfflineBar); /* v512: offline bar disappearing is the signal */
  $('#loadRetry')?.addEventListener('click',()=>init());
  $$('#drawer [data-close]').forEach(el=>el.addEventListener('click',closeDrawer));
  $('#dBack')?.addEventListener('click',closeDrawer);
  addEventListener('popstate',e=>{
    const st=e.state||{},id=st.drawer;
    if(filterBackPending&&!st.filter){
      filterBackPending=false;
      if(filterReopened){filterReopened=false;
        if(side.classList.contains('open')){history.pushState({filter:1},'',location.pathname+location.search+location.hash);return}
      }
      /* fall through: sheet is already closed, normal state sync */
    }
    if(id&&byId.has(id)){
      const idx=drawerStack.lastIndexOf(id); if(idx>=0)drawerStack.length=idx+1;
      cartDeep=false;closeCartUI();openDrawer(byId.get(id),true,true);
    }else if(st.cart){
      drawerStack=[];if(!$('#drawer').hidden)closeDrawerUI();
      cartDeep=false;openCart(true);
    }else if(st.filter){
      if(DATA&&!filtersBuilt)buildFilters();
      setSide(true,true); /* forward reopens the sheet */
    }else{
      drawerStack=[];drawerDeep=false;cartDeep=false;
      if(!$('#drawer').hidden)closeDrawerUI();
      if(!$('#cartDrawer').hidden)closeCartUI(); /* hide callback restores focus after inert removal */
      if(side.classList.contains('open'))setSide(false,true);
      if(st.view&&st.view!==state.view)switchView(st.view,true);
      else if(!st.view&&(location.hash==='#events'||location.hash==='#profile'||location.hash.startsWith('#profile?')))applyHash();
      else if(!st.view&&state.view!=='catalog'&&!location.hash)switchView('catalog',true);
    }
  });
  document.addEventListener('keydown',e=>{
    const modalOpen=!$('#drawer').hidden||!$('#cartDrawer').hidden||side.classList.contains('open')||!$('#avatarEditor')?.hidden||!$('#reportCenter')?.hidden; /* v433 report center */
    if(!modalOpen&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&state.view==='profile'&&(document.activeElement.tagName!=='INPUT'||['pbUsername','pbBio'].includes(document.activeElement.id))){e.preventDefault();if(e.shiftKey)pbRedo();else pbUndo()} /* v425: Ctrl+Shift+Z is redo, not undo */
    if(e.key==='Escape'){if($('#reportCenter')?.hidden===false||$('#avatarEditor')?.hidden===false||($('#darkConfirm')&&!$('#darkConfirm').hidden))return; /* top modal owns Escape, never close drawer/cart behind it */const skinPop=$('#pbStarSkinPop');if(skinPop&&!skinPop.hidden){pbCloseIdentityPop('pbStarSkinPop','pbStarSkinToggle');$('#pbStarSkinToggle')?.focus({preventScroll:true})}else{const pop=$('#pbColorPop');if(pop&&!pop.hidden){pbCloseIdentityPop('pbColorPop','pbColorToggle');$('#pbColorToggle')?.focus({preventScroll:true})}else if(!$('#cartDrawer').hidden)closeCart();else if(!$('#drawer').hidden)closeDrawer();else setSide(false)}}
    if(e.key==='Tab'){const dlg=!$('#reportCenter')?.hidden?$('#reportCenter'):(!$('#avatarEditor')?.hidden?$('#avatarEditor'):(!$('#cartDrawer').hidden?$('#cartDrawer'):(!$('#drawer').hidden?$('#drawer'):(side.classList.contains('open')&&innerWidth<=860?side:null))));if(dlg){const f=[...dlg.querySelectorAll('button,a[href],input,select,textarea,summary,audio[controls]')].filter(el=>!el.disabled&&el.tabIndex>=0&&!el.hidden&&(el.offsetParent!==null||el.getClientRects().length)) /* v537 G4: trap skips tabindex=-1/hidden, keeps fixed-position controls (offsetParent null) */;if(f.length){const first=f[0],last=f[f.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}}
    const ae=document.activeElement, typing=ae&&(['INPUT','TEXTAREA','SELECT'].includes(ae.tagName)||ae.isContentEditable);
    const dialogOpen=!$('#drawer').hidden||!$('#cartDrawer').hidden||side.classList.contains('open')
      ||!$('#pbColorPop')?.hidden||!$('#pbStarSkinPop')?.hidden||!$('#avatarEditor')?.hidden||!$('#reportCenter')?.hidden||!!($('#darkConfirm')&&!$('#darkConfirm').hidden); /* v537 G4: 1/2/3 and / must not act behind the confirm */ /* v433: 1/2/3 must not switch view behind a modal */
    if(dialogOpen)return; /* global shortcuts never act on the background */
    if(e.key==='/'&&!typing){e.preventDefault();if(state.view!=='catalog')switchView('catalog');$('#search').focus()}
    if(!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey){if(e.key==='1')switchView('catalog');if(e.key==='2')switchView('profile');if(e.key==='3')switchView('events');if(e.key==='?')toast(t('keysHint'))}
  });
  $('#dCart')?.addEventListener('click',()=>{if(current)toggleCart(current)});
  $('#cartBtn')?.addEventListener('click',()=>openCart());
  $$('#cartDrawer [data-cart-close]').forEach(el=>el.addEventListener('click',closeCart));
  $('#cartImportMerge')?.addEventListener('click',()=>finishCartImport('merge'));
  $('#cartImportReplace')?.addEventListener('click',()=>finishCartImport('replace'));
  $('#cartImportCancel')?.addEventListener('click',()=>{finishCartImport('cancel');$('#cartDrawer .close')?.focus()});
  $('#cartClear')?.addEventListener('click',async()=>{cart=latestCart();if(!cart.length||!(await darkConfirm(t('clearCartConfirm')))){renderCart();syncCartBtn();syncQuickAdd();return}
    const before=[...cart];cart=[];
    if(!saveCart()){cart=before;renderCart();syncCartBtn();syncQuickAdd();toast(t('saveFailed'));return} /* v425 */
    renderCart();syncCartBtn();syncQuickAdd();toast(t('cartCleared'),t('undo'),()=>{
      const concurrent=latestCart(); /* v425: another tab may have added since the clear; undo merges, never wipes those */
      cart=[...new Set([...concurrent,...before])].slice(0,CART_MAX);
      if(!saveCart()){cart=concurrent;renderCart();syncCartBtn();syncQuickAdd();toast(t('saveFailed'));return}
      renderCart({ids:before,from:{c:0,p:0},fromCount:0});syncCartBtn();syncQuickAdd()});$('#cartDrawer .close')?.focus()});
  $('#cartShare')?.addEventListener('click',async()=>{cart=latestCart();renderCart();syncCartBtn();syncQuickAdd();if(!cart.length)return;const ok=await copy(location.origin+location.pathname+'#cart='+cart.join(','));toast(ok?t('cartLinkCopied'):t('copyFailed'))});
  $('#dCopy').addEventListener('click',async()=>{if(!current)return;const ok=await copy(location.origin+location.pathname+'#item='+current[0]);toast(ok?t('itemLinkCopied'):t('copyFailed'))});
  $('#shareProfile').addEventListener('click',async()=>{
    const q=pbParams(true);
    const ok=await copy(location.origin+location.pathname+'#profile?'+q);
    toast(ok?t('profileLinkCopied'):t('copyFailed'));
  });
  $('#dTry')?.addEventListener('click',async()=>{
    if(!current)return;
    const slot=slotFor(current);
    if(!slot){toast(t('onlyProfile'));return}
    if(pbSharedView){pbGuardShared();return}
    const it=current;
    stopDrawerAudio();drawerStack=[];drawerDeep=false;
    hideDrawer($('#drawer'));hideDrawer($('#cartDrawer'));document.body.style.overflow='';
    switchView('profile');
    await loadPbAssets();
    if(state.view!=='profile')return; /* user left while assets loaded */
    let applied=true;
    if(slot==='starskin'){
      const skin=STAR_SKINS.find(s=>s[3]===it[0]||norm(s[1])===norm(it[1]));
      if(skin&&!pbGuardShared()){pbPushHistory();profile.starskin=skin[0];if(!profile.stars)profile.stars=5;renderProfile()}
      else applied=false; /* unknown skin / shared lock: no fake success toast */
    }else{const before=profile[slot];pbSetSlot(slot,it[0],false);if(profile[slot]!==it[0]&&before!==it[0])applied=false}
    pbSyncHash();
  });
  $('#downloadProfile').addEventListener('click',async e=>{
    showInAppNotice();
    const btn=e.currentTarget; if(btn.disabled)return;
    btn.disabled=true;btn.setAttribute('aria-busy','true'); /* v512: busy button is the signal, result toast kept */
    try{await loadPbAssets();const r=await downloadProfilePng();toast(r&&r.ok?t('pngDownloaded'):(r&&r.missing?t('pngMissing',{layer:r.missing}):t('downloadFailed')))}
    catch(err){toast(t('downloadFailed'))}
    finally{btn.disabled=false;btn.removeAttribute('aria-busy')}
  });
  $('#pbUndo')?.addEventListener('click',pbUndo);$('#pbRedo')?.addEventListener('click',pbRedo);
  $('#pbAddSetCart')?.addEventListener('click',()=>{const beforeSet=latestCart();cart=[...beforeSet];const ids=[...new Set([...PB_SLOTS.map(([k])=>profile[k]),skinItemId()].filter(id=>id&&byId.has(id)).map(canonicalId))];let added=0,skippedFull=0; /* v536 G3: profile ids canonical before cart compare/count */
    for(const id of ids){if(cart.includes(id))continue;if(cart.length>=CART_MAX){skippedFull++;continue}cart.push(id);added++}
    if(added&&!saveCart()){cart=beforeSet;renderCart();syncCartBtn();syncQuickAdd();toast(t('saveFailed'));return} /* v425 */
    renderCart();syncCartBtn();syncQuickAdd();
    toast(added?t('setAddedCart'):(skippedFull?t('cartFull'):t('inCart')))}); /* v425: full cart is not "already in cart" */
  /* v537 audit G6: preview shortcuts are real keyboard buttons
     (role/tabindex/aria-label in index.html), not click-only divs;
     Enter/Space native-button behaviour, geometry untouched. */
  const cardTap=(sel,tab)=>{const el=$(sel);if(el){el.style.cursor='pointer';el.addEventListener('click',()=>setPbTab(tab));el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setPbTab(tab)}})}};
  cardTap('#pbBanner','banner');cardTap('#pbFrame','frame');cardTap('#pbBubble','bubble');cardTap('#pbBadgeArt','badge');cardTap('#pbName','identity');cardTap('#pbStars','identity');
  $('#clearProfile').addEventListener('click',async()=>{
    if(pbGuardShared())return;
    const dirty=PB_SLOTS.some(([k])=>profile[k])||profile.bio||profile.stars!==0||profile.starskin||String(profile.color).toLowerCase()!==PB_DEFAULT_COLOR;
    if(!dirty)return; /* v512: nothing to clear, no fake toast */
    if(await darkConfirm(t('clearSetDetail'))){
      pbPushHistory();
      profile={banner:'',frame:'',bubble:'',badge:PB_DEFAULT_BADGE,stars:0,starskin:'',color:PB_DEFAULT_COLOR,colorName:'Default White',bio:''};
      renderProfile(); /* v512: cleared set is visible after confirm */
    }
  });
  let pbSaveDeb;
  const pbLightSave=()=>{clearTimeout(pbSaveDeb);pbSaveDeb=setTimeout(()=>{if(!pbSharedView){const ok=store.set('plato-profile',profile)&&store.set('plato-pb-user',pbUser);if(!ok)toast(t('saveFailed'));else store.set('plato-profile-local-sig',pbParams())}if(!pbSharedView)pbSyncHash()},250)};
  /* name/bio undo: one history step per edit session (focus..blur),
     snapshot taken before the first keystroke, empty values included */
  let pbTextSnap=null;
  const pbTextFocus=()=>{pbTextSnap=pbSharedView?null:pbSnapshot()};
  const pbTextFirstInput=()=>{if(pbTextSnap){pbPushHistory(pbTextSnap);pbTextSnap=null}};
  for(const id of ['#pbUsername','#pbBio']){const el=$(id);if(el){el.addEventListener('focus',pbTextFocus);el.addEventListener('blur',()=>{pbTextSnap=null});el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();el.blur()}})}}
  $('#pbCopyEdit')?.addEventListener('click',pbCopyAndEdit);
  $('#pbUsername').addEventListener('input',e=>{
    if(pbSharedView){e.target.value=pbUser||'';pbGuardShared();return}
    pbTextFirstInput();
    const uv=pbCleanText(e.target.value);if(uv!==e.target.value)e.target.value=uv;pbUser=pbClip(uv,PB_USERNAME_MAX);if(e.target.value!==pbUser)e.target.value=pbUser;
    if(!store.set('plato-pb-user',pbUser))toast(t('saveFailed'));
    $('#pbName').textContent=pbUser||PB_DEFAULT_USER;const uc=$('#pbUsernameCount');if(uc)uc.textContent=fmt(pbTextLen(pbUser))+'/'+fmt(PB_USERNAME_MAX);pbLightSave();
  });
  $('#pbBio')?.addEventListener('input',e=>{
    if(pbSharedView){e.target.value=profile.bio||'';pbGuardShared();return}
    pbTextFirstInput();
    const bv=pbCleanText(e.target.value.replace(/[\r\n]+/g,' '));if(bv!==e.target.value)e.target.value=bv;profile.bio=pbClip(bv,PB_BIO_MAX);if(e.target.value!==profile.bio)e.target.value=profile.bio;
    if(!store.set('plato-profile',profile))toast(t('saveFailed'));
    $('#pbBioText').textContent=profile.bio||sampleBio();const bc=$('#pbBioCount');if(bc)bc.textContent=fmt(pbTextLen(profile.bio))+'/'+fmt(PB_BIO_MAX);pbLightSave();
  });
  initAvatarEditor();
  $('#pbAvatar').addEventListener('change',e=>{
    const f=e.target.files[0]; e.target.value=''; /* same file can be re-picked */
    if(f)openAvatarEditor(f,document.querySelector('.filelabel'));
  });
  $('#pbAvatarEdit')?.addEventListener('click',async e=>{
    if(pbGuardShared()||!pbAvatar)return;
    let file=pbAvatarSourceBlob||pbAvatarBlob||dataUrlToBlob(pbAvatar); /* never fetch(data:): CSP blocks it */
    if(!file){toast(t('downloadFailed'));return}
    const type=file.type||'image/png';
    openAvatarEditor(new File([file],'avatar.'+(type.split('/')[1]||'png'),{type}),e.currentTarget);
  });
  $('#pbAvatarClear').addEventListener('click',async()=>{if(pbGuardShared())return;pbAvatarReq++;pbPushHistory();setPbAvatar('');renderProfile();await saveAvatar()}); /* v512: removed avatar is visible; v425 IDB delete still awaited */
  /* v296: Identity dropdowns jumped behind the sticky preview/bar.
     Footer scroll anchoring hijacked the open (overflow-anchor was
     none only inside #view-profile, footer outside it), pop height
     exceeded the space under the bar, scrollTop was retained, and
     the other pop closed after this one opened, shifting layout.
     Now: close other first, reset scroll, measure real space below
     the sticky stack into --pb-pop-max, scroll only the needed
     amount so toggle + search + first options sit below the bar,
     and never flip compact state unintentionally. */
  function pbToggleIdentityPop(popId,toggleId,otherPopId,otherToggleId,onBeforeOpen){
    const pop=document.getElementById(popId),toggle=document.getElementById(toggleId);
    if(!pop||!toggle)return;
    const opening=toggle.getAttribute('aria-expanded')!=='true'; /* reopen mid-close retargets */
    const otherPop=document.getElementById(otherPopId);
    if(otherPop&&!otherPop.hidden)pbCloseIdentityPop(otherPopId,otherToggleId);
    if(opening&&onBeforeOpen)onBeforeOpen();
    toggle.setAttribute('aria-expanded',String(opening));
    if(!opening){pbCloseIdentityPop(popId,toggleId);pop.style.removeProperty('--pb-pop-max');return}
    pop.hidden=false;const openAnim=pbAnimatePop(pop,true);
    pop.scrollTop=0;
    const innerColors=pop.querySelector('#pbColors');if(innerColors)innerColors.scrollTop=0;
    const measureOpen=()=>requestAnimationFrame(()=>{
      if(pop.hidden)return;
      const vh=window.visualViewport?visualViewport.height:innerHeight;
      let stickyBottom=0;
      if(innerWidth<=1100&&!pbKeyboard){
        const bar=document.querySelector(pbCompact?'#view-profile .pb-bar':'#view-profile .pb2-tabs');
        for(const el of [document.querySelector('#view-profile .pb2-preview-wrap'),bar]){
          if(!el||el.offsetParent===null)continue;
          const pos=getComputedStyle(el).position;
          if(pos==='sticky'||pos==='fixed')stickyBottom=Math.max(stickyBottom,Math.ceil(el.getBoundingClientRect().bottom));
        }
        const tr0=toggle.getBoundingClientRect();
        const avail=Math.max(210,Math.floor(vh-stickyBottom-tr0.height-20));
        pop.style.setProperty('--pb-pop-max',Math.min(420,avail)+'px');
      }else pop.style.removeProperty('--pb-pop-max');
      const tr=toggle.getBoundingClientRect(),pr=pop.getBoundingClientRect();
      const safeTop=stickyBottom+8,safeBottom=vh-14;
      let delta=0;
      if(tr.top<safeTop)delta=tr.top-safeTop;
      else if(pr.bottom>safeBottom)delta=Math.min(pr.bottom-safeBottom,Math.max(0,tr.top-safeTop));
      if(pbCompact&&delta<0)delta=Math.max(delta,126-scrollY);
      if(Math.abs(delta)>2)scrollBy({top:Math.round(delta),behavior:reduceMotion.matches?'auto':'smooth'});
    });
    if(openAnim)openAnim.finished.then(()=>{if(toggle.getAttribute('aria-expanded')==='true')measureOpen()}).catch(()=>{});
    else measureOpen();
  }
  guardMenuTap($('#pbStarSkinPop')); guardMenuTap($('#pbColorPop')); /* v520 */
  $('#pbStarSkinToggle')?.addEventListener('click',e=>{e.stopPropagation();
    pbToggleIdentityPop('pbStarSkinPop','pbStarSkinToggle','pbColorPop','pbColorToggle');
  });
  $('#pbColorToggle')?.addEventListener('click',e=>{e.stopPropagation();
    pbToggleIdentityPop('pbColorPop','pbColorToggle','pbStarSkinPop','pbStarSkinToggle',loadPbColors);
  });
  $('#pbColorSearch')?.addEventListener('input',e=>{pbColorQuery=e.target.value.trim().toLowerCase();renderPbIdentity();const innerColors=$('#pbColors');if(innerColors)innerColors.scrollTop=0});
  document.addEventListener('click',e=>{
    const path=e.composedPath?e.composedPath():[e.target];
    for(const [popId,toggleId] of [['pbColorPop','pbColorToggle'],['pbStarSkinPop','pbStarSkinToggle']]){
      const pop=document.getElementById(popId);
      if(!pop||pop.hidden)continue;
      const inside=path.some(n=>n===pop||n.id===toggleId)||!document.contains(e.target);
      if(!inside){const hadFocus=pop.contains(document.activeElement);pbCloseIdentityPop(popId,toggleId);const tg=document.getElementById(toggleId);if(hadFocus)tg?.focus({preventScroll:true})}
    }
  });
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);return true}
  catch{try{const ta=document.createElement('textarea');ta.value=text;ta.readOnly=true;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,text.length); /* v537 G4: readonly fallback copy, no iOS keyboard/zoom flash */const ok=document.execCommand('copy');ta.remove();return ok}catch{return false}}
}
function applyDetail(it,d){
  /* Store outside the permanent item record (bounded LRU in app.js).
     d===undefined means the shard loaded fine but this id has no
     detail entry: that is real no-data, cached as empty. A failed
     download never reaches here, so reopening retries it. */
  detailCache.delete(it[0]);
  detailCache.set(it[0],{info:Array.isArray(d)?(d[0]||''):d||'',
    audio:Array.isArray(d)?(d[1]||''):''});
  while(detailCache.size>24)detailCache.delete(detailCache.keys().next().value);
}
function paintDetail(it){
  if(current&&current[0]===it[0]&&!$('#drawer').hidden){
    $('#dInfo').innerHTML=renderInfoHtml((detailFor(it)||{}).info);
    renderDrawerAudio(it);
  }
}
let detailFallbackPromise=null; /* v430 audit: concurrent shard failures shared one monolith fetch */
function ensureDetails(it){
  if(!it||detailCache.has(it[0]))return Promise.resolve();
  const numId=parseInt(it[0],10);
  if(!Number.isFinite(numId)){applyDetail(it,undefined);return Promise.resolve()}
  const shard=String(((numId%32)+32)%32).padStart(2,'0');
  const cachedShard=detailShardCache.get(shard);
  if(cachedShard){detailShardCache.delete(shard);detailShardCache.set(shard,cachedShard);
    return Promise.resolve().then(()=>{applyDetail(it,cachedShard[it[0]]);paintDetail(it)})}
  let promise=detailShardPromises.get(shard);
  if(!promise){
    promise=(async()=>{
      let det=null,fromShard=false;
      try{const j=await fetchJsonTimeout('data/details/'+shard+'.json');
        if(j&&typeof j==='object'&&!Array.isArray(j)){det=j;fromShard=true}}catch(e){}
      if(!det){ /* deploy-transition fallback: whole file, shared
                   across concurrent shard failures; every waiting
                   item extracts its own id and nothing of the
                   monolith is retained after they settle */
        if(!detailFallbackPromise)detailFallbackPromise=(async()=>{
          try{const j=await fetchJsonTimeout('data/details.json');
            if(j&&typeof j==='object'&&!Array.isArray(j))return j}catch(e){}
          return null;
        })().finally(()=>{detailFallbackPromise=null});
        det=await detailFallbackPromise;
      }
      if(det&&fromShard){detailShardCache.delete(shard);detailShardCache.set(shard,det);
        while(detailShardCache.size>4)
          detailShardCache.delete(detailShardCache.keys().next().value)}
      detailShardPromises.delete(shard);
      return det; /* null = download failed: not loaded, retry on reopen */
    })();
    detailShardPromises.set(shard,promise);
  }
  return promise.then(det=>{
    if(det)applyDetail(it,det[it[0]]);
    paintDetail(it);
  }).catch(()=>{});
}
let TYPE_SLUGS=null;
function applyHash(bootOnly){
  const hash=location.hash;
  if(hash.startsWith('#cart=')){loadCartFromHash();return}
  if(hash==='#cart'){cartDeep=true;openCart(true);return}
  if(hash.startsWith('#item=')){let rawId=hash.slice(6,70);try{rawId=decodeURIComponent(rawId)}catch{}const it=byId.get(toLatinDigits(rawId.trim()));if(it)openDrawer(it,false,'deep');else toast(t('notFound'));return}
  if(hash.startsWith('#type=')){
    const want=hash.slice(6,70).toLowerCase();
    if(!TYPE_SLUGS)TYPE_SLUGS=new Map(DATA.types.map((tp,i)=>[tp.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''),i]));
    const idx=TYPE_SLUGS.get(want)??-1;
    if(idx>=0){state.types=new Set([idx]);if(filtersBuilt)$$('#typeList input').forEach(el=>{el.checked=+el.dataset.type===idx});
      if(bootOnly)return true;switchView('catalog',true);applyFilters();return true}
    return false;
  }
  if(hash==='#events'){switchView('events',true);return}
  if(hash==='#profile'||hash.startsWith('#profile?')){
    /* Length guard: a real shared profile link is well under 1k chars
       even fully encoded. An absurd hash opens the visitor's own
       profile instead of parsing megabytes of params. */
    const q=new URLSearchParams(hash.length>4096?'':hash.slice(9));
    const localSig=store.get('plato-profile-local-sig',null);
    const hasShare=q.get('share')==='1';
    const isLocal=!hasShare&&((history.state&&history.state.localProfile)||(localSig!==null&&hash.slice(9)===localSig)); /* v425: share=1 is shared even when the set equals the local one */
    if(!isLocal&&([...q.keys()].length)){
      /* Shared link: build exactly the sender's set from defaults.
         Merging into the visitor's saved slots mixed two profiles,
         and persisting it overwrote their own set. The sender's
         uploaded avatar is not in the link: default avatar shows. */
      if(!pbSharedView)pbOwnBackup=pbSnapshot();
      pbSharedView=true; pbSharedLeft=false; pbHistory.length=0; pbRedoStack.length=0; /* v425 */
      syncUndoBtn();
      profile={banner:'',frame:'',bubble:'',badge:PB_DEFAULT_BADGE,stars:0,starskin:'',color:PB_DEFAULT_COLOR,colorName:'Default White',bio:''};
      pbUser=''; /* empty field, placeholder shows; preview falls back to Username */
      for(const k of ['banner','frame','bubble','badge']){const id=toLatinDigits(q.get(k)||'');const it=byId.get(id);if(it&&slotType[k]===typeName(it))profile[k]=id}
      if(q.get('user'))pbUser=pbClip(pbCleanText(q.get('user')),PB_USERNAME_MAX);
      if(q.get('stars')!==null)profile.stars=Math.max(0,Math.min(5,+toLatinDigits(q.get('stars'))||0));
      if(STAR_SKINS.some(([k])=>k===q.get('starskin')))profile.starskin=q.get('starskin');
      if(/^#[0-9a-f]{6}$/i.test(q.get('color')||''))profile.color=q.get('color');
      if(q.get('cname'))profile.colorName=q.get('cname').slice(0,60);
      if(q.get('bio'))profile.bio=pbClip(pbCleanText(q.get('bio')),PB_BIO_MAX);
    }
    if(bootOnly){state.view='profile';return true}
    switchView('profile',true);return true;
  }
  return false;
}
function syncOfflineBar(){const bar=$('#offlineBar');if(bar){bar.hidden=navigator.onLine;const tx=$('#offlineText');if(tx)tx.textContent=t('offline');else bar.textContent=t('offline')}document.documentElement.dataset.saver=saveData()?'on':'off'}


/* Custom compact glass sort menu on mobile (owner 2026-12-19: native
   menu rows huge grey). Native select stays as state/a11y source. */
(function(){
  const sortLabel=opt=>opt.dataset.i18n?t(opt.dataset.i18n):opt.textContent;
  let menu=null,anchor=null;
  function close(restoreFocus){if(menu){const a=anchor;menu.remove();menu=null;anchor=null;if(a)a.setAttribute('aria-expanded','false');document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',keys,true);if(restoreFocus&&a&&a.isConnected)a.focus({preventScroll:true});else if(a&&document.activeElement===a)a.blur()}}
  function outside(e){if(menu&&!menu.contains(e.target)&&e.target!==anchor)close()}
  function keys(e){
    if(!menu)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return} /* topmost only: global Escape must not also close the filter panel */
    if(e.key==='Tab'){close();return} /* focus leaves: no orphan menu */
    if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Home'||e.key==='End'){
      e.preventDefault();
      const items=[...menu.querySelectorAll('button')];
      const i=items.indexOf(document.activeElement);
      const n=e.key==='Home'?0:e.key==='End'?items.length-1
        :e.key==='ArrowDown'?Math.min(items.length-1,i+1):Math.max(0,i-1);
      items[n]&&items[n].focus();
    }
  }
  function open(sel){
    close();anchor=sel;
    menu=document.createElement('div');
    menu.className='sort-menu';menu.setAttribute('role','listbox');guardMenuTap(menu); /* v520 */
    menu.setAttribute('aria-label',sel.getAttribute('aria-label')||'Sort');
    for(const opt of sel.options){
      const b=document.createElement('button');
      b.type='button';b.setAttribute('role','option');
      b.setAttribute('aria-selected',String(opt.value===sel.value));
      b.innerHTML='<span></span><span class="sort-check" aria-hidden="true">'+(opt.value===sel.value?'✓':'')+'</span>';
      b.firstChild.textContent=sortLabel(opt);
      b.addEventListener('click',()=>{
        if(sel.value!==opt.value){ /* native select fires no change for the same value */
          sel.value=opt.value;
          sel.dispatchEvent(new Event('change',{bubbles:true}));
        }
        close();
      });
      menu.appendChild(b);
    }
    sel.setAttribute('aria-haspopup','listbox');sel.setAttribute('aria-expanded','true');
    document.body.appendChild(menu);
    const r=sel.getBoundingClientRect();
    const w=Math.max(210,r.width+90);
    let left=document.documentElement.dir==='rtl'?r.right-w:r.left;
    left=Math.max(8,Math.min(innerWidth-w-8,left));
    menu.style.width=w+'px';menu.style.left=left+'px';
    /* v519 adaptive direction (owner screenshots: profile sort only
       opened upward overlapping preview; 7 options since v498 made
       the menu 322px, fitting neither side at some anchors).
       Prefer below, flip above only when below cannot fit and above
       has more room; cap height to the chosen side and scroll
       inside, so no row ever clips off-screen. visualViewport is
       the visible height under mobile browser chrome/keyboard. */
    const vh=(window.visualViewport?visualViewport.height:innerHeight);
    const mh=menu.offsetHeight;
    const spaceBelow=vh-r.bottom-14,spaceAbove=r.top-14;
    const openUp=spaceBelow<Math.min(mh,180)&&spaceAbove>spaceBelow;
    const avail=Math.max(120,openUp?spaceAbove:spaceBelow);
    menu.style.maxHeight=avail+'px';
    menu.classList.toggle('open-up',openUp);
    menu.style.top=(openUp?Math.max(8,r.top-6-Math.min(mh,avail)):r.bottom+6)+'px';
    const m=menu;requestAnimationFrame(()=>{if(menu===m)m.classList.add('open')}); /* close-before-frame race */
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('keydown',keys,true);
    const active=menu.querySelector('[aria-selected="true"]');
    active&&active.focus({preventScroll:true});
  }
  document.addEventListener('pointerdown',e=>{
    const sel=e.target.closest&&e.target.closest('select.pb2-sort,select#sort');
    if(!sel||innerWidth>860)return;
    e.preventDefault();
    if(menu&&anchor===sel)close();else open(sel);
  },true);
  addEventListener('scroll',e=>{if(menu&&e.target!==menu&&!(e.target instanceof Node&&menu.contains(e.target)))close()},{passive:true,capture:true}); /* v520 internal menu scroll stays open */
  addEventListener('resize',close);
})();

let bindDone=false, initRunning=false;
async function init(){
  if(initRunning)return; initRunning=true;
  dbg('init start');
  if(!bindDone){bindDone=true;try{if(!localStorage.getItem('plato-migrations-v306')){for(const k of ['plato-owned','plato-assistant-favs','plato-warn-exp','plato-adaptive-exp','plato-setglass-exp','plato-liquid-exp'])localStorage.removeItem(k);localStorage.setItem('plato-migrations-v306','1')}}catch(e){}bind();applyLang();addEventListener('hashchange',()=>{if(DATA)applyHash();else if(location.hash==='#events')switchView('events',true)})} /* v430 audit: events do not depend on catalog data */
  const retry=$('#loadRetry'); if(retry)retry.hidden=true; const le=$('#loadError'); if(le)le.hidden=true;
  if(location.hash==='#events'&&state.view!=='events'){state.view='events';document.body.dataset.view='events'}
  if(state.view==='events')renderEvents(); /* v430 audit: 682B calendar must not wait on / die with items.json */
  try{
    let res; for(let i=0;i<3;i++){try{res=await fetch('data/items.json',typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(20000)}:undefined);if(res.ok)break}catch(e){if(i===2)throw e} await new Promise(r=>setTimeout(r,600))} if(!res||!res.ok)throw new Error(res&&res.status); /* v430: a hung fetch must not blank the page forever */
    DATA=await res.json();
    validateItemsData(DATA); /* v531 audit P2-03: full tuple contract before byId/buildNormCache */
    dbg('data loaded '+DATA.items.length); /* v430: .data-ready only after the first complete render below, so refresh paints the page once */ ITEMS=DATA.items; byId=new Map(ITEMS.map(i=>[i[0],i])); for(const [oldId,newId] of Object.entries(ITEM_ALIASES))if(byId.has(newId))byId.set(oldId,byId.get(newId)); await buildNormCache(); /* v526: sliced, yields between 2,000-item chunks */ /* details: one shard on drawer open only, via ensureDetails */
    renderMetaLine();
    const earlyQ=$('#search').value; if(earlyQ)state.q=earlyQ;
    /* Direct #events/#profile entry: preset the view so applyLang does not
       filter the catalog and download 40-60 hidden card images first.
       #item=/#cart stay catalog; applyLang already filtered once there. */
    if(location.hash==='#events')state.view='events';
    else if(location.hash==='#profile'||location.hash.startsWith('#profile?'))state.view='profile';
    /* applyLang renders the preset profile view, and renderProfile syncs
       the hash to the visitor's own set - which would wipe a shared
       #profile?... link before applyHash ever reads it. Restore the
       incoming hash so the shared set is parsed, not lost. */
    const initialHash=location.hash;
    const bootHandled=(initialHash.startsWith('#type=')||initialHash.startsWith('#profile?'))?applyHash(true):false;
    /* v526 (P1-03/F3): catalog boot renders in yielded slices
       (filters DOM, then scan/rail/sort/facet/card batches), still
       completing before .data-ready so refresh paints once (v430).
       Profile/events boot keeps the old synchronous path. A user
       action mid-boot runs the sync path and supersedes the slices
       (filterGen); switching away marks the catalog stale instead
       of rendering it hidden. */
    const deferCatalog=state.view==='catalog';
    applyLang(false,deferCatalog);
    renderCart();
    if(initialHash&&location.hash!==initialHash)history.replaceState(null,'',initialHash);
    if(deferCatalog){
      await yieldTask();
      if(state.view==='catalog'){
        if(!filtersBuilt)await buildFiltersChunked(); scheduleFilters();
        await yieldTask();
        if(state.view==='catalog')await applyFiltersChunked(true);
        else catalogStale=true;
      }else catalogStale=true;
    }
    if(location.hash&&!bootHandled)applyHash(); else if(state.view==='profile')switchView('profile',true); else if(state.view==='events')renderEvents(); else if(!filtered.length)applyFilters(true);
    document.body.classList.add('data-ready'); $('#mainContent')?.setAttribute('aria-busy','false');
  }catch(err){
    $('#mainContent')?.setAttribute('aria-busy','false');
    $('#metaLine').textContent=t('loadFailed');
    $('#resultCount').textContent=t('loadFailed');
    const grid=$('#grid'); if(grid)grid.innerHTML='';
    if(state.view!=='events'){const retry2=$('#loadRetry'); if(retry2){retry2.hidden=false;retry2.textContent=t('retry');retry2.focus({preventScroll:true})} const le2=$('#loadError'); if(le2){le2.hidden=false;le2.textContent=t('loadFailed')}} /* events keep their own retry */
    console.error(err); dbg('INIT FAIL '+(err&&err.stack||err));
  }finally{initRunning=false;viewBooted=true;setTimeout(()=>scheduleAnim(),120)}
}
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))
  navigator.serviceWorker.register('sw.js').then(reg=>{
    let updateShown=false,lastUpdateCheck=Date.now();
    const showUpdate=()=>{if(updateShown||!navigator.serviceWorker.controller)return;updateShown=true;toast(t('updateReady'))};
    if(reg.waiting)showUpdate();
    reg.addEventListener('updatefound',()=>{const worker=reg.installing;if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed')showUpdate()})});
    document.addEventListener('visibilitychange',()=>{if(document.hidden||saveData()||Date.now()-lastUpdateCheck<3600000)return;lastUpdateCheck=Date.now();reg.update().catch(()=>{})});
    const warm=()=>{const sw=navigator.serviceWorker.controller||reg.active;
      if(sw&&!saveData())sw.postMessage({type:'WARM_OPTIONAL',lang})};
    if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:4000});
    else setTimeout(warm,2500);
  }).catch(()=>{});
init();
/* v260 header hide on scroll down, show on scroll up (owner order
   2026-12-19, restoring the agreed behaviour v258 removed).
   Why it used to stick, and why it cannot now:
   - old thresholds (70px down / 45px up) meant a short pull up
     never brought it back; now 28px down hides, 14px up shows.
   - old code toggled visibility:hidden with a delayed transition,
     so a view switch mid-slide froze it invisible or half moved;
     now transform only, visibility never changes.
   - programmatic scrolls (view switch restore, jump to top),
     resize, rotation, bfcache restore and tab return all reset
     the accumulator and show the header, so no stale state can
     survive into the next gesture.
   - scroll work is rAF-throttled and direction is accumulated
     with sign flips resetting, so momentum and virtual-grid
     scroll anchoring cannot fight it.
   Mobile catalog + events only: profile header is static by
   design and desktop keeps it visible. Never hides while focus
   is inside it or a drawer, cart or filter sheet is open. */
const topbarEl=document.querySelector('.topbar');
const topbarMq=matchMedia('(max-width:860px)');
let tbLastY=Math.max(0,scrollY),tbAcc=0,tbTicking=false,tbMoveTimer=0;
function tbSetHidden(hidden){
  if(!topbarEl||topbarEl.classList.contains('hide')===hidden)return;
  topbarEl.classList.add('topbar-moving');
  topbarEl.classList.toggle('hide',hidden);
  syncDialogInert();
  clearTimeout(tbMoveTimer);
  tbMoveTimer=setTimeout(()=>topbarEl.classList.remove('topbar-moving'),340);
}
topbarEl?.addEventListener('transitionend',e=>{
  if(e.propertyName==='transform'){clearTimeout(tbMoveTimer);topbarEl.classList.remove('topbar-moving')}
});
function tbShow(){tbAcc=0;tbSetHidden(false)}
function syncTopbarScroll(){
  /* lifecycle reset: view switch, resize, rotation, pageshow,
     hash change, tab return. Always land shown with a clean
     accumulator anchored at the real scroll position. */
  tbLastY=Math.max(0,scrollY);tbShow();
}
function tbOnScroll(){
  if(tbTicking)return;tbTicking=true;
  requestAnimationFrame(()=>{
    tbTicking=false;
    const y=Math.max(0,scrollY),dy=y-tbLastY;tbLastY=y;
    if(!topbarEl)return;
    const view=document.body.dataset.view;
    const drawerEl=$('#drawer'),cartEl=$('#cartDrawer');
    const modalOpen=Boolean((drawerEl&&!drawerEl.hidden)||(cartEl&&!cartEl.hidden)||
      $('#reportCenter')?.hidden===false||$('#avatarEditor')?.hidden===false||
      ($('#darkConfirm')&&!$('#darkConfirm').hidden)||
      document.querySelector('#sidebar')?.classList.contains('open'));
    /* v263 header-stuck root (owner): after tapping a tab the button
       keeps focus inside the topbar forever, so the old any-focus
       guard showed the header on every scroll and it never hid,
       ghosting over the cards. Only real text entry or keyboard
       focus holds it open now; a tapped button does not. */
    const ae=document.activeElement;
    const focusHold=topbarEl.contains(ae)&&ae&&
      (ae.matches('input,select,textarea,[contenteditable="true"]')||
       ae.matches(':focus-visible'));
    if(!topbarMq.matches||(view!=='catalog'&&view!=='events')||
       y<=8||modalOpen||focusHold||
       document.body.classList.contains('view-switching')){tbShow();return}
    if(!dy)return;
    tbAcc=(tbAcc*dy<0)?dy:Math.max(-120,Math.min(120,tbAcc+dy));
    if(tbAcc>28&&y>topbarEl.offsetHeight+24){tbAcc=0;tbSetHidden(true)}
    else if(tbAcc<-14){tbAcc=0;tbSetHidden(false)}
  });
}
addEventListener('scroll',tbOnScroll,{passive:true});
addEventListener('resize',syncTopbarScroll,{passive:true});
addEventListener('orientationchange',syncTopbarScroll,{passive:true});
addEventListener('pageshow',syncTopbarScroll);
addEventListener('hashchange',()=>{tbLastY=Math.max(0,scrollY)}); /* item/cart close must not reveal a hidden header */
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncTopbarScroll()});
topbarEl?.addEventListener('focusin',e=>{
  if(e.target.matches?.('input,select,textarea,[contenteditable="true"],:focus-visible'))tbShow();
});
/* v425: keyboard users must be able to reach a scroll-hidden topbar.
   Tab (or focusing the skip link) reveals and un-inerts it; scroll-hide
   itself is unchanged and re-arms on the next scroll gesture. A modal
   keeps the topbar inert. */
document.querySelector('.skip-link')?.addEventListener('focus',()=>tbShow());
document.addEventListener('keydown',e=>{
  if(e.key!=='Tab'||!topbarEl||!topbarEl.classList.contains('hide'))return;
  const modalOpen=!$('#drawer')?.hidden||!$('#cartDrawer')?.hidden||!$('#avatarEditor')?.hidden||!$('#reportCenter')?.hidden||
    ($('#darkConfirm')&&!$('#darkConfirm').hidden)||
    (document.querySelector('#sidebar')?.classList.contains('open')&&innerWidth<=860);
  if(!modalOpen)tbShow();
});
syncTopbarScroll();
