'use strict';
try{localStorage.removeItem('plato-pb-live-exp')}catch(e){} /* v316 owner rejected live-card experiment */
/* v250 split: profile/events/filters/bind/init, loaded defer after
   app.js in exact original order. Chunks live under assets/ so the
   existing deploy staging copies them with no workflow change. */
/* v538 lazy profile split (owner: staged, important first). The Profile
   Builder JS (assets/app-profile.js, ~124KB raw) no longer downloads or
   parses on the catalog cold path. This header owns the shared state the
   eager code touches (switchView, bind, applyHash, app.js scroll) plus
   stubs that load the real file on first use; its function declarations
   replace the stubs when it executes. Idle warm prefetches it after the
   catalog is ready (never with Data Saver), so the first tab switch is
   normally instant; a direct #profile entry loads it during init. */
const PB_SLOTS=[['banner','Banner'],['frame','Frame'],['bubble','Chat Bubble'],['badge','Badge']];
const slotType={banner:'Banner',frame:'Frame',bubble:'Chat',badge:'Badge'};
const PB_PAGE=48;
const PB_SAMPLE_BIOS={en:'Hey! This is my profile, what do you think?',fa:'سلام! این پروفایل منه، نظرت چیه؟',ar:'مرحبًا! هذا ملفي الشخصي، ما رأيك؟',es:'¡Hola! Este es mi perfil, ¿qué te parece?',fr:'Salut ! Voici mon profil, tu en penses quoi ?'};
const sampleBio=()=>PB_SAMPLE_BIOS[lang]||PB_SAMPLE_BIOS.en;
const STAR_SKINS=[['','Default',PB_GOLD_STAR,''],['2027','2027 Star','star_skins/iap_star_2027_54x54.webp','70009'],['snowflake','Snowflake Star','star_skins/iap_star_snowflake2_54x54.webp','70008'],['fuzzy','Fuzzy Star','star_skins/iap_badge_fuzzystar_54x54.webp','70007'],['birthday','Birthday Star','star_skins/iap_badge_birthdaystar2_54x54.webp','70004'],['black','Black Star','star_skins/iap_badge_blackstar_54x54.webp','70001'],['og-gold','OG Gold Star','star_skins/iap_badge_oggoldstar_54x54.webp','70003'],['plato-blue','Plato Blue Star','star_skins/iap_badge_platobluestar2_54x54.webp','70005'],['verified','Verified Star','star_skins/iap_badge_verifiedstar_54x54.webp','70006']];
let pbColorQuery='';
const pbShown={banner:PB_PAGE,frame:PB_PAGE,bubble:PB_PAGE,badge:PB_PAGE};
const pbStart={banner:0,frame:0,bubble:0,badge:0}; /* windowed picker DOM, like the catalog grid */
let pbOpenSlot='banner';
let pbActiveTab='identity'; /* v376: Profile Builder opens on Identity */
const pbHistory=[];const pbRedoStack=[];
let pbSharedView=false, pbSharedLeft=false, pbOwnBackup=null; /* viewing someone else's shared link: do not
  overwrite the visitor's own saved profile/user until they edit;
  leaving to the catalog and coming back restores their own set */
let pbBubbleCanvas=null, pbBubbleCanvasSrc='', pbBubblePaintedSrc='';
let pbCompact=false,pbKeyboard=false;
let profileLoaded=false,profileLoadPromise=null,profileJsOk=false,profileCssOk=false,profileJsFlight=null; /* v676: single-flight JS, a timed-out script may still execute */
/* v544: a part that already landed is never fetched again (re-running
   app-profile.js dies on duplicate let/const), a failed/timed-out part
   is removed and retried once cache-busted, and success needs BOTH
   parts - v539 resolved on whichever error came first and left the
   other half running, so refresh could render the builder unstyled
   or with the sticky tabs on the 340px fallback over the bio. */
/* v697 P3: a part that lands after the 15s UI timeout (error card
   already shown, loadProfile settled false) used to sit there until
   the user tapped Retry. When the second part arrives, finish the
   load and open the builder instead. */
function recoverProfileLateArrival(){
  if(profileLoaded||profileLoadPromise||profileVersionStale)return;
  if(!profileJsOk||!profileCssOk)return;
  profileLoaded=true;document.querySelector('#pbCodeError')?.remove();
  try{initAvatarEditor()}catch(e){}
  if(DATA&&state.view==='profile'){
    if(location.hash==='#profile'||location.hash.startsWith('#profile?'))applyHash();
    else openProfile();
  }
}
function loadProfilePart(kind,retry){
  if(kind==='js'){
    if(profileJsOk||window.__pbJsLoaded){profileJsOk=true;return Promise.resolve(true)}
    if(!profileJsFlight){
      profileJsFlight=new Promise(res=>{
        const el=document.createElement('script');
        el.src='assets/app-profile.js?h=8406ab8db8b63e1b';
        el.onload=()=>{profileJsOk=true;recoverProfileLateArrival();res(true)}; /* v697 late arrival */
        el.onerror=()=>{el.remove();profileJsFlight=null;res(false)}; /* definitive failure: reinsertion safe */
        document.head.appendChild(el);
      });
    }
    /* v676: race the one flight against 15s for UI timing; never insert
       a second script while the first may still execute (duplicate let) */
    return Promise.race([profileJsFlight,new Promise(res=>setTimeout(()=>res(profileJsOk||!!window.__pbJsLoaded),15000))])
      .then(ok=>{if(ok)profileJsOk=true;return ok});
  }
  return new Promise(res=>{
    if(kind==='css'&&profileCssOk){res(true);return}
    const el=document.createElement(kind==='js'?'script':'link');
    let done=false;
    const fin=ok=>{if(done)return;done=true;clearTimeout(timer);res(ok)};
    /* v697: on timeout keep the link in the document so a late
       arrival still applies and can auto-recover; only a definitive
       error removes it. */
    const timer=setTimeout(()=>fin(false),15000);
    el.rel='stylesheet';el.href='assets/styles-profile.css?h=38de531498481f33'+(retry?'&r=1':'')
    el.onload=()=>{profileCssOk=true;recoverProfileLateArrival();fin(true)};
    el.onerror=()=>{el.remove();fin(false)};
    document.head.appendChild(el); /* css after styles-views: profile rules keep winning ties */
  });
}
function loadProfile(){
  if(profileLoaded)return Promise.resolve(true);
  if(profileLoadPromise)return profileLoadPromise;
  profileLoadPromise=(async()=>{
    await Promise.all([loadProfilePart('css'),loadProfilePart('js')]);
    if(!profileCssOk)await loadProfilePart('css',true);
    if(!profileJsOk)await loadProfilePart('js',true);
    const ok=profileJsOk&&profileCssOk; /* both lazy assets are required before reporting success */
    if(ok){profileLoaded=true;document.querySelector('#pbCodeError')?.remove();try{initAvatarEditor()}catch(e){}}
    else profileLoadPromise=null;
    return ok;
  })();
  return profileLoadPromise;
}
let profileVersionStale=false;
if(typeof navigator!=='undefined'&&'serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.type==='OLD_VERSION_ASSET'){profileVersionStale=true;const card=document.querySelector('#pbCodeError');if(card){const tx=card.querySelector('.pb-code-error-text');if(tx)tx.textContent=t('updateReady')+' ';const b=card.querySelector('button');if(b){b.textContent=t('refresh');b.onclick=()=>location.reload()}}}});
function showProfileLoadError(){
  if(state.view!=='profile')return;
  const host=document.querySelector('#view-profile .pb2-layout');
  if(!host||document.querySelector('#pbCodeError'))return;
  const alert=document.createElement('div');alert.id='pbCodeError';alert.className='error-card';alert.innerHTML='<svg class="load-error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg>';alert.setAttribute('role','alert');
  const tx=document.createElement('span');tx.className='pb-code-error-text';tx.textContent=(profileVersionStale?t('updateReady'):t('loadFailed'))+' ';alert.append(tx);
  const retry=document.createElement('button');retry.type='button';retry.className='primary';retry.textContent=profileVersionStale?t('refresh'):t('retry');alert.append(retry);host.before(alert);
  retry.onclick=async()=>{if(profileVersionStale){location.reload();return}retry.disabled=true;const ok=await loadProfile();if(ok&&DATA&&state.view==='profile'){alert.remove();if(location.hash==='#profile'||location.hash.startsWith('#profile?'))applyHash();else openProfile()}else retry.disabled=false};
}
/* v544: measure the sticky preview eagerly, before any data/profile
   load can fail. The tabs stick at var(--pb-preview-h,340px); when
   watchPbPreview (lazy builder code) never ran, 340px sat over the
   bio bubble on taller phones. RO fires again when the view shows. */
(function(){
  const wrap=document.querySelector('.pb2-preview-wrap'),tabs=document.querySelector('.pb2-tabs');
  if(!wrap||typeof ResizeObserver==='undefined')return;
  const set=()=>{const h=wrap.offsetHeight;if(h>0)document.documentElement.style.setProperty('--pb-preview-h',h+'px'); /* v545: exact wrap bottom; compact bar connects, expanded tabs add the 13px gap in CSS */
    if(tabs&&!pbCompact&&tabs.offsetHeight>0){document.documentElement.style.setProperty('--pb-tabs-h',tabs.offsetHeight+'px');
      document.documentElement.style.setProperty('--pb-tabs-full-h',tabs.offsetHeight+'px')}};
  set();const ro=new ResizeObserver(set);ro.observe(wrap);if(tabs)ro.observe(tabs);
})();
const pbStub=name=>(...a)=>loadProfile().then(ok=>{
  if(!ok){showProfileLoadError();return} /* v564: card only, no duplicate bottom toast */
  const f=window[name]; /* replaced by the real declaration on load */
  if(typeof f==='function')return f(...a);
});
function openProfile(){if(state.view==='profile')pbStub('openProfile')()}
function renderProfile(){if(state.view==='profile')pbStub('renderProfile')()}
function renderSharedBar(){if(pbSharedView)pbStub('renderSharedBar')()}
function updatePbCompact(){}
function movePbPill(){}
function pbGuardShared(){loadProfile();return true}
function pbRestoreOwnProfile(){pbStub('pbRestoreOwnProfile')()}
function loadPbAssets(){return loadProfile().then(ok=>ok?loadPbAssets():null)}
function loadPbColors(){pbStub('loadPbColors')()}
function initAvatarEditor(){}
function pbUndo(){pbStub('pbUndo')()}
function pbRedo(){pbStub('pbRedo')()}
function pbCopyAndEdit(){pbStub('pbCopyAndEdit')()}
function pbCloseIdentityPop(){}
function pbAnimatePop(){return null}
function renderPbIdentity(){pbStub('renderPbIdentity')()}
function setPbTab(tab){pbStub('setPbTab')(tab)}
function pbParams(){return ''}
function pbPushHistory(){}
function pbSnapshot(){return null}
function pbSyncHash(){}
function pbSetSlot(){pbStub('pbSetSlot')(...arguments)}
function skinItemId(){const skin=STAR_SKINS.find(([k])=>k===profile.starskin);return skin?skin[3]:''}
function syncUndoBtn(){}
function downloadProfilePng(){return pbStub('downloadProfilePng')(...arguments)}
function downloadProfileVideo(){return pbStub('downloadProfileVideo')(...arguments)}
function cancelPickerPreload(){}
function schedulePickerPreload(){}
function renderPicker(){}
function appendPicker(){}
function prependPicker(){}
function openAvatarEditor(){pbStub('openAvatarEditor')(...arguments)}
/* v452: secondary JSON fetches time out so a stalled network cannot
   poison a cached promise forever; callers clear their cache on failure. */
function fetchJsonTimeout(url,ms=12000){
  const ctl=(typeof AbortController!=='undefined')?new AbortController():null;
  const timer=ctl?setTimeout(()=>ctl.abort(),ms):0;
  return fetch(url,ctl?{signal:ctl.signal}:undefined)
    .then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})
    .finally(()=>{if(timer)clearTimeout(timer)});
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
const eventsShapeOk=d=>!!d&&typeof d==='object'&&!Array.isArray(d)&&Array.isArray(d.events)&&d.events.length<=500&&(d.releaseHourUtc===undefined||(Number.isInteger(d.releaseHourUtc)&&d.releaseHourUtc>=0&&d.releaseHourUtc<=23))&&d.events.every(e=>!!e&&typeof e==='object'&&!Array.isArray(e)&&typeof e.title==='string'&&!!e.title&&e.title.length<=200&&/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')&&(()=>{const[y,m,dd]=e.date.split('-').map(Number);const dt=new Date(Date.UTC(y,m-1,dd));return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===dd})()); /* v614 P3 mirror SW + cap; bump both together */
function loadEvents(){
 if(EVENTS)return Promise.resolve(EVENTS);
 if(!eventsPromise)eventsPromise=fetchJsonTimeout('data/events.json')
  .then(d=>{if(!eventsShapeOk(d)){eventsPromise=null;return null}EVENTS=d;return d}).catch(e=>{eventsPromise=null;dbg('events fail '+(e&&e.message));return null});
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
async function renderEvents(force){
 const root=$('#eventsRoot'); if(!root)return;
 /* v566 paint-once: boot calls renderEvents up to three times
    (early, applyLang, end of init); replacing innerHTML again after
    .events-ready repainted the whole hero as a ghost flash. Same
    language + same calendar already on screen: keep the DOM, just
    make sure the countdown timer is running. Leaving the view
    nulls eventsTick, so a return still renders fresh; language
    change changes the key; retry/expiry/day pass force. */
 if(!force&&EVENTS&&eventsTick&&root.firstChild&&root.dataset.evKey===lang+'|'+(EVENTS.updated||'')&&document.body.classList.contains('events-ready')){
  if(!eventsTimer&&!document.hidden){eventsTick();if(eventsTick&&!eventsTimer)eventsTimer=setInterval(eventsTick,1000)}
  return;
 }
 const gen=++eventsRenderGen;
 clearInterval(eventsTimer); eventsTimer=0; eventsTick=null;
 const data=await loadEvents();
 if(state.view!=='events'||gen!==eventsRenderGen)return;
 if(!data||!Array.isArray(data.events)){root.innerHTML=`<div class="empty" role="alert">${t('eventsLoadFail')} <button type="button" class="primary" id="eventsRetry">${t('retry')}</button></div>`;delete root.dataset.evKey;document.body.classList.add('events-ready'); /* v566: reveal the failure, never a blank hidden page */root.querySelector('#eventsRetry')?.addEventListener('click',()=>renderEvents(true));return}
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
     if(dayKey()!==renderedDay){clearInterval(eventsTimer);eventsTimer=0;eventsTick=null;renderEvents(true);return}}
   if(!next||live)return;
   let diff=next.ts-Date.now();
   if(diff<=0){clearInterval(eventsTimer);eventsTimer=0;eventsTick=null;renderEvents(true);return}
   const vals={d:Math.floor(diff/864e5),h:Math.floor(diff/36e5)%24,m:Math.floor(diff/6e4)%60,s:Math.floor(diff/1e3)%60};
   for(const u in vals){if(lastVals[u]===vals[u])continue;lastVals[u]=vals[u];const el=tickEls[u];if(el)el.textContent=fmt(vals[u])} /* v425: write changed units only */
   const totalMin=Math.floor(diff/6e4);
   if(countEl&&totalMin!==lastAriaMin){lastAriaMin=totalMin; /* aria-label carries remaining time, refreshed per minute, no live chatter */
     countEl.setAttribute('aria-label',t('startsIn')+' '+next.title+': '+vals.d+' '+t('evDays')+', '+vals.h+' '+t('evHours')+', '+vals.m+' '+t('evMins'))}
 };
 root.dataset.evKey=lang+'|'+(data.updated||'');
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
function switchView(v,fromHistory){
  if(!['profile','events'].includes(v))v='catalog';
  const prevView=state.view;
  if(prevView!==v&&searchDeb){clearTimeout(searchDeb);searchDeb=0;
    /* v430 audit: typed query sat in the box while the grid kept
       all 12,320 on return. Flush it into state and rebuild on
       return instead of dropping the debounce. */
    const qv=$('#search')?.value??''; if(qv!==state.q){state.q=qv;catalogStale=true}}
  if(prevView!==v&&typeof hideToast==='function')hideToast(); /* v329: no toast crosses a view switch */
  if(prevView==='catalog'&&v!=='catalog'){if(window._curT){clearTimeout(window._curT);window._curT=0;catalogStale=true} /* v567 A-01: currency click not yet rebuilt */ if(typeof cancelCurrencyGrid==='function')cancelCurrencyGrid()}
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
    if(v==='profile'){
      if(profileLoaded)openProfile();
      else loadProfile().then(ok=>{if(token!==viewRenderToken||state.view!==v)return;if(ok)openProfile();else showProfileLoadError()});
    }
    else if(v==='events')renderEvents();
    /* v695 P2-02 sync exception: view return renders in the tap task before first paint (v264 ghost root above); yielding here would paint the stale catalog, then pop the rebuilt one in. */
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
    const warm=()=>{const et=navigator.connection&&navigator.connection.effectiveType;if(!DATA||state.view!=='catalog'||document.hidden||saveData()||['slow-2g','2g','3g'].includes(et))return;loadEvents()}; /* v678 */ /* v607 P1-2: profile bytes warm in SW cache only; JS/CSS/data never execute/apply/parse at idle */
    if('requestIdleCallback' in window)requestIdleCallback(warm);else setTimeout(warm,2500)}; /* v678: no forced timeout */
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
  const sec=(key,rows,open=true)=>`<div class="type-group"><button type="button" class="type-sec" aria-expanded="${open}" aria-controls="typeRows-${key}">${t(key)}<svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="type-rows" id="typeRows-${key}" ${open?'':'hidden'}>${rows.join('')}</div></div>`;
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
  $$('#typeList .type-sec').forEach(b=>b.addEventListener('click',e=>{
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
function initUx316(closeSidebar){
 document.body.classList.add('semantic-badges'); /* v398 finalized always on, no toggle */
 const btn=$('#langBtn'),menu=$('#langMenu'),sel=$('#langSel');
 const LANG_NAMES={fa:'فارسی',en:'English',ar:'العربية',es:'Español',fr:'Français'};
 const syncLang=()=>{const code=btn&&btn.querySelector('.lang-code');if(code)code.textContent=lang.toUpperCase();if(btn)btn.setAttribute('aria-label',lang.toUpperCase()+' · Language / زبان / Idioma / Langue / اللغة: '+LANG_NAMES[lang]) /* v430 audit: visible code in accessible name */;if(menu)menu.querySelectorAll('button').forEach(b=>{const on=b.dataset.lang===lang;b.classList.toggle('active',on);b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1})};
 if(btn&&menu&&sel){menu.innerHTML=['fa','en','ar','es','fr'].map(l=>`<button type="button" role="menuitemradio" aria-checked="false" tabindex="-1" data-lang="${l}" lang="${l}" aria-label="${l.toUpperCase()} · ${LANG_NAMES[l]}">${l.toUpperCase()}</button>`).join('');
  /* v519: menu lived inside .topbar, whose backdrop-filter makes it
     the containing block + stacking context for fixed descendants;
     in Profile Builder it clipped to the first item (FA only).
     Portal to body and anchor to the button, adaptive up/down. */
  document.body.appendChild(menu); guardMenuTap(menu); /* v520 */
  const placeLangMenu=()=>{const r=btn.getBoundingClientRect();const vh=(window.visualViewport?visualViewport.height:innerHeight);menu.style.maxHeight='';const mh=menu.offsetHeight,mw=menu.offsetWidth;const spaceBelow=vh-r.bottom-14,spaceAbove=r.top-14;const openUp=spaceBelow<Math.min(mh,132)&&spaceAbove>spaceBelow+40; /* v545: below is the expected direction; flip only when below fits under ~3 rows and above is clearly roomier (was 180: opened upward over the preview with usable space below) */const avail=Math.max(120,openUp?spaceAbove:spaceBelow);menu.style.maxHeight=avail+'px';menu.classList.toggle('open-up',openUp);menu.style.top=(openUp?Math.max(8,r.top-6-Math.min(mh,avail)):r.bottom+6)+'px';let left=document.documentElement.dir==='rtl'?r.left:r.right-mw;left=Math.max(8,Math.min(innerWidth-mw-8,left));menu.style.left=left+'px';menu.style.right='auto'};
  let kbNav=false;const openMenu=()=>{kbNav=false;menu.hidden=false;btn.setAttribute('aria-expanded','true');syncLang();placeLangMenu()};
  const closeMenu=focusBtn=>{menu.hidden=true;btn.setAttribute('aria-expanded','false');if(focusBtn)btn.focus({preventScroll:true})};
  btn.onclick=e=>{e.stopPropagation();if(menu.hidden)openMenu();else closeMenu(false)};
  addEventListener('scroll',e=>{if(!menu.hidden&&e.target!==menu&&!(e.target instanceof Node&&menu.contains(e.target)))closeMenu(kbNav&&menu.contains(document.activeElement))},{passive:true,capture:true}); /* v520 internal menu scroll stays open; v604 restore only keyboard nav */
  addEventListener('resize',()=>{if(!menu.hidden)placeLangMenu()});
  btn.onkeydown=e=>{if(e.key==='Escape'&&!menu.hidden){e.preventDefault();closeMenu(true)}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();openMenu();kbNav=true;const items=[...menu.querySelectorAll('button')];const target=e.key==='ArrowUp'?items[items.length-1]:(items.find(b=>b.dataset.lang===lang)||items[0]);items.forEach(b=>b.tabIndex=b===target?0:-1);target?.focus()}}; /* v425: Escape closes from the button too; ArrowUp opens on the last item */
  menu.onclick=e=>{const b=e.target.closest('[data-lang]');if(!b)return;closeMenu(e.detail===0);sel.value=b.dataset.lang;sel.dispatchEvent(new Event('change',{bubbles:true}));syncLang()};
  menu.onkeydown=e=>{const items=[...menu.querySelectorAll('button')];const idx=items.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();closeMenu(true)}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();kbNav=true;const n=items[(idx+(e.key==='ArrowDown'?1:-1)+items.length)%items.length];items.forEach(b=>b.tabIndex=b===n?0:-1);n.focus()}else if(e.key==='Home'||e.key==='End'){e.preventDefault();kbNav=true;const n=e.key==='Home'?items[0]:items[items.length-1];items.forEach(b=>b.tabIndex=b===n?0:-1);n.focus()}else if(e.key==='Tab'){closeMenu(true)}};
  document.addEventListener('click',e=>{if(!menu.hidden&&!e.target.closest('#langMenu,#langBtn'))closeMenu(false)});
  sel.addEventListener('change',syncLang);syncLang()} /* v410: language menu keyboard/name/current state */
 const top=$('#backTop');if(top){addEventListener('scroll',()=>{top.hidden=scrollY<900||state.view!=='catalog'},{passive:true});top.onclick=()=>scrollTo({top:0,behavior:reduceMotion.matches?'auto':'smooth'})}
 /* v622: a scroll takeover fires pointercancel, not pointerup, so the
    start point must die there; it used to survive and the next tap on a
    checkbox (excluded target, pointerdown ignored) measured its distance
    from the stale scroll start and closed the filter sheet as a swipe. */
 const swipe=(el,close)=>{if(!el)return;let x0=null,y0=null,pid=null;const reset=()=>{x0=y0=pid=null};el.addEventListener('pointerdown',e=>{reset();if(e.target.closest('input,textarea,select,.cart-import-list,.cart-list'))return;x0=e.clientX;y0=e.clientY;pid=e.pointerId},{passive:true});el.addEventListener('pointercancel',reset,{passive:true});el.addEventListener('pointerleave',reset,{passive:true});el.addEventListener('lostpointercapture',reset,{passive:true}); /* v629 mouse outside-release stale start */el.addEventListener('pointerup',e=>{if(x0===null||e.pointerId!==pid)return;const dx=e.clientX-x0,dy=e.clientY-y0;reset();if(Math.abs(dx)>90&&Math.abs(dx)>Math.abs(dy)*1.6)close()},{passive:true})};
 swipe($('#sidebar'),closeSidebar);swipe($('#drawer .drawer-panel'),()=>closeDrawer());swipe($('#cartDrawer .drawer-panel'),()=>closeCart());
 syncHueSelected();
}
/* v574 audit stage 6 (C1/P1-2, component 1): bind() split by
   component, registration order preserved exactly. Delegated
   card/cart/image listeners first, catalog controls at their
   original point after the new-week handlers. */
function bindDelegatedCards(){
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
    const proxySrc=!!(im.src&&im.src.includes('images.weserv.nl'));
    if(im.dataset.saverStatic||im.dataset.poster){ /* saver/poster: never fall back to the full animated original, that bypassed the light-animation cap for every card when the proxy hiccuped; v697: no origin probe here, so this failure is unclassifiable and never counts toward the breaker */
      if(im.dataset.poster){im.removeAttribute('src');im.classList.add('anim-paused')} return}
    if(im.dataset.orig&&im.src!==im.dataset.orig){
      /* v697 proxy-class only: count the failure toward the breaker
         only once the origin fallback actually loads (proxy dead,
         origin alive). A dead origin item fails both and must not
         push every thumb onto originals for 60s. */
      if(proxySrc)im.addEventListener('load',()=>{if(im.src===im.dataset.orig)weservFail()},{once:true});
      if(im.dataset.animSrc)im.dataset.animSrc=im.dataset.orig;im.src=im.dataset.orig;return} /* v430 audit: static fallback gained data-anim-src and joined the animation queue */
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
}
function bindCatalogControls(){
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
}
/* v575 audit stage 7 (C1/P1-2, component 2): main tabs and
   sidebar/filter sheet extracted from bind() at their original
   registration point. Listener order, desktop-hide geometry,
   mobile-sheet history state and focus behaviour are unchanged;
   bind() receives only side/setSide plus the popstate guard. */
function bindTabsAndFilters(){
  const mainTabs=$$('.tab');
  mainTabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>switchView(tab.dataset.view));
    if(tab.dataset.view==='profile'){const intent=()=>{if(!saveData())loadProfile()};tab.addEventListener('pointerdown',intent,{passive:true});tab.addEventListener('focus',intent)} /* v607 intent hides parse-at-tap */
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
  let filterAnimTimer=0,filterFlipAnim=null;
  window.syncDesktopFilterToggle=(animate)=>{
    /* v688 FLIP: the old grid-track transition re-laid-out the whole
       catalog (every card resized/repainted) on every animation
       frame, which is exactly the jank the owner felt. Now the final
       layout lands in one reflow and only a compositor transform on
       #mainContent moves: measure the visual left edge before, apply
       the final geometry, then animate from the delta back to rest.
       Rapid re-toggles measure the in-flight visual position first,
       so motion stays continuous instead of snapping. */
    const mainEl=$('#mainContent');
    const canFlip=!!animate&&innerWidth>860&&state.view==='catalog'&&!reduceMotion.matches&&!!mainEl&&typeof mainEl.animate==='function';
    /* RTL: the sidebar column sits on the right, so the moving edge
       is the right one; measuring left there gives dx=0 and no slide. */
    const flipEdge=document.documentElement.dir==='rtl'?'right':'left';
    const flipFrom=canFlip?mainEl.getBoundingClientRect()[flipEdge]:0;
    if(filterFlipAnim){filterFlipAnim.cancel();filterFlipAnim=null;if(!canFlip){clearTimeout(filterAnimTimer);document.body.classList.remove('filters-animating')}}
    document.body.classList.toggle('desktop-filters-hidden',desktopFiltersHidden);
    const btn=$('#desktopFilterToggle');
    if(btn){btn.setAttribute('aria-expanded',String(!desktopFiltersHidden));const label=btn.querySelector('.desktop-filter-label');if(label)label.textContent=t(desktopFiltersHidden?'showFilters':'hideFilters');const n=+btn.dataset.active||0;btn.setAttribute('aria-label',t(desktopFiltersHidden?'showFilters':'hideFilters')+(n?' ('+fmt(n)+')':''))}
    const hideNow=desktopFiltersHidden&&innerWidth>860&&state.view==='catalog';
    /* v431 Opera: do not leave closing to the grid-track/visibility
       transition alone. Opera could keep the column painted after
       Hide filters even though the class and label had flipped.
       Inline final geometry collapses it in every engine; the CSS
       transition animates the sidebar opacity/transform, the FLIP
       above animates the catalog, and every inline value is cleared
       on Show and at mobile widths so the bottom sheet is untouched. */
    const layout=side.parentElement;
    if(hideNow){
      /* v693 audit P2-06: inerting a subtree that holds focus drops
         focus to <body> (resize from the mobile sheet, or Hide with
         keyboard focus inside). Rescue to the desktop toggle first;
         it is the control that brings the column back. */
      if(side.contains(document.activeElement))btn?.focus({preventScroll:true});
      side.setAttribute('inert','');side.setAttribute('aria-hidden','true');
      side.style.opacity='0';side.style.pointerEvents='none';
      side.style.transform=document.documentElement.dir==='rtl'?'translateX(22px)':'translateX(-22px)';
      if(layout){layout.style.gridTemplateColumns='0px minmax(0,1fr)';layout.style.gap='0px'}
    }else{
      side.removeAttribute('inert');side.removeAttribute('aria-hidden');
      side.style.removeProperty('opacity');side.style.removeProperty('pointer-events');
      side.style.removeProperty('transform');
      if(layout){layout.style.removeProperty('grid-template-columns');layout.style.removeProperty('gap')}
    }
    if(canFlip){
      const dx=flipFrom-mainEl.getBoundingClientRect()[flipEdge];
      if(Math.abs(dx)>1){
        document.body.classList.add('filters-animating');
        filterFlipAnim=mainEl.animate([{transform:'translateX('+dx+'px)'},{transform:'translateX(0px)'}],{duration:380,easing:'cubic-bezier(.22,1,.36,1)'});
        clearTimeout(filterAnimTimer);
        filterAnimTimer=setTimeout(()=>{document.body.classList.remove('filters-animating');filterFlipAnim=null},430);
      }
    }
  };
  $('#desktopFilterToggle')?.addEventListener('click',()=>{
    desktopFiltersHidden=!desktopFiltersHidden;
    store.set('plato-desktop-filters-hidden',desktopFiltersHidden);
    syncDesktopFilterToggle(true);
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
  addEventListener('resize',()=>{syncDesktopFilterToggle();if(innerWidth>860){side.removeAttribute('role');side.removeAttribute('aria-modal');if(side.classList.contains('open')){const ae=document.activeElement;if(ae&&side.contains(ae)&&ae.classList.contains('mobile-only'))$('#desktopFilterToggle')?.focus({preventScroll:true}); /* v693 P2-06: sheet close/apply are display:none on desktop; focus there would drop to body */setSide(false,true);if(history.state&&history.state.filter)history.replaceState({view:state.view},'',location.pathname+location.search+location.hash)}syncDialogInert()}else if(side.classList.contains('open')){side.setAttribute('role','dialog');side.setAttribute('aria-modal','true');document.body.style.overflow='hidden';syncDialogInert()}},{passive:true});
  /* Filter-sheet history state stays encapsulated with the sheet.
     Returns true only when popstate is fully handled by re-pushing
     the reopened sheet; otherwise bind()'s normal state sync runs. */
  const handleFilterPopstate=st=>{
    if(filterBackPending&&!st.filter){
      filterBackPending=false;
      if(filterReopened){filterReopened=false;
        if(side.classList.contains('open')){history.pushState({filter:1},'',location.pathname+location.search+location.hash);return true}
      }
      /* fall through: sheet is already closed, normal state sync */
    }
    return false;
  };
  return {side,setSide,handleFilterPopstate};
}
/* v576 audit stage 8 (C1/P1-2, component 3): item drawer,
   cart drawer and their modal history/keyboard handling extracted
   from bind() at their original registration point. The moved
   segment is preserved verbatim; popstate, Escape/Tab trap,
   global shortcuts, cart import/clear/share and drawer copy
   behaviour and listener order are unchanged. */
function bindDrawerAndCart(tabsFilters){
  const {side,setSide}=tabsFilters;
  $$('#drawer [data-close]').forEach(el=>el.addEventListener('click',closeDrawer));
  $('#dBack')?.addEventListener('click',closeDrawer);
  addEventListener('popstate',e=>{
    const st=e.state||{},id=st.drawer;
    if(tabsFilters.handleFilterPopstate(st))return;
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
    const keysOff=(()=>{try{return localStorage.getItem('plato-keys-off')==='1'}catch(_){return false}})(); /* v661 audit P1-02 WCAG 2.1.4: single-key shortcuts can be turned off (? toggles) */
    if(e.key==='/'&&!typing&&!keysOff&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();if(state.view!=='catalog')switchView('catalog');$('#search').focus()}
    if(!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey){if(e.key==='?'){toast(t('keysHint'),keysOff?t('keysOn'):t('keysOff'),()=>{try{keysOff?localStorage.removeItem('plato-keys-off'):localStorage.setItem('plato-keys-off','1')}catch(_){}})}else if(!keysOff){if(e.key==='1')switchView('catalog');if(e.key==='2')switchView('profile');if(e.key==='3')switchView('events')}}
  });
  $('#dCart')?.addEventListener('click',()=>{if(current)toggleCart(current)});
  $('#cartBtn')?.addEventListener('click',()=>openCart());
  $$('#cartDrawer [data-cart-close]').forEach(el=>el.addEventListener('click',closeCart));
  $('#cartImportMerge')?.addEventListener('click',()=>finishCartImport('merge'));
  $('#cartImportReplace')?.addEventListener('click',()=>finishCartImport('replace'));
  $('#cartImportCancel')?.addEventListener('click',()=>{finishCartImport('cancel');$('#cartDrawer .close')?.focus()});
  $('#cartClear')?.addEventListener('click',async()=>{cart=latestCart();if(!cart.length||!(await darkConfirm(t('clearCartConfirm')))){renderCart();syncCartBtn();syncQuickAdd();return}
    let before=[...cart];
    /* v681 owner: Clear cart animates (rows stagger out like single
       remove, totals/actions fade); Your set Clear stays no-animation
       per his separate rule. Reduced motion clears at once. */
    if(!reduceMotion.matches){
      const rows=[...document.querySelectorAll('#cartList .cart-row')];
      if(rows.length){
        $('#cartList')?.classList.add('cart-clearing');
        $('#cartDrawer')?.classList.add('cart-clearing');
        $('#cartClear').disabled=true;$('#cartShare').disabled=true;
        rows.forEach((row,i)=>{row.style.transitionDelay=Math.min(i*45,270)+'ms';row.classList.add('leaving')});
        await new Promise(r=>setTimeout(r,320+Math.min((rows.length-1)*45,270)));
        $('#cartList')?.classList.remove('cart-clearing');
        $('#cartDrawer')?.classList.remove('cart-clearing');
      }
    }
    /* v697: re-read after the confirm + stagger window -- another
       tab may have added/removed during it, and clearing the stale
       snapshot would wipe those adds with no Undo trace. */
    cart=latestCart();before=[...cart];
    cart=[];
    if(!saveCart()){cart=before;renderCart();syncCartBtn();syncQuickAdd();toast(t('saveFailed'));return} /* v425 */
    renderCart();syncCartBtn();syncQuickAdd();toast(t('cartCleared'),t('undo'),()=>{
      const concurrent=latestCart(); /* v425: another tab may have added since the clear; undo merges, never wipes those */
      cart=[...new Set([...concurrent,...before])].slice(0,CART_MAX);
      if(!saveCart()){cart=concurrent;renderCart();syncCartBtn();syncQuickAdd();toast(t('saveFailed'));return}
      renderCart({ids:before,from:{c:0,p:0},fromCount:0});syncCartBtn();syncQuickAdd()});$('#cartDrawer .close')?.focus()});
  $('#cartShare')?.addEventListener('click',async()=>{cart=latestCart();renderCart();syncCartBtn();syncQuickAdd();if(!cart.length)return;const link=location.origin+location.pathname+'#cart='+cart.join(',');const ok=await copy(link);if(!ok){toast(t('copyFailed'));return}toast(t('cartLinkCopied')) /* v571 owner: once-only reverted; every Copy press reports again like before v570 */});
  $('#dCopy').addEventListener('click',async()=>{if(!current)return;const ok=await copy(location.origin+location.pathname+'#item='+current[0]);toast(ok?t('itemLinkCopied'):t('copyFailed'))});
}
/* v578 audit stage 9 (C1/P1-2, component 4): profile share/try-on/
   download/undo-redo/set-to-cart/preview shortcuts/clear, username+bio
   editing, avatar editor and identity pops extracted from bind() into
   bindProfileControls(showInAppNotice) at their original registration
   point (after bindDrawerAndCart), segment preserved verbatim.
   showInAppNotice is the only bind()-local they used. Listener order,
   keyboard geometry and shared-view guards unchanged. */
function bindProfileControls(showInAppNotice){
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
    if(!applied)toast(t('tryFailed')); /* v628: never silent Try-on failure */
    pbSyncHash();
  });
  /* v638: one Download button -> PNG/Video chooser (owner: no extra
     button). Busy state lives on the main button either way. */
  const dlWrap=$('#pbDownloadWrap'),dlBtn=$('#downloadProfile'),dlMenu=$('#pbDownloadMenu');
  const dlClose=()=>{if(dlMenu)dlMenu.hidden=true;dlBtn?.setAttribute('aria-expanded','false')};
  let dlAbort=null; /* v671: tapping the busy button cancels the export */
  const dlRun=async(kind)=>{
    showInAppNotice(); dlClose();
    if(!dlBtn||dlAbort)return;
    dlAbort=new AbortController();const signal=dlAbort.signal;
    dlBtn.setAttribute('aria-busy','true');dlBtn.setAttribute('aria-label','0% ✕ '+t('cancel')); /* v672 label-in-name */const live=$('#srLive');if(live)live.textContent=t('pngBusy');
    /* v669: percent on the same button (fixed height, chevron hidden
       while busy); srLive only at quarter steps, not every frame. */
    const dlLabel=dlBtn.querySelector('span');let dlPct=-1,dlSr=-1;
    const onProgress=pct=>{if(signal.aborted)return; /* v671 late progress must not overwrite restored label */const v=Math.max(0,Math.min(100,Math.round(pct)));if(v===dlPct)return;dlPct=v;if(dlLabel)dlLabel.textContent=v+'% ✕'; /* v671 tap to cancel */const q=Math.floor(v/25)*25;if(q!==dlSr){dlSr=q;dlBtn.setAttribute('aria-label',v+'% ✕ '+t('cancel'));if(live)live.textContent=t('pngBusy')+' '+v+'%'} /* v672 */};
    onProgress(0);
    try{await loadPbAssets();
      if(kind==='video'){const r=await downloadProfileVideo(onProgress,signal);
        toast(r&&r.cancelled?t('downloadCancelled'):(r&&r.ok?(r.degraded&&r.degraded.length?t('videoPartial'):t('videoDownloaded')):(r&&r.none?t('videoNone'):(r&&r.unsupported?t('videoUnsupported'):(r&&r.missing?t('pngMissing',{layer:r.missing}):t('downloadFailed'))))))}
      else{const r=await downloadProfilePng(onProgress,signal);
        toast(r&&r.cancelled?t('downloadCancelled'):(r&&r.ok?t('pngDownloaded'):(r&&r.missing?t('pngMissing',{layer:r.missing}):t('downloadFailed'))))}}
    catch(err){toast(t('downloadFailed'))}
    finally{dlAbort=null;if(dlLabel)dlLabel.textContent=t('downloadPicture');dlBtn.removeAttribute('aria-busy');dlBtn.removeAttribute('aria-label');if(!document.activeElement||document.activeElement===document.body||document.activeElement===dlBtn)dlBtn.focus({preventScroll:true})} /* v663 restore only if user has not moved focus during export */
  };
  dlWrap?.addEventListener('click',e=>{
    if(e.target.closest('#downloadProfilePng')){dlRun('png');return}
    if(e.target.closest('#downloadProfileVideo')){dlRun('video');return}
    if(e.target.closest('#downloadProfile')&&dlAbort){dlAbort.abort();return} /* v671 */
    if(e.target.closest('#downloadProfile')&&dlMenu){
      dlMenu.hidden=!dlMenu.hidden;
      dlBtn.setAttribute('aria-expanded',String(!dlMenu.hidden));
      if(!dlMenu.hidden&&e.detail===0)$('#downloadProfilePng')?.focus({preventScroll:true}); /* keyboard open focuses, pointer does not */
    }
  });
  dlWrap?.addEventListener('keydown',e=>{
    if(dlMenu&&dlMenu.hidden&&(e.key==='ArrowDown'||e.key==='ArrowUp')&&document.activeElement===dlBtn){e.preventDefault();dlMenu.hidden=false;dlBtn.setAttribute('aria-expanded','true');const it=[...dlMenu.querySelectorAll('button')];it[e.key==='ArrowDown'?0:it.length-1]?.focus();return}
    if(e.key==='Escape'&&dlAbort){dlAbort.abort();return} /* v671 cancel while busy, menu closed */
    if(!dlMenu||dlMenu.hidden)return;
    const items=[...dlMenu.querySelectorAll('button')];const i=items.indexOf(document.activeElement);
    if(e.key==='Escape'){if(dlAbort){dlAbort.abort();return}dlClose();dlBtn?.focus({preventScroll:true})} /* v671 */
    else if(e.key==='Tab'){dlClose();dlBtn?.focus({preventScroll:true})}
    else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus()}
    else if(e.key==='Home'){e.preventDefault();items[0]?.focus()}
    else if(e.key==='End'){e.preventDefault();items[items.length-1]?.focus()}
  });
  document.addEventListener('click',e=>{if(dlWrap&&!dlWrap.contains(e.target))dlClose()});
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
  $('#clearProfile').addEventListener('click',async e=>{
    if(pbGuardShared())return;
    const btn=e.currentTarget; if(btn.dataset.busy)return;
    const dirty=PB_SLOTS.some(([k])=>profile[k])||profile.bio||profile.stars!==0||profile.starskin||String(profile.color).toLowerCase()!==PB_DEFAULT_COLOR;
    if(!dirty)return; /* v512: nothing to clear, no fake toast */
    if(await darkConfirm(t('clearSetDetail'))){
      /* v627 owner: Clear set is instant, no animation. */
      btn.dataset.busy='1';pbPushHistory(); /* v629: busy guard only, disabling dropped keyboard focus */
      try{
        profile={banner:'',frame:'',bubble:'',badge:PB_DEFAULT_BADGE,stars:0,starskin:'',color:PB_DEFAULT_COLOR,colorName:'Default White',bio:''};
        renderProfile(); /* v512: cleared set is visible after confirm */
        const live=$('#srLive');if(live){live.textContent='';requestAnimationFrame(()=>live.textContent=t('cleared'))} /* v629 sr-only announce, v512 no noisy toast */
      }finally{delete btn.dataset.busy}
    }
  });
  let pbSaveDeb;
  const pbLightSave=()=>{clearTimeout(pbSaveDeb);pbSaveDeb=setTimeout(()=>{if(!pbSharedView){const ok=store.set('plato-profile',profile)&&store.set('plato-pb-user',pbUser);if(!ok)toast(t('saveFailed'));else{store.set('plato-profile-local-sig',pbParams());const pa=store.get('plato-pb-preview-art',null);if(pa&&typeof pa==='object')store.set('plato-pb-preview-art',{...pa,user:pbUser||PB_DEFAULT_USER,bio:profile.bio||'',color:profile.color||PB_DEFAULT_COLOR})} /* v673 preview-art never holds stale identity */}if(!pbSharedView)pbSyncHash()},250)};
  /* name/bio undo: one history step per edit session (focus..blur),
     snapshot taken before the first keystroke, empty values included */
  let pbTextSnap=null;
  const pbTextFocus=()=>{pbTextSnap=pbSharedView?null:pbSnapshot()};
  const pbTextFirstInput=()=>{if(pbTextSnap){pbPushHistory(pbTextSnap);pbTextSnap=null}};
  for(const id of ['#pbUsername','#pbBio']){const el=$(id);if(el){el.addEventListener('focus',pbTextFocus);el.addEventListener('blur',()=>{pbTextSnap=null;el.setAttribute('aria-invalid','false')});el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();el.blur()}})}}
  $('#pbCopyEdit')?.addEventListener('click',pbCopyAndEdit);
  /* v558: native input also covers paste/drop/autofill/IME. Preserve the
     accepted prefix's caret instead of overriding native paste/undo. */
  let pbUsernameToastAt=-Infinity;
  /* v677: field-level invalid state; value is valid after stripping,
     so invalid is transient and clears on clean input/blur */
  const pbFieldError=(el,errId,key)=>{const err=$('#'+errId);if(err)err.textContent=key?t(key):'';
    el.setAttribute&&el.setAttribute('aria-invalid',key?'true':'false');
    const ids=[pbSharedView?'pbSharedText':'',key?errId:''].filter(Boolean).join(' ');
    if(ids)el.setAttribute&&el.setAttribute('aria-describedby',ids);else el.removeAttribute&&el.removeAttribute('aria-describedby')};
  $('#pbUsername').addEventListener('input',e=>{
    if(pbSharedView){e.target.value=pbUser||'';pbGuardShared();return}
    pbTextFirstInput();
    const raw=e.target.value,start=e.target.selectionStart??raw.length,end=e.target.selectionEnd??start,direction=e.target.selectionDirection||'none';
    const now=performance.now();
    const badChars=/[^A-Za-z0-9_]/.test(raw),tooLong=raw.replace(/[^A-Za-z0-9_]/g,'').length>PB_USERNAME_MAX;
    pbFieldError(e.target,'pbUsernameError',badChars?'usernameChars':tooLong?'usernameMax':null);
    if((badChars||tooLong)&&now-pbUsernameToastAt>=2500){pbUsernameToastAt=now;toast(t(badChars?'usernameChars':'usernameMax'))}
    pbUser=pbCleanUsername(raw);
    if(raw!==pbUser){e.target.value=pbUser;try{e.target.setSelectionRange(pbCleanUsername(raw.slice(0,start)).length,pbCleanUsername(raw.slice(0,end)).length,direction)}catch{}}
    if(!store.set('plato-pb-user',pbUser))toast(t('saveFailed'));
    $('#pbName').textContent=pbUser||PB_DEFAULT_USER;$('#pbName').setAttribute('aria-label',t('editSlot',{name:t('username')})+': '+(pbUser||PB_DEFAULT_USER));const uc=$('#pbUsernameCount');if(uc)uc.textContent=fmt(pbTextLen(pbUser))+'/'+fmt(PB_USERNAME_MAX);pbLightSave();
  });
  $('#pbBio')?.addEventListener('input',e=>{
    if(pbSharedView){e.target.value=profile.bio||'';pbGuardShared();return}
    pbTextFirstInput();
    const rawBio=e.target.value,bv=pbCleanText(rawBio.replace(/[\r\n]+/g,' '));if(bv!==e.target.value)e.target.value=bv;profile.bio=pbClip(bv,PB_BIO_MAX);if(e.target.value!==profile.bio)e.target.value=profile.bio;
    pbFieldError(e.target,'pbBioError',profile.bio!==bv?'bioMax':null);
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
function bind(){initUx316(()=>setSide(false));
  bindDelegatedCards();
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
      filtered=NEW_ITEMS.slice().sort((a,b)=>(ITEM_RANK[a._i]||0)-(ITEM_RANK[b._i]||0)||recencyCmp(a,b)||nameCmp(a,b)); /* v635: See-all new-to-old inside rank group */
      shown=0;gridStart=0;newWeekVisible=false;if(sec){sec.hidden=true;sec.classList.add('nw-none')}
      $('#resultCount').textContent=`${fmt(filtered.length)} ${itemWord(filtered.length)}`;
      const applyEl=$('#applyBtn');if(applyEl){const label=t('apply')+' · '+fmt(filtered.length)+' '+itemWord(filtered.length);applyEl.textContent=label;applyEl.setAttribute('aria-label',label)}
      const af=$('#activeFilters');af.innerHTML=`<button type="button" class="filter-chip" aria-label="${esc(t('remove'))}: ${esc(t('flagNew'))}"><span class="filter-chip-label">${esc(t('flagNew'))}</span> <span aria-hidden="true">✕</span></button>`;
      af.querySelector('.filter-chip').onclick=()=>{state.flags.clear();$$('#flagList input').forEach(el=>el.checked=false);scheduleApplyFilters(false,24,()=>$('#resultCount')?.focus({preventScroll:true}))};
      const fb=$('#filterBtn');if(fb){fb.dataset.active=1;fb.classList.add('has-filters')}
      facetCtx={q:'',allowSub:false,emptyQuery:false,parts:it=>({type:true,rest:true,flags:!!(it[5]&1)||PREV_NEW_IDS.has(it[0])}),matches:(it,ignore,extra)=>{if(ignore!=='flags'&&!(it[5]&1)&&!PREV_NEW_IDS.has(it[0]))return false;if(extra&&!(it[5]&extra))return false;return true}};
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
  bindCatalogControls();
  /* infinite scroll: one mechanism only, the rAF scroll listener (prepend + append + tall-viewport fill in renderMore) */
  const tabsFilters=bindTabsAndFilters();
  const {side,setSide}=tabsFilters;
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
    next.focus({preventScroll:true});if(group.id!=='pbStarSkinPicker')next.click(); /* v663 skin arrows browse, Enter/Space commits */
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
  bindDrawerAndCart(tabsFilters);
  bindProfileControls(showInAppNotice);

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
function detailsShapeOk(d){return d&&typeof d==='object'&&!Array.isArray(d)&&Object.entries(d).every(([id,v])=>/^\d{1,12}$/.test(id)&&((typeof v==='string'&&!!v&&v.length<=4000)||(Array.isArray(v)&&v.length===2&&typeof v[0]==='string'&&v[0].length<=4000&&Array.isArray(v[1])&&v[1].length>=1&&v[1].length<=40&&v[1].every(a=>Array.isArray(a)&&a.length===2&&typeof a[0]==='string'&&!!a[0]&&a[0].length<=120&&typeof a[1]==='string'&&a[1].length<=300&&!a[1].includes('..')&&SAFE_URI_RE.test(a[1])))))} /* P2-05 mirror SW */
let detailFallbackPromise=null; /* v430 audit: concurrent shard failures shared one monolith fetch */
function detailComplete(){try{return DATA&&DATA.meta&&DATA.meta.details===DATA.meta.count}catch(e){return false}} /* v611 G2: complete details meta proves absent id = stale shard */
function ensureDetails(it){
  if(!it||detailCache.has(it[0]))return Promise.resolve();
  const numId=parseInt(it[0],10);
  if(!Number.isFinite(numId)){applyDetail(it,undefined);return Promise.resolve()}
  const shard=String(((numId%32)+32)%32).padStart(2,'0');
  const cachedShard=detailShardCache.get(shard);
  if(cachedShard&&!(detailComplete()&&!(it[0] in cachedShard))){detailShardCache.delete(shard);detailShardCache.set(shard,cachedShard);
    return Promise.resolve().then(()=>{applyDetail(it,cachedShard[it[0]]);paintDetail(it)})}
  if(cachedShard)detailShardCache.delete(shard); /* stale shard: refetch below */
  let promise=detailShardPromises.get(shard);
  if(!promise){
    promise=(async()=>{
      let det=null,fromShard=false;
      try{const j=await fetchJsonTimeout('data/details/'+shard+'.json');
        if(detailsShapeOk(j)){det=j;fromShard=true} /* v700: shape only here; absent-id check is per waiter below, first waiter must not reject shard for others */}catch(e){}
      if(!det){ /* deploy-transition fallback: whole file, shared
                   across concurrent shard failures; every waiting
                   item extracts its own id and nothing of the
                   monolith is retained after they settle */
        if(!detailFallbackPromise)detailFallbackPromise=(async()=>{
          try{const j=await fetchJsonTimeout('data/details.json');
            if(detailsShapeOk(j))return j}catch(e){}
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
    if(det&&detailComplete()&&!(it[0] in det))detailShardCache.delete(shard); /* stale shard for this waiter: evict, retry on reopen */
    else if(det)applyDetail(it,det[it[0]]); /* absent in complete data: retry on reopen, never cache empty */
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
    if(!profileLoaded){loadProfile().then(ok=>{if(!DATA||(location.hash!=='#profile'&&!location.hash.startsWith('#profile?')))return;if(ok&&profileLoaded)applyHash();else showProfileLoadError()});state.view='profile';return true} /* v538 shared-link parse needs the lazy builder */
    /* Length guard: a real shared profile link is well under 1k chars
       even fully encoded. An absurd hash opens the visitor's own
       profile instead of parsing megabytes of params. */
    const q=new URLSearchParams(hash.length>4096?'':hash.slice(9));
    const localSig=store.get('plato-profile-local-sig',null);
    const hasShare=q.get('share')==='1';
    /* v569 audit P3: unknown params alone (#profile?foo=1) are not a
       shared profile; only share=1 or a recognised profile field is.
       Unknown-only links open the visitor's own editable profile
       instead of a locked empty shared one. */
    const hasProfileParams=[...q.keys()].some(k=>['banner','frame','bubble','badge','user','stars','starskin','color','cname','bio'].includes(k));
    const isLocal=!hasShare&&(!hasProfileParams||(history.state&&history.state.localProfile)||(localSig!==null&&hash.slice(9)===localSig)); /* v425: share=1 is shared even when the set equals the local one */
    if(!isLocal&&(hasShare||hasProfileParams)){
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
      if(q.get('user'))pbUser=pbCleanUsername(q.get('user'));
      if(q.get('stars')!==null)profile.stars=Math.max(0,Math.min(5,+toLatinDigits(q.get('stars'))||0));
      if(STAR_SKINS.some(([k])=>k===q.get('starskin')))profile.starskin=q.get('starskin');
      if(/^#[0-9a-f]{6}$/i.test(q.get('color')||''))profile.color=q.get('color');
      if(q.get('cname')){const cn=pbCleanText(q.get('cname')).slice(0,60);if(cn.trim())profile.colorName=cn} /* v697: shared cname gets the same bidi/control strip as bio */
      if(q.get('bio'))profile.bio=pbClip(pbCleanText(q.get('bio')),PB_BIO_MAX);
    }
    if(bootOnly){state.view='profile';return true}
    switchView('profile',true);return true;
  }
  return false;
}
let wasOffline=!navigator.onLine;
function syncOfflineBar(){const bar=$('#offlineBar');if(bar){bar.hidden=navigator.onLine;const tx=$('#offlineText');if(tx)tx.textContent=t('offline');else bar.textContent=t('offline')}
  /* v697 a11y: going offline announces via the status bar, coming
     back only hid it silently. Announce the return once. */
  if(wasOffline&&navigator.onLine){const live=$('#srLive');if(live){live.textContent='';requestAnimationFrame(()=>live.textContent=t('online'))}}
  wasOffline=!navigator.onLine;
  document.documentElement.dataset.saver=saveData()?'on':'off'}


/* Custom compact glass sort menu on mobile (owner 2026-12-19: native
   menu rows huge grey). Native select stays as state/a11y source. */
(function(){
  const sortLabel=opt=>opt.dataset.i18n?t(opt.dataset.i18n):opt.textContent;
  let menu=null,anchor=null,kbNav=false;
  function close(restoreFocus){if(menu){const a=anchor;menu.remove();menu=null;anchor=null;if(a){a.setAttribute('aria-expanded','false');a.removeAttribute('aria-controls')}document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',keys,true);if(restoreFocus&&a&&a.isConnected)a.focus({preventScroll:true});else if(a&&document.activeElement===a)a.blur()}}
  function outside(e){if(menu&&!menu.contains(e.target)&&e.target!==anchor)close()}
  function keys(e){
    if(!menu)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return} /* topmost only: global Escape must not also close the filter panel */
    if(e.key==='Tab'){close(true);return} /* focus leaves: no orphan menu */
    if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Home'||e.key==='End'){
      e.preventDefault();kbNav=true;
      const items=[...menu.querySelectorAll('button')];
      const i=items.indexOf(document.activeElement);
      const n=e.key==='Home'?0:e.key==='End'?items.length-1
        :e.key==='ArrowDown'?Math.min(items.length-1,i+1):Math.max(0,i-1);
      items[n]&&items[n].focus();
    }
  }
  function open(sel){
    close();anchor=sel;kbNav=false;
    menu=document.createElement('div');
    menu.className='sort-menu';menu.id='sortMenu';menu.setAttribute('role','listbox');guardMenuTap(menu); /* v520 */
    menu.setAttribute('aria-label',sel.getAttribute('aria-label')||'Sort');
    for(const opt of sel.options){
      const b=document.createElement('button');
      b.type='button';b.setAttribute('role','option');
      b.setAttribute('aria-selected',String(opt.value===sel.value));
      b.innerHTML='<span></span><span class="sort-check" aria-hidden="true">'+(opt.value===sel.value?'✓':'')+'</span>';
      b.firstChild.textContent=sortLabel(opt);
      b.addEventListener('click',e=>{ /* v661 audit P1-01: e was unbound, menu threw and stayed open */
        if(sel.value!==opt.value){ /* native select fires no change for the same value */
          sel.value=opt.value;
          sel.dispatchEvent(new Event('change',{bubbles:true}));
        }
        close(kbNav); /* v665 pointer select leaves no focus ring; keyboard nav restores focus */
      });
      menu.appendChild(b);
    }
    sel.setAttribute('aria-haspopup','listbox');sel.setAttribute('aria-expanded','true');sel.setAttribute('aria-controls','sortMenu'); /* v697 */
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
    const openUp=spaceBelow<Math.min(mh,132)&&spaceAbove>spaceBelow+40; /* v545: below is the expected direction; flip only when below fits under ~3 rows and above is clearly roomier (was 180: opened upward over the preview with usable space below) */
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
  addEventListener('scroll',e=>{if(menu&&e.target!==menu&&!(e.target instanceof Node&&menu.contains(e.target)))close(kbNav&&menu.contains(document.activeElement))},{passive:true,capture:true}); /* v520 internal menu scroll stays open */
  addEventListener('resize',()=>close(true));
})();

/* v692 audit P2-01: an open tab kept the catalog it booted with
   forever (the hourly visibility handler only checked for a new
   service worker), so a weekly data refresh never reached a tab
   left open. On visibility return, if the catalog in memory is
   over an hour old, refetch items.json network-first (cache:
   'no-store' is the SW's network-first signal, v662, so the
   stale-while-revalidate copy cannot answer), compare
   meta.catalog_fingerprint, and re-apply chunked only when it
   changed. Unchanged fingerprint = zero DOM work. A failed or
   shape-invalid fetch keeps the current catalog and retries on a
   later return (5 min throttle, never a hammer loop). */
let catalogFreshAt=0, catalogFreshBusy=false, catalogFreshRetryAt=0;
function catalogFocusKey(){
  const ae=document.activeElement;
  if(!ae||ae===document.body)return '';
  if(ae.id)return '#'+ae.id;
  const d=ae.dataset||{};
  if(d.type!==undefined)return '#typeList input[data-type="'+d.type+'"]';
  if(d.flag!==undefined)return '#flagList input[data-flag="'+d.flag+'"]';
  if(d.hue!==undefined)return '#hueList [data-hue="'+d.hue+'"]';
  const tile=ae.closest&&ae.closest('.pb2-item[data-slot][data-id]');
  if(tile)return '.pb2-item[data-slot="'+tile.dataset.slot+'"][data-id="'+tile.dataset.id+'"]';
  const card=ae.closest&&ae.closest('.card[data-id]');
  if(card)return '.card[data-id="'+card.dataset.id+'"]';
  const row=ae.closest&&ae.closest('.cart-row[data-id]');
  if(row&&ae.classList.length)return '.cart-row[data-id="'+row.dataset.id+'"] .'+ae.classList[0];
  return '';
}
async function refreshCatalogIfStale(){
  if(catalogFreshBusy||document.hidden||!DATA||!catalogFreshAt)return;
  const now=Date.now();
  if(now-catalogFreshAt<3600000||now<catalogFreshRetryAt)return;
  catalogFreshBusy=true;
  try{
    const res=await fetch('data/items.json',{cache:'no-store',
      ...(typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(20000)}:{})});
    if(!res.ok)throw new Error(res.status);
    const candidate=await res.json();
    validateItemsData(candidate); /* same fail-closed contract as boot */
    catalogFreshAt=Date.now();
    const fp=candidate.meta.catalog_fingerprint;
    if(!fp||fp===DATA.meta.catalog_fingerprint)return; /* unchanged: no re-apply */
    /* Filter indices are positions in types/hues; remap the user's
       selection by name so a reordered list cannot silently
       re-point a filter at a different type/hue. */
    const oldTypes=[...state.types].map(i=>DATA.types[i]).filter(Boolean);
    const oldHues=[...state.hues].map(i=>DATA.hues[i]).filter(Boolean);
    const focusKey=catalogFocusKey();
    const oldCurrent=current?JSON.stringify(current):'';
    DATA=candidate; ITEMS=DATA.items;
    byId=new Map(ITEMS.map(i=>[i[0],i]));
    for(const [oldId,newId] of Object.entries(ITEM_ALIASES))if(byId.has(newId))byId.set(oldId,byId.get(newId));
    state.types=new Set(oldTypes.map(n=>DATA.types.indexOf(n)).filter(i=>i>=0));
    state.hues=new Set(oldHues.map(n=>DATA.hues.indexOf(n)).filter(i=>i>=0));
    await buildNormCache(); /* chunked: 2,000-item slices, as boot */
    renderMetaLine(); renderDataSync();
    const sr=$('#search'); if(sr)sr.placeholder=t('search',{n:fmt(DATA.meta.count)});
    if(current)current=byId.get(current[0])||current;
    renderCart(); syncCartBtn(); /* prices/totals read byId; prunes vanished ids */
    if(state.view==='catalog'){
      if(filtersBuilt)await buildFiltersChunked();
      await applyFiltersChunked(true); /* keep scroll, chunked scan/sort */
    }else{
      catalogStale=true; /* catalog rebuilds chunked on return */
      if(state.view==='profile'&&profileLoaded&&typeof renderProfile==='function'){
        if(typeof pbLists!=='undefined')for(const k of Object.keys(pbLists))delete pbLists[k];
        $$('#pbPickers .pb2-results').forEach(b=>{delete b.dataset.sig;delete b.dataset.listSig});
        renderProfile();
      }
    }
    if(current&&!$('#drawer').hidden&&JSON.stringify(current)!==oldCurrent)
      openDrawer(current,true); /* same item, keep focus/scroll */
    if(focusKey&&(document.activeElement===document.body||!document.contains(document.activeElement))){
      const el=document.querySelector(focusKey);
      if(el)el.focus({preventScroll:true});
    }
    dbg('catalog refreshed '+fp);
  }catch(err){
    catalogFreshRetryAt=Date.now()+300000;
    dbg('catalog refresh failed '+(err&&err.message||err));
  }finally{catalogFreshBusy=false}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCatalogIfStale()});

let bindDone=false, initRunning=false;
async function init(){
  if(initRunning)return; initRunning=true;
  dbg('init start');
  if(!bindDone){bindDone=true;try{if(!localStorage.getItem('plato-migrations-v306')){for(const k of ['plato-owned','plato-assistant-favs','plato-warn-exp','plato-adaptive-exp','plato-setglass-exp','plato-liquid-exp'])localStorage.removeItem(k);localStorage.setItem('plato-migrations-v306','1')}}catch(e){}bind();applyLang();addEventListener('hashchange',()=>{if(DATA)applyHash();else if(location.hash==='#events')switchView('events',true)})} /* v430 audit: events do not depend on catalog data */
  const retry=$('#loadRetry'); if(retry)retry.hidden=true; const le=$('#loadError'); if(le)le.hidden=true;
  if(location.hash==='#events'&&state.view!=='events'){state.view='events';document.body.dataset.view='events'}
  if(state.view==='events')renderEvents(); /* v430 audit: 682B calendar must not wait on / die with items.json */
  if(location.hash==='#profile'||location.hash.startsWith('#profile?'))loadProfile(); /* v538 direct entry: builder code downloads beside items.json, awaited by applyHash guard */
  try{
    /* v697: retry covers the body too -- a truncated/corrupt JSON
       or a shape-invalid payload used to fail boot outright while
       only network errors retried. Retries go no-store so the SW
       network-first path (v662) cannot replay a poisoned SWR copy. */
    let candidate,bootErr;
    for(let i=0;i<3;i++){
      try{
        const opts={};if(i)opts.cache='no-store';
        if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)opts.signal=AbortSignal.timeout(20000); /* v430: a hung fetch must not blank the page forever */
        const res=await fetch('data/items.json',opts);
        if(!res.ok)throw new Error(res.status);
        candidate=await res.json();
        validateItemsData(candidate);
        break;
      }catch(e){bootErr=e;candidate=undefined;if(i<2)await new Promise(r=>setTimeout(r,600))}
    }
    if(!candidate)throw bootErr||new Error('items load failed');
    DATA=candidate; catalogFreshAt=Date.now(); /* v692 P2-01 freshness clock starts at boot load */
    /* v531 audit P2-03: full tuple contract before byId/buildNormCache */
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
    /* v544: data arrived but a later render threw - that is not a
       connection failure, so no red load card over a working page. */
    if(DATA){document.body.classList.add('data-ready');console.error(err); /* v544: no load toast over a working page on every refresh */dbg('BOOT RENDER FAIL '+(err&&err.stack||err));return}
    $('#metaLine').textContent=t('loadFailed');
    $('#resultCount').textContent=t('loadFailed');
    const grid=$('#grid'); if(grid)grid.innerHTML='';
    if(state.view!=='events'){const retry2=$('#loadRetry'); if(retry2){retry2.hidden=false;retry2.textContent=t('retry');retry2.focus({preventScroll:true})} const le2=$('#loadError'); if(le2){le2.hidden=false;le2.textContent=t('loadFailed')}} /* events keep their own retry */
    console.error(err); dbg('INIT FAIL '+(err&&err.stack||err));
  }finally{initRunning=false;viewBooted=true;setTimeout(()=>scheduleAnim(),120)}
}
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}) /* v544: refresh always checks for a new worker */.then(reg=>{
    let updateShown=false,lastUpdateCheck=Date.now();
    const showUpdate=()=>{if(updateShown||!navigator.serviceWorker.controller)return;updateShown=true;toast(t('updateReady'))};
    if(reg.waiting)showUpdate();
    reg.addEventListener('updatefound',()=>{const worker=reg.installing;if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed')showUpdate()})});
    document.addEventListener('visibilitychange',()=>{if(document.hidden||saveData()||Date.now()-lastUpdateCheck<3600000)return;lastUpdateCheck=Date.now();reg.update().catch(()=>{})});
    let warmTries=0;const warm=()=>{const et=navigator.connection&&navigator.connection.effectiveType;if(saveData()||['slow-2g','2g','3g'].includes(et))return;if(!DATA||state.view!=='catalog'||document.hidden){if(++warmTries<12){if('requestIdleCallback' in window)requestIdleCallback(warm);else setTimeout(warm,5000)}return} /* v678 idle re-arm */navigator.serviceWorker.ready.then(r=>{const sw=navigator.serviceWorker.controller||r.active;if(sw&&!saveData())sw.postMessage({type:'WARM_OPTIONAL',lang})}).catch(()=>{})}; /* v646 re-arm + slow gate */
    if('requestIdleCallback' in window)requestIdleCallback(warm);else setTimeout(warm,2500); /* v660: speculative warm only when truly idle, no forced 4s timeout */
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
