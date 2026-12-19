'use strict';
function dbg(m){if(location.search.includes('debug')||location.hash.includes('debug'))console.debug('[plato]',m)} /* no #debugPanel/__dbg storage: unbounded log array removed */
window.addEventListener('error',e=>dbg('ERROR '+e.message+' @'+e.filename+':'+e.lineno));
window.addEventListener('unhandledrejection',e=>dbg('REJECT '+(e.reason&&e.reason.message||e.reason)));
/* Plato Catalog — vanilla JS, no build step.
   Item tuple: [id,name,typeIdx,price,currency(0 Coins,1 Pips),flagsMask,imageUri,hueIdx,animated,info] */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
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
let cart=[...new Set(arrStore('plato-cart'))].slice(0,CART_MAX);
const PB_DEFAULT_BADGE=''; /* badge slot empty by default; Gold Star 450 is the star-row asset */
const PB_GOLD_STAR='badges/iap_badge_goldstarsparkle_54x54.webp'; /* item 450 */
const PB_DEFAULT_COLOR='#ffffff'; /* white ID */
const PB_DEFAULT_AVATAR='assets/default-avatar.jpg'; /* neutral portrait so frame preview reads like a real pfp */
/* Stored profile is untrusted (old versions, manual edits, other tabs):
   normalise every field to its real type/range once, here, so render and
   PNG export never meet a non-string bio or an out-of-range star count. */
function sanitizeProfile(v){
  const o=v&&typeof v==='object'&&!Array.isArray(v)?v:{};
  const id=x=>typeof x==='string'&&/^\d{1,12}$/.test(x)?x:'';
  return {banner:id(o.banner),frame:id(o.frame),bubble:id(o.bubble),
    badge:id(o.badge),
    stars:Number.isFinite(+o.stars)?Math.max(0,Math.min(5,Math.round(+o.stars))):5,
    starskin:typeof o.starskin==='string'?o.starskin.slice(0,40):'',
    color:/^#[0-9a-f]{6}$/i.test(o.color||'')?o.color:PB_DEFAULT_COLOR,
    colorName:typeof o.colorName==='string'?o.colorName.slice(0,60):'Default White',
    bio:typeof o.bio==='string'?o.bio.slice(0,80):''};
}
let profile=sanitizeProfile(store.get('plato-profile',{}));
/* Single defaults check: only repair legacy defaults, never reset a
   custom colour/star choice (old v83/v88 resets removed). */
if(!store.get('plato-pb-defaults-v127',false)){
  if(!profile.color||String(profile.color).toLowerCase()==='#f2f0e6')profile.color=PB_DEFAULT_COLOR;
  if(profile.badge==='450'&&!store.get('plato-pb-defaults-v82',false))profile.badge='';
  store.set('plato-profile',profile);store.set('plato-pb-defaults-v127',true);
}
const PB_DEFAULT_USER='Username';
/* One-time migration: the old default 'Heiraad' was auto-saved on devices
   that never typed a name, so a plain default change would not show there.
   Convert only that exact legacy value once; a name typed later (even
   'Heiraad') is kept, and any other saved name is untouched. */
function pbStoredUser(){
  const v=store.get('plato-pb-user',null);
  if(!store.get('plato-pb-default-user-v160',false)){
    const user=(typeof v!=='string'||v==='Heiraad')?PB_DEFAULT_USER:v;
    store.set('plato-pb-user',user);store.set('plato-pb-default-user-v160',true);
    return user;
  }
  return typeof v==='string'?v:PB_DEFAULT_USER;
}
let pbUser=pbStoredUser();
const PB_AVATAR_IDB='idb:avatar'; /* marker: big GIF lives in IndexedDB */
let pbAvatar=store.get('plato-pb-avatar','');
const pbAvatarInIdb=pbAvatar===PB_AVATAR_IDB; if(pbAvatarInIdb)pbAvatar='';
let pbAvatarVer=0, pbAvatarReq=0; /* async avatar race guard */ function setPbAvatar(v){if(v!==pbAvatar){pbAvatar=v;pbAvatarVer++}} /* version, not the huge string, goes in render signatures */
function idbKv(mode,fn){return new Promise((res,rej)=>{try{
  const rq=indexedDB.open('plato-catalog',1);
  rq.onupgradeneeded=()=>rq.result.createObjectStore('kv');
  rq.onerror=()=>rej(rq.error);
  rq.onsuccess=()=>{const db=rq.result,tx=db.transaction('kv',mode),st=tx.objectStore('kv');
    const r=fn(st); tx.oncomplete=()=>{db.close();res(r&&r.result)};
    tx.onerror=()=>{db.close();rej(tx.error)}};
}catch(e){rej(e)}})}
const idbSet=(k,v)=>idbKv('readwrite',st=>st.put(v,k));
const idbGet=k=>idbKv('readonly',st=>st.get(k));
const idbDel=k=>idbKv('readwrite',st=>st.delete(k)).catch(()=>{});
async function saveAvatar(){
  if(!pbAvatar){store.set('plato-pb-avatar','');idbDel('avatar');return true}
  if(pbAvatar.length<3000000&&store.set('plato-pb-avatar',pbAvatar)){idbDel('avatar');return true}
  try{await idbSet('avatar',pbAvatar);return store.set('plato-pb-avatar',PB_AVATAR_IDB)}
  catch{return false} /* stays in memory for this session */
}
if(pbAvatarInIdb){const req=pbAvatarReq;idbGet('avatar').then(v=>{if(req===pbAvatarReq&&typeof v==='string'&&v){setPbAvatar(v);
  if(state.view==='profile')renderProfile()}}).catch(()=>{})}
const ESC_MAP={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=s=>{s=String(s);return /[&<>"']/.test(s)?s.replace(/[&<>"']/g,c=>ESC_MAP[c]):s};
/* One cached formatter per locale: toLocaleString rebuilt the whole
   Intl formatter on every price/count (hundreds per render). */
const fmtCache=new Map();
const fmt=n=>{const loc=(typeof LANGS!=='undefined'&&LANGS[lang])?LANGS[lang].locale:'en-US';let f=fmtCache.get(loc);if(!f){f=new Intl.NumberFormat(loc);fmtCache.set(loc,f)}return f.format(Number(n))};
const parsePrice=v=>{const d=String(v??'').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g,'');return d.slice(0,9)};
const formatPrice=v=>{const d=parsePrice(v);return d===''?'':fmt(Number(d))};
const imgUrl=it=>DATA.meta.image_base+it[6];
/* Static card thumbs via the free weserv resize proxy (BunnyCDN
   ignores width params, verified): banner 20.8KB -> 4.7KB at w400.
   Animated art, drawer and profile preview keep the original CDN
   file; any proxy failure falls back to the original (error
   handler below), so a dead proxy can never blank a card. */
const weserv=(url,w)=>'https://images.weserv.nl/?url='+encodeURIComponent(url.replace(/^https:\/\//,''))+'&w='+w+'&we&output=webp&q=80'; /* &we: never upscale a small preview into a heavier file */
const thumbUrl=(it,w=360)=>(!it[8])?weserv(imgUrl(it),w):imgUrl(it);
const typeName=it=>DATA.types[it[2]], hueName=it=>DATA.hues[it[7]];
const TYPE_FA={'Badge':'نشان','Banner':'بنر','Frame':'قاب','Chat':'تم چت','Game - Pool (Cue)':'چوب بیلیارد','Bundle':'باندل','Game - Ocho':'اوچو','Game - Bowling':'بولینگ','Game - Pool (Table)':'میز بیلیارد','Game - Table Soccer (Team)':'مهره فوتبال','Game - Table Soccer (Stadium)':'زمین فوتبال','Game - Ludo':'منچ','Game - Match Monsters':'مچ مانستر','Game - Cup Pong':'کاپ‌پونگ','Game - Dice Party':'دایس پارتی','Game - Basketball':'بسکتبال','Game - 4 in a Row (Token)':'مهره دوز چهارتایی','Game - Pool (Effect)':'افکت بیلیارد','Game - Bingo':'بینگو','Game - Skeeball (Ball)':'توپ اسکی‌بال','Game - Carrom (Striker)':'مهره کارم','Game - Dominoes (Tile)':'مهره دومینو','Game - Carrom (Table)':'میز کارم','Game - 4 in a Row (Theme)':'تم دوز چهارتایی','Game - Skeeball (Theme)':'تم اسکی‌بال','Game - Card':'کارت','Game - Dominoes (Mat)':'زمین دومینو','Hype':'هایپ','Game - Brawlbots':'تانک','Game - Legions':'لژیون','Game - Archery':'تیراندازی با کمان','Star Skins':'استار اسکین','Game - Werewolf':'ورولف','Pool':'بیلیارد','Dominoes':'دومینو','Skeeball':'اسکی‌بال','4 in a Row':'دوز چهارتایی','Table Soccer':'فوتبال','Carrom':'کارم','Theme':'تم'};
const typeLabel=name=>{if(typeof lang==='undefined')return name;
  if(lang==='fa'&&TYPE_FA[name])return TYPE_FA[name];
  const map=lang==='ar'?TYPE_AR:lang==='es'?TYPE_ES:lang==='fr'?TYPE_FR:null;
  const v=map&&map[name]&&map[name][0];
  return v?v.charAt(0).toUpperCase()+v.slice(1):name};
const typeNameDisplay=it=>typeLabel(typeName(it)).replace(/^Game - /,'');
const HUE_FA={white:'سفید',black:'مشکی',grey:'خاکستری',red:'قرمز',orange:'نارنجی',yellow:'زرد','yellow-green':'سبز زرد',green:'سبز',cyan:'فیروزه‌ای',blue:'آبی',purple:'بنفش',pink:'صورتی',unknown:'نامشخص'};
const hueLabel=h=>(typeof lang!=='undefined'&&lang==='fa'&&HUE_FA[h])||h;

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
const isPlaceholderPrice=(price,cur)=>price===99999||price===999999||(cur===1&&price===999);
const itemPrices=it=>{const out=[{price:it[3],cur:it[4]}];if(typeof it[9]==='number')out.push({price:it[9],cur:it[4]?0:1});return out.filter(x=>!isPlaceholderPrice(x.price,x.cur))};
/* Allocation-free twins of itemPrices for the 12k-item hot loops:
   same placeholder rules, no array/object per item per keystroke. */
const isNotForSale=it=>isPlaceholderPrice(it[3],it[4])&&(typeof it[9]!=='number'||isPlaceholderPrice(it[9],it[4]?0:1));
const priceForCurrency=(it,cur)=>{
  if(it[4]===cur)return isPlaceholderPrice(it[3],cur)?null:it[3];
  return typeof it[9]==='number'&&!isPlaceholderPrice(it[9],cur)?it[9]:null;
};
const priceValue=it=>{
  let v=null;
  if(!isPlaceholderPrice(it[3],it[4]))v=it[4]?it[3]*250:it[3];
  if(typeof it[9]==='number'&&!isPlaceholderPrice(it[9],it[4]?0:1)){
    const w=it[4]?it[9]:it[9]*250; if(v===null||w<v)v=w;
  }
  return v;
};
const onePriceLabel=(x,compact)=>`<img class="curIcon" src="assets/${x.cur?'pip':'coin'}.png" alt=""> ${fmt(x.price)}${compact?`<span class="sr-only"> ${x.cur?t('pips'):t('coins')}</span>`:' '+(x.price===1?t(x.cur?'pip':'coin'):t(x.cur?'pips':'coins'))}`;
const priceLabel=(it,compact)=>{const ps=itemPrices(it);return ps.length?ps.map(x=>onePriceLabel(x,compact)).join(' <span class="price-or">/</span> '):esc(t('notForSale'))};

/* ---------- i18n EN/ES/FR LTR · FA/AR RTL ---------- */
const LANGS={en:{dir:'ltr',locale:'en-US'},fa:{dir:'rtl',locale:'fa-IR'},es:{dir:'ltr',locale:'es-ES'},fr:{dir:'ltr',locale:'fr-FR'},ar:{dir:'rtl',locale:'ar-EG'}};
const I18N={
en:{notForSale:'Not for sale',catalog:'Catalog',profile:'Profile Builder',filters:'Filters',clear:'Clear all',currency:'Currency',all:'All',price:'Price',type:'Type',flags:'Flags',animated:'Animated only',color:'Color',sort:'Sort',empty:'No items match. Try clearing a filter.',copyProfile:'Copy profile link',clearSet:'Clear set',similar:'Similar items',search:'Search {n} items…',items:'items',item:'item',loadMore:'Load more',coin:'Coin',coins:'Coins',pip:'Pip',pips:'Pips',min:'Min',max:'Max',sortPriceAsc:'Price ↑',sortPriceDesc:'Price ↓',sortName:'Name A-Z',sortNameDesc:'Name Z-A',reverseSort:'Reverse sort',copyLink:'Copy link',tryProfile:'Try on profile',avatarSaveFailed:'Avatar could not be saved (storage full)',avatarTooBig:'GIF is too big (max 10 MB)',filtersBtn:'Filters',priceWarn:'Min price is higher than Max price',notFound:'Item not found',cleared:'Set cleared',credit:'Fan-made showcase by Heiraad. Data via Platopedia. Not affiliated with Plato.',yourSet:'Your set',downloadPng:'Download PNG',liveHint:'Live preview. Your set auto-saves on this device and in the share link.',identity:'Identity',username:'Username',bioLabel:'Bio / bubble text',uploadAvatar:'Upload avatar',removeAvatar:'Remove avatar',stars:'Stars',starSkin:'Star Skin',idColor:'ID color',searchColors:'Search colors…',banner:'Banner',frame:'Frame',chatBubble:'Chat Bubble',badge:'Badge',searchBanner:'Search banners…',searchFrame:'Search frames…',searchBubble:'Search chat bubbles…',searchBadge:'Search badges…',shuffle:'Shuffle',none:'None',remove:'Remove',results:'{n} results',showingFirst:'showing first {n}',itemsShowing:'{total} items',noResults:'No results. Try another spelling.',applied:'{name} applied',removedToast:'{name} removed',filtersCleared:'Filters cleared',keysHint:'Keys: / search · Esc close',itemLinkCopied:'Item link copied',profileLinkCopied:'Profile link copied',pngDownloaded:'Profile PNG downloaded',downloadFailed:'Download failed',clearConfirm:'Clear profile set?',avatarUpdated:'Avatar updated',avatarRemoved:'Avatar removed',slotCleared:'Slot cleared',onlyProfile:'Only Banner, Frame, Chat and Badge fit the profile',addedProfile:'{name} added to your profile',setValue:'Set value',total:'Total',animatedBadge:'Animated',flagNew:'New',flagDiscounted:'Discounted',flagRare:'Rare',flagTournament:'Tournament',flagRanked:'Ranked',flagEvent:'Event',defaultSkin:'Default',secProfile:'Profile',secCollection:'Collection',secGames:'Games',secMoreGames:'More games',cart:'Cart',addCart:'Add to cart',inCart:'In cart ✓',cartEmpty:'Your cart is empty. Add items from their page.',cartAdded:'{name} added to cart',cartRemoved:'{name} removed from cart',clearCart:'Clear cart',clearCartConfirm:'Clear the whole cart?',cartCleared:'Cart cleared',copyCartLink:'Copy cart link',cartLinkCopied:'Cart link copied. Share it with anyone.',cartLoaded:'Cart loaded: {n} items',close:'Close',back:'Back',copyFailed:'Copy failed. Copy the link from the address bar.',undo:'Undo',apply:'Apply'},
fa:{notForSale:'فروشی نیست',catalog:'کاتالوگ',profile:'ساخت پروفایل',filters:'فیلترها',clear:'پاک کردن همه',currency:'ارز',all:'همه',price:'قیمت',type:'نوع',flags:'ویژگی‌ها',animated:'فقط متحرک',color:'رنگ',sort:'مرتب‌سازی',empty:'آیتمی پیدا نشد. یه فیلتر رو پاک کن.',copyProfile:'کپی لینک پروفایل',clearSet:'پاک کردن ست',similar:'آیتم‌های مشابه',search:'جستجوی {n} آیتم…',items:'آیتم',item:'آیتم',loadMore:'نمایش بیشتر',coin:'کوین',coins:'کوین',pip:'پیپ',pips:'پیپ',min:'حداقل',max:'حداکثر',sortPriceAsc:'قیمت ↑',sortPriceDesc:'قیمت ↓',sortName:'نام (A تا Z)',sortNameDesc:'نام (Z تا A)',reverseSort:'معکوس مرتب‌سازی',copyLink:'کپی لینک',tryProfile:'امتحان روی پروفایل',avatarSaveFailed:'آواتار ذخیره نشد (حافظه پره)',avatarTooBig:'گیف خیلی بزرگه (حداکثر ۱۰ مگابایت)',filtersBtn:'فیلترها',priceWarn:'حداقل قیمت از حداکثر بیشتره',notFound:'آیتم پیدا نشد',cleared:'ست پاک شد',credit:'ساخته هواداری هیراد. دیتا از پلاتوپدیا. وابسته به پلاتو نیست.',yourSet:'ست من',downloadPng:'دانلود PNG',liveHint:'پیش‌نمایش زنده. ستت روی همین دستگاه و تو لینک اشتراک ذخیره میشه.',identity:'هویت',username:'نام کاربری',bioLabel:'بایو / متن تم چت',uploadAvatar:'آپلود آواتار',removeAvatar:'حذف آواتار',stars:'ستاره‌ها',starSkin:'اسکین ستاره',idColor:'رنگ آیدی',searchColors:'جستجوی ۲۱۱ رنگ پلاتو…',banner:'بنر',frame:'قاب',chatBubble:'تم چت',badge:'نشان',searchBanner:'جستجوی بنرها…',searchFrame:'جستجوی قابها…',searchBubble:'جستجوی حباب چت…',searchBadge:'جستجوی نشانها…',shuffle:'شانسی',none:'هیچکدام',remove:'حذف',results:'{n} نتیجه',showingFirst:'نمایش {n} تای اول',itemsShowing:'{total} آیتم',noResults:'نتیجه‌ای نیست. یه املای دیگه رو امتحان کن.',applied:'{name} اعمال شد',removedToast:'{name} حذف شد',filtersCleared:'فیلترها پاک شد',keysHint:'کلیدها: / سرچ · Esc بستن',itemLinkCopied:'لینک آیتم کپی شد',profileLinkCopied:'لینک پروفایل کپی شد',pngDownloaded:'PNG پروفایل دانلود شد',downloadFailed:'دانلود ناموفق بود',clearConfirm:'ست پروفایل پاک بشه؟',avatarUpdated:'آواتار عوض شد',avatarRemoved:'آواتار حذف شد',slotCleared:'اسلات پاک شد',onlyProfile:'فقط بنر، قاب، تم چت و نشان روی پروفایل میان',addedProfile:'{name} به پروفایلت اضافه شد',setValue:'ارزش ست',total:'مجموع',animatedBadge:'متحرک',flagNew:'جدید',flagDiscounted:'تخفیف‌دار',flagRare:'کمیاب',flagTournament:'تورنومنت',flagRanked:'رنکد',flagEvent:'ایونت',defaultSkin:'پیش‌فرض',secProfile:'پروفایل',secCollection:'کالکشن',secGames:'بازی‌ها',secMoreGames:'سایر بازی‌ها',cart:'سبد خرید',addCart:'افزودن به سبد',inCart:'تو سبد هست ✓',cartEmpty:'سبدت خالیه. از صفحه هر آیتم به سبد اضافه کن.',cartAdded:'{name} به سبد اضافه شد',cartRemoved:'{name} از سبد حذف شد',clearCart:'پاک کردن سبد',clearCartConfirm:'کل سبد پاک بشه؟',cartCleared:'سبد پاک شد',copyCartLink:'کپی لینک سبد',cartLinkCopied:'لینک سبد کپی شد. برای هرکی بفرست.',cartLoaded:'سبد بارگذاری شد: {n} آیتم',close:'بستن',back:'برگشت',copyFailed:'کپی نشد. لینک رو از نوار آدرس کپی کن.',undo:'برگردون',apply:'اعمال'},
es:{notForSale:'No está a la venta',catalog:'Catálogo',profile:'Creador de perfil',filters:'Filtros',clear:'Borrar todo',currency:'Moneda',all:'Todo',price:'Precio',type:'Tipo',flags:'Etiquetas',animated:'Solo animados',color:'Color',sort:'Ordenar',empty:'Ningún objeto coincide. Prueba a quitar un filtro.',copyProfile:'Copiar enlace del perfil',clearSet:'Borrar conjunto',similar:'Objetos similares',search:'Buscar {n} objetos…',items:'objetos',item:'objeto',loadMore:'Cargar más',coin:'Moneda',coins:'Monedas',pip:'Pip',pips:'Pips',min:'Mín',max:'Máx',sortPriceAsc:'Precio ↑',sortPriceDesc:'Precio ↓',sortName:'Nombre A-Z',sortNameDesc:'Nombre Z-A',reverseSort:'Invertir orden',copyLink:'Copiar enlace',tryProfile:'Probar en el perfil',avatarSaveFailed:'No se pudo guardar el avatar (almacenamiento lleno)',avatarTooBig:'GIF demasiado grande (máx. 10 MB)',filtersBtn:'Filtros',priceWarn:'El precio mínimo es mayor que el máximo',notFound:'Objeto no encontrado',cleared:'Conjunto borrado',credit:'Muestra de fans de Heiraad. Datos de Platopedia. Sin afiliación con Plato.',yourSet:'Tu conjunto',downloadPng:'Descargar PNG',liveHint:'Vista previa en vivo. Tu conjunto se guarda en este dispositivo y en el enlace.',identity:'Identidad',username:'Nombre de usuario',bioLabel:'Bio / texto de burbuja',uploadAvatar:'Subir avatar',removeAvatar:'Quitar avatar',stars:'Estrellas',starSkin:'Skin de estrella',idColor:'Color del ID',searchColors:'Buscar 211 colores de Plato…',banner:'Banner',frame:'Marco',chatBubble:'Burbuja de chat',badge:'Insignia',searchBanner:'Buscar banners…',searchFrame:'Buscar marcos…',searchBubble:'Buscar burbujas…',searchBadge:'Buscar insignias…',shuffle:'Aleatorio',none:'Ninguno',remove:'Quitar',results:'{n} resultados',showingFirst:'mostrando los primeros {n}',itemsShowing:'{total} objetos',noResults:'Sin resultados. Prueba otra ortografía.',applied:'{name} aplicado',removedToast:'{name} eliminado',filtersCleared:'Filtros borrados',keysHint:'Teclas: / buscar · Esc cerrar',itemLinkCopied:'Enlace copiado',profileLinkCopied:'Enlace del perfil copiado',pngDownloaded:'PNG del perfil descargado',downloadFailed:'Descarga fallida',clearConfirm:'¿Borrar el conjunto del perfil?',avatarUpdated:'Avatar actualizado',avatarRemoved:'Avatar eliminado',slotCleared:'Espacio borrado',onlyProfile:'Solo Banner, Marco, Burbuja e Insignia encajan en el perfil',addedProfile:'{name} añadido a tu perfil',setValue:'Valor del conjunto',total:'Total',animatedBadge:'Animado',flagNew:'Nuevo',flagDiscounted:'Descuento',flagRare:'Raro',flagTournament:'Torneo',flagRanked:'Ranked',flagEvent:'Evento',defaultSkin:'Predeterminado',secProfile:'Perfil',secCollection:'Colección',secGames:'Juegos',secMoreGames:'Más juegos',cart:'Carrito',addCart:'Añadir al carrito',inCart:'En el carrito ✓',cartEmpty:'Tu carrito está vacío. Añade objetos desde su página.',cartAdded:'{name} añadido al carrito',cartRemoved:'{name} eliminado del carrito',clearCart:'Vaciar carrito',clearCartConfirm:'¿Vaciar todo el carrito?',cartCleared:'Carrito vaciado',copyCartLink:'Copiar enlace del carrito',cartLinkCopied:'Enlace del carrito copiado. Compártelo con quien quieras.',cartLoaded:'Carrito cargado: {n} objetos',close:'Cerrar',back:'Atrás',copyFailed:'No se pudo copiar. Copia el enlace de la barra de direcciones.',undo:'Deshacer',apply:'Aplicar'},
fr:{notForSale:'Non vendu',catalog:'Catalogue',profile:'Créateur de profil',filters:'Filtres',clear:'Tout effacer',currency:'Monnaie',all:'Tout',price:'Prix',type:'Type',flags:'Étiquettes',animated:'Animés uniquement',color:'Couleur',sort:'Trier',empty:'Aucun objet ne correspond. Essayez de retirer un filtre.',copyProfile:'Copier le lien du profil',clearSet:'Effacer le set',similar:'Objets similaires',search:'Rechercher {n} objets…',items:'objets',item:'objet',loadMore:'Charger plus',coin:'Pièce',coins:'Pièces',pip:'Pip',pips:'Pips',min:'Min',max:'Max',sortPriceAsc:'Prix ↑',sortPriceDesc:'Prix ↓',sortName:'Nom A-Z',sortNameDesc:'Nom Z-A',reverseSort:'Inverser le tri',copyLink:'Copier le lien',tryProfile:'Essayer sur le profil',avatarSaveFailed:'Avatar non enregistré (stockage plein)',avatarTooBig:'GIF trop grand (max 10 Mo)',filtersBtn:'Filtres',priceWarn:'Le prix minimum dépasse le maximum',notFound:'Objet introuvable',cleared:'Set effacé',credit:'Vitrine de fan par Heiraad. Données via Platopedia. Non affilié à Plato.',yourSet:'Votre set',downloadPng:'Télécharger PNG',liveHint:'Aperçu en direct. Votre set est enregistré sur cet appareil et dans le lien.',identity:'Identité',username:'Nom d’utilisateur',bioLabel:'Bio / texte de bulle',uploadAvatar:'Envoyer un avatar',removeAvatar:'Retirer l’avatar',stars:'Étoiles',starSkin:'Skin d’étoile',idColor:'Couleur de l’ID',searchColors:'Rechercher 211 couleurs Plato…',banner:'Bannière',frame:'Cadre',chatBubble:'Bulle de chat',badge:'Badge',searchBanner:'Rechercher des bannières…',searchFrame:'Rechercher…',searchBubble:'Rechercher…',searchBadge:'Rechercher…',shuffle:'Aléatoire',none:'Aucun',remove:'Retirer',results:'{n} résultats',showingFirst:'affichage des {n} premiers',itemsShowing:'{total} objets',noResults:'Aucun résultat. Essayez une autre orthographe.',applied:'{name} appliqué',removedToast:'{name} retiré',filtersCleared:'Filtres effacés',keysHint:'Touches : / rechercher · Échap fermer',itemLinkCopied:'Lien de l’objet copié',profileLinkCopied:'Lien du profil copié',pngDownloaded:'PNG du profil téléchargé',downloadFailed:'Téléchargement échoué',clearConfirm:'Effacer le set du profil ?',avatarUpdated:'Avatar mis à jour',avatarRemoved:'Avatar retiré',slotCleared:'Emplacement effacé',onlyProfile:'Seuls Bannière, Cadre, Bulle et Badge vont sur le profil',addedProfile:'{name} ajouté à votre profil',setValue:'Valeur du set',total:'Total',animatedBadge:'Animé',flagNew:'Nouveau',flagDiscounted:'Promo',flagRare:'Rare',flagTournament:'Tournoi',flagRanked:'Ranked',flagEvent:'Événement',defaultSkin:'Défaut',secProfile:'Profil',secCollection:'Collection',secGames:'Jeux',secMoreGames:'Autres jeux',cart:'Panier',addCart:'Ajouter au panier',inCart:'Dans le panier ✓',cartEmpty:'Votre panier est vide. Ajoutez des objets depuis leur page.',cartAdded:'{name} ajouté au panier',cartRemoved:'{name} retiré du panier',clearCart:'Vider le panier',clearCartConfirm:'Vider tout le panier ?',cartCleared:'Panier vidé',copyCartLink:'Copier le lien du panier',cartLinkCopied:'Lien du panier copié. Partagez-le.',cartLoaded:'Panier chargé : {n} objets',close:'Fermer',back:'Retour',copyFailed:'Copie impossible. Copiez le lien depuis la barre d’adresse.',undo:'Annuler',apply:'Appliquer'},
ar:{notForSale:'غير معروض للبيع',catalog:'الكتالوج',profile:'منشئ الملف الشخصي',filters:'الفلاتر',clear:'مسح الكل',currency:'العملة',all:'الكل',price:'السعر',type:'النوع',flags:'العلامات',animated:'المتحرك فقط',color:'اللون',sort:'الترتيب',empty:'لا توجد عناصر مطابقة. جرّب إزالة فلتر.',copyProfile:'نسخ رابط الملف',clearSet:'مسح المجموعة',similar:'عناصر مشابهة',search:'ابحث في {n} عنصرًا…',items:'عنصرًا',item:'عنصر',loadMore:'تحميل المزيد',coin:'عملة',coins:'عملات',pip:'نقطة',pips:'نقاط',min:'الأدنى',max:'الأقصى',sortPriceAsc:'السعر ↑',sortPriceDesc:'السعر ↓',sortName:'الاسم (A إلى Z)',sortNameDesc:'الاسم (Z إلى A)',reverseSort:'عكس الترتيب',copyLink:'نسخ الرابط',tryProfile:'جرّبه على الملف',avatarSaveFailed:'تعذّر حفظ الصورة (التخزين ممتلئ)',avatarTooBig:'GIF كبير جدًا (الحد الأقصى 10 ميغابايت)',filtersBtn:'الفلاتر',priceWarn:'السعر الأدنى أكبر من الأقصى',notFound:'العنصر غير موجود',cleared:'تم مسح المجموعة',credit:'عرض من صنع المعجبين بواسطة هيراد. البيانات من Platopedia. غير تابع لـ Plato.',yourSet:'مجموعتك',downloadPng:'تنزيل PNG',liveHint:'معاينة مباشرة. تُحفظ مجموعتك على هذا الجهاز وفي رابط المشاركة.',identity:'الهوية',username:'اسم المستخدم',bioLabel:'النبذة / نص الفقاعة',uploadAvatar:'رفع صورة',removeAvatar:'إزالة الصورة',stars:'النجوم',starSkin:'مظهر النجمة',idColor:'لون المعرف',searchColors:'ابحث في 211 لونًا من Plato…',banner:'البانر',frame:'الإطار',chatBubble:'فقاعة الدردشة',badge:'الشارة',searchBanner:'ابحث عن بانر…',searchFrame:'ابحث عن إطار…',searchBubble:'ابحث عن فقاعة…',searchBadge:'ابحث عن شارة…',shuffle:'عشوائي',none:'لا شيء',remove:'إزالة',results:'{n} نتيجة',showingFirst:'عرض أول {n}',itemsShowing:'{total} عنصرًا',noResults:'لا نتائج. جرّب إملاءً آخر.',applied:'تم تطبيق {name}',removedToast:'تمت إزالة {name}',filtersCleared:'تم مسح الفلاتر',keysHint:'المفاتيح: / بحث · Esc إغلاق',itemLinkCopied:'تم نسخ رابط العنصر',profileLinkCopied:'تم نسخ رابط الملف',pngDownloaded:'تم تنزيل PNG الملف',downloadFailed:'فشل التنزيل',clearConfirm:'مسح مجموعة الملف؟',avatarUpdated:'تم تحديث الصورة',avatarRemoved:'تمت إزالة الصورة',slotCleared:'تم مسح الخانة',onlyProfile:'فقط البانر والإطار والفقاعة والشارة تناسب الملف',addedProfile:'تمت إضافة {name} إلى ملفك',setValue:'قيمة المجموعة',total:'المجموع',animatedBadge:'متحرك',flagNew:'جديد',flagDiscounted:'مخفّض',flagRare:'نادر',flagTournament:'بطولة',flagRanked:'مصنّف',flagEvent:'حدث',defaultSkin:'الافتراضي',secProfile:'الملف الشخصي',secCollection:'المجموعة',secGames:'الألعاب',secMoreGames:'ألعاب أخرى',cart:'سلة الشراء',addCart:'أضف إلى السلة',inCart:'في السلة ✓',cartEmpty:'سلتك فارغة. أضف عناصر من صفحتها.',cartAdded:'تمت إضافة {name} إلى السلة',cartRemoved:'تمت إزالة {name} من السلة',clearCart:'إفراغ السلة',clearCartConfirm:'إفراغ السلة بالكامل؟',cartCleared:'تم إفراغ السلة',copyCartLink:'نسخ رابط السلة',cartLinkCopied:'تم نسخ رابط السلة. شاركه مع من تريد.',cartLoaded:'تم تحميل السلة: {n} عنصرًا',close:'إغلاق',back:'رجوع',copyFailed:'فشل النسخ. انسخ الرابط من شريط العنوان.',undo:'تراجع',apply:'تطبيق'}
};
/* Footer, all 5 languages */
Object.assign(I18N.en,{avatar:'Avatar',priceMin:'Min price',priceMax:'Max price',newWeek:'New this week',sortNew:'New',seeAll:'See all',nwCompact:'Compact',nwClassic:'Classic',footer:'Made by {heiraad} · Data from {platopedia} · Not affiliated with {plato} or {platopedia2}'});
Object.assign(I18N.fa,{avatar:'آواتار',priceMin:'حداقل قیمت',priceMax:'حداکثر قیمت',newWeek:'جدیدهای این هفته',sortNew:'جدیدها',seeAll:'همه رو ببین',nwCompact:'فشرده',nwClassic:'قبلی',footer:'ساخته {heiraad} · داده‌ها از {platopedia} · مستقل از {plato} و {platopedia2}'});
Object.assign(I18N.es,{avatar:'Avatar',priceMin:'Precio mínimo',priceMax:'Precio máximo',newWeek:'Novedades de la semana',sortNew:'Nuevos',seeAll:'Ver todo',nwCompact:'Compacto',nwClassic:'Clásico',footer:'Hecho por {heiraad} · Datos de {platopedia} · Sin afiliación con {plato} ni {platopedia2}'});
Object.assign(I18N.fr,{avatar:'Avatar',priceMin:'Prix minimum',priceMax:'Prix maximum',newWeek:'Nouveautés de la semaine',sortNew:'Nouveautés',seeAll:'Tout voir',nwCompact:'Compact',nwClassic:'Classique',footer:'Créé par {heiraad} · Données de {platopedia} · Non affilié à {plato} ni à {platopedia2}'});
Object.assign(I18N.ar,{avatar:'الصورة',priceMin:'السعر الأدنى',priceMax:'السعر الأعلى',newWeek:'جديد هذا الأسبوع',sortNew:'الجديد',seeAll:'عرض الكل',nwCompact:'مضغوط',nwClassic:'كلاسيكي',footer:'من صنع {heiraad} · البيانات من {platopedia} · غير تابع لـ {plato} أو {platopedia2}'});
Object.assign(I18N.en,{skipResults:'Skip to results'});
Object.assign(I18N.fa,{skipResults:'رفتن به نتایج'});
Object.assign(I18N.es,{skipResults:'Ir a resultados'});
Object.assign(I18N.fr,{skipResults:'Aller aux résultats'});
Object.assign(I18N.ar,{skipResults:'تخطي إلى النتائج'});
function renderFooter(){const el=$('#siteFooter');if(!el)return;const a=(href,name)=>`<a href="${href}" target="_blank" rel="noopener">${name}</a>`;el.innerHTML=t('footer',{heiraad:a('https://github.com/Heiraad',lang==='ar'?'هيراد':'Heiraad'),platopedia:a('https://platopedia.com','Platopedia'),plato:a('https://platoapp.com','Plato'),platopedia2:a('https://platopedia.com','Platopedia')})}
/* Events strings, all 5 languages */
Object.assign(I18N.en,{events:'Events',nextEvent:'Next event',upcoming:'Upcoming',pastEvents:'Past',startsIn:'Starts in',evDays:'Days',evHours:'Hrs',evMins:'Min',evSecs:'Sec',noUpcoming:'No upcoming events announced yet.',eventsNote:'All times are shown in {tz} time. Plato announces only the release date. The countdown is an estimate based on the usual release time of {time}.',eventsLoadFail:'Events could not be loaded.'});
Object.assign(I18N.fa,{events:'رویدادها',nextEvent:'رویداد بعدی',upcoming:'پیش رو',pastEvents:'گذشته',startsIn:'زمان باقی‌مانده تا شروع:',evDays:'روز',evHours:'ساعت',evMins:'دقیقه',evSecs:'ثانیه',noUpcoming:'هنوز رویداد تازه‌ای اعلام نشده.',eventsNote:'همه ساعت‌ها به وقت تهران نمایش داده میشوند. پلاتو فقط تاریخ انتشار را اعلام میکند. بنابراین، شمارش معکوس تقریبی است و بر اساس ساعت معمول انتشار (۲۰:۳۰ به وقت تهران) محاسبه میشود.',eventsLoadFail:'رویدادها لود نشدن.'});
Object.assign(I18N.es,{events:'Eventos',nextEvent:'Próximo evento',upcoming:'Próximos',pastEvents:'Pasados',startsIn:'Empieza en',evDays:'Días',evHours:'Hrs',evMins:'Min',evSecs:'Seg',noUpcoming:'Aún no hay eventos anunciados.',eventsNote:'Todas las horas se muestran en hora de {tz}. Plato solo anuncia la fecha de lanzamiento. La cuenta atrás es una estimación basada en la hora habitual de lanzamiento, las {time}.',eventsLoadFail:'No se pudieron cargar los eventos.'});
Object.assign(I18N.fr,{events:'Événements',nextEvent:'Prochain événement',upcoming:'À venir',pastEvents:'Passés',startsIn:'Commence dans',evDays:'Jours',evHours:'Hrs',evMins:'Min',evSecs:'Sec',noUpcoming:'Aucun événement annoncé pour le moment.',eventsNote:'Toutes les heures sont affichées à l’heure de {tz}. Plato n’annonce que la date de sortie. Le compte à rebours est une estimation basée sur l’heure de sortie habituelle, {time}.',eventsLoadFail:'Impossible de charger les événements.'});
Object.assign(I18N.ar,{events:'الفعاليات',nextEvent:'الفعالية التالية',upcoming:'القادمة',pastEvents:'السابقة',startsIn:'تبدأ خلال',evDays:'يوم',evHours:'ساعة',evMins:'دقيقة',evSecs:'ثانية',noUpcoming:'لا فعاليات معلنة بعد.',eventsNote:'تُعرض جميع الأوقات بتوقيت {tz}. تعلن Plato تاريخ الإصدار فقط. العد التنازلي تقديري ويعتمد على وقت الإصدار المعتاد {time}.',eventsLoadFail:'تعذر تحميل الفعاليات.'});
/* v192 short header tab labels: full names (Profile Builder / Créateur
   de profil / منشئ الملف الشخصي) cannot fit a 360px header beside
   language+cart; headings keep the full name, tabs use the short form. */
Object.assign(I18N.en,{tabCatalog:'Catalog',tabProfile:'Profile',tabEvents:'Events'});
Object.assign(I18N.fa,{tabCatalog:'کاتالوگ',tabProfile:'پروفایل',tabEvents:'رویدادها'});
Object.assign(I18N.es,{tabCatalog:'Catálogo',tabProfile:'Perfil',tabEvents:'Eventos'});
Object.assign(I18N.fr,{tabCatalog:'Catalogue',tabProfile:'Profil',tabEvents:'Événements'});
Object.assign(I18N.ar,{tabCatalog:'الكتالوج',tabProfile:'الملف',tabEvents:'الفعاليات'});

/* v154 audit strings, all 5 languages */
Object.assign(I18N.en,{cartImportTitle:'Shared cart',cartImportText:'{n} items in this link ({new} new, {already} already in your cart{dup}{invalid}). Your cart has not changed yet.',cartImportDup:', {n} duplicates ignored',cartImportInvalid:', {n} not found',cartImportMerge:'Merge into my cart',cartImportReplace:'Replace my cart',cartImportCancel:'Cancel',cartMerged:'Added {added} items{skipped}',cartReplaced:'Cart replaced with {added} items{skipped}',cartSkipped:', {n} did not fit (max 200)',cartImportNone:'No valid items in that cart link',alreadyInCart:'already in cart',sharedView:'You are viewing a shared profile. The uploaded photo is not included in the link (a default avatar is shown); the username and bio do travel with the link. Your own saved profile is untouched.',copyEdit:'Copy and edit',sharedCopyFirst:'Copy this profile first to edit it',sharedCopied:'Copied. This set is now yours to edit.',approx:'approx.',evToday:'Releasing today',lastSync:'Data updated {date}',eventsSync:'Calendar updated {date}',pipRate:'Price sort counts 1 Pip ≈ 250 Coins',liveHint:'Live preview. Your set auto-saves on this device. A share link carries the set, username and bio, but not your uploaded photo.'});
Object.assign(I18N.fa,{cartImportTitle:'سبد اشتراکی',cartImportText:'{n} آیتم تو این لینک هست ({new} تای تازه، {already} تا از قبل تو سبدت هست{dup}{invalid}). سبدت هنوز عوض نشده.',cartImportDup:'، {n} تکراری نادیده گرفته شد',cartImportInvalid:'، {n} تا پیدا نشد',cartImportMerge:'ادغام با سبد من',cartImportReplace:'جایگزینی سبد من',cartImportCancel:'انصراف',cartMerged:'{added} آیتم اضافه شد{skipped}',cartReplaced:'سبد با {added} آیتم جایگزین شد{skipped}',cartSkipped:'، {n} تا جا نشد (حداکثر ۲۰۰)',cartImportNone:'آیتم معتبری تو اون لینک سبد نیست',alreadyInCart:'از قبل تو سبد هست',sharedView:'داری یه پروفایل اشتراکی رو میبینی. عکس آپلودی تو لینک نیست (آواتار پیش‌فرض نشون داده میشه)؛ نام کاربری و بایو همراه لینک میان. پروفایل ذخیره شده خودت دست نخورده میمونه.',copyEdit:'کپی و ویرایش',sharedCopyFirst:'اول این پروفایل رو کپی کن تا ویرایشش کنی',sharedCopied:'کپی شد. این ست حالا مال توئه و میتونی ویرایشش کنی.',approx:'تقریبی',evToday:'امروز منتشر میشود',lastSync:'داده‌ها به‌روزرسانی {date}',eventsSync:'تقویم به‌روزرسانی {date}',pipRate:'مرتب‌سازی قیمت: هر پیپ ≈ ۲۵۰ کوین حساب میشود',liveHint:'پیش‌نمایش زنده. ستت روی همین دستگاه ذخیره میشود. لینک اشتراک ست، نام کاربری و بایو رو میبره ولی عکس آپلودی رو نه.'});
Object.assign(I18N.es,{cartImportTitle:'Carrito compartido',cartImportText:'{n} objetos en este enlace ({new} nuevos, {already} ya en tu carrito{dup}{invalid}). Tu carrito aún no ha cambiado.',cartImportDup:', {n} duplicados ignorados',cartImportInvalid:', {n} no encontrados',cartImportMerge:'Combinar con mi carrito',cartImportReplace:'Reemplazar mi carrito',cartImportCancel:'Cancelar',cartMerged:'{added} objetos añadidos{skipped}',cartReplaced:'Carrito reemplazado con {added} objetos{skipped}',cartSkipped:', {n} no cupieron (máx. 200)',cartImportNone:'Sin objetos válidos en ese enlace',alreadyInCart:'ya en el carrito',sharedView:'Estás viendo un perfil compartido. La foto subida no va en el enlace (se muestra un avatar predeterminado); el nombre y la bio sí viajan con el enlace. Tu perfil guardado no se toca.',copyEdit:'Copiar y editar',sharedCopyFirst:'Copia primero este perfil para editarlo',sharedCopied:'Copiado. Este conjunto ya es tuyo.',approx:'aprox.',evToday:'Sale hoy',lastSync:'Datos actualizados el {date}',eventsSync:'Calendario actualizado el {date}',pipRate:'El orden por precio cuenta 1 Pip ≈ 250 monedas',liveHint:'Vista previa en vivo. Tu conjunto se guarda en este dispositivo. El enlace lleva el conjunto, el nombre y la bio, pero no tu foto.'});
Object.assign(I18N.fr,{cartImportTitle:'Panier partagé',cartImportText:'{n} objets dans ce lien ({new} nouveaux, {already} déjà dans votre panier{dup}{invalid}). Votre panier n’a pas encore changé.',cartImportDup:', {n} doublons ignorés',cartImportInvalid:', {n} introuvables',cartImportMerge:'Fusionner avec mon panier',cartImportReplace:'Remplacer mon panier',cartImportCancel:'Annuler',cartMerged:'{added} objets ajoutés{skipped}',cartReplaced:'Panier remplacé par {added} objets{skipped}',cartSkipped:', {n} sans place (max 200)',cartImportNone:'Aucun objet valide dans ce lien',alreadyInCart:'déjà dans le panier',sharedView:'Vous voyez un profil partagé. La photo envoyée n’est pas dans le lien (avatar par défaut affiché) ; le nom et la bio voyagent avec le lien. Votre profil enregistré reste intact.',copyEdit:'Copier et modifier',sharedCopyFirst:'Copiez d’abord ce profil pour le modifier',sharedCopied:'Copié. Ce set est à vous.',approx:'environ',evToday:'Sortie aujourd’hui',lastSync:'Données mises à jour le {date}',eventsSync:'Calendrier mis à jour le {date}',pipRate:'Le tri par prix compte 1 Pip ≈ 250 pièces',liveHint:'Aperçu en direct. Votre set est enregistré sur cet appareil. Le lien emporte le set, le nom et la bio, mais pas votre photo.'});
Object.assign(I18N.ar,{cartImportTitle:'سلة مشتركة',cartImportText:'{n} عنصرًا في هذا الرابط ({new} جديد، {already} في سلتك أصلًا{dup}{invalid}). لم تتغير سلتك بعد.',cartImportDup:'، تم تجاهل {n} مكررًا',cartImportInvalid:'، {n} غير موجود',cartImportMerge:'دمج مع سلتي',cartImportReplace:'استبدال سلتي',cartImportCancel:'إلغاء',cartMerged:'تمت إضافة {added} عنصرًا{skipped}',cartReplaced:'تم استبدال السلة بـ {added} عنصرًا{skipped}',cartSkipped:'، {n} لم يتسع (الحد 200)',cartImportNone:'لا عناصر صالحة في رابط السلة',alreadyInCart:'في السلة أصلًا',sharedView:'أنت تشاهد ملفًا مشتركًا. الصورة المرفوعة ليست في الرابط (تظهر صورة افتراضية)؛ اسم المستخدم والنبذة ينتقلان مع الرابط. ملفك المحفوظ لا يُمس.',copyEdit:'نسخ وتعديل',sharedCopyFirst:'انسخ هذا الملف أولًا لتعديله',sharedCopied:'تم النسخ. هذه المجموعة لك الآن.',approx:'تقريبًا',evToday:'يصدر اليوم',lastSync:'حُدثت البيانات في {date}',eventsSync:'حُدث التقويم في {date}',pipRate:'ترتيب السعر يحسب 1 نقطة ≈ 250 عملة',liveHint:'معاينة مباشرة. تُحفظ مجموعتك على هذا الجهاز. الرابط يحمل المجموعة والاسم والنبذة، لا صورتك المرفوعة.'});

let lang=store.get('plato-lang','');
if(!LANGS[lang]){ /* no stored choice: browser language, else English */
  lang='en';
  for(const n of (navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language])){
    const c=String(n||'').toLowerCase().split('-')[0];
    if(LANGS[c]){lang=c;break}
  }
}
const EXTRA_I18N={
en:{primaryNav:'Primary',profilePreview:'Profile preview',profileSections:'Profile builder sections',searchItems:'Search items',categories:'Categories',cartFull:'Cart is full (200 items). Remove an item first.',saveFailed:'Could not save on this device. It will stay for this session only; copy a link as backup.',offline:'You are offline. Showing saved content where available.',online:'Back online.',retry:'Retry',loadFailed:'Data could not load. Check your connection and retry.',priceEach:'Price range applies to each currency separately. 1 Pip ≈ 250 Coins for sorting.',clearSetDetail:'Clear items, bio, stars, star skin and ID color? Username and avatar stay. Undo can restore this.',pngMissing:'PNG failed: {layer} could not load.',pngBusy:'Preparing PNG…',audioSample:'Sound',sharedReplace:'Your previous set is kept in Undo.'},
fa:{primaryNav:'ناوبری اصلی',profilePreview:'پیش‌نمایش پروفایل',profileSections:'بخش‌های ساخت پروفایل',searchItems:'جستجوی آیتم',categories:'دسته‌ها',cartFull:'سبد پره (۲۰۰ آیتم). اول یه آیتم رو حذف کن.',saveFailed:'روی این دستگاه ذخیره نشد. فقط تو همین نشست میمونه؛ برای پشتیبان لینک رو کپی کن.',offline:'آفلاینی. محتوای ذخیره‌شده نمایش داده میشه.',online:'دوباره آنلاین شدی.',retry:'تلاش دوباره',loadFailed:'داده بارگذاری نشد. اتصال رو چک کن و دوباره تلاش کن.',priceEach:'بازه قیمت برای هر ارز جداگانه حساب میشه. برای مرتب‌سازی ۱ پیپ ≈ ۲۵۰ کوین.',clearSetDetail:'آیتم‌ها، بایو، ستاره‌ها، اسکین ستاره و رنگ آیدی پاک بشن؟ نام کاربری و آواتار میمونن. با برگردون قابل بازیابیه.',pngMissing:'PNG ساخته نشد: {layer} بارگذاری نشد.',pngBusy:'در حال ساخت PNG…',audioSample:'صدا',sharedReplace:'ست قبلیت تو برگردون نگه داشته شد.'},
es:{primaryNav:'Principal',profilePreview:'Vista previa del perfil',profileSections:'Secciones del creador',searchItems:'Buscar objetos',categories:'Categorías',cartFull:'El carrito está lleno (200). Quita un objeto primero.',saveFailed:'No se pudo guardar en este dispositivo. Solo quedará en esta sesión; copia un enlace como respaldo.',offline:'Sin conexión. Mostrando contenido guardado.',online:'Conexión restaurada.',retry:'Reintentar',loadFailed:'No se pudieron cargar los datos. Revisa tu conexión.',priceEach:'El rango se aplica a cada moneda por separado. 1 Pip ≈ 250 monedas para ordenar.',clearSetDetail:'¿Borrar objetos, bio, estrellas, skin y color? Usuario y avatar se quedan. Deshacer puede restaurarlo.',pngMissing:'PNG falló: no se cargó {layer}.',pngBusy:'Preparando PNG…',audioSample:'Sonido',sharedReplace:'Tu conjunto anterior quedó en Deshacer.'},
fr:{primaryNav:'Navigation principale',profilePreview:'Aperçu du profil',profileSections:'Sections du créateur',searchItems:'Rechercher des objets',categories:'Catégories',cartFull:'Panier plein (200). Retirez d’abord un objet.',saveFailed:'Enregistrement impossible sur cet appareil. Session uniquement ; copiez un lien en secours.',offline:'Hors ligne. Contenu enregistré affiché.',online:'Connexion rétablie.',retry:'Réessayer',loadFailed:'Données non chargées. Vérifiez la connexion.',priceEach:'La plage s’applique à chaque monnaie séparément. 1 Pip ≈ 250 pièces pour le tri.',clearSetDetail:'Effacer objets, bio, étoiles, skin et couleur ? Nom et avatar restent. Annuler peut restaurer.',pngMissing:'PNG échoué : {layer} non chargé.',pngBusy:'Préparation du PNG…',audioSample:'Son',sharedReplace:'Votre ancien set est dans Annuler.'},
ar:{primaryNav:'التنقل الرئيسي',profilePreview:'معاينة الملف',profileSections:'أقسام منشئ الملف',searchItems:'ابحث عن عناصر',categories:'الفئات',cartFull:'السلة ممتلئة (200). احذف عنصرًا أولًا.',saveFailed:'تعذر الحفظ على هذا الجهاز. سيبقى في هذه الجلسة فقط؛ انسخ رابطًا كنسخة احتياطية.',offline:'أنت غير متصل. يتم عرض المحتوى المحفوظ.',online:'عاد الاتصال.',retry:'إعادة المحاولة',loadFailed:'تعذر تحميل البيانات. تحقق من الاتصال.',priceEach:'ينطبق نطاق السعر على كل عملة على حدة. 1 نقطة ≈ 250 عملة للترتيب.',clearSetDetail:'مسح العناصر والنبذة والنجوم والمظهر واللون؟ يبقى الاسم والصورة. يمكن للتراجع الاستعادة.',pngMissing:'فشل PNG: لم يتم تحميل {layer}.',pngBusy:'جارٍ تجهيز PNG…',audioSample:'الصوت',sharedReplace:'مجموعتك السابقة محفوظة في التراجع.'}};
for(const l in EXTRA_I18N)Object.assign(I18N[l],EXTRA_I18N[l]);
const t=(k,vars)=>{let s=(I18N[lang]&&I18N[lang][k])||I18N.en[k]||k;if(vars)for(const v in vars)s=s.replaceAll('{'+v+'}',()=>String(vars[v]));return s};
/* Singular forms: tp('cartMerged',1,...) -> 'Added 1 item', never '1 items'.
   Falls back to the plural string in the SAME language, not English. */
Object.assign(I18N.en,{cartImportMore:'+{n} more',itemsShowingOne:'{total} item',resultsOne:'{n} result',cartLoadedOne:'Cart loaded: {n} item',cartImportTextOne:'{n} item in this link ({new} new, {already} already in your cart{dup}{invalid}). Your cart has not changed yet.',cartMergedOne:'Added {added} item{skipped}',cartReplacedOne:'Cart replaced with {added} item{skipped}'});
Object.assign(I18N.fa,{cartImportMore:'+{n} مورد دیگر',itemsShowingOne:'{total} آیتم',resultsOne:'{n} نتیجه',cartLoadedOne:'سبد بارگذاری شد: {n} آیتم',cartImportTextOne:'{n} آیتم تو این لینک هست ({new} تای تازه، {already} تا از قبل تو سبدت هست{dup}{invalid}). سبدت هنوز عوض نشده.',cartMergedOne:'{added} آیتم اضافه شد{skipped}',cartReplacedOne:'سبد با {added} آیتم جایگزین شد{skipped}'});
Object.assign(I18N.es,{cartImportMore:'+{n} más',itemsShowingOne:'{total} objeto',resultsOne:'{n} resultado',cartLoadedOne:'Carrito cargado: {n} objeto',cartImportTextOne:'{n} objeto en este enlace ({new} nuevo, {already} ya en tu carrito{dup}{invalid}). Tu carrito aún no ha cambiado.',cartMergedOne:'{added} objeto añadido{skipped}',cartReplacedOne:'Carrito reemplazado con {added} objeto{skipped}'});
Object.assign(I18N.fr,{cartImportMore:'+{n} de plus',itemsShowingOne:'{total} objet',resultsOne:'{n} résultat',cartLoadedOne:'Panier chargé : {n} objet',cartImportTextOne:'{n} objet dans ce lien ({new} nouveau, {already} déjà dans votre panier{dup}{invalid}). Votre panier n’a pas encore changé.',cartMergedOne:'{added} objet ajouté{skipped}',cartReplacedOne:'Panier remplacé par {added} objet{skipped}'});
Object.assign(I18N.ar,{cartImportMore:'+{n} أخرى',itemsShowingOne:'{total} عنصر',resultsOne:'{n} نتيجة',cartLoadedOne:'تم تحميل السلة: {n} عنصر',cartImportTextOne:'{n} عنصر في هذا الرابط ({new} جديد، {already} في سلتك أصلًا{dup}{invalid}). لم تتغير سلتك بعد.',cartMergedOne:'تمت إضافة {added} عنصر{skipped}',cartReplacedOne:'تم استبدال السلة بـ {added} عنصر{skipped}'});
const tp=(k,n,vars)=>{const key=n===1&&I18N[lang]&&I18N[lang][k+'One']?k+'One':k;return t(key,vars)};
const itemWord=n=>n===1?t('item'):t('items');
function applyLang(saveChoice){
  document.documentElement.lang=lang;
  document.documentElement.dir=LANGS[lang].dir;
  $$('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n)); $$('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.i18nAria))); renderFooter(); $$('[data-i18n-ph]').forEach(el=>el.placeholder=t(el.dataset.i18nPh)); $('#filterBtn').textContent=t('filtersBtn');
  $('#search').placeholder=DATA?t('search',{n:fmt(DATA.meta.count)}):t('search',{n:fmt(12320)});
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
  const bi=$('#pbBio'); if(bi)bi.setAttribute('aria-label',t('bioLabel'));
  const retry=$('#loadRetry'); if(retry)retry.textContent=t('retry');
  syncOfflineBar(); syncSortNote(); renderDataSync(); renderSharedBar(); syncAdaptiveLayout();
  requestAnimationFrame(()=>{if(typeof moveTopPill==='function')moveTopPill();if(typeof movePbPill==='function')movePbPill()});
  if(saveChoice)store.set('plato-lang',lang); /* only explicit picks override browser default */
  if(DATA){renderMetaLine();if(state.view==='profile'){catalogStale=true;renderProfile()}else if(state.view==='events'){catalogStale=true;renderEvents()}else{if(filtersBuilt)buildFilters();else scheduleFilters();applyFilters(true)}renderCart();syncCartBtn();if(current&&!$('#drawer').hidden)openDrawer(current,true)}
}

let toastTimer=0,toastClearTimer=0;
function hideToast(){const el=$('#toast');if(!el)return;clearTimeout(toastTimer);clearTimeout(toastClearTimer);el.classList.remove('show');el.textContent=''}
function toast(msg){const el=$('#toast');if(!el)return;clearTimeout(toastTimer);clearTimeout(toastClearTimer);el.textContent=msg;el.classList.add('show');toastTimer=setTimeout(()=>{el.classList.remove('show');toastClearTimer=setTimeout(()=>{el.textContent=''},300)},1800)}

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
  el.innerHTML=`${fmt(DATA.meta.count)} ${t('items')} · <img class="curIcon" src="assets/coin.png" alt=""> ${fmt(coins)} · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(pips)} · ${fmt(nfs)} ${t('notForSale')}`;}
function syncSortNote(){const n=$('#sortNote');if(!n)return;const show=state.currency===''&&((state.sort==='price-asc'||state.sort==='price-desc')||state.min||state.max);n.hidden=!show;n.textContent=show?t('priceEach'):''}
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
  if(instant)requestAnimationFrame(()=>thumb.classList.remove('no-anim'));
}
/* Calm currency motion, finalized by the owner: the item grid
   fades out, rebuilds while invisible, then crossfades back from
   scale .99 with a tiny card stagger. Outgoing and incoming cards
   never paint together (no ghost), scroll is kept, rapid clicks
   restart via a token, and reduced motion is instant everywhere. */
let curGridToken=0;
function animateCurrencyGrid(){
  const grid=$('#grid'),rail=$('#newWeek');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce||!grid||!grid.animate){applyFilters();return}
  const token=++curGridToken,y=scrollY;
  const visible=()=>[grid,rail&&!rail.hidden?rail:null].filter(Boolean);
  for(const el of visible()){
    el.getAnimations().forEach(a=>a.cancel());
    el.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.99)'}],
      {duration:110,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});
  }
  setTimeout(()=>{
    if(token!==curGridToken)return;
    applyFilters(true); /* keepScroll: no jump to top mid-switch */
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
const FA_ALIASES={'4 in a Row':['دوز'],Chat:['چت','تم'],'Cup Pong':['کاپ پونگ'],Frame:['قاب'],Banner:['بنر'],Badge:['نشان'],Game:['بازی'],Star:['ستاره'],Skin:['اسکین']};
/* Words that only frame the query ('red color', 'couleur rouge', 'رنگ قرمز',
   'marcos de ...'): dropped instead of failing every item. */
const SEARCH_STOPWORDS={'':['color','colour','couleur','colores','couleurs','type','tipo','types','category','categoría','catégorie','categorias','categories','item','items','objeto','objetos','objet','objets','de','del','la','el','los','las','le','les','du','des','un','una','une','رنگ','نوع','دسته','آیتم','لون','نوع','فئة','عنصر','عناصر']};
const ALIAS_ENTRIES=[...aliasEntries(TYPE_FA),...aliasEntries(HUE_FA),...aliasEntries(FA_ALIASES),
  ...aliasEntries(TYPE_AR),...aliasEntries(HUE_AR),...aliasEntries(TYPE_ES),...aliasEntries(HUE_ES),
  ...aliasEntries(TYPE_FR),...aliasEntries(HUE_FR),...aliasEntries(TYPE_EN_ALIASES),...aliasEntries(HUE_EN_ALIASES),
  ...aliasEntries(SEARCH_STOPWORDS)]
  .filter((()=>{const seen=new Set();return ([a,en])=>{if(!a||aliasNorm(en)===a||seen.has(a))return false;seen.add(a);return true}})()) /* first wins, Set not O(n^2) findIndex */
  .sort((x,y)=>y[0].length-x[0].length); /* longest first: سبز زرد / burbuja de chat win over their parts */
const escRe=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
/* Translate a query in any of the 5 languages to canonical English
   type/hue words (إطار / cadre / marco / قاب / frames -> Frame).
   Latin aliases match on word boundaries only, so 'marcos' the plural
   category translates but a name merely containing an alias does not. */
function faQueryToEn(raw){
  let q=' '+aliasNorm(raw)+' ';
  for(const [alias,en] of ALIAS_ENTRIES){
    if(!q.includes(alias))continue;
    if(/^[a-z0-9 ]+$/.test(alias)){
      /* Ambiguous word (rose/dice/bubble/cards/marco): keep the typed word
         as an OR alternative (rose|pink) so name hits never vanish.
         Stopwords (en='') and multi-word targets replace outright. */
      const rep=!en?' ':(!en.includes(' ')?alias+'|'+en.replace(/-/g,''):en);
      q=q.replace(new RegExp('(^|[^a-z0-9|])'+escRe(alias)+'(?=$|[^a-z0-9|])','g'),'$1 '+rep+' ');
    }else{
      /* Non-Latin aliases match whole words only (+ Persian plural suffix):
         تم inside سیستم/خاتم and آبی inside گلابی must not translate. */
      q=q.replace(new RegExp('(^|\\s)'+escRe(alias)+'(?:ها|های|هایی)?(?=\\s|$)','g'),'$1 '+en+' ');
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
let NORM_NAME=[], NORM_NAME_COMPACT=[], TYPE_NORM=[], TYPE_TOKS=[], HUE_CLEAN=[], HUE_PARTS=[], ITEM_RANK=new Uint8Array(0), NAME_RANK=new Int32Array(0), BY_TYPE=[], nameRankReady=false;
/* Item details are sharded (data/details/NN.json, int(id)%32): opening
   one drawer fetches ~28KB, not all 12k details (~888KB). Bounded LRU:
   at most 4 parsed shards stay in memory. */
const detailShardCache=new Map(), detailShardPromises=new Map();
const COLLATOR=new Intl.Collator('en',{sensitivity:'base'});
const nameCmp=(a,b)=>nameRankReady?NAME_RANK[a._i]-NAME_RANK[b._i]:a._i-b._i;
function ensureNameRank(){
  if(nameRankReady||!ITEMS.length)return;
  const order=new Int32Array(ITEMS.length);
  for(let i=0;i<ITEMS.length;i++)order[i]=i;
  order.sort((a,b)=>COLLATOR.compare(ITEMS[a][1],ITEMS[b][1]));
  for(let r=0;r<order.length;r++)NAME_RANK[order[r]]=r;
  nameRankReady=true;
}
function buildNormCache(){
  TYPE_NORM=DATA.types.map(x=>norm(x));
  TYPE_TOKS=TYPE_NORM.map(x=>x.split(' ').filter(Boolean));
  HUE_CLEAN=(DATA.hues||[]).map(h=>h.replace(/-/g,''));
  HUE_PARTS=(DATA.hues||[]).map(h=>h.includes('-')?h.split('-'):null);
  const n=ITEMS.length; NORM_NAME=new Array(n); NORM_NAME_COMPACT=new Array(n);
  NAME_RANK=new Int32Array(n); nameRankReady=false; scoreCache=new Int16Array(n).fill(-32768); scoreCacheKey='';
  BY_TYPE=Array.from({length:DATA.types.length},()=>[]);
  ITEM_RANK=new Uint8Array(n);
  const PT=new Set(['Banner','Frame','Chat','Badge']);
  for(let i=0;i<n;i++){const it=ITEMS[i];it._i=i;NORM_NAME[i]=norm(it[1]);NORM_NAME_COMPACT[i]=NORM_NAME[i].replace(/ /g,'');BY_TYPE[it[2]].push(it);ITEM_RANK[i]=(it[5]&1)?0:(it[5]&2)?1:PT.has(DATA.types[it[2]])?2:3}
  /* Alphabetical rank is only a tie-break on first paint; build it in idle
     time instead of blocking the first grid. Name sorts force it sync. */
  if('requestIdleCallback' in window)requestIdleCallback(ensureNameRank,{timeout:2500});
  else setTimeout(ensureNameRank,800);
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
function applyFilters(keepScroll){
  if(state.sort==='relevance')state.sort='new'; /* v175: Recommended removed, migrate */
  if(!DATA)return;
  const q=norm(faQueryToEn(state.q)), minRaw=parsePrice(state.min), maxRaw=parsePrice(state.max), min=minRaw===''?null:+minRaw, max=maxRaw===''?null:+maxRaw;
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
  const run=allowSub=>{
  const out=[];
  for(const it of ITEMS){
    if(!matches(it))continue;
    const sc=scoreCached(it,q,allowSub); if(sc<0)continue;
    out.push([sc,it]);
  }
  return out;};
  let allowSub=false;
  const exactId=/^\d+$/.test(q)?byId.get(q):null;
  let out;
  if(exactId)out=matches(exactId)?[[1000,exactId]]:[]; /* exact ID: no 12k scan */
  else{out=(state.q.trim()&&!q)?[]:run(false);if(q&&out.length<10){allowSub=true;out=run(true)}}
  facetCtx={q,allowSub,parts,emptyQuery:!!(state.q.trim()&&!q)};
  const railIds=renderNewWeek();
  const dedupRail=railIds&&railIds.size>0&&state.sort==='new'&&!state.sortRev;
  /* Currency selected: sort by THAT currency's price (dual-currency items
     must not sort by their cheaper other-currency price). */
  const val=it=>state.currency!==''?priceForCurrency(it,+state.currency):priceValue(it);
  if(state.sort==='price-asc'||state.sort==='price-desc')
    for(const x of out)x[2]=val(x[1]); /* price key once, not per comparison */
  const priceCmp=(dir)=>(a,b)=>{const va=a[2],vb=b[2];if(va===null&&vb===null)return nameCmp(a[1],b[1]);if(va===null)return 1;if(vb===null)return -1;return dir*(va-vb)||nameCmp(a[1],b[1])};
  const rank=it=>dedupRail&&railIds.has(it[0])?4:(ITEM_RANK[it._i]||0); /* rail items not repeated at grid top */
  const by={ 'price-asc':priceCmp(1),
    'price-desc':priceCmp(-1),
    'name':(a,b)=>nameCmp(a[1],b[1]),
    'name-desc':(a,b)=>nameCmp(b[1],a[1]),
    'new':(a,b)=>((b[1][5]&1)-(a[1][5]&1))||(dedupRail?0:b[0]-a[0])||rank(a[1])-rank(b[1])||nameCmp(a[1],b[1])};
  if(state.sort==='name'||state.sort==='name-desc'||state.sort==='new')ensureNameRank();
  out.sort(by[state.sort]||by.new);
  if(state.sortRev)out.reverse();
  filtered=out.map(x=>x[1]); shown=0; gridStart=0; const _g=$('#grid'); if(_g)_g.style.paddingTop='0px';
  $('#resultCount').textContent=`${fmt(filtered.length)} ${itemWord(filtered.length)}`; updateFacetCounts();
  const bits=[];
  if(state.q)bits.push(`“${state.q}”`);
  if(state.currency!=='')bits.push(state.currency==='1'?t('pips'):t('coins'));
  if(state.types.size)bits.push([...state.types].map(i=>typeLabel(DATA.types[i])).join(', '));
  if(min!==null||max!==null)bits.push(`${min!==null?fmt(min):''}–${max!==null?fmt(max):''}`);
  if(state.flags.size)bits.push([...state.flags].map(f=>t('flag'+FLAG_DEFS.find(d=>d[0]===f)[1])).join(', '));
  if(state.hues.size)bits.push([...state.hues].map(i=>hueLabel(DATA.hues[i])).join(', '));
  if(state.animated)bits.push(t('animated'));
  const af=$('#activeFilters');
  af.innerHTML=bits.map((b,i)=>`<button type="button" class="filter-chip" data-chip="${i}" aria-label="${esc(t('remove'))}: ${esc(b)}"><span class="filter-chip-label">${esc(b)}</span> <span aria-hidden="true">✕</span></button>`).join('');
  af.querySelectorAll('.filter-chip').forEach(ch=>ch.onclick=()=>{
    const label=bits[+ch.dataset.chip];
    if(state.q&&label==='“'+state.q+'”'){state.q='';$('#search').value=''}
    else if(state.currency!==''&&label===(state.currency==='1'?t('pips'):t('coins'))){state.currency='';$$('#currencySeg button').forEach((x,i)=>{x.classList.toggle('active',i===0);x.setAttribute('aria-pressed',String(i===0))});syncCurrencyThumb();syncSortNote()}
    else if(state.animated&&label===t('animated')){state.animated=false;$('#animatedOnly').checked=false}
    else if((min!==null||max!==null)&&label===(min!==null?fmt(min):'')+'–'+(max!==null?fmt(max):'')){state.min='';state.max='';$('#priceMin').value='';$('#priceMax').value=''}
    else{ /* type / flag / hue group chip: clear that group */
      const typeLbl=[...state.types].map(i=>typeLabel(DATA.types[i])).join(', ');
      const flagLbl=[...state.flags].map(f=>t('flag'+FLAG_DEFS.find(d=>d[0]===f)[1])).join(', ');
      if(label===typeLbl){state.types.clear();$$('#typeList input').forEach(el=>el.checked=false)}
      else if(label===flagLbl){state.flags.clear();$$('#flagList input').forEach(el=>el.checked=false)}
      else{state.hues.clear();$$('#hueList .hue').forEach(el=>{el.classList.remove('active');el.setAttribute('aria-pressed','false')})}
    }
    applyFilters();
  });
  const fb=$('#filterBtn'); if(fb){fb.dataset.active=bits.length||'';fb.classList.toggle('has-filters',bits.length>0)}
  const gridEl=$('#grid'); unwatchImgs(gridEl); gridEl.innerHTML=''; $('#empty').hidden=filtered.length>0; catalogStale=false;
  if(!keepScroll&&!firstFilter&&state.view==='catalog')window.scrollTo({top:0}); firstFilter=false;
  renderMore();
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
  if(btn){btn.textContent=compact?t('nwClassic'):t('nwCompact');
    btn.setAttribute('aria-pressed',String(compact));
    btn.title=compact?t('nwClassic'):t('nwCompact')}
}
function renderNewWeek(){
  const sec=$('#newWeek'); if(!sec||!DATA){newWeekVisible=false;return null}
  syncNewWeekLayout();
  const plain=!state.q&&!state.types.size&&!state.min&&!state.max&&!state.flags.size&&!state.hues.size&&!state.animated;
  const fresh=plain?ITEMS.filter(it=>(it[5]&1)&&(state.currency===''||priceForCurrency(it,+state.currency)!==null)):[];
  if(!fresh.length){sec.hidden=true;sec.classList.add('nw-none');newWeekVisible=false;return null}
  sec.classList.remove('nw-none');
  const sig=lang+'|'+state.currency+'|'+fresh.length+'|'+fresh.slice(0,16).map(x=>x[0]).join(',');
  sec.hidden=false; newWeekVisible=true;
  $('#newWeekCount').textContent=fmt(fresh.length)+' '+itemWord(fresh.length);
  if(sig===newWeekSig)return new Set(fresh.slice(0,16).map(x=>x[0])); newWeekSig=sig;
  const row=$('#newWeekRow'); unwatchImgs(row); row.innerHTML='';
  const frag=document.createDocumentFragment();
  fresh.slice(0,16).forEach((it,i)=>frag.appendChild(card(it,i<4)));
  row.appendChild(frag);
  return new Set(fresh.slice(0,16).map(x=>x[0]));
}
let facetCtx=null;
function updateFacetCounts(){
  if(!filtersBuilt)return; /* sidebar DOM deferred until idle/open; counts rebuild then */
  /* Faceted counts in ONE pass: each dimension counts items matching
     every other active filter, ignoring only its own selection.
     Animated merges into the same loop (typeOk&&flagOk == all filters,
     and an animated item passes the animated check either way), and
     scores come from the cache applyFilters just filled. */
  const typeCounts=new Map(), flagCounts=new Map();
  let animatedCount=0;
  const ctx=facetCtx;
  for(const it of ITEMS){
    if(ctx){
      if(ctx.emptyQuery)continue;
      if(scoreCached(it,ctx.q,ctx.allowSub)<0)continue;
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
function syncQuickAdd(){
  const cartSet=new Set(cart);$$('.quick-add').forEach(b=>{const inC=cartSet.has(b.dataset.id);b.classList.toggle('in-cart',inC);b.innerHTML=inC?'✓':CART_SVG;b.setAttribute('aria-pressed',String(inC));const it=byId.get(b.dataset.id);b.setAttribute('aria-label',(inC?t('inCart'):t('addCart'))+(it?': '+it[1]:''))});
}
function latestCart(){return [...new Set(arrStore('plato-cart'))].slice(0,CART_MAX)}
function toggleCart(it){
  cart=latestCart(); /* another tab may have changed it since this tab loaded */
  if(cart.includes(it[0])){cart=cart.filter(id=>id!==it[0]);toast(t('cartRemoved',{name:it[1]}))}
  else{if(cart.length>=CART_MAX){toast(t('cartFull'));renderCart();syncQuickAdd();return}cart.push(it[0]);toast(t('cartAdded',{name:it[1]}))}
  if(!saveCart())toast(t('saveFailed'));
  renderCart();syncCartBtn();syncQuickAdd();
}

/* Animated WebP: only decode/play near viewport. Offscreen src is dropped
   (frees the decoder, HTTP cache makes return instant); reduced-motion
   users get a frozen first frame via canvas (CDN sends CORS *). */
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
/* Pending thumbs show the light placeholder surface; the image fades
   in only once it has really loaded, never a black box first. */
document.addEventListener('load',e=>{const im=e.target;if(im&&im.tagName==='IMG')im.classList.add('img-loaded')},true);
document.addEventListener('error',e=>{const im=e.target;if(im&&im.tagName==='IMG')im.classList.remove('img-loaded')},true);
const saveData=()=>!!(navigator.connection&&navigator.connection.saveData);
function freezeAnim(img){
  if(img.dataset.frozen||!img.naturalWidth)return;
  try{
    const scale=Math.min(1,480/img.naturalWidth),cv=document.createElement('canvas');
    cv.width=Math.max(1,Math.round(img.naturalWidth*scale));cv.height=Math.max(1,Math.round(img.naturalHeight*scale));
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    img.src=cv.toDataURL('image/png');img.dataset.frozen='1';animIO.unobserve(img);
  }catch{/* tainted/failed: leave animated */}
}
const animIO=('IntersectionObserver' in window)?new IntersectionObserver(es=>{
  for(const e of es){
    const img=e.target;
    if(e.isIntersecting){
      if(img.dataset.frozen)continue;
      if(!img.getAttribute('src')){
        if(reduceMotion.matches||saveData()){img.crossOrigin='anonymous';img.addEventListener('load',()=>freezeAnim(img),{once:true})}
        if(img.dataset.prio)img.fetchPriority='high';
        img.src=img.dataset.animSrc;img.classList.remove('anim-paused');
      }
    }else if(img.getAttribute('src')&&!img.dataset.frozen){
      img.removeAttribute('src');img.classList.add('anim-paused');
    }
  }
},{rootMargin:'100px 0px'}):null;
function watchAnim(root){
  if(!animIO){root.querySelectorAll('img[data-anim-src]').forEach(i=>{i.src=i.dataset.animSrc});return}
  root.querySelectorAll('img[data-anim-src]').forEach(i=>animIO.observe(i));
}
function unwatchImgs(root){
  if(!root)return;
  const imgs=[];
  if(root.matches&&root.matches('img[data-anim-src]'))imgs.push(root);
  if(root.querySelectorAll)imgs.push(...root.querySelectorAll('img[data-anim-src]'));
  for(const im of imgs){if(animIO)animIO.unobserve(im);im.removeAttribute('src')} /* drop decoder + observer before DOM removal */
}
document.addEventListener('visibilitychange',()=>{
  const imgs=$$('img[data-anim-src]');
  if(document.hidden){for(const im of imgs)if(!im.dataset.frozen&&im.getAttribute('src')){im.removeAttribute('src');im.classList.add('anim-paused')}}
  else if(animIO){for(const im of imgs)if(!im.dataset.frozen){animIO.unobserve(im);animIO.observe(im)}} /* re-observe: IO may not re-fire for still-intersecting imgs */
  else{for(const im of imgs)if(!im.dataset.frozen)im.src=im.dataset.animSrc}
});
reduceMotion.addEventListener?.('change',()=>{
  $$('img[data-anim-src]').forEach(i=>{
    if(reduceMotion.matches){if(!i.dataset.frozen&&i.getAttribute('src')){i.removeAttribute('src');animIO&&animIO.unobserve(i);animIO&&animIO.observe(i)}}
    else{delete i.dataset.frozen;if(i.getAttribute('src')&&i.src.startsWith('data:'))i.removeAttribute('src');animIO&&animIO.unobserve(i);animIO&&animIO.observe(i)}
  });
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
function titleLines(text,size,width){
  const fam=lang==='ar'?"'Noto Sans Arabic',Inter":lang==='fa'?'Vazirmatn,Inter':'Inter,Vazirmatn';
  titleMeasure.font=`700 ${size}px ${fam},system-ui,sans-serif`;
  const space=titleMeasure.measureText(' ').width*.92;
  let lines=1,line=0;
  for(const word of text.split(/\s+/).filter(Boolean)){
    let ww=titleMeasure.measureText(word).width*.99; /* letter-spacing -.01em */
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
  el.style.setProperty('--fit',hit.size+'px');
  el.style.lineHeight=String(hit.ratio);
  /* Self-correct against real layout once per key (font metrics differ
     per language); a corrected cache hit must not force a reflow by
     re-reading scrollHeight for every card on every scroll batch. */
  if(!hit.corrected){
    let size=hit.size;
    while(size>min&&el.scrollHeight>boxH+1){size-=.5;
      el.style.setProperty('--fit',size+'px')}
    hit={...hit,size,corrected:true};titleFitCache.set(key,hit);
  }
  el.dataset.lines=String(hit.lines);
}
const fitQueue=new Set(); let fitRaf=0;
function queueFitTitles(root){
  if(!root)return;
  if(root.nodeType===1){
    if(root.matches?.('.card .name,.pb2-item-name,.card .sub,.card .price,.pb2-item-price,.card .badges'))fitQueue.add(root);
    root.querySelectorAll?.('.card .name,.pb2-item-name,.card .sub,.card .price,.pb2-item-price,.card .badges').forEach(el=>fitQueue.add(el));
  }
  if(fitQueue.size&&!fitRaf)fitRaf=requestAnimationFrame(()=>{
    fitRaf=0; const els=[...fitQueue]; fitQueue.clear();
    for(const el of els)if(el.isConnected){
      if(el.classList.contains('badges'))fitBadges(el);
      else if(el.classList.contains('sub'))fitSub(el);
      else if(el.classList.contains('price')||el.classList.contains('pb2-item-price'))fitPrice(el);
      else fitTitle(el);
    }
  });
}
new MutationObserver(records=>{
  for(const r of records)for(const n of r.addedNodes)queueFitTitles(n);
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
try{localStorage.removeItem('plato-adaptive-exp')}catch{}
/* Set value glass finalized (owner v237): no experiment toggle,
   and a stored off choice from the experiment cannot disable it. */
try{localStorage.removeItem('plato-setglass-exp')}catch{}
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
  el.style.fontSize=size<base-.1?(Math.round(size*4)/4)+'px':'';
  el.style.textOverflow=size<=min+.01&&width<text.length*min*.45?'ellipsis':'clip';
}
function fitSub(el){
  const compact=!!el.closest('.new-week.is-compact');
  fitOneLine(el,compact?11:12,compact?9.5:10,400);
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
  const icons=el.querySelectorAll('img.curIcon').length;
  const iconW=icons*((picker?16:compact?14:21)+3+3);
  const text=[...el.childNodes].filter(n=>!(n.nodeType===1&&n.classList.contains('sr-only'))).map(n=>n.textContent).join('').trim();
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
  el.style.fontSize=size<base-.1?(Math.round(size*4)/4)+'px':'';
}
function fitBadges(el){
  const badges=[...el.children];
  if(badges.length<3)return;
  const avail=el.clientWidth; if(avail<40)return; /* read before any write: no forced reflow */
  const compact=!!el.closest('.new-week.is-compact');
  const base=8.5,min=compact?6:6.5;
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
  if(el.dataset.fitSize!==size){el.dataset.fitSize=size;badges.forEach(b=>b.style.fontSize=size)}
}
function syncSortWidths(){
  $$('.pb2-picker-tools').forEach(tools=>{
    const sel=tools.querySelector('.pb2-sort'); if(!sel)return;
    const label=sel.options[sel.selectedIndex]?.text||'';
    const fam=lang==='ar'?"'Noto Sans Arabic',Inter":lang==='fa'?'Vazirmatn,Inter':'Inter,Vazirmatn';
    titleMeasure.font=`600 16px ${fam},system-ui,sans-serif`;
    const tw=titleMeasure.measureText(label).width;
    /* label + start pad 11 + chevron zone 30, clamped readable */
    const desk=innerWidth>860;
    const w=Math.round(Math.max(80,Math.min(desk?170:150,tw+(desk?52:41))));
    tools.style.setProperty('--sort-w',w+'px');
  });
}
function card(it,prio){
  const wrap=document.createElement('div'); wrap.className='card-wrap';
  const b=document.createElement('button'); b.className='card'; b.type='button';
  b.dataset.id=it[0];
  b.innerHTML=`<span class="thumb"><img crossorigin="anonymous" ${prio?'loading="eager" fetchpriority="high"':'loading="lazy"'} decoding="async" alt="" ${it[8]?`class="anim anim-paused" data-anim-src="${esc(imgUrl(it))}"${prio?' data-prio="1"':''}`:`src="${esc(thumbUrl(it))}" data-orig="${esc(imgUrl(it))}"`}></span>
    <span class="body"><span class="name" style="--fit:${titleTier(it[1])}px" title="${esc(it[1])}">${esc(it[1])}</span>
    <span class="sub">${esc(typeNameDisplay(it))}</span>
    <span class="badges">${badges(it)}</span>
    <span class="price ${it[4]?'pips':''}">${priceLabel(it,true)}</span></span>`;
  const q=document.createElement('button'); q.type='button'; q.className='quick-add'; q.dataset.id=it[0];
  wrap.appendChild(b); wrap.appendChild(q); if(it[8])watchAnim(wrap);
  const inC=cart.includes(it[0]); q.classList.toggle('in-cart',inC); q.innerHTML=inC?'✓':CART_SVG;
  q.setAttribute('aria-pressed',String(inC)); q.setAttribute('aria-label',(inC?t('inCart'):t('addCart'))+': '+it[1]);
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
function prependGrid(){
  const grid=$('#grid');
  if(!grid||gridStart<=0||state.view!=='catalog')return;
  const cols=gridCols();
  const batch=Math.min(Math.ceil(pageSize()/cols)*cols,gridStart);
  const anchor=grid.children[0], before=anchor?anchor.offsetTop:0;
  const frag=document.createDocumentFragment();
  for(let i=gridStart-batch;i<gridStart;i++)frag.appendChild(card(filtered[i]));
  grid.insertBefore(frag,grid.children[0]||null);
  gridStart-=batch;
  if(anchor)grid.style.paddingTop=Math.max(0,parseFloat(grid.style.paddingTop||0)-(anchor.offsetTop-before))+'px';
  if(gridStart===0)grid.style.paddingTop='0px';
  capGridBottom(); syncLoadMore();
}
let renderCap=0; /* v204 See all only: first paint small, rest chunked */
function renderMore(){
  const grid=$('#grid'), frag=document.createDocumentFragment();
  const end=Math.min(shown+(renderCap||pageSize()),filtered.length);
  const prioN=newWeekVisible?(innerWidth>860?6:2):(innerWidth>860?12:6); for(let i=shown;i<end;i++)frag.appendChild(card(filtered[i],shown===0&&i<prioN)); /* first viewport: LCP priority */
  grid.appendChild(frag); shown=end;
  capGrid();
  syncLoadMore();
  /* Tall viewport / no scroll yet: keep filling until past the fold.
     This replaces the old sentinel observer, which duplicated this
     append path and could stall when it stayed intersecting. */
  if(!renderCap&&state.view==='catalog'&&shown<filtered.length&&grid.offsetHeight>0&&grid.getBoundingClientRect().bottom<innerHeight+300)renderMore();
}
let gridRaf=0;
addEventListener('scroll',()=>{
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
      let guard=0;
      while(box&&pbStart[pbOpenSlot]>0&&box.children[0]&&box.children[0].getBoundingClientRect().top>-500&&guard++<20)prependPicker(pbOpenSlot);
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
    let guard=0;while(gridStart>0&&grid.children[0]&&grid.children[0].getBoundingClientRect().top>-500&&guard++<20)prependGrid();
    if(shown<filtered.length&&grid.getBoundingClientRect().bottom<innerHeight+900)renderMore();
  });
},{passive:true});

/* ---------- drawer ---------- */
function similar(it){
  const toks=new Set((NORM_NAME[it._i]||norm(it[1])).split(' ').filter(t=>t.length>2));
  return (BY_TYPE[it[2]]||[]).filter(x=>x[0]!==it[0]).map(x=>{
    let s=0,nameHit=false;
    for(const t of (NORM_NAME[x._i]||'').split(' ')) if(toks.has(t)){s+=4;nameHit=true}
    const hueHit=x[7]===it[7];
    if(x[2]===it[2])s+=3; if(hueHit)s+=2; if(x[4]===it[4])s+=1;
    if(x[8]&&it[8])s+=1;
    if(!isNotForSale(x)&&!isNotForSale(it)&&Math.abs(Math.log10(x[3]+1)-Math.log10(it[3]+1))<0.4)s+=1;
    return [s,x,nameHit||hueHit];
  }).filter(x=>x[2]&&x[0]>=5).sort((a,b)=>b[0]-a[0]||nameCmp(a[1],b[1])).slice(0,12).map(x=>x[1]);
}
function slotFor(it){return {Banner:'banner',Frame:'frame',Chat:'bubble',Badge:'badge','Star Skins':'starskin'}[typeName(it)]||null}
let lastFocus=null, drawerStack=[], drawerDeep=false;
const closeTimers=new WeakMap();
function syncDialogInert(){const open=!$('#drawer').hidden||!$('#cartDrawer').hidden;for(const sel of ['.topbar','.layout']){const n=$(sel);if(n){if(open)n.setAttribute('inert','');else n.removeAttribute('inert')}}}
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
  const reveal=target=>{if(target?.closest?.('.topbar'))$('.topbar')?.classList.remove('hide')};
  if(el&&el!==document.body&&document.contains(el)&&!el.disabled&&!el.closest('#drawer,#cartDrawer')){reveal(el);el.focus({preventScroll:true});if(document.activeElement===el)return}
  if(fallbackSel){const fb=$(fallbackSel);reveal(fb);fb?.focus({preventScroll:true})}
}
function stopDrawerAudio(){$$('#dAudio audio').forEach(a=>{try{a.pause();a.currentTime=0}catch{}})}
function renderDrawerAudio(it){
  const box=$('#dAudio'); if(!box)return;
  let list=it[11]||[];
  if(typeof list==='string')list=list?[[t('audioSample'),list]]:[];
  if(Array.isArray(list)&&list.length&&typeof list[0]==='string')list=[list];
  list=(Array.isArray(list)?list:[]).filter(x=>Array.isArray(x)&&x[1]);
  if(!list.length){box.innerHTML='';return}
  const opts=list.map(([kind,uri],i)=>`<option value="${i}">${esc(kind||(t('audioSample')+' '+(i+1)))}</option>`).join('');
  box.innerHTML=(list.length>1?`<label class="audio-pick"><span>${esc(t('audioSample'))}</span><select id="dAudioSel" aria-label="${esc(t('audioSample'))}">${opts}</select></label>`:'')+
    `<audio controls preload="none" src="${esc(DATA.meta.audio_base)}${esc(list[0][1])}"></audio>`;
  const sel=$('#dAudioSel'); if(sel)sel.addEventListener('change',()=>{const a=box.querySelector('audio');stopDrawerAudio();const picked=list[Number(sel.value)];if(picked)a.src=DATA.meta.audio_base+picked[1]});
}
function openDrawer(it,keepFocus,fromHistory){
  const changed=!current||current[0]!==it[0];
  if(changed)stopDrawerAudio();
  current=it;
  ensureDetails(it); /* load only this item's detail shard */
  const dImg=$('#dImg'); delete dImg.dataset.frozen;
  if(it[8]&&(reduceMotion.matches||saveData())){dImg.crossOrigin='anonymous';dImg.addEventListener('load',()=>freezeAnim(dImg),{once:true})}else dImg.removeAttribute('crossorigin');
  dImg.fetchPriority='high'; dImg.src=imgUrl(it); dImg.alt=it[1];
  $('#dName').textContent=it[1];
  $('#dMeta').innerHTML=`${esc(typeNameDisplay(it))} · ${priceLabel(it)} · <bdi>#${esc(it[0])}</bdi>`;
  const dTry=$('#dTry'); if(dTry)dTry.hidden=!slotFor(it);
  $('#dInfo').innerHTML=esc(it[10]||'').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\s*\|\s*/g,'<br>');
  renderDrawerAudio(it);
  $('#dFlags').innerHTML=badges(it);
  $('#dPlatopedia').href=`https://platopedia.com/items?id=${encodeURIComponent(it[0])}`;
  syncCartBtn();
  const sim=$('#dSimilar'); unwatchImgs(sim); sim.innerHTML='';
  const simItems=similar(it);
  simItems.forEach(x=>sim.appendChild(card(x)));
  const simHead=sim.previousElementSibling; if(simHead)simHead.hidden=!simItems.length;
  const wasHidden=$('#drawer').hidden||$('#drawer').classList.contains('closing');
  showDrawer($('#drawer')); document.body.style.overflow='hidden';
  if(changed&&!wasHidden){const panel=$('#drawer .drawer-panel');if(panel)panel.scrollTop=0;$('#dBack')?.focus({preventScroll:true})}
  if(wasHidden)window.__drawerOpenedAt=performance.now();
  /* item-switch slide only after the soft open settled, details repaint must not restart it */
  if(!wasHidden&&!reduceMotion.matches&&performance.now()-(window.__drawerOpenedAt||0)>500){const panel=$('#drawer .drawer-panel');panel.classList.remove('item-in');void panel.offsetWidth;panel.classList.add('item-in')}
  if(wasHidden&&!keepFocus){lastFocus=document.activeElement;$('#dBack')?.focus()}
  if(fromHistory==='deep'){drawerStack=[it[0]];drawerDeep=true;history.replaceState({drawer:it[0],deep:1},'','#item='+it[0])}
  else if(!fromHistory&&!keepFocus&&drawerStack[drawerStack.length-1]!==it[0]){
    drawerStack.push(it[0]);history.pushState({drawer:it[0]},'','#item='+it[0]);
  }
}
function closeDrawerUI(){stopDrawerAudio();hideDrawer($('#drawer'),()=>{const di=$('#dImg');if(di)di.removeAttribute('src');const sim=$('#dSimilar');if(sim){unwatchImgs(sim);sim.innerHTML=''}if($('#cartDrawer').hidden)document.body.style.overflow='';restoreLastFocus('#search')})}
function closeDrawer(){
  if($('#drawer').hidden)return;
  if(drawerStack.length>1||(drawerStack.length&&!drawerDeep)){history.back()} /* popstate closes or shows previous item */
  else{/* deep-link entry: no in-site history below, close in place
          instead of backing out of the site */
    drawerStack=[];drawerDeep=false;closeDrawerUI();
    history.replaceState(null,'',location.pathname+location.search)}
}

/* ---------- cart ---------- */
function saveCart(){return store.set('plato-cart',cart)}
function syncCartBtn(){const b=$('#dCart');if(!b||!current)return;const inC=cart.includes(current[0]);b.textContent=inC?t('inCart'):t('addCart');b.classList.toggle('in-cart',inC);b.setAttribute('aria-pressed',String(inC))}
function cartItems(){return cart.map(id=>byId.get(id)).filter(Boolean)}
function renderCart(){
  if(byId.size){const pruned=cart.filter(id=>byId.has(id));if(pruned.length!==cart.length){cart=pruned;saveCart()}}
  const items=cartItems();
  const cb=$('#cartBtn'); if(cb){const prev=cb.dataset.count;cb.dataset.count=items.length;cb.classList.toggle('has-items',items.length>0);cb.setAttribute('aria-label',t('cart')+' ('+fmt(items.length)+')');const c=$('#cartCount');if(c){c.hidden=items.length===0;c.textContent=fmt(items.length)}if(prev!==undefined&&+prev!==items.length&&!reduceMotion.matches){cb.classList.remove('bump');void cb.offsetWidth;cb.classList.add('bump')}}
  const list=$('#cartList'); if(!list)return;
  if($('#cartDrawer').hidden&&!pendingCartImport){unwatchImgs(list);list.innerHTML='';$('#cartTotals').innerHTML='';return}
  $('#cartEmpty').hidden=items.length>0;
  unwatchImgs(list); list.innerHTML='';
  for(const it of items){
    const row=document.createElement('div');row.className='cart-row';
    row.dataset.id=it[0];
    row.innerHTML=`<button type="button" class="cart-open"><span class="cart-thumb"><img crossorigin="anonymous" loading="lazy" decoding="async" alt="" ${it[8]?`class="anim anim-paused" data-anim-src="${esc(imgUrl(it))}"`:`src="${esc(thumbUrl(it,180))}" data-orig="${esc(imgUrl(it))}"`}></span><span class="cart-main"><strong>${esc(it[1])}</strong><small>${esc(typeNameDisplay(it))} · <bdi>#${esc(it[0])}</bdi></small><span class="price ${it[4]?'pips':''}">${priceLabel(it)}</span></span></button><button type="button" class="ghost small cart-remove" aria-label="${esc(t('remove'))}: ${esc(it[1])}">✕</button>`;
    list.appendChild(row); if(it[8])watchAnim(row);
  }
  const tt=totals(new Set(cart));
  $('#cartTotals').hidden=items.length===0;
  $('#cartTotals').innerHTML=items.length?`
    ${tt.c>0?`<div class="cart-total-row"><span><img class="curIcon" src="assets/coin.png" alt=""> ${t('total')} ${t('coins')}</span><strong>${fmt(tt.c)}</strong></div>`:''}
    ${tt.p>0?`<div class="cart-total-row"><span><img class="curIcon" src="assets/pip.png" alt=""> ${t('total')} ${t('pips')}</span><strong>${fmt(tt.p)}</strong></div>`:''}
    <p class="cart-note">${fmt(items.length)} ${itemWord(items.length)}</p>`:'';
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
function closeCartUI(){hideDrawer($('#cartDrawer'),()=>{if($('#drawer').hidden)document.body.style.overflow='';restoreLastFocus('#cartBtn')})}
let cartDeep=false;
function closeCart(){
  if($('#cartDrawer').hidden)return;
  if(history.state&&history.state.cart&&!cartDeep){history.back()} /* popstate closes cart */
  else{cartDeep=false;closeCartUI();history.replaceState({view:state.view},'',location.pathname+location.search)} /* deep #cart entry: close in place, no stale hash */
}
let pendingCartImport=null; /* preview only: recipient cart untouched until merge/replace */
function renderCartImport(){
  const box=$('#cartImport'); if(!box)return;
  if(!pendingCartImport){box.hidden=true;return}
  const {ids,dup,invalid}=pendingCartImport;
  const already=ids.filter(id=>cart.includes(id)).length;
  box.hidden=false;
  $('#cartImportTitle').textContent=t('cartImportTitle');
  $('#cartImportText').textContent=tp('cartImportText',ids.length,{n:fmt(ids.length),new:fmt(ids.length-already),already:fmt(already),
    dup:dup?t('cartImportDup',{n:fmt(dup)}):'',invalid:invalid?t('cartImportInvalid',{n:fmt(invalid)}):''});
  $('#cartImportList').innerHTML=ids.slice(0,200).map(id=>{const it=byId.get(id);return `<div class="cart-import-row"><strong>${esc(it[1])}</strong>${cart.includes(id)?`<span class="dup">${esc(t('alreadyInCart'))}</span>`:''}<span class="price ${it[4]?'pips':''}">${priceLabel(it)}</span></div>`}).join('')+(ids.length>200?`<div class="cart-import-row"><strong>${esc(t('cartImportMore',{n:fmt(ids.length-200)}))}</strong></div>`:'');
  $('#cartImportMerge').textContent=t('cartImportMerge');
  $('#cartImportReplace').textContent=t('cartImportReplace');
  $('#cartImportCancel').textContent=t('cartImportCancel');
}
function finishCartImport(mode){
  if(!pendingCartImport)return;
  const {ids}=pendingCartImport; pendingCartImport=null;
  let added=0,skipped=0;
  if(mode==='merge'){
    cart=latestCart();
    for(const id of ids){if(cart.includes(id))continue;if(cart.length>=CART_MAX){skipped++;continue}cart.push(id);added++}
    toast(tp('cartMerged',added,{added:fmt(added),skipped:skipped?t('cartSkipped',{n:fmt(skipped)}):''}));
  }else if(mode==='replace'){
    added=Math.min(ids.length,CART_MAX); skipped=ids.length-added; cart=ids.slice(0,CART_MAX);
    toast(tp('cartReplaced',added,{added:fmt(added),skipped:skipped?t('cartSkipped',{n:fmt(skipped)}):''}));
  }
  if(mode!=='cancel'){if(!saveCart())toast(t('saveFailed'));syncCartBtn();syncQuickAdd()}
  renderCart();
}
function loadCartFromHash(){
  if(!location.hash.startsWith('#cart='))return false;
  /* Length guard: a real cart link holds at most CART_MAX ids (under
     1.4k chars). Cap the work before decode/split so an absurd pasted
     hash cannot jank a phone; legit links are never touched. */
  let raw=''; try{raw=decodeURIComponent(location.hash.slice(6,6+16384))}catch{return false}
  const parts=raw.split(',').map(x=>toLatinDigits(x.trim())).filter(Boolean);
  const valid=parts.filter(id=>byId.has(id));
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

/* ---------- profile builder (rebuilt: real in-game assets) ----------
   Catalog previews are flat marketing images. The builder uses
   data/profile-assets.json (lazy-loaded only when the tab opens):
   transparent 350x350 frames with over/under layer, 150x105 9-slice
   chat bubbles with text colour, transparent badges, light banner
   previews. Joined to catalog ids, so prices stay attached. */
const PB_SLOTS=[['banner','Banner'],['frame','Frame'],['bubble','Chat Bubble'],['badge','Badge']];
const slotType={banner:'Banner',frame:'Frame',bubble:'Chat',badge:'Badge'};
const PB_PAGE=48;
let PB_ASSETS=null, pbAssetsPromise=null;
function loadPbAssets(){
  if(PB_ASSETS)return Promise.resolve(PB_ASSETS);
  if(!pbAssetsPromise)pbAssetsPromise=fetch('data/profile-assets.json')
    .then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})
    .then(d=>{PB_ASSETS=d&&typeof d==='object'&&!Array.isArray(d)
      &&['banner','frame','bubble','badge'].every(k=>!d[k]||(typeof d[k]==='object'&&!Array.isArray(d[k])))?d:null;return PB_ASSETS})
    .catch(e=>{pbAssetsPromise=null;dbg('profile assets fail '+(e&&e.message));return null});
  return pbAssetsPromise;
}
const PB_SAMPLE_BIOS={en:'Hey! This is my profile, what do you think?',fa:'سلام! این پروفایل منه، نظرت چیه؟',ar:'مرحبًا! هذا ملفي الشخصي، ما رأيك؟',es:'¡Hola! Este es mi perfil, ¿qué te parece?',fr:'Salut ! Voici mon profil, tu en penses quoi ?'};
const sampleBio=()=>PB_SAMPLE_BIOS[lang]||PB_SAMPLE_BIOS.en;
const STAR_SKINS=[['','Default',PB_GOLD_STAR,''],['fuzzy','Fuzzy Star','star_skins/iap_badge_fuzzystar_54x54.webp','70007'],['birthday','Birthday Star','star_skins/iap_badge_birthdaystar2_54x54.webp','70004'],['black','Black Star','star_skins/iap_badge_blackstar_54x54.webp','70001'],['og-gold','OG Gold Star','star_skins/iap_badge_oggoldstar_54x54.webp','70003'],['plato-blue','Plato Blue Star','star_skins/iap_badge_platobluestar2_54x54.webp','70005'],['verified','Verified Star','star_skins/iap_badge_verifiedstar_54x54.webp','70006']];
function starSkinItem(){
  const skin=STAR_SKINS.find(([k])=>k===profile.starskin); if(!skin||!skin[0])return null;
  return (skin[3]&&byId.get(skin[3]))||null;
}
let PB_COLORS=[['Default White',PB_DEFAULT_COLOR]]; let pbColorQuery='', pbColorsLoaded=false;
function loadPbColors(){
  if(pbColorsLoaded)return; pbColorsLoaded=true;
  fetch('data/id-colors.json').then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})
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
let pbActiveTab='banner';
const pbPools={};
function pbPool(slot){
  if(!pbPools[slot]){
    const typeIdx=DATA.types.indexOf(slotType[slot]);
    ensureNameRank();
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
const pbHistory=[];
let pbSharedView=false, pbSharedLeft=false, pbOwnBackup=null; /* viewing someone else's shared link: do not
  overwrite the visitor's own saved profile/user until they edit;
  leaving to the catalog and coming back restores their own set */
const pbAvatarRegistry=new Map(); let pbAvatarTokenSeq=0;
function pbAvatarToken(str){
  if(!str)return '';
  for(const [tok,val] of pbAvatarRegistry)if(val===str)return tok;
  const tok='av'+(++pbAvatarTokenSeq); pbAvatarRegistry.set(tok,str); return tok;
} /* snapshots hold a token, never another copy of a multi-MB GIF string */
function pbPruneAvatarRegistry(){
  const keep=new Set(pbHistory.map(x=>x&&x.pbAvatarToken).filter(Boolean));
  if(pbAvatar)keep.add(pbAvatarToken(pbAvatar));
  for(const tok of [...pbAvatarRegistry.keys()])if(!keep.has(tok))pbAvatarRegistry.delete(tok);
}
function pbSnapshot(){return{profile:JSON.parse(JSON.stringify(profile)),pbUser,pbAvatarToken:pbAvatarToken(pbAvatar)}}
function syncUndoBtn(){for(const id of ['#pbUndo','#pbUndoIdentity']){const b=$(id);if(b)b.disabled=!pbHistory.length||(id==='#pbUndoIdentity'&&pbSharedView)}}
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
  for(const sel of ['#pbAvatar','#pbAvatarClear','#pbStarSkinToggle','#pbColorToggle','#pbColorSearch',
      '#pbStarPicker button','#pbStarSkinPicker button','#pbColors button'])
    $$(sel).forEach(el=>{el.disabled=shared;if(shared)el.title=hint;else el.removeAttribute('title')});
  const undo=$('#pbUndoIdentity'); if(undo)undo.disabled=shared||!pbHistory.length;
  const label=document.querySelector('.filelabel');
  if(label){label.setAttribute('aria-disabled',String(shared));label.tabIndex=shared?-1:0;
    if(shared)label.title=hint;else label.removeAttribute('title')}
  if(shared)for(const [popId,toggleId] of [['pbColorPop','pbColorToggle'],['pbStarSkinPop','pbStarSkinToggle']]){
    const pop=document.getElementById(popId); if(pop)pop.hidden=true;
    document.getElementById(toggleId)?.setAttribute('aria-expanded','false')}
}
function pbCopyAndEdit(){
  if(!pbSharedView)return;
  pbSharedView=false; pbSharedLeft=false;
  pbHistory.length=0;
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
  let bytes=0; for(const v of pbAvatarRegistry.values())bytes+=v.length;
  while(bytes>8000000&&pbHistory.length>1){pbHistory.shift();pbPruneAvatarRegistry();
    bytes=0; for(const v of pbAvatarRegistry.values())bytes+=v.length}
  pbPruneAvatarRegistry(); syncUndoBtn();
}
function pbPushHistory(snap){pbHistory.push(snap||pbSnapshot());pbTrimHistory()}
function pbUndo(){
  const prev=pbHistory.pop(); if(!prev)return;
  try{const s=typeof prev==='string'?JSON.parse(prev):prev;profile=sanitizeProfile(s.profile);pbUser=('pbUser' in s?s.pbUser:pbUser);pbSharedView=false;pbSharedLeft=false;
    if('pbAvatarToken' in s)setPbAvatar(s.pbAvatarToken?(pbAvatarRegistry.get(s.pbAvatarToken)??pbAvatar):'');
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
  pbSharedView=false; pbSharedLeft=false; pbHistory.length=0; pbPruneAvatarRegistry();
  syncUndoBtn();
}
function pbSetSlot(slot,id,announce=true){
  if(pbGuardShared())return;
  if(!reduceMotion.matches){const c=$('#pbCard');if(c){c.classList.remove('pop');void c.offsetWidth;c.classList.add('pop')}}
  if(profile[slot]===id)return;
  pbPushHistory();
  profile[slot]=id;
  renderProfile();
  if(announce&&id&&byId.get(id))toast(t('applied',{name:byId.get(id)[1]}));
}
function pbParams(shared){
  const o=shared?{share:1}:{}; for(const [k] of PB_SLOTS) if(profile[k]&&!(k==='badge'&&profile[k]===PB_DEFAULT_BADGE))o[k]=profile[k];
  if(pbUser&&pbUser!==PB_DEFAULT_USER)o.user=pbUser;
  if(profile.stars!==5)o.stars=profile.stars;
  if(profile.starskin)o.starskin=profile.starskin;
  if(profile.bio)o.bio=profile.bio;
  if(profile.color&&String(profile.color).toLowerCase()!==PB_DEFAULT_COLOR)o.color=profile.color;
  if(profile.colorName&&profile.colorName!=='Default White')o.cname=profile.colorName;

  return new URLSearchParams(o).toString();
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
  return canvas;
}
function drawNineSlice(x,img,dx,dy,dw,dh){
  const c=makeBubbleCanvas(img); if(!c)return;
  x.drawImage(c,dx,dy,dw,dh);
}
let pbBubbleImg=null, pbBubbleSrc='', pbBubbleCanvas=null, pbBubbleCanvasSrc='', pbBubblePaintedSrc='';
function renderPbBubble(){
  const bubble=byId.get(profile.bubble);
  const box=$('#pbBubble'), cv=$('#pbBubbleCanvas'), txt=$('#pbBioText');
  if(!box||!cv||!txt)return;
  txt.textContent=profile.bio||sampleBio();
  const a=bubble?pbAsset('bubble',bubble[0]):null;
  const mini=$('#pbMiniBubble'), miniSrc=a?cdn(a[1]||a[0]):'';
  if(mini&&mini.dataset.src!==miniSrc){mini.dataset.src=miniSrc;mini.innerHTML=a?`<img class="pb2-mini-bubble" src="${esc(miniSrc)}" alt="" title="${esc(bubble[1])}">`:''}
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
    pbBubblePaintedSrc=src;
  };
  if(pbBubbleSrc===src&&pbBubbleImg){paint();return}
  pbBubbleSrc=src; pbBubbleImg=null; pbBubblePaintedSrc='';
  const im=new Image(); im.crossOrigin='anonymous';
  im.onload=()=>{if(pbBubbleSrc===src){pbBubbleImg=im;(im.decode?im.decode().catch(()=>{}):Promise.resolve()).then(()=>requestAnimationFrame(paint))}};
  im.onerror=()=>{if(pbBubbleSrc===src){box.classList.remove('has-art');txt.style.color=''}};
  im.src=src;
}
/* No ResizeObserver: the 9-slice canvas size comes from the source
   image alone (natural + 900x100) and CSS scales it, so box resizes
   never needed a rebuild. */
/* --- slot tabs: one panel at a time, preview stays in view --- */
let pbTabJustChanged=false;
function setPbTab(tab){
  if(tab!==pbActiveTab)pbTabJustChanged=true;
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
function movePbPill(){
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
  if(pill._pbPillAnim){pill._pbPillAnim.cancel();pill._pbPillAnim=null}
  pill.style.width=w+'px';pill.style.height=h+'px';
  pill.style.transform=`translate3d(${x}px,${y}px,0)`;
  pill.dataset.x=x;pill.dataset.y=y;pill.dataset.w=w;pill.dataset.h=h;pill.dataset.ready='1';
  if(first||matchMedia('(prefers-reduced-motion: reduce)').matches||!Number.isFinite(px))return;
  const anim=pill.animate([
    {transform:`translate3d(${px}px,${py}px,0) scale(${pw/w},${ph/h})`},
    {transform:`translate3d(${x}px,${y}px,0) scale(1,1)`}
  ],{duration:380,easing:'cubic-bezier(.22,1,.36,1)'});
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
let pbCompact=false,pbCompactTick=false;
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
  const on=state.view==='profile'&&innerWidth<=860&&(pbCompact?scrollY>120:scrollY>175);
  if(on===pbCompact)return;
  /* Smooth both ways, no jump (owner): the tab buttons + gold pill
     FLIP from their current visual spots to the new layout in 340ms.
     Tools fade/slide (scaling them would distort the sort label).
     No spacer is kept inside the picker for the tools that move into
     the compact bar: that spacer was the empty box above the item
     count. Instead the count line is anchored across the toggle and
     scroll is adjusted by its exact shift (scroll anchoring already
     does this in some browsers; then the measured shift is zero).
     The 55px hysteresis exceeds the shift, so the adjustment cannot
     toggle straight back. Reduced motion and desktop stay instant.
     Text jitter root fix (owner phone): one motion clock only. The
     tab strip layout itself never transitions, the active tab is
     scrolled into place instantly before measuring, FLIP offsets are
     whole pixels on their own layer, and the tools only fade. Before,
     layout transition + smooth tab scroll + fractional transforms
     stacked and the labels shimmered a fraction of a pixel a frame. */
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const btns=$$('.pb2-tabs button');
  const pill=document.querySelector('.pb-pill');
  const before=reduce?null:new Map([...btns,...(pill?[pill]:[])].map(el=>[el,el.getBoundingClientRect()]));
  const labelBefore=reduce?null:new Map(btns.map(b=>[b,b.querySelector('.pb-tab-label')?.getBoundingClientRect()]));
  /* v249: anchor on the results grid, not the count line. The count
     hides in compact (it rested half-clipped under the glass bar in
     owner video), so anchoring on it kept that clipped position. */
  const anchor=document.querySelector(`[data-picker="${pbActiveTab}"] .pb2-results`);
  const anchorTop=anchor&&anchor.offsetParent!==null?anchor.getBoundingClientRect().top:null;
  const navBefore=document.querySelector('.pb2-tabs')?.getBoundingClientRect();
  pbCompact=on;document.body.classList.toggle('pb-compact',on);syncPbBar();
  if(anchorTop!==null){const shift=anchor.getBoundingClientRect().top-anchorTop;
    if(Math.abs(shift)>.5)scrollBy(0,Math.round(shift))}
  /* Never rest with the first row or the count half under the sticky
     stack after a toggle: if it lands in the clipped band, settle it
     fully below the bar (compact) or below the tools (expanded). */
  if(on){const bar=document.querySelector('.pb-bar'),res=anchor;
    if(bar&&res){const bb=bar.getBoundingClientRect().bottom,rt=res.getBoundingClientRect().top;
      if(rt<bb+10&&rt>bb-70)scrollBy(0,Math.max(Math.round(rt-(bb+10)),126-scrollY))}}
  else{const tools=document.querySelector(`[data-picker="${pbActiveTab}"] .pb2-picker-tools`);
    const cnt=document.querySelector(`[data-picker="${pbActiveTab}"] .pb2-count`);
    if(tools&&cnt&&cnt.offsetParent!==null){const tb=tools.getBoundingClientRect().bottom,ct=cnt.getBoundingClientRect().top;
      if(ct<tb+10&&ct>tb-70)scrollBy(0,Math.round(ct-(tb+10)))}}
  if(!on)$$('.pb2-picker-tools.search-open').forEach(x=>x.classList.remove('search-open'));
  if(on)scrollActivePbTab(true);
  movePbPill();
  if(before){
    const opt={duration:380,easing:'cubic-bezier(.45,0,.2,1)'}; /* gentle start: fast-start easing displaced labels ~10px in frame one */
    for(const [el,r0] of before){
      /* Cancel first, then measure: measuring with a previous FLIP
         still applied made the offset wrong and the cancel snapped
         the label, the micro displacement on direction reversal. */
      el.getAnimations().forEach(a=>a.cancel());
      const r1=el.getBoundingClientRect(),dx=Math.round(r0.left-r1.left),dy=Math.round(r0.top-r1.top);
      /* v249 ghost fix: a button hidden in the compact strip (Chat
         Bubble, Badge, Your set) must not FLIP-travel across the
         visible tabs and tools, stacking its label over Frame.
         Hidden on either side of the toggle means fade in place. */
      if(el!==pill&&navBefore){
        const navNow=document.querySelector('.pb2-tabs')?.getBoundingClientRect();
        const seen=(r,n)=>n&&r.right>n.left+4&&r.left<n.right-4&&r.bottom>n.top+4&&r.top<n.bottom-4;
        if(!seen(r0,navBefore)||!seen(r1,navNow)){
          el.animate([{opacity:0},{opacity:1}],opt);continue;
        }
      }
      const label=el.querySelector?.('.pb-tab-label'),lr0=labelBefore?.get(el);
      let lx=0,ly=0;
      if(label&&lr0){label.getAnimations().forEach(a=>a.cancel());
        const lr1=label.getBoundingClientRect();
        lx=Math.round((lr0.left+lr0.width/2)-(lr1.left+lr1.width/2))-dx;
        ly=Math.round((lr0.top+lr0.height/2)-(lr1.top+lr1.height/2))-dy}
      if(Math.abs(dx)<.5&&Math.abs(dy)<.5&&Math.abs(lx)<.5&&Math.abs(ly)<.5)continue;
      el.style.willChange='transform';
      const anim=el===pill
        ? el.animate([{transform:`translate3d(${Math.round(parseFloat(pill.dataset.x||0))+dx}px,${Math.round(parseFloat(pill.dataset.y||0))+dy}px,0)`},
                      {transform:`translate3d(${Math.round(parseFloat(pill.dataset.x||0))}px,${Math.round(parseFloat(pill.dataset.y||0))}px,0)`}],opt)
        : el.animate([{transform:`translate3d(${dx}px,${dy}px,0)`},{transform:'translate3d(0,0,0)'}],opt);
      const done=()=>{el.style.willChange=''};
      anim.onfinish=done;anim.oncancel=done;
      /* Label centre travels the full old-to-new distance: button
         width changes between layouts, so translating the box alone
         left the centred text jumping half the width change in one
         frame (the micro displacement). The label gets the rest. */
      if(label&&(Math.abs(lx)>.5||Math.abs(ly)>.5)){label.style.willChange='transform';
          const la=label.animate([{transform:`translate3d(${lx}px,${ly}px,0)`},{transform:'translate3d(0,0,0)'}],opt);
          const ldone=()=>{label.style.willChange=''};la.onfinish=ldone;la.oncancel=ldone}
    }
    const tools=document.querySelector('.pb-bar .pb2-picker-tools')||document.querySelector(`[data-picker="${pbActiveTab}"] .pb2-picker-tools`);
    if(tools&&tools.offsetParent!==null)tools.animate(
      [{opacity:.72},{opacity:1}],opt);
    const bar=document.querySelector('.pb-bar');
    if(on&&bar)bar.animate(
      [{backgroundColor:'rgba(16,16,20,.62)',borderColor:'rgba(255,255,255,.06)'},
       {backgroundColor:'rgba(14,15,22,.90)',borderColor:'rgba(255,255,255,.18)'}],opt);
  }
}
addEventListener('scroll',()=>{if(pbCompactTick)return;pbCompactTick=true;requestAnimationFrame(()=>{pbCompactTick=false;updatePbCompact()})},{passive:true});
addEventListener('resize',()=>requestAnimationFrame(updatePbCompact),{passive:true});
/* Header pill (owner fast-switch check): motion starts in the same
   frame as the tap, from wherever the pill visually is right now,
   transform-only WAAPI at 260ms. Rapid taps retarget from the
   current frame instead of queueing behind a .38s CSS transition
   that started after the heavy view render, so the pill never sits
   on the wrong tab. Dark overlay labels share the exact same
   animation clock, readable in every frame. */
function moveTopPill(){
  const nav=document.querySelector('.topbar .tabs'),act=nav&&nav.querySelector('.tab.active');
  if(!nav||!act||!act.offsetWidth)return;
  let pill=nav.querySelector('.top-pill');
  if(!pill){pill=document.createElement('span');pill.className='top-pill';pill.setAttribute('aria-hidden','true');nav.prepend(pill)}
  let ov=nav.querySelector('.top-pill-text');
  if(!ov){ov=document.createElement('span');ov.className='top-pill-text';ov.setAttribute('aria-hidden','true');ov.innerHTML='<span class="top-pill-text-inner"></span>';nav.appendChild(ov)}
  const inner=ov.querySelector('.top-pill-text-inner');
  const tabs=[...nav.querySelectorAll('.tab')];
  if(inner.children.length!==tabs.length)inner.innerHTML=tabs.map(()=>'<span></span>').join('');
  tabs.forEach((tb,i)=>{const sp=inner.children[i],cs=getComputedStyle(tb);
    sp.textContent=tb.textContent;
    sp.style.cssText=`left:${tb.offsetLeft}px;top:${tb.offsetTop}px;width:${tb.offsetWidth}px;height:${tb.offsetHeight}px;font-size:${cs.fontSize};font-weight:${cs.fontWeight};font-family:${cs.fontFamily};letter-spacing:${cs.letterSpacing}`});
  const nr=nav.getBoundingClientRect(),ar=act.getBoundingClientRect();
  const x=ar.left-nr.left-nav.clientLeft+nav.scrollLeft,y=act.offsetTop;
  const w=act.offsetWidth,h=act.offsetHeight;
  if(w<40||h<20)return; /* never size the pill from a collapsed mid-morph tab */
  const first=!pill.dataset.ready;
  const targetKey=[x,y,w,h].map(n=>Math.round(n*10)/10).join(',');
  if(pill._topAnim&&pill.dataset.target===targetKey)return; /* rAF recheck must not restart and lag the pill */
  pill.dataset.target=targetKey;
  const pr=pill.getBoundingClientRect();
  const fromX=pr.left-nr.left-nav.clientLeft+nav.scrollLeft,fromY=pr.top-nr.top-nav.clientTop;
  const fromW=pr.width,fromH=pr.height;
  if(pill._topAnim){pill._topAnim.cancel();pill._topAnim=null}
  if(ov._topAnim){ov._topAnim.cancel();ov._topAnim=null}
  if(inner._topAnim){inner._topAnim.cancel();inner._topAnim=null}
  pill.style.width=w+'px';pill.style.height=h+'px';
  pill.style.transform=`translate3d(${x}px,${y}px,0)`;
  /* Dark labels ride inside a pill-sized clipping box with the exact
     same transform animation as the white pill. The old separate
     clip-path animation lagged the transform, leaving white text on
     the white pill unreadable mid-glide. Inner layer counter-moves
     so labels stay fixed to their tabs and never distort. */
  ov.style.width=w+'px';ov.style.height=h+'px';
  ov.style.transform=`translate3d(${x}px,${y}px,0)`;
  inner.style.width=nav.clientWidth+'px';inner.style.height=nav.clientHeight+'px';
  inner.style.transform=`translate3d(${-x}px,${-y}px,0)`;
  pill.dataset.ready='1';
  if(first||matchMedia('(prefers-reduced-motion: reduce)').matches||!pill.animate)return;
  if(Math.abs(fromX-x)<.5&&Math.abs(fromY-y)<.5&&Math.abs(fromW-w)<.5)return;
  const opt={duration:420,easing:'cubic-bezier(.25,.1,.25,1)'}; /* owner: slower, smooth glide */
  pill._topAnim=pill.animate([
    {transform:`translate3d(${fromX}px,${fromY}px,0) scale(${fromW/w},${fromH/h})`},
    {transform:`translate3d(${x}px,${y}px,0) scale(1,1)`}],opt);
  ov._topAnim=ov.animate([
    {transform:`translate3d(${fromX}px,${fromY}px,0) scale(${fromW/w},${fromH/h})`},
    {transform:`translate3d(${x}px,${y}px,0) scale(1,1)`}],opt);
  inner._topAnim=inner.animate([
    {transform:`translate3d(${-fromX/(fromW/w)}px,${-fromY/(fromH/h)}px,0) scale(${w/fromW},${h/fromH})`},
    {transform:`translate3d(${-x}px,${-y}px,0) scale(1,1)`}],opt);
}
addEventListener('resize',()=>requestAnimationFrame(moveTopPill),{passive:true});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>requestAnimationFrame(moveTopPill));
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(state.view==='profile')requestAnimationFrame(movePbPill)});
function syncPbTabs(){
  /* v249: swapping picker panels can snap scroll to top in Chrome
     when the outgoing tall panel hides before the incoming one is
     measured. Capture and restore around the swap; the settle
     below then makes the only intentional scroll change. */
  const tabScrollY=pbTabJustChanged?scrollY:null;
  document.body.classList.toggle('pb-no-tools',!['banner','frame','bubble','badge'].includes(pbActiveTab));
  $$('[data-pb-tab]').forEach(b=>{
    const on=b.dataset.pbTab===pbActiveTab;
    b.classList.toggle('active',on); b.setAttribute('aria-selected',String(on)); b.tabIndex=on?0:-1;
    if(!b.id)b.id='pb-tab-'+b.dataset.pbTab;
    const panel=document.querySelector(`[data-pb-panel="${b.dataset.pbTab}"]`);
    if(panel){if(!panel.id)panel.id='pb-panel-'+b.dataset.pbTab;b.setAttribute('aria-controls',panel.id);panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',b.id)}
  });
  requestAnimationFrame(()=>{movePbPill();if(pbCompact)scrollActivePbTab()});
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
  if(pbTabJustChanged){
    pbTabJustChanged=false;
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
/* --- pickers (only the open slot renders; windowed DOM, cap ~160) --- */
let pbLoadMoreIO=null;
function buildPbPickers(){
  const host=$('#pbPickers'); if(!host||(host.dataset.built&&host.dataset.lang===lang))return;
  host.dataset.built=1; host.dataset.lang=lang;
  unwatchImgs(host);
  document.querySelectorAll('.pb-bar .pb2-picker-tools').forEach(x=>x.remove()); /* v249: tools moved into bar survive host rebuild and duplicate */
  if(pbLoadMoreIO){pbLoadMoreIO.disconnect();pbLoadMoreIO=null} /* previous build's observer leaked on language switch */
  host.innerHTML=PB_SLOTS.map(([slot,label])=>`
    <section class="pb2-picker pb2-panel" data-picker="${slot}" data-pb-panel="${slot}" ${slot===pbActiveTab?'':'hidden'}>
      <div class="pb2-picker-body" ${slot===pbOpenSlot?'':'hidden'}>
        <div class="pb2-picker-tools">
          <button type="button" class="pb2-search-toggle" data-slot="${slot}" aria-label="${esc(t({banner:'searchBanner',frame:'searchFrame',bubble:'searchBubble',badge:'searchBadge'}[slot]))}" aria-expanded="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg></button>
          <input type="search" maxlength="200" class="pb2-search" data-slot="${slot}" value="${esc(pbQuery[slot]||'')}" placeholder="${esc(t({banner:'searchBanner',frame:'searchFrame',bubble:'searchBubble',badge:'searchBadge'}[slot]))}" aria-label="${esc(label)}" autocomplete="off">
          <button type="button" class="pb2-search-close" data-slot="${slot}" aria-label="${esc(t('close'))}">✕</button>
          <select class="pb2-sort" data-slot="${slot}" aria-label="${esc(t('sort'))} ${esc(label)}">
            
            <option value="new" ${pbSort[slot]==='new'?'selected':''}>${t('sortNew')}</option>
            <option value="price-desc" ${pbSort[slot]==='price-desc'?'selected':''}>${t('sortPriceDesc')}</option>
            <option value="price-asc" ${pbSort[slot]==='price-asc'?'selected':''}>${t('sortPriceAsc')}</option>
            <option value="name" ${pbSort[slot]==='name'?'selected':''}>${t('sortName')}</option>
            <option value="name-desc" ${pbSort[slot]==='name-desc'?'selected':''}>${t('sortNameDesc')}</option>
          </select>
          <button type="button" class="ghost small pb2-shuffle" data-slot="${slot}" aria-label="${esc(t('shuffle'))} ${esc(label)}"><span class="pb2-shuffle-icon" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg></span><span class="pb2-shuffle-label">${t('shuffle')}</span></button>
        </div>
        <div class="pb2-count" id="count-${slot}"></div>
        <div class="pb2-results" id="results-${slot}"></div><button type="button" class="ghost pb2-loadmore" id="more-${slot}" hidden></button>
      </div>
    </section>`).join('');
  let deb;
  host.querySelectorAll('.pb2-search').forEach(inp=>inp.addEventListener('input',()=>{
    clearTimeout(deb);
    deb=setTimeout(()=>{pbQuery[inp.dataset.slot]=inp.value;pbShown[inp.dataset.slot]=PB_PAGE;pbStart[inp.dataset.slot]=0;const r=$('#results-'+inp.dataset.slot);if(r){r.scrollTop=0;r.style.paddingTop='0px'}renderPicker(inp.dataset.slot)},130);
  }));
  host.querySelectorAll('.pb2-sort').forEach(sel=>sel.addEventListener('change',()=>{pbSort[sel.dataset.slot]=sel.value;pbShown[sel.dataset.slot]=PB_PAGE;pbStart[sel.dataset.slot]=0;renderPicker(sel.dataset.slot);syncSortWidths();sel.blur()}));
  host.querySelectorAll('.pb2-shuffle').forEach(b=>b.addEventListener('click',()=>randomSlot(b.dataset.slot)));
  syncSortWidths();
  host.querySelectorAll('.pb2-search-toggle').forEach(b=>b.addEventListener('click',()=>{
    const tools=b.closest('.pb2-picker-tools'),inp=tools.querySelector('.pb2-search');
    tools.classList.add('search-open');b.setAttribute('aria-expanded','true');inp.focus();
  }));
  host.querySelectorAll('.pb2-search-close').forEach(b=>b.addEventListener('click',()=>{
    const tools=b.closest('.pb2-picker-tools'),inp=tools.querySelector('.pb2-search');
    if(inp.value){inp.value='';inp.dispatchEvent(new Event('input',{bubbles:true}))}
    tools.classList.remove('search-open');tools.querySelector('.pb2-search-toggle').setAttribute('aria-expanded','false');
    tools.querySelector('.pb2-search-toggle').focus();
  }));
  host.querySelectorAll('.pb2-search').forEach(inp=>inp.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&inp.closest('.pb2-picker-tools').classList.contains('search-open'))
      inp.closest('.pb2-picker-tools').querySelector('.pb2-search-close').click();
  }));
  host.querySelectorAll('.pb2-loadmore').forEach(b=>b.addEventListener('click',()=>appendPicker(b.id.slice(5))));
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
function pbTile(slot,it){
  const thumb=pbThumb(slot,it), animated=it[8]||thumb.includes('_anim');
  return `<button type="button" class="pb2-item ${profile[slot]===it[0]?'selected':''}" data-slot="${slot}" data-id="${esc(it[0])}" title="${esc(it[1])}" aria-pressed="${profile[slot]===it[0]}">
    <span class="pb2-thumb pb2-thumb-${slot}"><img crossorigin="anonymous" loading="lazy" decoding="async" ${animated?`class="anim anim-paused" data-anim-src="${esc(thumb)}"`:`src="${esc(weserv(thumb,360))}" data-orig="${esc(thumb)}"`} alt="">${animated?'<em class="pb2-video">VIDEO</em>':''}</span>
    <span class="pb2-item-name" style="--fit:${titleTier(it[1])}px">${esc(it[1])}</span>${it[5]&1?'<em class="pb2-new">'+t('flagNew')+'</em>':''}
    <span class="pb2-item-price ${it[4]?'pips':''}">${priceLabel(it,true)}</span></button>`;
}
function pbBindTiles(box){if(box.dataset.delegated)return;box.dataset.delegated=1;box.addEventListener('click',e=>{const b=e.target.closest('.pb2-item');if(!b||!box.contains(b))return;const slot=b.dataset.slot,id=b.dataset.id;if(profile[slot]===id){pbSetSlot(slot,'',false);const it=byId.get(id);toast(it?t('removedToast',{name:it[1]}):t('slotCleared'))}else pbSetSlot(slot,id)})}
const pbListCache=new Map();
function pbPickerList(slot){
  const cacheKey=slot+'|'+(pbQuery[slot]||'')+'|'+pbSort[slot]+'|'+(PB_ASSETS?1:0);
  const cached=pbListCache.get(cacheKey);
  if(cached){pbListCache.delete(cacheKey);pbListCache.set(cacheKey,cached);return cached}
  const pool=pbPool(slot), raw=(pbQuery[slot]||'').trim(), q=norm(faQueryToEn(raw));
  let list;
  if(raw&&!q)list=[]; /* non-Latin query with no mapping: no results, not the whole pool */
  else if(!q)list=pool.map(it=>[0,it]);
  else{
    list=pool.map(it=>[score(it,q,false),it]).filter(x=>x[0]>=0);
    if(list.length<10)list=pool.map(it=>[score(it,q,true),it]).filter(x=>x[0]>=0);
  }
  if(pbSort[slot]==='price-asc'||pbSort[slot]==='price-desc')
    for(const x of list)x[2]=priceValue(x[1]);
  const priceCmp=dir=>(a,b)=>{const va=a[2],vb=b[2];if(va===null&&vb===null)return nameCmp(a[1],b[1]);if(va===null)return 1;if(vb===null)return -1;return dir*(va-vb)||nameCmp(a[1],b[1])};
  const by={'price-asc':priceCmp(1),
    'price-desc':priceCmp(-1),
    'name':(a,b)=>nameCmp(a[1],b[1]),
    'name-desc':(a,b)=>nameCmp(b[1],a[1]),
    /* New: this week's drop (flag bit 1) first, then search score, then
       discounted, then name. No per-item date exists in the data. */
    'new':(a,b)=>((b[1][5]&1)-(a[1][5]&1))||b[0]-a[0]||((b[1][5]&2)-(a[1][5]&2))||nameCmp(a[1],b[1])};
  ensureNameRank(); /* 'new' tie-breaks by name too */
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
function prependPicker(slot){
  const box=$('#results-'+slot), list=pbLists[slot];
  if(!box||!list||slot!==pbOpenSlot||pbStart[slot]<=0)return;
  const cols=colsOf(box);
  const batch=Math.min(Math.ceil(PB_PAGE/cols)*cols,pbStart[slot]);
  const anchor=box.children[0], before=anchor?anchor.offsetTop:0;
  box.insertAdjacentHTML('afterbegin',list.slice(pbStart[slot]-batch,pbStart[slot]).map(it=>pbTile(slot,it)).join(''));
  pbStart[slot]-=batch;
  if(anchor)box.style.paddingTop=Math.max(0,parseFloat(box.style.paddingTop||0)-(anchor.offsetTop-before))+'px';
  if(pbStart[slot]===0)box.style.paddingTop='0px';
  pbBindTiles(box); watchAnim(box);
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
    pbUpdateCount(slot); return;
  }
  const list=pbPickerList(slot); pbLists[slot]=list;
  box.dataset.sig=sig;
  const show=list.slice(pbStart[slot],pbShown[slot]);
  unwatchImgs(box);
  box.innerHTML=show.length?show.map(it=>pbTile(slot,it)).join(''):`<div class="pb2-no-results">${t('noResults')}</div>`;
  pbBindTiles(box); watchAnim(box); pbUpdateCount(slot);
}
function appendPicker(slot){
  const box=$('#results-'+slot), list=pbLists[slot];
  if(!box||!list||slot!==pbOpenSlot||pbShown[slot]>=list.length)return;
  const from=pbShown[slot]; pbShown[slot]=Math.min(list.length,from+PB_PAGE);
  box.insertAdjacentHTML('beforeend',list.slice(from,pbShown[slot]).map(it=>pbTile(slot,it)).join(''));
  capPickerTop(slot); /* DOM cap: top rows become padding, prepend rebuilds them */
  box.dataset.sig=pbPickerSig(slot);
  pbBindTiles(box); watchAnim(box); pbUpdateCount(slot);
}
function renderPbIdentity(){
  const ac=$('#pbAvatarClear'); if(ac)ac.hidden=!pbAvatar||pbSharedView;
  const stars=Number.isFinite(+profile.stars)&&profile.stars!==null&&profile.stars!==''?Math.max(0,Math.min(5,Math.round(+profile.stars))):5; profile.stars=stars;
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
      starsEl0.innerHTML=Array.from({length:5},(_,i)=>`<img class="pb2-starskin-img" style="--i:${i}" alt="">`).join('');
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
      starPicker.innerHTML=[0,1,2,3,4,5].map(n=>`<button type="button" class="pb2-star-btn ${n===stars?'active':''}" data-stars="${n}" role="radio" aria-checked="${n===stars}" aria-label="${n} ${t('stars')}"><span class="pb2-star-preview">${n===0?`<span class="pb2-star-none">${t('none')}</span>`:Array.from({length:n},(_,i)=>`<img style="--i:${i}" src="${esc(cdn(starUri))}" alt="">`).join('')}</span><span class="pb2-star-count">${n}</span></button>`).join('');
      starPicker.querySelectorAll('.pb2-star-btn').forEach(b=>b.onclick=()=>{const n=+b.dataset.stars;if(n===profile.stars||pbGuardShared())return;pbPushHistory();profile.stars=n;renderProfile()});
    }else{
      starPicker.querySelectorAll('.pb2-star-btn').forEach(b=>{
        const on=+b.dataset.stars===stars;
        b.classList.toggle('active',on); b.setAttribute('aria-checked',String(on));
      });
    }
  }
  const skinPicker=$('#pbStarSkinPicker');
  if(skinPicker){
    /* Rebuild only on language change; rebuilding on every star-count
       click stole frames from the star animation. */
    if(skinPicker.dataset.sig!==lang||!skinPicker.children.length){
      skinPicker.dataset.sig=lang;
      skinPicker.innerHTML=STAR_SKINS.map(([k,name,uri])=>`<button type="button" class="pb2-starskin-btn ${profile.starskin===k?'active':''}" data-starskin="${k}" role="radio" aria-checked="${profile.starskin===k}" title="${esc(name)}">${uri?`<img src="${cdn(uri)}" alt="">`:'<span class="pb2-default-star">★</span>'}<span>${k===''?t('defaultSkin'):esc(name)}</span></button>`).join('');
      skinPicker.querySelectorAll('.pb2-starskin-btn').forEach(b=>b.onclick=e=>{e.stopPropagation();if(b.dataset.starskin!==profile.starskin&&!pbGuardShared()){pbPushHistory();profile.starskin=b.dataset.starskin;renderProfile()}const pop=$('#pbStarSkinPop');if(pop)pop.hidden=true;const tg=$('#pbStarSkinToggle');tg?.setAttribute('aria-expanded','false');tg?.focus({preventScroll:true})});
    }else{
      skinPicker.querySelectorAll('.pb2-starskin-btn').forEach(b=>{
        const on=b.dataset.starskin===profile.starskin;
        b.classList.toggle('active',on); b.setAttribute('aria-checked',String(on));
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
  const colorName=$('#pbColorName'); if(colorName){colorName.textContent=cur?(cur[0].includes(' - ')?cur[0].split(' - ').slice(1).join(' - '):cur[0]):(profile.color||PB_DEFAULT_COLOR);colorName.title=cur?cur[0]:''}
  const colorHex=$('#pbColorHex'); if(colorHex)colorHex.textContent=curColor;
  const sw=$('#pbColorSwatch'); if(sw)sw.style.background=profile.color||PB_DEFAULT_COLOR;
  const starsEl=$('#pbStars'); if(starsEl)starsEl.setAttribute('aria-label',stars+' '+t('stars'));
  $('#pbName').textContent=pbUser||PB_DEFAULT_USER;
  $('#pbName').style.color=profile.color||PB_DEFAULT_COLOR;
  const un=$('#pbUsername'); if(un&&document.activeElement!==un)un.value=pbUser||'';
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
  const apply=()=>{if(pbArtTokens.get(el)===token){el.innerHTML=html;watchAnim(el)}};
  const urls=(srcs||[]).filter(Boolean);
  if(!urls.length||!el.querySelector('img')){apply();return}
  Promise.all(urls.map(u=>new Promise(res=>{
    const im=new Image();
    im.onload=()=>{(im.decode?im.decode().catch(()=>{}):Promise.resolve()).then(res)};
    im.onerror=res; im.src=u;
  }))).then(apply);
}
function renderProfile(){
  if(!DATA)return;
  buildPbPickers();
  const tt={c:0,p:0};
  for(const [key] of PB_SLOTS)addItemToTotals(tt,byId.get(profile[key]));
  const skinItem=starSkinItem(); if(profile.stars>0)addItemToTotals(tt,skinItem);
  let c=tt.c,p=tt.p;
  const setValHtml=`${t('setValue')} <img class="curIcon" src="assets/coin.png" alt=""> ${fmt(c)} · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(p)}`;const pill=$('#pbSetValuePill');if(pill)pill.innerHTML=setValHtml;
  const banner=byId.get(profile.banner), frame=byId.get(profile.frame), badge=byId.get(profile.badge);
  const bannerAsset=banner?pbAsset('banner',banner[0]):null;
  const bannerSig=banner?banner[0]+'|'+(bannerAsset?cdn(bannerAsset[0]):imgUrl(banner)):'none|'+lang;
  if(bannerSig!==lastBannerSig){ /* rewriting innerHTML restarted animated banner/frame (GIF avatar included) on every render */
    lastBannerSig=bannerSig;
    pbSwapArt($('#pbBanner'),banner
      ?`<img ${banner[8]?`class="anim anim-paused" data-anim-src="${esc(bannerAsset?cdn(bannerAsset[0]):imgUrl(banner))}"`:''} ${banner[8]?'':`src="${esc(bannerAsset?cdn(bannerAsset[0]):imgUrl(banner))}"`} alt="${esc(banner[1])}">`
      :`<span>${t('banner')}</span>`,banner?[bannerAsset?cdn(bannerAsset[0]):imgUrl(banner)]:[]);
  }
  const frameAsset=frame?pbAsset('frame',frame[0]):null;
  const layer=frameAsset?(frameAsset[2]||'over'):'over';
  const frameSig=(frame?frame[0]+'|'+(frameAsset?cdn(frameAsset[0]):imgUrl(frame))+'|'+layer:'none')+'|avatar:'+(pbSharedView?'shared-default':pbAvatarVer);
  if(frameSig!==lastFrameSig){
    lastFrameSig=frameSig;
    const avatarHtml=`<img class="pb2-avatarImg" src="${esc(pbEffectiveAvatar()||PB_DEFAULT_AVATAR)}" alt="">`;
    const frameHtml=frame?`<img class="pb2-frameImg" src="${esc(frameAsset?cdn(frameAsset[0]):imgUrl(frame))}" alt="${esc(frame[1])}">`:'';
    pbSwapArt($('#pbFrame'),layer==='under'?frameHtml+avatarHtml:avatarHtml+frameHtml,
      [frame?(frameAsset?cdn(frameAsset[0]):imgUrl(frame)):'',pbEffectiveAvatar()||PB_DEFAULT_AVATAR]);
  }
  const badgeAsset=badge?pbAsset('badge',badge[0]):null;
  const badgeSig=badge?badge[0]+'|'+(badgeAsset?cdn(badgeAsset[0]):imgUrl(badge)):'none';
  if(badgeSig!==lastBadgeSig){
    lastBadgeSig=badgeSig;
    pbSwapArt($('#pbBadgeArt'),badge
      ?`<img class="pb2-badgeImg" src="${esc(badgeAsset?cdn(badgeAsset[0]):imgUrl(badge))}" alt="${esc(badge[1])}" title="${esc(badge[1])}">`:'',
      badge?[badgeAsset?cdn(badgeAsset[0]):imgUrl(badge)]:[]);
  }
  watchAnim($('#pbBanner'));
  renderPbIdentity();
  renderPbBubble();
  syncPbTabs();
  $('#pbSummary').innerHTML=PB_SLOTS.map(([key])=>{
    const it=byId.get(profile[key]);
    return `<div class="pb2-summary-row"><span>${t({banner:'banner',frame:'frame',bubble:'chatBubble',badge:'badge'}[key])}</span><strong>${it?esc(it[1]):t('none')}</strong><span class="${it&&it[4]?'pips':''}">${it?priceLabel(it):''}</span>${it?`<button type="button" class="pb2-clear-slot" data-slot="${key}" aria-label="${esc(t('remove'))}: ${esc(it[1])}">✕</button>`:'<span></span>'}</div>`;
  }).join('')+(profile.starskin&&skinItem?`<div class="pb2-summary-row"><span>${t('starSkin')}</span><strong>${esc(skinItem[1])}</strong><span class="${skinItem[4]?'pips':''}">${priceLabel(skinItem)}</span><span></span></div>`:'')+`<div class="pb2-summary-row total"><span>${t('total')}</span><strong></strong><span><img class="curIcon" src="assets/coin.png" alt=""> ${fmt(c)} · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(p)}</span></div>`;
  $$('#pbSummary .pb2-clear-slot').forEach(b=>b.onclick=()=>{pbSetSlot(b.dataset.slot,'',false);toast(t('slotCleared'))});
  renderSharedBar();
  if(!pbSharedView){if(!store.set('plato-profile',profile)&&!renderProfile._warned){renderProfile._warned=true;toast(t('saveFailed'))}store.set('plato-profile-local-sig',pbParams())}
  if(state.view==='profile'){
    const q=pbParams();
    history.replaceState(pbSharedView?{view:'profile',sharedProfile:1}:{view:'profile',localProfile:1},'',q?'#profile?'+q:'#profile');
  }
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
  if(!PB_ASSETS)loadPbAssets().then(d=>{if(d&&state.view==='profile')renderProfile()});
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
async function downloadProfilePng(){
  try{await document.fonts.ready}catch{}
  const W=900,H=880,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const x=cv.getContext('2d');
  const load=async u=>{if(!u)return null;const once=src=>new Promise(r=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>r(im);im.onerror=()=>r(null);im.src=src});let im=await once(u);if(im)return im;try{const res=await fetch(u,{mode:'cors'});if(!res.ok)return null;const url=URL.createObjectURL(await res.blob());im=await once(url);URL.revokeObjectURL(url);return im}catch{return null}};
  const assetUrl=(slot,id,preview=false)=>{const a=pbAsset(slot,id);const it=byId.get(id);return a?cdn(preview?(a[1]||a[0]):a[0]):(it?imgUrl(it):null)};
  x.fillStyle='#000';x.fillRect(0,0,W,H);
  let missing=''; const need=async(slot,id)=>{const im=await load(assetUrl(slot,id));if(id&&!im&&!missing)missing=t(slot==='bubble'?'chatBubble':slot);return im};
  const drawCover=(im,dx,dy,dw,dh)=>{
    const iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height;
    const scale=Math.max(dw/iw,dh/ih), sw=dw/scale, sh=dh/scale;
    x.drawImage(im,(iw-sw)/2,(ih-sh)/2,sw,sh,dx,dy,dw,dh);
  };
  const bannerIm=await need('banner',profile.banner);
  if(bannerIm){
    const bh=Math.round(W*0.385); /* Platopedia banner 150/390 */
    x.save();roundRectPath(x,0,0,W,bh,[28,28,0,0]);x.clip();
    drawCover(bannerIm,0,0,W,bh);x.restore();
  }
  const frameSize=Math.round(W*0.33),fx=(W-frameSize)/2,fy=Math.round(W*0.385-W*0.135);
  const avatarSize=Math.round(frameSize*0.84),ax=(W-avatarSize)/2,ay=fy+(frameSize-avatarSize)/2;
  const frameIm=await need('frame',profile.frame);
  const frameAsset=pbAsset('frame',profile.frame);
  const layer=frameAsset?(frameAsset[2]||'over'):'over';
  const drawAvatar=async()=>{
    const im=await load(pbEffectiveAvatar()||PB_DEFAULT_AVATAR); if(!im&&!missing)missing=pbEffectiveAvatar()?t('uploadAvatar'):t('avatar'); /* default avatar, not the upload button */ /* GIF avatar: canvas draws first frame */
    x.save();x.beginPath();x.arc(W/2,ay+avatarSize/2,avatarSize/2,0,Math.PI*2);x.clip();
    if(im)drawCover(im,ax,ay,avatarSize,avatarSize);
    else{x.fillStyle='#1b1b20';x.fillRect(ax,ay,avatarSize,avatarSize)}
    x.restore();
  };
  if(layer==='under'&&frameIm)x.drawImage(frameIm,fx,fy,frameSize,frameSize);
  await drawAvatar();
  if(layer!=='under'&&frameIm)x.drawImage(frameIm,fx,fy,frameSize,frameSize);
  let y=fy+frameSize+Math.round(W*0.075);
  x.textAlign='center';
  const name=pbUser||PB_DEFAULT_USER;
  const stars=Math.max(0,Math.min(5,+profile.stars||0));
  const skin=STAR_SKINS.find(([k])=>k===profile.starskin);
  const sim=stars?await load(cdn((skin&&skin[2])||PB_GOLD_STAR)):null; if(stars&&!sim&&!missing)missing=t('stars');
  const badgeIm=await need('badge',profile.badge);
  const miniIm=profile.bubble?await load(assetUrl('bubble',profile.bubble,true)):null;
  if(profile.bubble&&!miniIm&&!missing)missing=t('chatBubble');
  /* shrink the whole name row to fit long usernames inside the card */
  let fontPx=50, nameW=0, starsW=0, badgeW=0, miniW=0, groupW=0;
  for(;;){
    x.font=`700 ${fontPx}px Inter,Vazirmatn,"Noto Sans Arabic",sans-serif`;
    nameW=x.measureText(name).width;
    const k=fontPx/50;
    starsW=sim&&stars?(stars*48-3)*k:0; badgeW=badgeIm?56*k:0; miniW=miniIm?56*k:0;
    groupW=nameW+(starsW?16*k+starsW:0)+(badgeW?16*k+badgeW:0)+(miniW?12*k+miniW:0);
    if(groupW<=W-80||fontPx<=24)break;
    fontPx-=2;
  }
  const k=fontPx/50;
  x.fillStyle=profile.color||PB_DEFAULT_COLOR;x.direction=/[\u0590-\u08FF]/.test(name)?'rtl':'ltr';
  let sx=(W-groupW)/2;
  x.textAlign='left'; x.fillText(name,sx,y); sx+=nameW;
  if(starsW){sx+=16*k;for(let i=0;i<stars;i++){x.drawImage(sim,sx,y-40*k,45*k,45*k);sx+=48*k}sx-=2*k}
  if(badgeIm){sx+=16*k;x.drawImage(badgeIm,sx,y-48*k,56*k,56*k);sx+=56*k}
  if(miniIm){sx+=(badgeIm?12:16)*k;x.drawImage(miniIm,sx,y-48*k,56*k,56*k)}
  x.textAlign='center';
  y+=32;
  const bubbleIm=await need('bubble',profile.bubble);
  const bw=Math.round(W*0.795),bh2=Math.round(W*0.154),bx=(W-bw)/2;
  if(bubbleIm)drawNineSlice(x,bubbleIm,bx,y,bw,bh2);
  else{x.fillStyle='#26262c';roundRectPath(x,bx,y,bw,bh2,24);x.fill()}
  const bubbleAsset=pbAsset('bubble',profile.bubble);
  x.fillStyle=bubbleAsset?(bubbleAsset[2]||'#ffffff'):'#ffffff';
  x.direction=/[\u0590-\u08FF]/.test(profile.bio||'')?'rtl':'ltr';
  const bioText=profile.bio||sampleBio();
  /* Wrap on word boundaries (Persian letter joins survive); only a single
     word wider than the bubble falls back to grapheme splitting. */
  const seg=window.Intl&&Intl.Segmenter?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
  const graphemesOf=w=>seg?[...seg.segment(w)].map(z=>z.segment):[...w];
  let bioPx=38,lines=[];
  for(;bioPx>=22;bioPx-=2){
    x.font=`600 ${bioPx}px Inter,Vazirmatn,"Noto Sans Arabic",sans-serif`;
    lines=[];let line='';
    const pushWord=w=>{
      const next=line?line+' '+w:w;
      if(line&&x.measureText(next).width>bw-120){lines.push(line);line=w}else line=next;
      while(x.measureText(line).width>bw-120){ /* one over-wide word */
        let cut=''; for(const g of graphemesOf(line)){if(cut&&x.measureText(cut+g).width>bw-120)break;cut+=g}
        if(!cut)break; lines.push(cut); line=line.slice(cut.length);
      }
    };
    for(const w of bioText.split(/\s+/).filter(Boolean))pushWord(w);
    if(line)lines.push(line);
    if(lines.length<=3)break;
  }
  if(lines.length>3){lines=lines.slice(0,3);lines[2]=lines[2].replace(/\s*$/,'')+'…'}
  const lineH=Math.round(bioPx*1.22);
  lines.forEach((l,i)=>x.fillText(l,W/2,y+bh2/2+(i-(lines.length-1)/2)*lineH+bioPx*0.35));
  x.direction='ltr';x.fillStyle='#9a9aa3';x.font='24px Inter,Vazirmatn,sans-serif';
  x.fillText('Plato Catalog by Heiraad',W/2,Math.min(H-28,y+bh2+52));
  if(missing){dbg('PNG FAIL missing '+missing);return{ok:false,missing}}
  try{
    const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
    if(!blob)return{ok:false,missing:''};
    const a=document.createElement('a');a.download='plato-profile.png';a.href=URL.createObjectURL(blob);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);return{ok:true};
  }catch(e){dbg('PNG FAIL '+(e&&e.message));return{ok:false,missing:''}}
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
const evIcon=(title,cls)=>{const[kind,color]=evKind(title);return `<span class="${cls}" style="--ev:${color}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${EV_ICONS[kind]}</svg></span>`};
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
 try{return new Intl.RelativeTimeFormat(evLocale(),{numeric:'auto'}).format(diff,'day')}catch{return ''}
}
function loadEvents(){
 if(EVENTS)return Promise.resolve(EVENTS);
 if(!eventsPromise)eventsPromise=fetch('data/events.json').then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})
  .then(d=>{EVENTS=d;return d}).catch(e=>{eventsPromise=null;dbg('events fail '+(e&&e.message));return null});
 return eventsPromise;
}
function evCard(ev,hourUtc,past){
 const ts=evStart(ev,hourUtc);
 return `<article class="ev-card${past?' past':''}">${evIcon(ev.title,'ev-ico')}<div class="ev-main"><strong><bdi>${esc(ev.title)}</bdi></strong><span><span class="ev-approx" title="${esc(t('approx'))}">≈</span> ${esc(evWhen(ts))}</span></div><span class="ev-rel">${esc(evRel(ts))}</span></article>`;
}
let eventsRenderGen=0;
async function renderEvents(){
 const root=$('#eventsRoot'); if(!root)return;
 const gen=++eventsRenderGen;
 clearInterval(eventsTimer); eventsTimer=0; eventsTick=null;
 const data=await loadEvents();
 if(state.view!=='events'||gen!==eventsRenderGen)return;
 if(!data||!Array.isArray(data.events)){root.innerHTML=`<div class="empty">${t('eventsLoadFail')}</div>`;return}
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
 const live=all.find(e=>e.ts<=now&&now<Date.UTC(+e.date.slice(0,4),+e.date.slice(5,7)-1,+e.date.slice(8,10)+1));
 const heroEv=live||next;
 const upcoming=all.filter(e=>e!==heroEv&&(e.ts>now||e===next));
 const past=all.filter(e=>e.ts<=now&&e!==live).reverse();
 const tzRaw=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
 const tz=tzRaw.split('/').pop().replace(/_/g,' ')||tzRaw; /* friendly city name, e.g. Tehran / New York */
 const _now=new Date(), refTs=heroEv?heroEv.ts:Date.UTC(_now.getUTCFullYear(),_now.getUTCMonth(),_now.getUTCDate(),hourUtc);
 const time=new Intl.DateTimeFormat(evLocale(),{hour:'numeric',minute:'2-digit'}).format(refTs); /* usual release, local clock (DST-aware via next event) */
 let hero='';
 if(heroEv){
  hero=`<article class="ev-hero" style="--ev:${evKind(heroEv.title)[1]}">
   <div class="ev-hero-top">${evIcon(heroEv.title,'ev-ico big')}<div><span class="ev-kicker">${t('nextEvent')} · ${esc(live?t('evToday'):evRel(heroEv.ts))}</span><h2><bdi>${esc(heroEv.title)}</bdi></h2><p><span class="ev-approx" title="${esc(t('approx'))}">≈</span> ${esc(evWhen(heroEv.ts))}</p></div></div>
   ${live?`<div class="ev-today">${t('evToday')}</div>`:`
   <div class="ev-count-label">${t('startsIn')} <span class="ev-approx">(${t('approx')})</span></div>
   <div class="ev-count" role="timer" aria-label="${esc(t('startsIn'))} ${esc(heroEv.title)}">
    ${[['evDays','d'],['evHours','h'],['evMins','m'],['evSecs','s']].map(([k,u])=>`<div class="ev-unit"><strong data-ev="${u}">–</strong><span>${t(k)}</span></div>`).join('')}
   </div>`}</article>`;
 }else hero=`<div class="empty">${t('noUpcoming')}</div>`;
 root.innerHTML=hero
  +(upcoming.length?`<h3 class="ev-h">${t('upcoming')}</h3><div class="ev-list">${upcoming.map(e=>evCard(e,hourUtc,false)).join('')}</div>`:'')
  +(past.length?`<h3 class="ev-h">${t('pastEvents')}</h3><div class="ev-list">${past.map(e=>evCard(e,hourUtc,true)).join('')}</div>`:'')
  +`<p class="ev-note">${esc(t('eventsNote',{tz,time})).replace(esc(tz),`<bdi>${esc(tz)}</bdi>`).replace(esc(time),`<bdi>${esc(time)}</bdi>`)}</p>`
  +(data.updated?`<p class="ev-sync">${esc(t('eventsSync',{date:fmtSyncDate(data.updated)}))}</p>`:'');
 const dayKey=()=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:lang==='fa'?'Asia/Tehran':undefined,year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now())}catch{return new Date().toDateString()}};
 const renderedDay=dayKey();
 const tick=()=>{
   if(state.view!=='events'||document.hidden){clearInterval(eventsTimer);eventsTimer=0;if(state.view!=='events')eventsTick=null;return}
   if(dayKey()!==renderedDay){clearInterval(eventsTimer);eventsTimer=0;eventsTick=null;renderEvents();return}
   if(!next||live)return;
   let diff=next.ts-Date.now();
   if(diff<=0){clearInterval(eventsTimer);eventsTimer=0;eventsTick=null;renderEvents();return}
   const vals={d:Math.floor(diff/864e5),h:Math.floor(diff/36e5)%24,m:Math.floor(diff/6e4)%60,s:Math.floor(diff/1e3)%60};
   for(const u in vals){const el=root.querySelector(`[data-ev="${u}"]`);if(el)el.textContent=fmt(vals[u])}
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
let viewRenderToken=0;let morphAnims=[];
function switchView(v,fromHistory){
  if(!['profile','events'].includes(v))v='catalog';
  const prevView=state.view;
  const headerBefore=$('.topbar')?.getBoundingClientRect();
  if(prevView!==v)viewScroll[prevView]=scrollY;
  if(v!=='profile'&&pbSharedView)pbSharedLeft=true;
  if(v==='profile'&&pbSharedView&&pbSharedLeft)pbRestoreOwnProfile(); /* shared link was left behind: own saved set, not the shared lock */
  state.view=v;document.body.dataset.view=v;document.documentElement.dataset.bootView=v;
  $$('.tab').forEach(el=>{const on=el.dataset.view===v;el.classList.toggle('active',on);el.setAttribute('aria-selected',String(on));el.tabIndex=on?0:-1});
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
      if(leaving){bar.style.height=headerBefore.height+'px';if(search){search.style.display='grid';search.animate([{opacity:1},{opacity:0}],{duration:180,easing:'ease-out',fill:'both'})}}
      else if(search)search.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,easing:'ease-out',fill:'both'});
      const opt={duration:340,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'};
      const clipAnim=bar.animate(leaving?[{clipPath:'inset(0 0 0 0)'},{clipPath:`inset(0 0 ${delta}px 0)`}]:[{clipPath:`inset(0 0 ${-delta}px 0)`},{clipPath:'inset(0 0 0 0)'}],opt);
      const mainAnim=main.animate(leaving?[{transform:'translate3d(0,0,0)'},{transform:`translate3d(0,${-delta}px,0)`}]:[{transform:`translate3d(0,${delta}px,0)`},{transform:'translate3d(0,0,0)'}],opt);
      morphAnims=[clipAnim,mainAnim];
      const cleanup=()=>{if(morphAnims[0]!==clipAnim)return;morphAnims=[];bar.classList.remove('header-morph');bar.style.height='';if(search)search.style.display='';try{clipAnim.cancel();mainAnim.cancel()}catch(e){}moveTopPill()};
      Promise.allSettled([clipAnim.finished,mainAnim.finished]).then(cleanup);
      setTimeout(cleanup,450);
    }
  }
  if(v!=='events'){clearInterval(eventsTimer);eventsTimer=0;eventsTick=null}
  if(v!=='profile'&&pbBubbleCanvas){pbBubbleCanvas=null;pbBubbleCanvasSrc='';pbBubblePaintedSrc=''} /* free 9-slice canvas RAM outside builder */
  /* Entrance FIRST, render second (v235 root fix above). */
  if(viewBooted&&prevView!==v&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const sec=$('#view-'+v);
    if(sec&&sec.animate){
      sec.getAnimations().forEach(a=>a.cancel());
      sec.style.willChange='transform,opacity';
      const anim=sec.animate(
        [{opacity:.35,transform:'scale(.99)',transformOrigin:'50% 120px',offset:0},
         {opacity:.75,transform:'scale(.996)',transformOrigin:'50% 120px',offset:.45},
         {opacity:1,transform:'scale(1)',transformOrigin:'50% 120px',offset:1}],
        {duration:340,easing:'cubic-bezier(.25,.1,.25,1)',fill:'both'});
      const done=()=>{sec.style.willChange='';try{anim.cancel()}catch(e){}};
      anim.finished.then(done).catch(done);
    }
  }
  let rebuilt=!!(v==='catalog'&&catalogStale&&DATA);
  const token=++viewRenderToken;
  const render=()=>{
    if(token!==viewRenderToken||state.view!==v)return;
    if(v==='profile')openProfile();
    else if(v==='events')renderEvents();
    else if(catalogStale&&DATA){buildFilters();applyFilters(true)}
    window.scrollTo({top:viewScroll[v]||0,behavior:'auto'});
    requestAnimationFrame(()=>{moveTopPill();updatePbCompact()});
  };
  /* Heavy render used to block the first painted frame, so the white
     pill and view entrance were already partway done when they first
     appeared and looked like they lagged behind. Paint one frame of
     pill + entrance first, then render. Rapid taps cancel by token. */
  if(viewBooted&&prevView!==v&&!matchMedia('(prefers-reduced-motion: reduce)').matches)requestAnimationFrame(()=>requestAnimationFrame(render));
  else render();
  return rebuilt;
}

/* ---------- filters UI ---------- */
let filtersBuilt=false, filtersTimer=0;
function scheduleFilters(){
  if(filtersBuilt||filtersTimer)return;
  const run=()=>{filtersTimer=0;if(DATA&&!filtersBuilt)buildFilters();
    /* Warm Profile/Events in idle time so the first tab switch does
       not block frames and make the white pill look lagging. */
    const warm=()=>{if(!DATA||state.view!=='catalog'||navigator.connection?.saveData)return;loadEvents();loadPbAssets()}; /* data only: hidden render cost TBT and DOM on catalog */
    if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:4000});else setTimeout(warm,2500)};
  if('requestIdleCallback' in window)filtersTimer=requestIdleCallback(run,{timeout:1800});
  else filtersTimer=setTimeout(run,600);
}
function buildFilters(){
  if(!DATA)return; filtersBuilt=true;
  const typeCounts=new Map(), hueCounts=new Map(), flagCounts=new Map();
  for(const it of ITEMS){typeCounts.set(it[2],(typeCounts.get(it[2])||0)+1);hueCounts.set(it[7],(hueCounts.get(it[7])||0)+1);for(const [bit] of FLAG_DEFS)if(it[5]&bit)flagCounts.set(bit,(flagCounts.get(bit)||0)+1)}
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
  $$('#typeList .type-sec').forEach(b=>b.addEventListener('click',()=>{
    const rows=b.nextElementSibling,open=b.getAttribute('aria-expanded')!=='true';
    b.setAttribute('aria-expanded',String(open));
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const token=(rows._animToken||0)+1; rows._animToken=token;
    const currentH=rows.hidden?0:rows.getBoundingClientRect().height;
    if(rows._anim){rows._anim.cancel();rows._anim=null}
    /* v226 no auto scroll (owner): closing Games or the other
       sections used to scroll the sheet up by itself. Two causes:
       a per-frame header anchor that rewrote scrollTop, and a
       padding-release glide that animated scrollTop upward after
       a tall section closed. Both are gone. The exact scrollTop
       captured at tap time is restored every frame unless the
       user scrolls, and when closing would shrink the sheet below
       the current scroll position a bottom spacer keeps the
       scroll range intact so the browser never clamps scrollTop
       and the clicked header stays on its line. The spacer is
       kept, not released, because releasing it is the auto scroll
       the owner rejected. */
    const aside=$('#sidebar .side-scroll')||$('#sidebar'); /* v227: the inner scroller owns scrollTop now */
    const keepTop=aside?aside.scrollTop:0;
    let userScrolled=false;
    const markUser=()=>{userScrolled=true};
    if(aside){aside.addEventListener('wheel',markUser,{once:true,passive:true});aside.addEventListener('touchmove',markUser,{once:true,passive:true})}
    const holdScroll=()=>{
      if(rows._animToken!==token||userScrolled||!aside)return;
      if(Math.abs(aside.scrollTop-keepTop)>.25)aside.scrollTop=keepTop;
      if(rows._anim)requestAnimationFrame(holdScroll);
    };
    /* v230 root fix: no spacer at all. When closing a tall section
       would clamp scrollTop, the sheet itself shrinks by exactly
       that amount, in sync with the rows. Scroll range, scrollTop
       and the clicked header stay fixed, Apply glides up with the
       sheet, and no empty area is left. Opening grows the sheet
       back toward its max height the same way. */
    const sheet=$('#sidebar');
    const sheetMaxH=()=>{const mh=getComputedStyle(sheet).maxHeight;return (/dvh|vh$/.test(mh)?innerHeight*parseFloat(mh)/100:parseFloat(mh))||innerHeight};
    const sheetTarget=(shrink,grow)=>{
      if(!aside||!sheet)return null;
      const startH=sheet.getBoundingClientRect().height;
      if(shrink>0){
        const predictedMax=aside.scrollHeight-shrink-aside.clientHeight;
        const need=Math.max(0,keepTop-predictedMax+8);
        return Math.max(320,startH-need);
      }
      if(grow>0)return Math.min(sheetMaxH(),startH+grow);
      return null;
    };
    const animateSheet=(target,dur)=>{
      if(target==null||!sheet)return;
      const startH=sheet.getBoundingClientRect().height;
      if(Math.abs(target-startH)<1){sheet.style.height=target+'px';return}
      if(sheet._hAnim)sheet._hAnim.cancel();
      const a=sheet.animate([{height:startH+'px'},{height:target+'px'}],{duration:dur,easing:'cubic-bezier(.45,0,.2,1)',fill:'forwards'});
      sheet._hAnim=a;
      a.onfinish=()=>{sheet.style.height=target+'px';a.cancel();sheet._hAnim=null};
    };
    if(reduce){
      const shrink=rows.hidden?0:rows.getBoundingClientRect().height;
      const target=open?sheetTarget(0,rows.scrollHeight):sheetTarget(shrink,0);
      rows.hidden=!open;rows.classList.remove('animating');rows.style.height='';rows.style.opacity='';
      if(target!=null&&sheet)sheet.style.height=target+'px';
      if(aside&&!userScrolled)aside.scrollTop=keepTop;
      return;
    }
    if(open)rows.hidden=false;
    const fullH=rows.scrollHeight;
    const fromH=open?currentH:currentH||fullH;
    const toH=open?fullH:0;
    const target=open?sheetTarget(0,toH-fromH):sheetTarget(fromH-toH,0);
    rows.inert=!open;
    rows.classList.add('animating');
    rows.style.height=fromH+'px';
    const dist=Math.abs(toH-fromH);
    const dur=Math.round(Math.min(560,Math.max(340,300+dist*.28)));
    animateSheet(target,dur);
    const anim=rows.animate([
      {height:fromH+'px',opacity:open?.82:1},
      {height:toH+'px',opacity:open?1:.82}
    ],{duration:dur,easing:'cubic-bezier(.45,0,.2,1)'});
    rows._anim=anim;
    requestAnimationFrame(holdScroll);
    const settle=()=>{
      if(rows._animToken!==token)return;
      rows._anim=null;
      rows.classList.remove('animating');
      rows.style.height=''; rows.style.opacity='';
      if(!open)rows.hidden=true;
      if(aside&&!userScrolled&&Math.abs(aside.scrollTop-keepTop)>.25)aside.scrollTop=keepTop;
    };
    anim.onfinish=settle; anim.oncancel=settle;
  }));
  $('#flagList').innerHTML=FLAG_DEFS.map(([bit,label])=>
    `<label class="check"><input type="checkbox" data-flag="${bit}" ${state.flags.has(bit)?'checked':''}> ${t('flag'+label)}<span class="n">${fmt(flagCounts.get(bit)||0)}</span></label>`).join('');
  $('#hueList').innerHTML=DATA.hues.map((h,i)=>
    `<button type="button" class="hue ${state.hues.has(i)?'active':''}" data-hue="${i}" aria-pressed="${state.hues.has(i)}" title="${esc(hueLabel(h))} (${fmt(hueCounts.get(i)||0)})" aria-label="${esc(hueLabel(h))}" style="background:${HUE_COLORS[h]||'#888'}"></button>`).join('');
  $$('#typeList input').forEach(el=>el.addEventListener('change',()=>{el.checked?state.types.add(+el.dataset.type):state.types.delete(+el.dataset.type);applyFilters()}));
  $$('#flagList input').forEach(el=>el.addEventListener('change',()=>{el.checked?state.flags.add(+el.dataset.flag):state.flags.delete(+el.dataset.flag);applyFilters()}));
  $$('#hueList .hue').forEach(el=>el.addEventListener('click',()=>{const i=+el.dataset.hue;state.hues.has(i)?state.hues.delete(i):state.hues.add(i);el.classList.toggle('active',state.hues.has(i));el.setAttribute('aria-pressed',String(state.hues.has(i)));applyFilters()}));
  updateFacetCounts();
}
function bind(){
  /* One delegated listener for every card/quick-add/cart row, however deep
     the windowed grid scrolls: listeners stay flat instead of 2 per card. */
  document.addEventListener('error',e=>{
    const im=e.target;
    if(im&&im.tagName==='IMG'&&im.dataset.orig&&im.src!==im.dataset.orig){im.src=im.dataset.orig;return}
    if(im&&im.tagName==='IMG'&&im.dataset.imgFallback==='dim')im.style.opacity=.15;
  },true);
  document.addEventListener('click',e=>{
    const q=e.target.closest('.quick-add');
    if(q){e.stopPropagation();const it=byId.get(q.dataset.id);if(it)toggleCart(it);return}
    const cardEl=e.target.closest('.card[data-id]');
    if(cardEl){const it=byId.get(cardEl.dataset.id);if(it)openDrawer(it);return}
    const open=e.target.closest('.cart-open');
    if(open){const row=open.closest('.cart-row'),it=row&&byId.get(row.dataset.id);if(it){closeCartUI();openDrawer(it)}return}
    const rem=e.target.closest('.cart-remove');
    if(rem){const row=rem.closest('.cart-row'),it=row&&byId.get(row.dataset.id);if(!row||!it||row.classList.contains('leaving'))return;const done=()=>{cart=cart.filter(id=>id!==it[0]);saveCart();renderCart();syncCartBtn();syncQuickAdd();toast(t('cartRemoved',{name:it[1]}));$('#cartDrawer .close')?.focus()};if(reduceMotion.matches)done();else{row.classList.add('leaving');setTimeout(done,300)}}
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
    state.flags=new Set([1]);
    $$('#flagList input').forEach(el=>el.checked=+el.dataset.flag===1);
    const y=scrollY;
    if(reduceMotion.matches){applyFilters();scrollTo(0,y);return}
    /* v204 See all smoothness only: fade on compositor, first paint
       12 cards, remaining page appended 14 per frame after fade-in.
       Same final grid, no long frame mid-animation. */
    const plain=!state.q&&!state.types.size&&state.currency===''&&!state.min&&!state.max&&!state.hues.size&&!state.animated&&state.sort==='new'&&!state.sortRev;
    document.body.classList.add('nw-fading');
    setTimeout(()=>{
      if(plain&&DATA){ /* fast path: 42 fresh items, no 12k scan/facets mid-fade */
        ensureNameRank();
        filtered=ITEMS.filter(it=>it[5]&1).sort((a,b)=>(ITEM_RANK[a._i]||0)-(ITEM_RANK[b._i]||0)||nameCmp(a,b));
        shown=0;gridStart=0;newWeekVisible=false;const sec=$('#newWeek');if(sec)sec.hidden=true;
        $('#resultCount').textContent=`${fmt(filtered.length)} ${itemWord(filtered.length)}`;
        const af=$('#activeFilters');af.innerHTML=`<button type="button" class="filter-chip" aria-label="${esc(t('remove'))}: ${esc(t('flagNew'))}"><span class="filter-chip-label">${esc(t('flagNew'))}</span> <span aria-hidden="true">✕</span></button>`;
        af.querySelector('.filter-chip').onclick=()=>{state.flags.clear();$$('#flagList input').forEach(el=>el.checked=false);applyFilters()};
        const fb=$('#filterBtn');if(fb){fb.dataset.active=1;fb.classList.add('has-filters')}
        facetCtx={q:'',allowSub:false,emptyQuery:false,parts:it=>({type:true,rest:true,flags:!!(it[5]&1)}),matches:(it,ignore,extra)=>{if(ignore!=='flags'&&!(it[5]&1))return false;if(extra&&!(it[5]&extra))return false;return true}};
        if(window.requestIdleCallback)requestIdleCallback(()=>updateFacetCounts(),{timeout:600});else setTimeout(()=>updateFacetCounts(),600);
        const g=$('#grid');unwatchImgs(g);g.innerHTML='';g.style.paddingTop='0px';$('#empty').hidden=filtered.length>0;catalogStale=false;
        renderCap=12;renderMore();renderCap=0;
      }else{renderCap=12;applyFilters();renderCap=0}
      scrollTo(0,y);
      let revealed=false;const reveal=()=>{if(revealed)return;revealed=true;
        document.body.classList.remove('nw-fading');
        const target=Math.min(pageSize(),filtered.length);
        const step=()=>{if(shown>=target)return;renderCap=14;renderMore();renderCap=0;requestAnimationFrame(step)};
        setTimeout(()=>requestAnimationFrame(step),230)};
      requestAnimationFrame(()=>requestAnimationFrame(reveal));
      setTimeout(reveal,80); /* rAF can stall on occluded pages */
    },150);
  });
  let deb; $('#search').addEventListener('input',e=>{clearTimeout(deb); /* detail shard only on drawer open */deb=setTimeout(()=>{state.q=e.target.value;const rebuilt=state.view!=='catalog'?switchView('catalog'):false;if(!rebuilt)applyFilters()},120)});
  $$('#currencySeg button').forEach(b=>b.addEventListener('click',()=>{$$('#currencySeg button').forEach(x=>{x.classList.remove('active');x.setAttribute('aria-pressed','false')});b.classList.add('active');b.setAttribute('aria-pressed','true');state.currency=b.dataset.cur;syncCurrencyThumb();syncSortNote();clearTimeout(window._curT);window._curT=setTimeout(animateCurrencyGrid,60) /* calm: grid moves with the pill, no dead wait */}));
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
      clearTimeout(el._deb);el._deb=setTimeout(()=>applyFilters(),150);
    });
  $('#animatedOnly').addEventListener('change',e=>{state.animated=e.target.checked;applyFilters()});
  const syncReverseBtn=()=>{const rb=$('#reverseSort');if(rb)rb.setAttribute('aria-pressed',String(state.sortRev))};
  $('#sort').addEventListener('change',e=>{state.sort=e.target.value;syncReverseBtn();syncSortNote();applyFilters();e.target.blur()});
  $('#reverseSort')?.addEventListener('click',()=>{
    const pair={'price-asc':'price-desc','price-desc':'price-asc','name':'name-desc','name-desc':'name'};
    if(pair[state.sort]){state.sort=pair[state.sort];$('#sort').value=state.sort}
    else state.sortRev=!state.sortRev;
    syncReverseBtn();applyFilters();
  });
  $('#clearFilters').addEventListener('click',()=>{
    Object.assign(state,{q:'',currency:'',min:'',max:'',animated:false,sort:'new',sortRev:false});syncReverseBtn();
    state.types.clear();state.flags.clear();state.hues.clear();
    $('#search').value='';$('#priceMin').value='';$('#priceMax').value='';$('#animatedOnly').checked=false;$('#sort').value='new';
    $$('#sidebar input[type=checkbox]').forEach(el=>el.checked=false);
    $$('#hueList .hue').forEach(el=>{el.classList.remove('active');el.setAttribute('aria-pressed','false')});
    $$('#currencySeg button').forEach((x,i)=>{x.classList.toggle('active',i===0);x.setAttribute('aria-pressed',String(i===0))});syncCurrencyThumb();syncSortNote();
    applyFilters(); toast(t('filtersCleared'));
  });
  $('#loadMore').addEventListener('click',renderMore);
  $$('#categoryNav a[data-category]').forEach(a=>a.addEventListener('click',e=>{
    /* href points at the real categories/<slug>.html page: modified /
       middle clicks open it (new tab); a plain click filters in place. */
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
    if(!DATA)return; /* not loaded yet: follow the category page link */
    e.preventDefault();
    const idx=DATA.types.indexOf(a.dataset.category); if(idx<0)return;
    state.types=new Set([idx]);
    $$('#typeList input').forEach(el=>el.checked=+el.dataset.type===idx);
    switchView('catalog'); applyFilters();
  }));
  $('#langSel').addEventListener('change',e=>{lang=e.target.value;applyLang(true);requestAnimationFrame(()=>syncCurrencyThumb(true));toast(e.target.options[e.target.selectedIndex].text);e.target.blur()});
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
  const setSide=(open,fromHistory)=>{
    const was=side.classList.contains('open');
    if(open&&!was&&innerWidth<=860&&!fromHistory)history.pushState({filter:1},'',location.pathname+location.search+location.hash);
    if(!open&&was&&!fromHistory&&history.state&&history.state.filter){history.back();return} /* popstate closes the sheet */
    if(!open){const sc=side.querySelector('.side-scroll');if(sc){sc.style.removeProperty('padding-bottom');side.style.removeProperty('height')}}
    side.classList.toggle('open',open);scrim.hidden=!open;$('#filterBtn')?.setAttribute('aria-expanded',String(open));
    document.body.style.overflow=open?'hidden':'';
    if(open&&innerWidth<=860)requestAnimationFrame(()=>$('#closeSidebar')?.focus({preventScroll:true}));
    if(was&&!open&&innerWidth<=860&&side.contains(document.activeElement))$('#filterBtn')?.focus({preventScroll:true});
  };
  $('#filterBtn').addEventListener('click',()=>{if(DATA&&!filtersBuilt)buildFilters();setSide(!side.classList.contains('open'))});
  $('#closeSidebar').addEventListener('click',()=>setSide(false));
  const af=$('#applyBtn'); if(af)af.addEventListener('click',()=>setSide(false));
  scrim.addEventListener('click',()=>setSide(false));
  addEventListener('resize',()=>{if(innerWidth>860&&side.classList.contains('open')){setSide(false,true);if(history.state&&history.state.filter)history.replaceState({view:state.view},'',location.pathname+location.search+location.hash)}},{passive:true});
  const avatarLabel=document.querySelector('.filelabel');
  if(avatarLabel){avatarLabel.tabIndex=0;avatarLabel.setAttribute('role','button');avatarLabel.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(pbSharedView){pbGuardShared();return}$('#pbAvatar')?.click()}})}
  addEventListener('storage',e=>{
    if(e.key==='plato-cart'){cart=latestCart();renderCart();syncCartBtn();syncQuickAdd()}
    if((e.key==='plato-profile'||e.key==='plato-pb-user')&&!pbSharedView&&state.view==='profile'){pbRestoreOwnProfile();renderProfile()}
    if(e.key==='plato-lang'){const v=store.get('plato-lang',lang);if(I18N[v]&&v!==lang){lang=v;applyLang()}}
  });
  addEventListener('offline',syncOfflineBar);addEventListener('online',()=>{syncOfflineBar();toast(t('online'))});
  $('#loadRetry')?.addEventListener('click',()=>init());
  $$('#drawer [data-close]').forEach(el=>el.addEventListener('click',closeDrawer));
  $('#dBack')?.addEventListener('click',closeDrawer);
  addEventListener('popstate',e=>{
    const st=e.state||{},id=st.drawer;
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
    const modalOpen=!$('#drawer').hidden||!$('#cartDrawer').hidden||side.classList.contains('open');
    if(!modalOpen&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&state.view==='profile'&&(document.activeElement.tagName!=='INPUT'||['pbUsername','pbBio'].includes(document.activeElement.id))){e.preventDefault();pbUndo()}
    if(e.key==='Escape'){const skinPop=$('#pbStarSkinPop');if(skinPop&&!skinPop.hidden){skinPop.hidden=true;const tg=$('#pbStarSkinToggle');tg?.setAttribute('aria-expanded','false');tg?.focus({preventScroll:true})}else{const pop=$('#pbColorPop');if(pop&&!pop.hidden){pop.hidden=true;const tg=$('#pbColorToggle');tg?.setAttribute('aria-expanded','false');tg?.focus({preventScroll:true})}else if(!$('#cartDrawer').hidden)closeCart();else if(!$('#drawer').hidden)closeDrawer();else setSide(false)}}
    if(e.key==='Tab'){const dlg=!$('#cartDrawer').hidden?$('#cartDrawer'):(!$('#drawer').hidden?$('#drawer'):(side.classList.contains('open')&&innerWidth<=860?side:null));if(dlg){const f=[...dlg.querySelectorAll('button,a[href],input,select,audio[controls]')].filter(el=>!el.disabled&&el.offsetParent!==null);if(f.length){const first=f[0],last=f[f.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}}
    const ae=document.activeElement, typing=ae&&(['INPUT','TEXTAREA','SELECT'].includes(ae.tagName)||ae.isContentEditable);
    const dialogOpen=!$('#drawer').hidden||!$('#cartDrawer').hidden||side.classList.contains('open')
      ||!$('#pbColorPop')?.hidden||!$('#pbStarSkinPop')?.hidden;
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
  $('#cartClear')?.addEventListener('click',()=>{if(!cart.length||!confirm(t('clearCartConfirm')))return;cart=[];saveCart();renderCart();syncCartBtn();syncQuickAdd();toast(t('cartCleared'));$('#cartDrawer .close')?.focus()});
  $('#cartShare')?.addEventListener('click',async()=>{if(!cart.length)return;const ok=await copy(location.origin+location.pathname+'#cart='+cart.join(','));toast(ok?t('cartLinkCopied'):t('copyFailed'))});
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
    let applied=true;
    if(slot==='starskin'){
      const skin=STAR_SKINS.find(s=>s[3]===it[0]||norm(s[1])===norm(it[1]));
      if(skin&&!pbGuardShared()){pbPushHistory();profile.starskin=skin[0];if(!profile.stars)profile.stars=5;renderProfile()}
      else applied=false; /* unknown skin / shared lock: no fake success toast */
    }else{const before=profile[slot];pbSetSlot(slot,it[0],false);if(profile[slot]!==it[0]&&before!==it[0])applied=false}
    const q=pbParams();history.replaceState({view:'profile',localProfile:1},'',q?'#profile?'+q:'#profile');
    if(applied)toast(t('addedProfile',{name:it[1]}));
  });
  $('#downloadProfile').addEventListener('click',async e=>{
    const btn=e.currentTarget; if(btn.disabled)return;
    btn.disabled=true;btn.setAttribute('aria-busy','true');toast(t('pngBusy'));
    try{await loadPbAssets();const r=await downloadProfilePng();toast(r&&r.ok?t('pngDownloaded'):(r&&r.missing?t('pngMissing',{layer:r.missing}):t('downloadFailed')))}
    catch(err){toast(t('downloadFailed'))}
    finally{btn.disabled=false;btn.removeAttribute('aria-busy')}
  });
  $('#pbUndo')?.addEventListener('click',pbUndo);
  $('#pbUndoIdentity')?.addEventListener('click',pbUndo);
  $('#clearProfile').addEventListener('click',()=>{
    if(pbGuardShared())return;
    const dirty=PB_SLOTS.some(([k])=>profile[k])||profile.bio||profile.stars!==5||profile.starskin||String(profile.color).toLowerCase()!==PB_DEFAULT_COLOR;
    if(!dirty){toast(t('cleared'));return}
    if(confirm(t('clearSetDetail'))){
      pbPushHistory();
      profile={banner:'',frame:'',bubble:'',badge:PB_DEFAULT_BADGE,stars:5,starskin:'',color:PB_DEFAULT_COLOR,colorName:'Default White',bio:''};
      renderProfile();toast(t('cleared'));
    }
  });
  let pbSaveDeb;
  const pbLightSave=()=>{clearTimeout(pbSaveDeb);pbSaveDeb=setTimeout(()=>{if(!pbSharedView){const ok=store.set('plato-profile',profile)&&store.set('plato-pb-user',pbUser);if(!ok)toast(t('saveFailed'));store.set('plato-profile-local-sig',pbParams())}if(state.view==='profile'&&!pbSharedView){const q=pbParams();history.replaceState({view:'profile',localProfile:1},'',q?'#profile?'+q:'#profile')}},250)};
  /* name/bio undo: one history step per edit session (focus..blur),
     snapshot taken before the first keystroke, empty values included */
  let pbTextSnap=null;
  const pbTextFocus=()=>{pbTextSnap=pbSharedView?null:pbSnapshot()};
  const pbTextFirstInput=()=>{if(pbTextSnap){pbPushHistory(pbTextSnap);pbTextSnap=null}};
  for(const id of ['#pbUsername','#pbBio']){const el=$(id);if(el){el.addEventListener('focus',pbTextFocus);el.addEventListener('blur',()=>{pbTextSnap=null})}}
  $('#pbCopyEdit')?.addEventListener('click',pbCopyAndEdit);
  $('#pbUsername').addEventListener('input',e=>{
    if(pbSharedView){e.target.value=pbUser||'';pbGuardShared();return}
    pbTextFirstInput();
    pbUser=e.target.value.slice(0,24);
    if(!store.set('plato-pb-user',pbUser))toast(t('saveFailed'));
    $('#pbName').textContent=pbUser||PB_DEFAULT_USER;pbLightSave();
  });
  $('#pbBio')?.addEventListener('input',e=>{
    if(pbSharedView){e.target.value=profile.bio||'';pbGuardShared();return}
    pbTextFirstInput();
    profile.bio=e.target.value.slice(0,80);
    if(!store.set('plato-profile',profile))toast(t('saveFailed'));
    $('#pbBioText').textContent=profile.bio||sampleBio();pbLightSave();
  });
  $('#pbAvatar').addEventListener('change',e=>{
    const f=e.target.files[0]; e.target.value=''; /* same file can be re-picked */
    if(!f||pbGuardShared())return;
    const req=++pbAvatarReq; /* only the latest pick may land */
    if(f.type==='image/gif'||f.type==='image/webp'||/\.(gif|webp)$/i.test(f.name)){
      /* keep the animation: store the original file, never canvas-flatten it */
      if(f.size>10*1024*1024){toast(t('avatarTooBig'));return}
      const rd=new FileReader();
      rd.onload=()=>{if(req!==pbAvatarReq)return;const im=new Image();
        im.onload=async()=>{if(req!==pbAvatarReq)return;
          if(im.naturalWidth>4096||im.naturalHeight>4096||im.naturalWidth*im.naturalHeight>16000000){toast(t('avatarTooBig'));return}
          pbPushHistory();setPbAvatar(rd.result);pbTrimHistory();
          const saved=await saveAvatar();if(req!==pbAvatarReq)return;renderProfile();
          toast(saved?t('avatarUpdated'):t('avatarSaveFailed'))};
        im.onerror=()=>{if(req===pbAvatarReq)toast(t('downloadFailed'))};im.src=rd.result};
      rd.onerror=()=>{if(req===pbAvatarReq)toast(t('downloadFailed'))};rd.readAsDataURL(f);return;
    }
    if(f.size>15*1024*1024){toast(t('avatarTooBig'));return}
    const url=URL.createObjectURL(f), im=new Image();
    im.onload=async()=>{if(req!==pbAvatarReq){URL.revokeObjectURL(url);return}
      if(im.naturalWidth>8192||im.naturalHeight>8192||im.naturalWidth*im.naturalHeight>40000000){URL.revokeObjectURL(url);toast(t('avatarTooBig'));return}
      const size=320,cv=document.createElement('canvas'); /* display size is ~110px; 320 covers 3x screens, far less RAM/storage than 512 */cv.width=size;cv.height=size;
      const x=cv.getContext('2d'),side=Math.min(im.naturalWidth,im.naturalHeight);
      x.drawImage(im,(im.naturalWidth-side)/2,(im.naturalHeight-side)/2,side,side,0,0,size,size);
      pbPushHistory();
      setPbAvatar(cv.toDataURL('image/jpeg',0.88));pbTrimHistory();
      const saved=await saveAvatar();
      URL.revokeObjectURL(url);if(req!==pbAvatarReq)return;renderProfile();
      toast(saved?t('avatarUpdated'):t('avatarSaveFailed'));
    };
    im.onerror=()=>{URL.revokeObjectURL(url);if(req===pbAvatarReq)toast(t('downloadFailed'))};
    im.src=url;
  });
  $('#pbAvatarClear').addEventListener('click',()=>{if(pbGuardShared())return;pbAvatarReq++;pbPushHistory();setPbAvatar('');saveAvatar();renderProfile();toast(t('avatarRemoved'))});
  $('#pbStarSkinToggle')?.addEventListener('click',e=>{e.stopPropagation();
    const pop=$('#pbStarSkinPop'); if(!pop)return;
    pop.hidden=!pop.hidden;
    $('#pbStarSkinToggle').setAttribute('aria-expanded',String(!pop.hidden));
    const cp=$('#pbColorPop'); if(cp&&!pop.hidden){cp.hidden=true;$('#pbColorToggle')?.setAttribute('aria-expanded','false')}
  });
  $('#pbColorToggle')?.addEventListener('click',e=>{e.stopPropagation();
    loadPbColors();
    const pop=$('#pbColorPop'); if(!pop)return;
    pop.hidden=!pop.hidden;
    $('#pbColorToggle').setAttribute('aria-expanded',String(!pop.hidden));
    const sp=$('#pbStarSkinPop'); if(sp&&!pop.hidden){sp.hidden=true;$('#pbStarSkinToggle')?.setAttribute('aria-expanded','false')}
    
  });
  $('#pbColorSearch')?.addEventListener('input',e=>{pbColorQuery=e.target.value.trim().toLowerCase();renderPbIdentity()});
  document.addEventListener('click',e=>{
    const path=e.composedPath?e.composedPath():[e.target];
    for(const [popId,toggleId] of [['pbColorPop','pbColorToggle'],['pbStarSkinPop','pbStarSkinToggle']]){
      const pop=document.getElementById(popId);
      if(!pop||pop.hidden)continue;
      const inside=path.some(n=>n===pop||n.id===toggleId)||!document.contains(e.target);
      if(!inside){const hadFocus=pop.contains(document.activeElement);pop.hidden=true;const tg=document.getElementById(toggleId);tg?.setAttribute('aria-expanded','false');if(hadFocus)tg?.focus({preventScroll:true})}
    }
  });
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);return true}
  catch{try{const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();const ok=document.execCommand('copy');ta.remove();return ok}catch{return false}}
}
function applyDetail(it,d){
  it[10]=Array.isArray(d)?(d[0]||''):d||'';
  it[11]=Array.isArray(d)?(d[1]||''):'';it._detailLoaded=true;
}
function ensureDetails(it){
  if(!it||it._detailLoaded)return Promise.resolve();
  const shard=String(((parseInt(it[0],10)%32)+32)%32).padStart(2,'0');
  const cachedShard=detailShardCache.get(shard);
  if(cachedShard){detailShardCache.delete(shard);detailShardCache.set(shard,cachedShard);return Promise.resolve().then(()=>{applyDetail(it,cachedShard[it[0]]||'');if(current&&current[0]===it[0]&&!$('#drawer').hidden){$('#dInfo').innerHTML=esc(it[10]||'').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\s*\|\s*/g,'<br>');renderDrawerAudio(it)}})}
  let promise=detailShardPromises.get(shard);
  if(!promise){
    promise=(async()=>{
      let det=null;
      try{const r=await fetch('data/details/'+shard+'.json');
        if(r.ok)det=await r.json()}catch(e){}
      if(!det){ /* deploy-transition fallback: extract one, retain none */
        try{const r=await fetch('data/details.json');
          if(r.ok){const all=await r.json();det={[it[0]]:all[it[0]]}}}catch(e){}
      }
      if(det&&Object.keys(det).length>1){detailShardCache.delete(shard);detailShardCache.set(shard,det);
        while(detailShardCache.size>4)
          detailShardCache.delete(detailShardCache.keys().next().value)}
      detailShardPromises.delete(shard);
      return det;
    })();
    detailShardPromises.set(shard,promise);
  }
  return promise.then(det=>{
    if(det&&it[0] in det)applyDetail(it,det[it[0]]);
    else if(det)applyDetail(it,'');
    if(current&&current[0]===it[0]&&!$('#drawer').hidden){
      $('#dInfo').innerHTML=esc(it[10]||'').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\s*\|\s*/g,'<br>');
      renderDrawerAudio(it);
    }
  }).catch(()=>{});
}
function applyHash(){
  const hash=location.hash;
  if(hash.startsWith('#cart=')){loadCartFromHash();return}
  if(hash==='#cart'){cartDeep=true;openCart(true);return}
  if(hash.startsWith('#item=')){let rawId=hash.slice(6,70);try{rawId=decodeURIComponent(rawId)}catch{}const it=byId.get(toLatinDigits(rawId.trim()));if(it)openDrawer(it,false,'deep');else toast(t('notFound'));return}
  if(hash.startsWith('#type=')){
    const want=hash.slice(6,70).toLowerCase();
    const idx=DATA.types.findIndex(tp=>tp.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')===want);
    if(idx>=0){state.types=new Set([idx]);if(filtersBuilt)$$('#typeList input').forEach(el=>{el.checked=+el.dataset.type===idx});switchView('catalog',true);applyFilters()}
    return;
  }
  if(hash==='#events'){switchView('events',true);return}
  if(hash==='#profile'||hash.startsWith('#profile?')){
    /* Length guard: a real shared profile link is well under 1k chars
       even fully encoded. An absurd hash opens the visitor's own
       profile instead of parsing megabytes of params. */
    const q=new URLSearchParams(hash.length>4096?'':hash.slice(9));
    const localSig=store.get('plato-profile-local-sig',null);
    const isLocal=(history.state&&history.state.localProfile)||(localSig!==null&&hash.slice(9)===localSig);
    if(!isLocal&&([...q.keys()].length)){
      /* Shared link: build exactly the sender's set from defaults.
         Merging into the visitor's saved slots mixed two profiles,
         and persisting it overwrote their own set. The sender's
         uploaded avatar is not in the link: default avatar shows. */
      pbOwnBackup=pbSnapshot();
      pbSharedView=true; pbSharedLeft=false; pbHistory.length=0;
      syncUndoBtn();
      profile={banner:'',frame:'',bubble:'',badge:PB_DEFAULT_BADGE,stars:5,starskin:'',color:PB_DEFAULT_COLOR,colorName:'Default White',bio:''};
      pbUser=PB_DEFAULT_USER;
      for(const k of ['banner','frame','bubble','badge']){const id=toLatinDigits(q.get(k)||'');const it=byId.get(id);if(it&&slotType[k]===typeName(it))profile[k]=id}
      if(q.get('user'))pbUser=q.get('user').slice(0,24);
      if(q.get('stars')!==null)profile.stars=Math.max(0,Math.min(5,+toLatinDigits(q.get('stars'))||0));
      if(STAR_SKINS.some(([k])=>k===q.get('starskin')))profile.starskin=q.get('starskin');
      if(/^#[0-9a-f]{6}$/i.test(q.get('color')||''))profile.color=q.get('color');
      if(q.get('cname'))profile.colorName=q.get('cname').slice(0,60);
      if(q.get('bio'))profile.bio=q.get('bio').slice(0,80);
    }
    switchView('profile',true);
  }
}
function syncOfflineBar(){const bar=$('#offlineBar');if(bar){bar.hidden=navigator.onLine;const tx=$('#offlineText');if(tx)tx.textContent=t('offline');else bar.textContent=t('offline')}document.documentElement.dataset.saver=saveData()?'on':'off'}


/* Custom compact glass sort menu on mobile (owner 2026-12-19: native
   menu rows huge grey). Native select stays as state/a11y source. */
(function(){
  const FULL={en:{new:'New','price-desc':'Price: high to low','price-asc':'Price: low to high',name:'Name A-Z','name-desc':'Name Z-A'},
    fa:{new:'جدیدها','price-desc':'قیمت زیاد به کم','price-asc':'قیمت کم به زیاد',name:'نام A تا Z','name-desc':'نام Z تا A'},
    es:{new:'Nuevo','price-desc':'Precio: mayor a menor','price-asc':'Precio: menor a mayor',name:'Nombre A-Z','name-desc':'Nombre Z-A'},
    fr:{new:'Nouveau','price-desc':'Prix décroissant','price-asc':'Prix croissant',name:'Nom A-Z','name-desc':'Nom Z-A'},
    ar:{new:'الجديد','price-desc':'السعر من الأعلى','price-asc':'السعر من الأقل',name:'الاسم A-Z','name-desc':'الاسم Z-A'}};
  let menu=null,anchor=null;
  function close(){if(menu){menu.remove();menu=null;anchor=null;document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',keys,true)}}
  function outside(e){if(menu&&!menu.contains(e.target)&&e.target!==anchor)close()}
  function keys(e){
    if(!menu)return;
    if(e.key==='Escape'){e.preventDefault();const a=anchor;close();a&&a.focus()}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      const items=[...menu.querySelectorAll('button')];
      const i=items.indexOf(document.activeElement);
      const n=e.key==='ArrowDown'?Math.min(items.length-1,i+1):Math.max(0,i-1);
      items[n]&&items[n].focus();
    }
  }
  function open(sel){
    close();anchor=sel;
    const labels=FULL[lang]||FULL.en;
    menu=document.createElement('div');
    menu.className='sort-menu';menu.setAttribute('role','listbox');
    menu.setAttribute('aria-label',sel.getAttribute('aria-label')||'Sort');
    for(const opt of sel.options){
      const b=document.createElement('button');
      b.type='button';b.setAttribute('role','option');
      b.setAttribute('aria-selected',String(opt.value===sel.value));
      b.innerHTML='<span></span><span class="sort-check" aria-hidden="true">'+(opt.value===sel.value?'✓':'')+'</span>';
      b.firstChild.textContent=labels[opt.value]||opt.textContent;
      b.addEventListener('click',()=>{
        sel.value=opt.value;
        sel.dispatchEvent(new Event('change',{bubbles:true}));
        close();
      });
      menu.appendChild(b);
    }
    document.body.appendChild(menu);
    const r=sel.getBoundingClientRect();
    const w=Math.max(210,r.width+90);
    let left=document.documentElement.dir==='rtl'?r.right-w:r.left;
    left=Math.max(8,Math.min(innerWidth-w-8,left));
    menu.style.width=w+'px';menu.style.left=left+'px';
    menu.style.top=(r.bottom+6)+'px';
    requestAnimationFrame(()=>menu.classList.add('open'));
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
  addEventListener('scroll',()=>{if(menu)close()},{passive:true,capture:true});
  addEventListener('resize',close);
})();

let bindDone=false, initRunning=false;
async function init(){
  if(initRunning)return; initRunning=true;
  dbg('init start');
  if(!bindDone){bindDone=true;try{localStorage.removeItem('plato-owned');localStorage.removeItem('plato-assistant-favs');localStorage.removeItem('plato-warn-exp')}catch(e){}bind();applyLang();addEventListener('hashchange',()=>{if(DATA)applyHash()})}
  const retry=$('#loadRetry'); if(retry)retry.hidden=true; const le=$('#loadError'); if(le)le.hidden=true;
  try{
    let res; for(let i=0;i<3;i++){try{res=await fetch('data/items.json');if(res.ok)break}catch(e){if(i===2)throw e} await new Promise(r=>setTimeout(r,600))} if(!res||!res.ok)throw new Error(res&&res.status);
    DATA=await res.json();
    if(!DATA||typeof DATA!=='object'||!DATA.meta||typeof DATA.meta!=='object'
      ||!Array.isArray(DATA.types)||!Array.isArray(DATA.hues)||!Array.isArray(DATA.items)
      ||typeof DATA.meta.image_base!=='string'||!DATA.meta.image_base.startsWith('https://')
      ||typeof DATA.meta.audio_base!=='string'||!DATA.meta.audio_base.startsWith('https://'))
      throw new Error('bad items data shape');
    document.body.classList.add('data-ready'); dbg('data loaded '+DATA.items.length); ITEMS=DATA.items; byId=new Map(ITEMS.map(i=>[i[0],i])); buildNormCache(); /* details: one shard on drawer open only, via ensureDetails */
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
    applyLang();
    renderCart();
    if(initialHash&&location.hash!==initialHash)history.replaceState(null,'',initialHash);
    if(location.hash)applyHash(); else if(state.view==='profile')openProfile(); else if(state.view==='events')renderEvents(); else if(!filtered.length)applyFilters(true);
  }catch(err){
    $('#metaLine').textContent=t('loadFailed');
    $('#resultCount').textContent=t('loadFailed');
    const grid=$('#grid'); if(grid)grid.innerHTML='';
    const retry2=$('#loadRetry'); if(retry2){retry2.hidden=false;retry2.textContent=t('retry')} const le2=$('#loadError'); if(le2){le2.hidden=false;le2.textContent=t('loadFailed')}
    console.error(err); dbg('INIT FAIL '+(err&&err.stack||err));
  }finally{initRunning=false;viewBooted=true}
}
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))
  navigator.serviceWorker.register('sw.js').then(reg=>{
    const warm=()=>{const sw=navigator.serviceWorker.controller||reg.active;
      if(sw&&!saveData())sw.postMessage({type:'WARM_OPTIONAL',lang})};
    if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:4000});
    else setTimeout(warm,2500);
  }).catch(()=>{});
init();
(()=>{let last=scrollY,acc=0;const bar=document.querySelector('.topbar');const mq=matchMedia('(max-width:860px)');addEventListener('scroll',()=>{
  const y=scrollY;if(!bar){last=y;return}
  if(!mq.matches||state.view!=='catalog'){if(bar.classList.contains('hide'))bar.classList.remove('hide');last=y;acc=0;return}
  const dy=y-last;last=y;
  if(y<140){acc=0;bar.classList.remove('hide');return}
  /* accumulate: slow scrolls move <4px per event and never crossed
     the old per-event threshold, so the bar stayed hidden */
  acc=(acc*dy<0)?dy:acc+dy;
  if(acc>70){if(!bar.contains(document.activeElement))bar.classList.add('hide');acc=0}
  else if(acc<-45){bar.classList.remove('hide');acc=0}
},{passive:true})})();
