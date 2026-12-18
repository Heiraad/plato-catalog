'use strict';
window.__dbg=[];function dbg(m){window.__dbg.push(new Date().toISOString()+' '+m);const p=document.querySelector('#debugPanel');if(p&&(location.search.includes('debug')||location.hash.includes('debug'))){p.hidden=false;p.textContent=window.__dbg.join('\n')}}
window.addEventListener('error',e=>dbg('ERROR '+e.message+' @'+e.filename+':'+e.lineno));
window.addEventListener('unhandledrejection',e=>dbg('REJECT '+(e.reason&&e.reason.message||e.reason)));
/* Plato Catalog — vanilla JS, no build step.
   Item tuple: [id,name,typeIdx,price,currency(0 Coins,1 Pips),flagsMask,imageUri,hueIdx,animated,info] */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const pageSize=()=>matchMedia('(max-width:700px)').matches?40:60; const CART_MAX=200;
const FLAG_DEFS=[[1,'New'],[2,'Discounted'],[4,'Rare'],[8,'Tournament'],[16,'Ranked'],[32,'Event']];
const HUE_COLORS={white:'#f5f5f5',black:'#151515',grey:'#8a8a8a',red:'#c8102e',orange:'#e07b24',yellow:'#e8c832','yellow-green':'#9acD32',green:'#1e9e5a',cyan:'#22b8cf',blue:'#2b5cff',purple:'#7c5cff',pink:'#ef6fb0'};
let DATA=null, ITEMS=[], byId=new Map(), filtered=[], shown=0, current=null;
const state={q:'',types:new Set(),currency:'',min:'',max:'',flags:new Set(),hues:new Set(),animated:false,sort:'relevance',sortRev:false,view:'catalog',collTab:'owned'};
const store={
  get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
};
const arrStore=k=>{const v=store.get(k,[]);return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]};
let owned=new Set(arrStore('plato-owned')), wish=new Set(arrStore('plato-wish'));
let cart=[...new Set(arrStore('plato-cart'))];
const PB_DEFAULT_BADGE=''; /* badge slot empty by default; Gold Star 450 is the star-row asset */
const PB_GOLD_STAR='badges/iap_badge_goldstarsparkle_54x54.webp'; /* item 450 */
const PB_DEFAULT_COLOR='#ffffff'; /* white ID */
const PB_DEFAULT_AVATAR='assets/default-avatar.jpg'; /* neutral portrait so frame preview reads like a real pfp */
let profile=Object.assign({banner:'',frame:'',bubble:'',badge:PB_DEFAULT_BADGE,stars:5,starskin:'',color:PB_DEFAULT_COLOR,bio:''},(()=>{const v=store.get('plato-profile',{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{}})());
/* One-time defaults migration (v79): existing users with an empty badge
   (the old one-shot flag could leave it empty forever) get Gold Star, and
   the old off-white ID default becomes white. Custom badge/colour choices
   are untouched, and clearing the badge afterwards still sticks. */
if(!store.get('plato-pb-defaults-v79',false)){
  if(!profile.color||String(profile.color).toLowerCase()==='#f2f0e6')profile.color=PB_DEFAULT_COLOR;
  store.set('plato-profile',profile);
  store.set('plato-pb-badge-default',true);
  store.set('plato-pb-defaults-v79',true);
}
/* v82: Gold Star 450 moved from badge slot to the 5-star row itself. */
if(!store.get('plato-pb-defaults-v82',false)){
  if(profile.badge==='450')profile.badge='';
  store.set('plato-profile',profile);store.set('plato-pb-defaults-v82',true);
}
if(!store.get('plato-pb-defaults-v83',false)){profile.color=PB_DEFAULT_COLOR;store.set('plato-profile',profile);store.set('plato-pb-defaults-v83',true)}
/* v88 owner reset: default identity is white name + 5 Gold Stars. */
if(!store.get('plato-pb-defaults-v88',false)){profile.color=PB_DEFAULT_COLOR;profile.stars=5;profile.starskin='';store.set('plato-profile',profile);store.set('plato-pb-defaults-v88',true)}
let pbUser=store.get('plato-pb-user','Heiraad'), pbAvatar=store.get('plato-pb-avatar','');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString((typeof LANGS!=='undefined'&&LANGS[lang])?LANGS[lang].locale:'en-US');
const parsePrice=v=>{const d=String(v??'').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g,'');return d};
const formatPrice=v=>{const d=parsePrice(v);return d===''?'':fmt(Number(d))};
const imgUrl=it=>DATA.meta.image_base+it[6];
const typeName=it=>DATA.types[it[2]], hueName=it=>DATA.hues[it[7]];
const TYPE_FA={'Badge':'نشان','Banner':'بنر','Frame':'قاب','Chat':'تم چت','Game - Pool (Cue)':'چوب بیلیارد','Bundle':'باندل','Game - Ocho':'اوچو','Game - Bowling':'بولینگ','Game - Pool (Table)':'میز بیلیارد','Game - Table Soccer (Team)':'مهره فوتبال','Game - Table Soccer (Stadium)':'زمین فوتبال','Game - Ludo':'منچ','Game - Match Monsters':'مچ مانستر','Game - Cup Pong':'کاپ پونگ','Game - Dice Party':'دایس پارتی','Game - Basketball':'بسکتبال','Game - 4 in a Row (Token)':'مهره چهار در ردیف','Game - Pool (Effect)':'افکت بیلیارد','Game - Bingo':'بینگو','Game - Skeeball (Ball)':'توپ اسکی بال','Game - Carrom (Striker)':'مهره کارم','Game - Dominoes (Tile)':'مهره دومینو','Game - Carrom (Table)':'میز کارم','Game - 4 in a Row (Theme)':'تم چهار در ردیف','Game - Skeeball (Theme)':'تم اسکی بال','Game - Card':'کارت','Game - Dominoes (Mat)':'زمین دومینو','Hype':'هایپ','Game - Brawlbots':'تانک','Game - Legions':'لژیون','Game - Archery':'تیراندازی با کمان','Star Skins':'استار اسکین','Game - Werewolf':'وولف','Pool':'بیلیارد','Dominoes':'دومینو','Skeeball':'اسکی بال','4 in a Row':'چهار در ردیف','Table Soccer':'فوتبال','Carrom':'کارم','Theme':'تم'};
const typeLabel=name=>(typeof lang!=='undefined'&&lang==='fa'&&TYPE_FA[name])||name;
const typeNameDisplay=it=>typeLabel(typeName(it));
const HUE_FA={white:'سفید',black:'مشکی',grey:'خاکستری',red:'قرمز',orange:'نارنجی',yellow:'زرد','yellow-green':'سبز زرد',green:'سبز',cyan:'فیروزه‌ای',blue:'آبی',purple:'بنفش',pink:'صورتی'};
const hueLabel=h=>(typeof lang!=='undefined'&&lang==='fa'&&HUE_FA[h])||h;
const priceLabel=it=>it[4]===1?`<img class="curIcon" src="assets/pip.png" alt=""> ${fmt(it[3])} ${it[3]===1?t('pip'):t('pips')}`:`<img class="curIcon" src="assets/coin.png" alt=""> ${fmt(it[3])} ${it[3]===1?t('coin'):t('coins')}`;

/* ---------- i18n EN/ES/FR LTR · FA/AR RTL ---------- */
const LANGS={en:{dir:'ltr',locale:'en-US'},fa:{dir:'rtl',locale:'fa-IR'},es:{dir:'ltr',locale:'es-ES'},fr:{dir:'ltr',locale:'fr-FR'},ar:{dir:'rtl',locale:'ar-EG'}};
const I18N={
en:{catalog:'Catalog',collection:'Collection',profile:'Profile Builder',filters:'Filters',clear:'Clear all',currency:'Currency',all:'All',price:'Price',type:'Type',flags:'Flags',animated:'Animated only',color:'Color',sort:'Sort',empty:'No items match. Try clearing a filter.',myCollection:'My Collection',owned:'Owned',wishlist:'Wishlist',copyProfile:'Copy profile link',clearSet:'Clear set',similar:'Similar items',search:'Search 12,320 items…',items:'items',item:'item',loadMore:'Load more',coin:'Coin',coins:'Coins',pip:'Pip',pips:'Pips',min:'Min',max:'Max',sortRel:'New first',sortPriceAsc:'Price: low to high',sortPriceDesc:'Price: high to low',sortName:'Name A-Z',sortNameDesc:'Name Z-A',reverseSort:'Reverse sort',export:'Export JSON',import:'Import JSON',try:'Try on profile',copyLink:'Copy link',filtersBtn:'Filters',priceWarn:'Min price is higher than Max price',notFound:'Item not found',cleared:'Set cleared',credit:'Fan-made showcase by Heiraad. Data via Platopedia. Not affiliated with Plato.',collEmpty:'Nothing here yet. Tap Owned or Wishlist on any item.',yourSet:'Your set',downloadPng:'Download PNG',liveHint:'Live preview. Your set auto-saves on this device and in the share link.',identity:'Identity',username:'Username',bioLabel:'Bio / bubble text',wins:'Wins',platoAge:'Plato Age',aura:'Aura',uploadAvatar:'Upload avatar',removeAvatar:'Remove avatar',stars:'Stars',starSkin:'Star Skin',idColor:'ID color',searchColors:'Search 211 Plato colors…',banner:'Banner',frame:'Frame',chatBubble:'Chat Bubble',badge:'Badge',searchBanner:'Search banners…',searchFrame:'Search frames…',searchBubble:'Search chat bubbles…',searchBadge:'Search badges…',shuffle:'Shuffle',none:'None',changeColor:'CHANGE COLOR',compare:'Compare',remove:'Remove',results:'{n} results',showingFirst:'showing first {n}',itemsShowing:'{total} items · showing {show}, search to narrow',noResults:'No results. Try another spelling.',applied:'{name} applied',removedToast:'{name} removed',filtersCleared:'Filters cleared',keysHint:'Keys: / search · Esc close',pickCompare:'Pick one more item to compare',comparing:'Comparing',itemLinkCopied:'Item link copied',exported:'Collection exported',imported:'Collection imported',importFailed:'Import failed: invalid file',profileLinkCopied:'Profile link copied',pngDownloaded:'Profile PNG downloaded',downloadFailed:'Download failed',clearConfirm:'Clear profile set?',avatarUpdated:'Avatar updated',avatarRemoved:'Avatar removed',slotCleared:'Slot cleared',onlyProfile:'Only Banner, Frame, Chat and Badge fit the profile',addedProfile:'{name} added to your profile',setValue:'Set value',total:'Total',animatedBadge:'Animated',flagNew:'New',flagDiscounted:'Discounted',flagRare:'Rare',flagTournament:'Tournament',flagRanked:'Ranked',flagEvent:'Event',defaultSkin:'Default',secProfile:'Profile',secCollection:'Collection',secGames:'Games',secMoreGames:'More games',people:'People',login:'Log in',experiment:'EXPERIMENT',expNote:'Prototype only. Mock profiles, no real accounts yet.',searchUsers:'Search users…',noUsers:'No users found.',verified:'Verified',unverified:'Unverified',pending:'Verification pending',addFriend:'Add friend in Plato',linkExpires:'Invite link expires in {n}',linkExpired:'Invite link expired',report:'Report',backPeople:'Back to People',wishlistTitle:'Wishlist',loginGoogle:'Continue with Google',emailPh:'Email address',sendCode:'Email me a code',loginMock:'Mock login for the prototype. Nothing is sent or stored.',reported:'Report sent (mock). Thank you.',friendMock:'EXPERIMENT: friend link is a mock in this prototype.',codeSent:'EXPERIMENT: a code would be emailed to {email}.',googleMock:'EXPERIMENT: Google sign-in is not connected yet.',sample:'Sample',days:'{n}d {h}h',hours:'{h}h {m}m',birthday:'Birthday',upcomingBirthdays:'Upcoming birthdays',editBirthday:'Edit birthday',save:'Save',birthdaySaved:'Birthday saved (mock).',birthdayToday:'Today',birthdayIn:'in {n} days',birthdayTomorrow:'Tomorrow',leaderboard:'Wishes fulfilled',topGifters:'Top gifters',giftsGiven:'{n} wishes fulfilled',confirmGift:'Confirm gift received',giftConfirmed:'Gift confirmed (mock). Leaderboard updated.',pendingGifts:'Gifts waiting for confirmation',badgeHelper:'Helper',badgeGenerous:'Generous',badgeLegend:'Gift Legend',verifiedOnly:'Only verified gifters count. Receiver must confirm.',giftFrom:'{name} gifted you',cart:'Cart',addCart:'Add to cart',inCart:'In cart ✓',cartEmpty:'Your cart is empty. Add items from their page.',cartAdded:'{name} added to cart',cartRemoved:'{name} removed from cart',clearCart:'Clear cart',cartCleared:'Cart cleared',copyCartLink:'Copy cart link',cartLinkCopied:'Cart link copied. Share it with anyone.',cartLoaded:'Cart loaded: {n} items',close:'Close',back:'Back',copyFailed:'Copy failed. Copy the link from the address bar.',undo:'Undo',views:'Views',apply:'Apply'},
fa:{catalog:'کاتالوگ',collection:'کالکشن',profile:'ساخت پروفایل',filters:'فیلترها',clear:'پاک کردن همه',currency:'ارز',all:'همه',price:'قیمت',type:'نوع',flags:'ویژگیها',animated:'فقط متحرک',color:'رنگ',sort:'مرتب سازی',empty:'آیتمی پیدا نشد. یه فیلتر رو پاک کن.',myCollection:'کالکشن من',owned:'دارم',wishlist:'میخوام',copyProfile:'کپی لینک پروفایل',clearSet:'پاک کردن ست',similar:'آیتمهای مشابه',search:'جستجوی ۱۲٬۳۲۰ آیتم…',items:'آیتم',item:'آیتم',loadMore:'نمایش بیشتر',coin:'کوین',coins:'کوین',pip:'پیپ',pips:'پیپ',min:'حداقل',max:'حداکثر',sortRel:'مرتبط و جدیدها اول',sortPriceAsc:'قیمت کم به زیاد',sortPriceDesc:'قیمت زیاد به کم',sortName:'اسم الف تا ی',sortNameDesc:'اسم ی تا الف',reverseSort:'معکوس مرتب سازی',export:'خروجی JSON',import:'ورودی JSON',try:'امتحان روی پروفایل',copyLink:'کپی لینک',filtersBtn:'فیلترها',priceWarn:'حداقل قیمت از حداکثر بیشتره',notFound:'آیتم پیدا نشد',cleared:'ست پاک شد',credit:'ساخته هواداری هیراد. دیتا از پلاتوپدیا. وابسته به پلاتو نیست.',collEmpty:'هنوز چیزی نیست. روی یه آیتم دارم یا میخوام رو بزن.',yourSet:'ست تو',downloadPng:'دانلود PNG',liveHint:'پیش نمایش زنده. ستت روی همین دستگاه و تو لینک اشتراک ذخیره میشه.',identity:'هویت',username:'نام کاربری',bioLabel:'بایو / متن تم چت',wins:'بردها',platoAge:'سن پلاتو',aura:'آئورا',uploadAvatar:'آپلود آواتار',removeAvatar:'حذف آواتار',stars:'ستارهها',starSkin:'اسکین ستاره',idColor:'رنگ آیدی',searchColors:'جستجوی ۲۱۱ رنگ پلاتو…',banner:'بنر',frame:'قاب',chatBubble:'تم چت',badge:'نشان',searchBanner:'جستجوی بنر…',searchFrame:'جستجوی قاب…',searchBubble:'جستجوی تم چت…',searchBadge:'جستجوی نشان…',shuffle:'شانسی',none:'هیچکدام',changeColor:'تغییر رنگ',compare:'مقایسه',remove:'حذف',results:'{n} نتیجه',showingFirst:'نمایش {n} تای اول',itemsShowing:'{total} آیتم · نمایش {show} تا، سرچ کن تا کمتر بشه',noResults:'نتیجه‌ای نیست. یه املای دیگه رو امتحان کن.',applied:'{name} اعمال شد',removedToast:'{name} حذف شد',filtersCleared:'فیلترها پاک شد',keysHint:'کلیدها: / سرچ · Esc بستن',pickCompare:'یه آیتم دیگه برای مقایسه انتخاب کن',comparing:'در حال مقایسه',itemLinkCopied:'لینک آیتم کپی شد',exported:'کالکشن خروجی گرفته شد',imported:'کالکشن وارد شد',importFailed:'ورود ناموفق: فایل نامعتبره',profileLinkCopied:'لینک پروفایل کپی شد',pngDownloaded:'PNG پروفایل دانلود شد',downloadFailed:'دانلود ناموفق بود',clearConfirm:'ست پروفایل پاک بشه؟',avatarUpdated:'آواتار عوض شد',avatarRemoved:'آواتار حذف شد',slotCleared:'اسلات پاک شد',onlyProfile:'فقط بنر، قاب، تم چت و نشان روی پروفایل میان',addedProfile:'{name} به پروفایلت اضافه شد',setValue:'ارزش ست',total:'مجموع',animatedBadge:'متحرک',flagNew:'جدید',flagDiscounted:'تخفیف دار',flagRare:'کمیاب',flagTournament:'تورنومنت',flagRanked:'رنکد',flagEvent:'ایونت',defaultSkin:'پیش فرض',secProfile:'پروفایل',secCollection:'کالکشن',secGames:'بازیها',secMoreGames:'بقیه بازیها',people:'افراد',login:'ورود',experiment:'آزمایشی',expNote:'فقط نمونه ست. پروفایل‌ها ساختگی‌ان و حساب واقعی هنوز نیست.',searchUsers:'جستجوی کاربر…',noUsers:'کاربری پیدا نشد.',verified:'تایید شده',unverified:'تایید نشده',pending:'در انتظار تایید',addFriend:'افزودن دوست در پلاتو',linkExpires:'لینک دعوت تا {n} دیگه منقضی میشه',linkExpired:'لینک دعوت منقضی شده',report:'گزارش',backPeople:'برگشت به افراد',wishlistTitle:'ویش لیست',loginGoogle:'ادامه با گوگل',emailPh:'آدرس ایمیل',sendCode:'کد رو ایمیل کن',loginMock:'ورود ساختگی برای نمونه ست. چیزی ارسال یا ذخیره نمیشه.',reported:'گزارش ثبت شد (ساختگی). ممنون.',friendMock:'آزمایشی: لینک دوست تو این نمونه ساختگیه.',codeSent:'آزمایشی: کد به {email} ایمیل میشد.',googleMock:'آزمایشی: ورود گوگل هنوز وصل نیست.',sample:'نمونه',days:'{n} روز و {h} ساعت',hours:'{h} ساعت و {m} دقیقه',birthday:'تولد',upcomingBirthdays:'تولدهای نزدیک',editBirthday:'ویرایش تولد',save:'ذخیره',birthdaySaved:'تولد ذخیره شد (ساختگی).',birthdayToday:'امروز',birthdayIn:'{n} روز دیگه',birthdayTomorrow:'فردا',leaderboard:'آرزوهای برآورده شده',topGifters:'بهترین هدیه دهندهها',giftsGiven:'{n} آرزو برآورده کرده',confirmGift:'تایید دریافت هدیه',giftConfirmed:'هدیه تایید شد (ساختگی). لیدربورد آپدیت شد.',pendingGifts:'هدیههای منتظر تایید',badgeHelper:'یاری رسان',badgeGenerous:'بخشنده',badgeLegend:'افسانه هدیه',verifiedOnly:'فقط هدیه دهنده تایید شده حساب میشه. گیرنده باید تایید کنه.',giftFrom:'{name} بهت هدیه داد',cart:'سبد خرید',addCart:'افزودن به سبد',inCart:'تو سبد هست ✓',cartEmpty:'سبدت خالیه. از صفحه هر آیتم به سبد اضافه کن.',cartAdded:'{name} به سبد اضافه شد',cartRemoved:'{name} از سبد حذف شد',clearCart:'پاک کردن سبد',cartCleared:'سبد پاک شد',copyCartLink:'کپی لینک سبد',cartLinkCopied:'لینک سبد کپی شد. برای هرکی بفرست.',cartLoaded:'سبد بارگذاری شد: {n} آیتم',close:'بستن',back:'برگشت',copyFailed:'کپی نشد. لینک رو از نوار آدرس کپی کن.',undo:'برگردون',views:'بازدید',apply:'اعمال'},
es:{catalog:'Catálogo',collection:'Colección',profile:'Creador de perfil',filters:'Filtros',clear:'Borrar todo',currency:'Moneda',all:'Todo',price:'Precio',type:'Tipo',flags:'Etiquetas',animated:'Solo animados',color:'Color',sort:'Ordenar',empty:'Ningún objeto coincide. Prueba a quitar un filtro.',myCollection:'Mi colección',owned:'Tengo',wishlist:'Quiero',copyProfile:'Copiar enlace del perfil',clearSet:'Borrar conjunto',similar:'Objetos similares',search:'Buscar 12.320 objetos…',items:'objetos',item:'objeto',loadMore:'Cargar más',coin:'Moneda',coins:'Monedas',pip:'Pip',pips:'Pips',min:'Mín',max:'Máx',sortRel:'Relevancia / Nuevos primero',sortPriceAsc:'Precio: de menor a mayor',sortPriceDesc:'Precio: de mayor a menor',sortName:'Nombre A-Z',sortNameDesc:'Nombre Z-A',reverseSort:'Invertir orden',export:'Exportar JSON',import:'Importar JSON',try:'Probar en el perfil',copyLink:'Copiar enlace',filtersBtn:'Filtros',priceWarn:'El precio mínimo es mayor que el máximo',notFound:'Objeto no encontrado',cleared:'Conjunto borrado',credit:'Muestra de fans de Heiraad. Datos de Platopedia. Sin afiliación con Plato.',collEmpty:'Nada por aquí aún. Toca Tengo o Quiero en cualquier objeto.',yourSet:'Tu conjunto',downloadPng:'Descargar PNG',liveHint:'Vista previa en vivo. Tu conjunto se guarda en este dispositivo y en el enlace.',identity:'Identidad',username:'Nombre de usuario',bioLabel:'Bio / texto de burbuja',wins:'Victorias',platoAge:'Edad en Plato',aura:'Aura',uploadAvatar:'Subir avatar',removeAvatar:'Quitar avatar',stars:'Estrellas',starSkin:'Skin de estrella',idColor:'Color del ID',searchColors:'Buscar 211 colores de Plato…',banner:'Banner',frame:'Marco',chatBubble:'Burbuja de chat',badge:'Insignia',searchBanner:'Buscar banners…',searchFrame:'Buscar marcos…',searchBubble:'Buscar burbujas…',searchBadge:'Buscar insignias…',shuffle:'Aleatorio',none:'Ninguno',changeColor:'CAMBIAR COLOR',compare:'Comparar',remove:'Quitar',results:'{n} resultados',showingFirst:'mostrando los primeros {n}',itemsShowing:'{total} objetos · mostrando {show}, busca para filtrar',noResults:'Sin resultados. Prueba otra ortografía.',applied:'{name} aplicado',removedToast:'{name} eliminado',filtersCleared:'Filtros borrados',keysHint:'Teclas: / buscar · Esc cerrar',pickCompare:'Elige otro objeto para comparar',comparing:'Comparando',itemLinkCopied:'Enlace copiado',exported:'Colección exportada',imported:'Colección importada',importFailed:'Importación fallida: archivo no válido',profileLinkCopied:'Enlace del perfil copiado',pngDownloaded:'PNG del perfil descargado',downloadFailed:'Descarga fallida',clearConfirm:'¿Borrar el conjunto del perfil?',avatarUpdated:'Avatar actualizado',avatarRemoved:'Avatar eliminado',slotCleared:'Espacio borrado',onlyProfile:'Solo Banner, Marco, Burbuja e Insignia encajan en el perfil',addedProfile:'{name} añadido a tu perfil',setValue:'Valor del conjunto',total:'Total',animatedBadge:'Animado',flagNew:'Nuevo',flagDiscounted:'Descuento',flagRare:'Raro',flagTournament:'Torneo',flagRanked:'Ranked',flagEvent:'Evento',defaultSkin:'Predeterminado',secProfile:'Perfil',secCollection:'Colección',secGames:'Juegos',secMoreGames:'Más juegos',people:'Personas',login:'Iniciar sesión',experiment:'EXPERIMENTO',expNote:'Solo prototipo. Perfiles de ejemplo, aún sin cuentas reales.',searchUsers:'Buscar usuarios…',noUsers:'Sin usuarios.',verified:'Verificado',unverified:'Sin verificar',pending:'Verificación pendiente',addFriend:'Añadir amigo en Plato',linkExpires:'El enlace caduca en {n}',linkExpired:'Enlace caducado',report:'Denunciar',backPeople:'Volver a Personas',wishlistTitle:'Lista de deseos',loginGoogle:'Continuar con Google',emailPh:'Correo electrónico',sendCode:'Enviarme un código',loginMock:'Inicio de sesión simulado. No se envía ni guarda nada.',reported:'Denuncia enviada (simulada).',friendMock:'EXPERIMENTO: enlace simulado.',codeSent:'EXPERIMENTO: se enviaría un código a {email}.',googleMock:'EXPERIMENTO: Google aún no está conectado.',sample:'Ejemplo',days:'{n}d {h}h',hours:'{h}h {m}m',birthday:'Cumpleaños',upcomingBirthdays:'Cumpleaños próximos',editBirthday:'Editar cumpleaños',save:'Guardar',birthdaySaved:'Cumpleaños guardado (simulado).',birthdayToday:'Hoy',birthdayIn:'en {n} días',birthdayTomorrow:'Mañana',leaderboard:'Deseos cumplidos',topGifters:'Mejores donantes',giftsGiven:'{n} deseos cumplidos',confirmGift:'Confirmar regalo recibido',giftConfirmed:'Regalo confirmado (simulado). Clasificación actualizada.',pendingGifts:'Regalos esperando confirmación',badgeHelper:'Ayudante',badgeGenerous:'Generoso',badgeLegend:'Leyenda de regalos',verifiedOnly:'Solo cuentan donantes verificados. El receptor debe confirmar.',giftFrom:'{name} te regaló',cart:'Carrito',addCart:'Añadir al carrito',inCart:'En el carrito ✓',cartEmpty:'Tu carrito está vacío. Añade objetos desde su página.',cartAdded:'{name} añadido al carrito',cartRemoved:'{name} eliminado del carrito',clearCart:'Vaciar carrito',cartCleared:'Carrito vaciado',copyCartLink:'Copiar enlace del carrito',cartLinkCopied:'Enlace del carrito copiado. Compártelo con quien quieras.',cartLoaded:'Carrito cargado: {n} objetos',close:'Cerrar',back:'Atrás',copyFailed:'No se pudo copiar. Copia el enlace de la barra de direcciones.',undo:'Deshacer',views:'Vistas',apply:'Aplicar'},
fr:{catalog:'Catalogue',collection:'Collection',profile:'Créateur de profil',filters:'Filtres',clear:'Tout effacer',currency:'Monnaie',all:'Tout',price:'Prix',type:'Type',flags:'Étiquettes',animated:'Animés uniquement',color:'Couleur',sort:'Trier',empty:'Aucun objet ne correspond. Essayez de retirer un filtre.',myCollection:'Ma collection',owned:'Possédé',wishlist:'Souhaité',copyProfile:'Copier le lien du profil',clearSet:'Effacer le set',similar:'Objets similaires',search:'Rechercher 12 320 objets…',items:'objets',item:'objet',loadMore:'Charger plus',coin:'Pièce',coins:'Pièces',pip:'Pip',pips:'Pips',min:'Min',max:'Max',sortRel:'Pertinence / Nouveaux d’abord',sortPriceAsc:'Prix : croissant',sortPriceDesc:'Prix : décroissant',sortName:'Nom A-Z',sortNameDesc:'Nom Z-A',reverseSort:'Inverser le tri',export:'Exporter JSON',import:'Importer JSON',try:'Essayer sur le profil',copyLink:'Copier le lien',filtersBtn:'Filtres',priceWarn:'Le prix minimum dépasse le maximum',notFound:'Objet introuvable',cleared:'Set effacé',credit:'Vitrine de fan par Heiraad. Données via Platopedia. Non affilié à Plato.',collEmpty:'Rien ici pour le moment. Touchez Possédé ou Souhaité sur un objet.',yourSet:'Votre set',downloadPng:'Télécharger PNG',liveHint:'Aperçu en direct. Votre set est enregistré sur cet appareil et dans le lien.',identity:'Identité',username:'Nom d’utilisateur',bioLabel:'Bio / texte de bulle',wins:'Victoires',platoAge:'Âge Plato',aura:'Aura',uploadAvatar:'Envoyer un avatar',removeAvatar:'Retirer l’avatar',stars:'Étoiles',starSkin:'Skin d’étoile',idColor:'Couleur de l’ID',searchColors:'Rechercher 211 couleurs Plato…',banner:'Bannière',frame:'Cadre',chatBubble:'Bulle de chat',badge:'Badge',searchBanner:'Rechercher des bannières…',searchFrame:'Rechercher des cadres…',searchBubble:'Rechercher des bulles…',searchBadge:'Rechercher des badges…',shuffle:'Aléatoire',none:'Aucun',changeColor:'CHANGER LA COULEUR',compare:'Comparer',remove:'Retirer',results:'{n} résultats',showingFirst:'affichage des {n} premiers',itemsShowing:'{total} objets · {show} affichés, recherchez pour filtrer',noResults:'Aucun résultat. Essayez une autre orthographe.',applied:'{name} appliqué',removedToast:'{name} retiré',filtersCleared:'Filtres effacés',keysHint:'Touches : / rechercher · Échap fermer',pickCompare:'Choisissez un autre objet à comparer',comparing:'Comparaison',itemLinkCopied:'Lien de l’objet copié',exported:'Collection exportée',imported:'Collection importée',importFailed:'Import échoué : fichier invalide',profileLinkCopied:'Lien du profil copié',pngDownloaded:'PNG du profil téléchargé',downloadFailed:'Téléchargement échoué',clearConfirm:'Effacer le set du profil ?',avatarUpdated:'Avatar mis à jour',avatarRemoved:'Avatar retiré',slotCleared:'Emplacement effacé',onlyProfile:'Seuls Bannière, Cadre, Bulle et Badge vont sur le profil',addedProfile:'{name} ajouté à votre profil',setValue:'Valeur du set',total:'Total',animatedBadge:'Animé',flagNew:'Nouveau',flagDiscounted:'Promo',flagRare:'Rare',flagTournament:'Tournoi',flagRanked:'Ranked',flagEvent:'Événement',defaultSkin:'Défaut',secProfile:'Profil',secCollection:'Collection',secGames:'Jeux',secMoreGames:'Autres jeux',people:'Personnes',login:'Se connecter',experiment:'EXPÉRIENCE',expNote:'Prototype uniquement. Profils fictifs, pas encore de vrais comptes.',searchUsers:'Rechercher des utilisateurs…',noUsers:'Aucun utilisateur.',verified:'Vérifié',unverified:'Non vérifié',pending:'Vérification en attente',addFriend:'Ajouter en ami sur Plato',linkExpires:'Le lien expire dans {n}',linkExpired:'Lien expiré',report:'Signaler',backPeople:'Retour aux Personnes',wishlistTitle:'Liste de souhaits',loginGoogle:'Continuer avec Google',emailPh:'Adresse e-mail',sendCode:'M’envoyer un code',loginMock:'Connexion fictive. Rien n’est envoyé ni stocké.',reported:'Signalement envoyé (fictif).',friendMock:'EXPÉRIENCE : lien fictif.',codeSent:'EXPÉRIENCE : un code serait envoyé à {email}.',googleMock:'EXPÉRIENCE : Google pas encore connecté.',sample:'Exemple',days:'{n}j {h}h',hours:'{h}h {m}m',birthday:'Anniversaire',upcomingBirthdays:'Anniversaires à venir',editBirthday:'Modifier l’anniversaire',save:'Enregistrer',birthdaySaved:'Anniversaire enregistré (fictif).',birthdayToday:'Aujourd’hui',birthdayIn:'dans {n} jours',birthdayTomorrow:'Demain',leaderboard:'Souhaits exaucés',topGifters:'Meilleurs donateurs',giftsGiven:'{n} souhaits exaucés',confirmGift:'Confirmer le cadeau reçu',giftConfirmed:'Cadeau confirmé (fictif). Classement mis à jour.',pendingGifts:'Cadeaux en attente de confirmation',badgeHelper:'Aidant',badgeGenerous:'Généreux',badgeLegend:'Légende des cadeaux',verifiedOnly:'Seuls les donateurs vérifiés comptent. Le destinataire doit confirmer.',giftFrom:'{name} vous a offert',cart:'Panier',addCart:'Ajouter au panier',inCart:'Dans le panier ✓',cartEmpty:'Votre panier est vide. Ajoutez des objets depuis leur page.',cartAdded:'{name} ajouté au panier',cartRemoved:'{name} retiré du panier',clearCart:'Vider le panier',cartCleared:'Panier vidé',copyCartLink:'Copier le lien du panier',cartLinkCopied:'Lien du panier copié. Partagez-le.',cartLoaded:'Panier chargé : {n} objets',close:'Fermer',back:'Retour',copyFailed:'Copie impossible. Copiez le lien depuis la barre d’adresse.',undo:'Annuler',views:'Vues',apply:'Appliquer'},
ar:{catalog:'الكتالوج',collection:'المجموعة',profile:'منشئ الملف الشخصي',filters:'الفلاتر',clear:'مسح الكل',currency:'العملة',all:'الكل',price:'السعر',type:'النوع',flags:'العلامات',animated:'المتحرك فقط',color:'اللون',sort:'الترتيب',empty:'لا توجد عناصر مطابقة. جرّب إزالة فلتر.',myCollection:'مجموعتي',owned:'عندي',wishlist:'أريده',copyProfile:'نسخ رابط الملف',clearSet:'مسح المجموعة',similar:'عناصر مشابهة',search:'ابحث في 12,320 عنصرًا…',items:'عنصرًا',item:'عنصر',loadMore:'تحميل المزيد',coin:'عملة',coins:'عملات',pip:'نقطة',pips:'نقاط',min:'الأدنى',max:'الأقصى',sortRel:'الأهمية / الجديد أولًا',sortPriceAsc:'السعر: من الأقل للأعلى',sortPriceDesc:'السعر: من الأعلى للأقل',sortName:'الاسم أ-ي',sortNameDesc:'الاسم ي-أ',reverseSort:'عكس الترتيب',export:'تصدير JSON',import:'استيراد JSON',try:'جرّبه على الملف',copyLink:'نسخ الرابط',filtersBtn:'الفلاتر',priceWarn:'السعر الأدنى أكبر من الأقصى',notFound:'العنصر غير موجود',cleared:'تم مسح المجموعة',credit:'عرض من صنع المعجبين بواسطة هيراد. البيانات من Platopedia. غير تابع لـ Plato.',collEmpty:'لا شيء هنا بعد. اضغط عندي أو أريده على أي عنصر.',yourSet:'مجموعتك',downloadPng:'تنزيل PNG',liveHint:'معاينة مباشرة. تُحفظ مجموعتك على هذا الجهاز وفي رابط المشاركة.',identity:'الهوية',username:'اسم المستخدم',bioLabel:'النبذة / نص الفقاعة',wins:'الانتصارات',platoAge:'عمر Plato',aura:'الهالة',uploadAvatar:'رفع صورة',removeAvatar:'إزالة الصورة',stars:'النجوم',starSkin:'مظهر النجمة',idColor:'لون المعرف',searchColors:'ابحث في 211 لونًا من Plato…',banner:'البانر',frame:'الإطار',chatBubble:'فقاعة الدردشة',badge:'الشارة',searchBanner:'ابحث عن بانر…',searchFrame:'ابحث عن إطار…',searchBubble:'ابحث عن فقاعة…',searchBadge:'ابحث عن شارة…',shuffle:'عشوائي',none:'لا شيء',changeColor:'تغيير اللون',compare:'قارن',remove:'إزالة',results:'{n} نتيجة',showingFirst:'عرض أول {n}',itemsShowing:'{total} عنصرًا · عرض {show}، ابحث للتصفية',noResults:'لا نتائج. جرّب إملاءً آخر.',applied:'تم تطبيق {name}',removedToast:'تمت إزالة {name}',filtersCleared:'تم مسح الفلاتر',keysHint:'المفاتيح: / بحث · Esc إغلاق',pickCompare:'اختر عنصرًا آخر للمقارنة',comparing:'جارٍ المقارنة',itemLinkCopied:'تم نسخ رابط العنصر',exported:'تم تصدير المجموعة',imported:'تم استيراد المجموعة',importFailed:'فشل الاستيراد: ملف غير صالح',profileLinkCopied:'تم نسخ رابط الملف',pngDownloaded:'تم تنزيل PNG الملف',downloadFailed:'فشل التنزيل',clearConfirm:'مسح مجموعة الملف؟',avatarUpdated:'تم تحديث الصورة',avatarRemoved:'تمت إزالة الصورة',slotCleared:'تم مسح الخانة',onlyProfile:'فقط البانر والإطار والفقاعة والشارة تناسب الملف',addedProfile:'تمت إضافة {name} إلى ملفك',setValue:'قيمة المجموعة',total:'المجموع',animatedBadge:'متحرك',flagNew:'جديد',flagDiscounted:'مخفّض',flagRare:'نادر',flagTournament:'بطولة',flagRanked:'مصنّف',flagEvent:'حدث',defaultSkin:'الافتراضي',secProfile:'الملف الشخصي',secCollection:'المجموعة',secGames:'الألعاب',secMoreGames:'ألعاب أخرى',people:'الأشخاص',login:'تسجيل الدخول',experiment:'تجريبي',expNote:'نموذج أولي فقط. ملفات وهمية، لا حسابات حقيقية بعد.',searchUsers:'ابحث عن مستخدمين…',noUsers:'لا مستخدمين.',verified:'موثّق',unverified:'غير موثّق',pending:'التوثيق قيد الانتظار',addFriend:'أضف صديقًا في Plato',linkExpires:'ينتهي رابط الدعوة خلال {n}',linkExpired:'انتهى رابط الدعوة',report:'إبلاغ',backPeople:'عودة إلى الأشخاص',wishlistTitle:'قائمة الأمنيات',loginGoogle:'المتابعة مع Google',emailPh:'البريد الإلكتروني',sendCode:'أرسل لي رمزًا',loginMock:'دخول وهمي للنموذج. لا يُرسل ولا يُحفظ شيء.',reported:'تم الإبلاغ (وهمي). شكرًا.',friendMock:'تجريبي: رابط الصديق وهمي.',codeSent:'تجريبي: كان سيُرسل رمز إلى {email}.',googleMock:'تجريبي: Google غير متصل بعد.',sample:'مثال',days:'{n} يوم {h} ساعة',hours:'{h} ساعة {m} دقيقة',birthday:'عيد الميلاد',upcomingBirthdays:'أعياد ميلاد قادمة',editBirthday:'تعديل عيد الميلاد',save:'حفظ',birthdaySaved:'تم حفظ عيد الميلاد (وهمي).',birthdayToday:'اليوم',birthdayIn:'بعد {n} يوم',birthdayTomorrow:'غدًا',leaderboard:'أمنيات تحققت',topGifters:'أفضل المهدين',giftsGiven:'حقق {n} أمنية',confirmGift:'تأكيد استلام الهدية',giftConfirmed:'تم تأكيد الهدية (وهمي). تم تحديث الترتيب.',pendingGifts:'هدايا بانتظار التأكيد',badgeHelper:'مساعد',badgeGenerous:'كريم',badgeLegend:'أسطورة الهدايا',verifiedOnly:'يُحتسب المهدون الموثقون فقط. يجب أن يؤكد المستلم.',giftFrom:'أهداك {name}',cart:'سلة الشراء',addCart:'أضف إلى السلة',inCart:'في السلة ✓',cartEmpty:'سلتك فارغة. أضف عناصر من صفحتها.',cartAdded:'تمت إضافة {name} إلى السلة',cartRemoved:'تمت إزالة {name} من السلة',clearCart:'إفراغ السلة',cartCleared:'تم إفراغ السلة',copyCartLink:'نسخ رابط السلة',cartLinkCopied:'تم نسخ رابط السلة. شاركه مع من تريد.',cartLoaded:'تم تحميل السلة: {n} عنصرًا',close:'إغلاق',back:'رجوع',copyFailed:'فشل النسخ. انسخ الرابط من شريط العنوان.',undo:'تراجع',views:'المشاهدات',apply:'تطبيق'}
};
let lang=store.get('plato-lang','');
if(!LANGS[lang]){ /* no stored choice: browser language, else English */
  lang='en';
  for(const n of (navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language])){
    const c=String(n||'').toLowerCase().split('-')[0];
    if(LANGS[c]){lang=c;break}
  }
}
const t=(k,vars)=>{let s=(I18N[lang]&&I18N[lang][k])||I18N.en[k]||k;if(vars)for(const v in vars)s=s.replaceAll('{'+v+'}',vars[v]);return s};
function applyLang(saveChoice){
  document.documentElement.lang=lang;
  document.documentElement.dir=LANGS[lang].dir;
  $$('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n)); $$('[data-i18n-ph]').forEach(el=>el.placeholder=t(el.dataset.i18nPh)); $('#filterBtn').textContent=t('filtersBtn');
  $('#search').placeholder=DATA?t('search').replace(/[0-9۰-۹][0-9۰-۹.,٬ ]*/,fmt(DATA.meta.count)+' '):t('search');
  $$('[data-close],[data-cart-close],[data-login-close]').forEach(el=>el.setAttribute('aria-label',t('close'))); const db=$('#dBack'); if(db)db.setAttribute('aria-label',t('back')); const lm=$('#loginModal'); if(lm)lm.setAttribute('aria-label',t('login'));
  const rb=$('#reverseSort'); if(rb){rb.setAttribute('aria-label',t('reverseSort'));rb.title=t('reverseSort')}
  const sel=$('#langSel'); if(sel)sel.value=lang;
  const pMin=$('#priceMin'),pMax=$('#priceMax'); if(pMin)pMin.value=formatPrice(state.min); if(pMax)pMax.value=formatPrice(state.max);
  if(saveChoice)store.set('plato-lang',lang); /* only explicit picks override browser default */
  if(DATA){$('#metaLine').innerHTML=`${fmt(DATA.meta.count)} ${t('items')} · <img class="curIcon" src="assets/coin.png" alt=""> ${fmt(DATA.meta.coins)} · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(DATA.meta.pips)}`;buildFilters();if(state.view==='collection')renderCollection();if(state.view==='profile')renderProfile();applyFilters(true);if(state.view==='people')renderPeople();renderCart();syncCartBtn();if(current&&!$('#drawer').hidden)openDrawer(current,true)}
}

let toastTimer=0,toastClearTimer=0;
function toast(msg){const el=$('#toast');if(!el)return;clearTimeout(toastTimer);clearTimeout(toastClearTimer);el.textContent=msg;el.classList.add('show');toastTimer=setTimeout(()=>{el.classList.remove('show');toastClearTimer=setTimeout(()=>{el.textContent=''},300)},1800)}

/* ---------- fuzzy search ---------- */
function norm(s){return s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function subseq(q,s){let i=0;for(const c of s){if(c===q[i])i++;if(i===q.length)return true}return i===q.length}
let NORM_NAME=new Map(), NORM_HAY=new Map(), TYPE_NORM=[];
function buildNormCache(){TYPE_NORM=DATA.types.map(x=>norm(x));NORM_NAME=new Map();NORM_HAY=new Map();for(const it of ITEMS){const n=norm(it[1]);NORM_NAME.set(it[0],n);NORM_HAY.set(it[0],n+' '+TYPE_NORM[it[2]]+' '+norm(it[9]||''))}}
function score(it,q,allowSub=true){
  if(q && String(it[0])===q.replace(/ /g,''))return 1000;
  if(!q)return (it[5]&1)?2:0;
  const name=NORM_NAME.get(it[0])||norm(it[1]), hay=NORM_HAY.get(it[0])||name;
  let sc=0;
  for(const tok of q.split(' ')){
    if(!tok)continue;
    if(name===tok)sc+=100; else if(name.startsWith(tok))sc+=60;
    else if(name.includes(tok))sc+=40; else if(hay.includes(tok))sc+=15;
    else if(allowSub&&tok.length>=3&&subseq(tok,name.replace(/ /g,'')))sc+=8;
    else return -1;
  }
  if(it[5]&1)sc+=3;
  return sc;
}
let firstFilter=true;
function applyFilters(keepScroll){
  const faMap=Object.fromEntries(Object.entries(TYPE_FA).map(([en,fa])=>[fa,en])); let qRaw=state.q; for(const [fa,en] of Object.entries(faMap).sort((x,y)=>y[0].length-x[0].length)) qRaw=qRaw.split(fa).join(' '+en+' '); const q=norm(qRaw), minRaw=parsePrice(state.min), maxRaw=parsePrice(state.max), min=minRaw===''?null:+minRaw, max=maxRaw===''?null:+maxRaw;
  const warn=$('#priceWarn'); if(warn){const bad=min!==null&&max!==null&&min>max;warn.hidden=!bad;warn.textContent=bad?t('priceWarn'):''}
  const run=allowSub=>{
  const out=[];
  for(const it of ITEMS){
    if(state.types.size&&!state.types.has(it[2]))continue;
    if(state.currency!==''&&it[4]!==+state.currency)continue;
    if(min!==null&&it[3]<min)continue;
    if(max!==null&&it[3]>max)continue;
    if(state.animated&&!it[8])continue;
    if(state.hues.size&&!state.hues.has(it[7]))continue;
    let ok=true; for(const f of state.flags){if(!(it[5]&f)){ok=false;break}}
    if(!ok)continue;
    const sc=score(it,q,allowSub); if(sc<0)continue;
    out.push([sc,it]);
  }
  return out;};
  let out=(state.q.trim()&&!q)?[]:run(false); if(q&&out.length<10)out=run(true);
  const val=it=>it[4]?it[3]*250:it[3];
  const rank=it=>{const tn=typeName(it);return (it[5]&1)?0:(it[5]&2)?1:['Banner','Frame','Chat','Badge'].includes(tn)?2:3};
  const by={ 'price-asc':(a,b)=>val(a[1])-val(b[1])||a[1][1].localeCompare(b[1][1]),
    'price-desc':(a,b)=>val(b[1])-val(a[1])||a[1][1].localeCompare(b[1][1]),
    'name':(a,b)=>a[1][1].localeCompare(b[1][1]),
    'name-desc':(a,b)=>b[1][1].localeCompare(a[1][1]),
    'relevance':(a,b)=>b[0]-a[0]||rank(a[1])-rank(b[1])||a[1][1].localeCompare(b[1][1])};
  out.sort(by[state.sort]||by.relevance);
  if(state.sort==='relevance'&&state.sortRev)out.reverse();
  filtered=out.map(x=>x[1]); shown=0;
  $('#resultCount').textContent=`${fmt(filtered.length)} ${filtered.length===1?t('item'):t('items')}`; updateFacetCounts();
  const bits=[];
  if(state.q)bits.push(`“${state.q}”`);
  if(state.currency!=='')bits.push(state.currency==='1'?t('pips'):t('coins'));
  if(state.types.size)bits.push([...state.types].map(i=>typeLabel(DATA.types[i])).join(', '));
  if(min!==null||max!==null)bits.push(`${min!==null?fmt(min):''}–${max!==null?fmt(max):''}`);
  if(state.flags.size)bits.push([...state.flags].map(f=>t('flag'+FLAG_DEFS.find(d=>d[0]===f)[1])).join(', '));
  if(state.hues.size)bits.push([...state.hues].map(i=>hueLabel(DATA.hues[i])).join(', '));
  if(state.animated)bits.push(t('animated'));
  $('#activeFilters').textContent=bits.join(' · ');
  $('#grid').innerHTML=''; $('#empty').hidden=filtered.length>0;
  if(!keepScroll&&!firstFilter&&state.view==='catalog')window.scrollTo({top:0}); firstFilter=false;
  renderMore();
}
function updateFacetCounts(){
  const typeCounts=new Map(), flagCounts=new Map();
  for(const it of ITEMS){
    if(state.currency!==''&&it[4]!==+state.currency)continue;
    if(state.animated&&!it[8])continue;
    typeCounts.set(it[2],(typeCounts.get(it[2])||0)+1);
    for(const [bit] of FLAG_DEFS) if(it[5]&bit)flagCounts.set(bit,(flagCounts.get(bit)||0)+1);
  }
  $$('#typeList .check').forEach(el=>{const n=el.querySelector('.n');if(n)n.textContent=fmt(typeCounts.get(+el.querySelector('input').dataset.type)||0)});
  $$('#flagList .check').forEach(el=>{const n=el.querySelector('.n');if(n)n.textContent=fmt(flagCounts.get(+el.querySelector('input').dataset.flag)||0)});
}
function badges(it){
  let h='';
  for(const [bit,label] of FLAG_DEFS) if(it[5]&bit) h+=`<span class="badge ${label.toLowerCase()}">${t('flag'+label)}</span>`;
  if(it[8])h+=`<span class="badge">${t('animatedBadge')}</span>`;
  if(owned.has(it[0]))h+=`<span class="badge owned">${t('owned')}</span>`;
  if(wish.has(it[0]))h+=`<span class="badge wish">${t('wishlist')}</span>`;
  return h;
}
const CART_SVG='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';
function syncQuickAdd(){
  $$('.quick-add').forEach(b=>{const inC=cart.includes(b.dataset.id);b.classList.toggle('in-cart',inC);b.innerHTML=inC?'✓':CART_SVG;b.setAttribute('aria-pressed',String(inC));const it=byId.get(b.dataset.id);b.setAttribute('aria-label',(inC?t('inCart'):t('addCart'))+(it?': '+it[1]:''))});
}
function toggleCart(it){
  if(cart.includes(it[0])){cart=cart.filter(id=>id!==it[0]);toast(t('cartRemoved',{name:it[1]}))}
  else{if(cart.length>=CART_MAX){toast(t('cart'));return}cart.push(it[0]);toast(t('cartAdded',{name:it[1]}))}
  saveCart();renderCart();syncCartBtn();syncQuickAdd();
}

/* Animated WebP: only decode/play near viewport. Offscreen src is dropped
   (frees the decoder, HTTP cache makes return instant); reduced-motion
   users get a frozen first frame via canvas (CDN sends CORS *). */
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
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
        if(reduceMotion.matches){img.crossOrigin='anonymous';img.addEventListener('load',()=>freezeAnim(img),{once:true})}
        img.src=img.dataset.animSrc;img.classList.remove('anim-paused');
      }
    }else if(img.getAttribute('src')&&!img.dataset.frozen){
      img.removeAttribute('src');img.classList.add('anim-paused');
    }
  }
},{rootMargin:'300px 0px'}):null;
function watchAnim(root){
  if(!animIO){root.querySelectorAll('img[data-anim-src]').forEach(i=>{i.src=i.dataset.animSrc});return}
  root.querySelectorAll('img[data-anim-src]').forEach(i=>animIO.observe(i));
}
reduceMotion.addEventListener?.('change',()=>{$$('img[data-anim-src]').forEach(i=>{if(!i.dataset.frozen&&i.getAttribute('src')){i.removeAttribute('src');animIO&&animIO.unobserve(i);animIO&&animIO.observe(i)}})});

function card(it){
  const wrap=document.createElement('div'); wrap.className='card-wrap';
  const b=document.createElement('button'); b.className='card'; b.type='button';
  b.innerHTML=`<span class="thumb"><img loading="lazy" decoding="async" alt="" ${it[8]?`class="anim anim-paused" data-anim-src="${esc(imgUrl(it))}"`:`src="${esc(imgUrl(it))}"`} onerror="this.style.opacity=.15"></span>
    <span class="body" style="display:block"><span class="name" style="display:block">${esc(it[1])}</span>
    <span class="sub" style="display:block">${esc(typeNameDisplay(it))} · #${esc(it[0])}</span>
    <span class="badges">${badges(it)}</span>
    <span class="price ${it[4]?'pips':''}">${priceLabel(it)}</span></span>`;
  b.addEventListener('click',()=>openDrawer(it));
  const q=document.createElement('button'); q.type='button'; q.className='quick-add'; q.dataset.id=it[0];
  q.addEventListener('click',e=>{e.stopPropagation();toggleCart(it)});
  wrap.appendChild(b); wrap.appendChild(q); if(it[8])watchAnim(wrap);
  const inC=cart.includes(it[0]); q.classList.toggle('in-cart',inC); q.innerHTML=inC?'✓':CART_SVG;
  q.setAttribute('aria-pressed',String(inC)); q.setAttribute('aria-label',(inC?t('inCart'):t('addCart'))+': '+it[1]);
  return wrap;
}
function renderMore(){
  const grid=$('#grid'), frag=document.createDocumentFragment();
  const end=Math.min(shown+pageSize(),filtered.length);
  for(let i=shown;i<end;i++)frag.appendChild(card(filtered[i]));
  grid.appendChild(frag); shown=end;
  $('#loadMore').hidden=filtered.length<=pageSize()||shown>=filtered.length;
  if(shown<filtered.length)$('#loadMore').textContent=`${t('loadMore')} (${fmt(filtered.length-shown)})`;
}

/* ---------- drawer ---------- */
function similar(it){
  const toks=new Set((NORM_NAME.get(it[0])||norm(it[1])).split(' ').filter(t=>t.length>2));
  return ITEMS.filter(x=>x[0]!==it[0]).map(x=>{
    let s=0; if(x[2]===it[2])s+=3; if(x[7]===it[7])s+=2; if(x[4]===it[4])s+=1;
    for(const t of (NORM_NAME.get(x[0])||'').split(' ')) if(toks.has(t))s+=4;
    if(Math.abs(Math.log10(x[3]+1)-Math.log10(it[3]+1))<0.4)s+=1;
    return [s,x];
  }).filter(x=>x[0]>=5).sort((a,b)=>b[0]-a[0]).slice(0,12).map(x=>x[1]);
}
function slotFor(it){return {Banner:'banner',Frame:'frame',Chat:'bubble',Badge:'badge'}[typeName(it)]||null}
let lastFocus=null, drawerStack=[];
const closeTimers=new WeakMap();
function showDrawer(el){const tm=closeTimers.get(el);if(tm){clearTimeout(tm);closeTimers.delete(el)}el.classList.remove('closing');el.hidden=false}
function hideDrawer(el,after){
  if(el.hidden)return;
  if(reduceMotion.matches){el.hidden=true;el.classList.remove('closing');after&&after();return}
  el.classList.add('closing');
  const tm=setTimeout(()=>{closeTimers.delete(el);el.hidden=true;el.classList.remove('closing');after&&after()},230);
  closeTimers.set(el,tm);
}
function openDrawer(it,keepFocus,fromHistory){
  current=it;
  const dImg=$('#dImg'); delete dImg.dataset.frozen;
  if(it[8]&&reduceMotion.matches){dImg.crossOrigin='anonymous';dImg.addEventListener('load',()=>freezeAnim(dImg),{once:true})}else dImg.removeAttribute('crossorigin');
  dImg.src=imgUrl(it); dImg.alt=it[1];
  $('#dName').textContent=it[1];
  $('#dMeta').innerHTML=`${esc(typeNameDisplay(it))} · ${priceLabel(it)} · #${esc(it[0])}${it[8]?' · '+t('animatedBadge'):''}`;
  $('#dInfo').textContent=it[9]||'';
  $('#dAudio').innerHTML=it[10]?`<audio controls preload="none" src="${DATA.meta.audio_base}${esc(it[10])}"></audio>`:'';
  $('#dFlags').innerHTML=badges(it);
  $('#dPlatopedia').href=`https://platopedia.com/items?id=${encodeURIComponent(it[0])}`;
  syncCartBtn();
  $('#dWish').textContent=wish.has(it[0])?'♥ '+t('wishlist')+' ✓':'♥ '+t('wishlist'); $('#dWish').classList.toggle('activeBtn',wish.has(it[0]));
  const sim=$('#dSimilar'); sim.innerHTML='';
  similar(it).forEach(x=>sim.appendChild(card(x)));
  const wasHidden=$('#drawer').hidden||$('#drawer').classList.contains('closing');
  showDrawer($('#drawer')); document.body.style.overflow='hidden';
  if(!wasHidden&&!reduceMotion.matches){const panel=$('#drawer .drawer-panel');panel.classList.remove('item-in');void panel.offsetWidth;panel.classList.add('item-in')}
  if(wasHidden&&!keepFocus){lastFocus=document.activeElement;$('#dBack')?.focus()}
  if(fromHistory==='deep'){history.replaceState({drawer:it[0],deep:1},'','#item='+it[0])}
  else if(!fromHistory&&!keepFocus&&drawerStack[drawerStack.length-1]!==it[0]){
    drawerStack.push(it[0]);history.pushState({drawer:it[0]},'','#item='+it[0]);
  }
}
function closeDrawerUI(){hideDrawer($('#drawer'),()=>{if($('#cartDrawer').hidden)document.body.style.overflow=''});if(lastFocus&&document.contains(lastFocus))lastFocus.focus()}
function closeDrawer(){
  if($('#drawer').hidden)return;
  if(drawerStack.length){history.back()} /* popstate closes or shows previous item */
  else{closeDrawerUI();history.replaceState(null,'',location.pathname+location.search)}
}

/* ---------- cart ---------- */
function saveCart(){store.set('plato-cart',cart)}
function syncCartBtn(){const b=$('#dCart');if(!b||!current)return;const inC=cart.includes(current[0]);b.textContent=inC?t('inCart'):t('addCart');b.classList.toggle('in-cart',inC);b.setAttribute('aria-pressed',String(inC))}
function cartItems(){return cart.map(id=>byId.get(id)).filter(Boolean)}
function renderCart(){
  if(byId.size){const pruned=cart.filter(id=>byId.has(id));if(pruned.length!==cart.length){cart=pruned;saveCart()}}
  const items=cartItems();
  const fab=$('#cartFab'); if(fab){const prev=fab.dataset.count;fab.hidden=items.length===0;fab.dataset.count=items.length;fab.setAttribute('aria-label',t('cart')+' ('+fmt(items.length)+')');const c=$('#cartFabCount');if(c)c.textContent=fmt(items.length);if(prev!==undefined&&+prev!==items.length&&items.length&&!reduceMotion.matches){fab.classList.remove('bump');void fab.offsetWidth;fab.classList.add('bump')}}
  const list=$('#cartList'); if(!list)return;
  $('#cartEmpty').hidden=items.length>0;
  list.innerHTML='';
  for(const it of items){
    const row=document.createElement('div');row.className='cart-row';
    row.innerHTML=`<button type="button" class="cart-open"><span class="cart-thumb"><img loading="lazy" decoding="async" alt="" ${it[8]?`class="anim anim-paused" data-anim-src="${esc(imgUrl(it))}"`:`src="${esc(imgUrl(it))}"`} onerror="this.style.opacity=.15"></span><span class="cart-main"><strong>${esc(it[1])}</strong><small>${esc(typeNameDisplay(it))} · #${esc(it[0])}</small><span class="price ${it[4]?'pips':''}">${priceLabel(it)}</span></span></button><button type="button" class="ghost small cart-remove" aria-label="${esc(t('remove'))}: ${esc(it[1])}">✕</button>`;
    row.querySelector('.cart-open').addEventListener('click',()=>{closeCartUI();openDrawer(it)});
    row.querySelector('.cart-remove').addEventListener('click',()=>{if(row.classList.contains('leaving'))return;const done=()=>{cart=cart.filter(id=>id!==it[0]);saveCart();renderCart();syncCartBtn();syncQuickAdd();toast(t('cartRemoved',{name:it[1]}));$('#cartDrawer .close')?.focus()};if(reduceMotion.matches)done();else{row.classList.add('leaving');setTimeout(done,185)}});
    list.appendChild(row); if(it[8])watchAnim(row);
  }
  const tt=totals(new Set(cart));
  $('#cartTotals').hidden=items.length===0;
  $('#cartTotals').innerHTML=items.length?`
    ${tt.c>0?`<div class="cart-total-row"><span><img class="curIcon" src="assets/coin.png" alt=""> ${t('total')} ${t('coins')}</span><strong>${fmt(tt.c)}</strong></div>`:''}
    ${tt.p>0?`<div class="cart-total-row"><span><img class="curIcon" src="assets/pip.png" alt=""> ${t('total')} ${t('pips')}</span><strong>${fmt(tt.p)}</strong></div>`:''}
    <p class="cart-note">${fmt(items.length)} ${items.length===1?t('item'):t('items')}</p>`:'';
  $('#cartShare').disabled=items.length===0;
  $('#cartClear').disabled=items.length===0;
}
function openCart(fromHistory){
  renderCart();const wasHidden=$('#cartDrawer').hidden||$('#cartDrawer').classList.contains('closing');showDrawer($('#cartDrawer'));document.body.style.overflow='hidden';
  if(wasHidden&&!fromHistory)lastFocus=document.activeElement;
  if(wasHidden)$('#cartDrawer .close')?.focus();
  if(!fromHistory&&!(history.state&&history.state.cart))history.pushState({cart:1},'','#cart');
}
function closeCartUI(){hideDrawer($('#cartDrawer'),()=>{if($('#drawer').hidden)document.body.style.overflow=''})}
function closeCart(){
  if($('#cartDrawer').hidden)return;
  if(history.state&&history.state.cart){history.back()} /* popstate closes cart */
  else{closeCartUI();if(lastFocus&&document.contains(lastFocus))lastFocus.focus()}
}
function loadCartFromHash(){
  if(!location.hash.startsWith('#cart='))return false;
  let raw=''; try{raw=decodeURIComponent(location.hash.slice(6))}catch{return false}
  const ids=[...new Set(raw.split(',').map(x=>x.trim()).filter(id=>byId.has(id)))].slice(0,CART_MAX);
  history.replaceState(null,'',location.pathname+location.search);
  if(!ids.length)return false;
  cart=[...new Set([...cart,...ids])].slice(0,CART_MAX);
  saveCart();renderCart();syncCartBtn();syncQuickAdd();
  openCart();toast(t('cartLoaded',{n:fmt(ids.length)}));
  return true;
}
function saveCollection(){store.set('plato-owned',[...owned]);store.set('plato-wish',[...wish]);renderCollection();updateCollPill()}
function updateCollPill(){const el=$('#collCount');if(el)el.textContent=new Set([...owned,...wish]).size||''}
function totals(set){let c=0,p=0;for(const id of set){const it=byId.get(id);if(!it)continue;it[4]?p+=it[3]:c+=it[3]}return{c,p}}
function renderCollection(){
  const set=state.collTab==='owned'?owned:wish;
  const ot=totals(owned), w=totals(wish);
  const pct=DATA?Math.round(owned.size/DATA.meta.count*1000)/10:0;
  $('#collTotals').innerHTML=`${fmt(owned.size)}/${fmt(DATA?DATA.meta.count:0)} (${pct}%) · `+`${t('owned')}: <img class="curIcon" src="assets/coin.png" alt=""> ${fmt(ot.c)} · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(ot.p)} | ${t('wishlist')}: <img class="curIcon" src="assets/coin.png" alt=""> ${fmt(w.c)} · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(w.p)}`;
  const grid=$('#collGrid'); grid.innerHTML='';
  const items=[...set].map(id=>byId.get(id)).filter(Boolean).sort((a,b)=>a[1].localeCompare(b[1]));
  items.slice(0,240).forEach(it=>{const wrap=document.createElement('div');wrap.className='collWrap';wrap.appendChild(card(it));
    const rm=document.createElement('button');rm.className='ghost small removeBtn';rm.textContent='✕ '+t('remove');
    rm.onclick=()=>{(state.collTab==='owned'?owned:wish).delete(it[0]);saveCollection();applyFilters();toast(t('removedToast',{name:it[1]}))};
    wrap.appendChild(rm);grid.appendChild(wrap)});
  $('#collEmpty').hidden=items.length>0;
}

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
    .then(d=>{PB_ASSETS=d;return d})
    .catch(e=>{pbAssetsPromise=null;dbg('profile assets fail '+(e&&e.message));return null});
  return pbAssetsPromise;
}
const PB_SAMPLE_BIO='Hey! This is my profile, what do you think?';
const STAR_SKINS=[['','Default',PB_GOLD_STAR],['fuzzy','Fuzzy Star','star_skins/iap_badge_fuzzystar_54x54.webp'],['birthday','Birthday Star','star_skins/iap_badge_birthdaystar2_54x54.webp'],['black','Black Star','star_skins/iap_badge_blackstar_54x54.webp'],['og-gold','OG Gold Star Skin','star_skins/iap_badge_oggoldstar_54x54.webp'],['plato-blue','Plato Blue Star','star_skins/iap_badge_platobluestar2_54x54.webp'],['verified','Verified Star','star_skins/iap_badge_verifiedstar_54x54.webp']];
let PB_COLORS=[['Default White',PB_DEFAULT_COLOR]]; let pbColorQuery='', pbColorsLoaded=false;
function loadPbColors(){
  if(pbColorsLoaded)return; pbColorsLoaded=true;
  fetch('data/id-colors.json').then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})
    .then(c=>{
      const seen=new Set([PB_DEFAULT_COLOR]);
      PB_COLORS=[['Default White',PB_DEFAULT_COLOR],...c.filter(([,col])=>{const k=String(col).toLowerCase();if(seen.has(k))return false;seen.add(k);return true})];
      if(state.view==='profile')renderPbIdentity();
    }).catch(()=>{pbColorsLoaded=false});
}
const pbQuery={banner:'',frame:'',bubble:'',badge:''};
const pbSort={banner:'relevance',frame:'relevance',bubble:'relevance',badge:'relevance'};
const pbShown={banner:PB_PAGE,frame:PB_PAGE,bubble:PB_PAGE,badge:PB_PAGE};
const pbLists={};
let pbOpenSlot='banner';
let pbActiveTab='banner';
const pbPools={};
function pbPool(slot){
  if(!pbPools[slot]){
    const typeIdx=DATA.types.indexOf(slotType[slot]);
    pbPools[slot]=ITEMS.filter(it=>it[2]===typeIdx)
      .sort((a,b)=>((b[5]&1)-(a[5]&1))||a[1].localeCompare(b[1]));
  }
  return pbPools[slot];
}
const pbAsset=(slot,id)=>(PB_ASSETS&&PB_ASSETS[slot]&&PB_ASSETS[slot][id])||null;
const cdn=uri=>DATA.meta.image_base+uri;
/* picker thumbnail: light preview when one exists, else the asset itself */
function pbThumb(slot,it){
  const a=pbAsset(slot,it[0]);
  return a?cdn(a[1]||a[0]):imgUrl(it);
}
/* --- undo history (shuffle/select/clear are never destructive) --- */
const pbHistory=[];
function pbSnapshot(){return JSON.stringify({profile,pbUser})}
function pbPushHistory(){
  pbHistory.push(pbSnapshot());
  if(pbHistory.length>40)pbHistory.shift();
  const b=$('#pbUndo'); if(b)b.disabled=false;
}
function pbUndo(){
  const prev=pbHistory.pop(); if(!prev)return;
  try{const s=JSON.parse(prev);profile=s.profile;pbUser=s.pbUser||pbUser}catch{return}
  const b=$('#pbUndo'); if(b)b.disabled=!pbHistory.length;
  renderProfile();
}
function pbSetSlot(slot,id,announce=true){
  if(!reduceMotion.matches){const c=$('#pbCard');if(c){c.classList.remove('pop');void c.offsetWidth;c.classList.add('pop')}}
  if(profile[slot]===id)return;
  pbPushHistory();
  profile[slot]=id;
  renderProfile();
  if(announce&&id&&byId.get(id))toast(t('applied',{name:byId.get(id)[1]}));
}
function pbParams(){
  const o={}; for(const [k] of PB_SLOTS) if(profile[k]&&!(k==='badge'&&profile[k]===PB_DEFAULT_BADGE))o[k]=profile[k];
  if(pbUser&&pbUser!=='Heiraad')o.user=pbUser;
  if(profile.stars!==5)o.stars=profile.stars;
  if(profile.starskin)o.starskin=profile.starskin;
  if(profile.bio)o.bio=profile.bio;
  if(profile.color&&String(profile.color).toLowerCase()!==PB_DEFAULT_COLOR)o.color=profile.color;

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
let pbBubbleImg=null, pbBubbleSrc='';
function renderPbBubble(){
  const bubble=byId.get(profile.bubble);
  const box=$('#pbBubble'), cv=$('#pbBubbleCanvas'), txt=$('#pbBioText');
  if(!box||!cv||!txt)return;
  txt.textContent=profile.bio||PB_SAMPLE_BIO;
  const a=bubble?pbAsset('bubble',bubble[0]):null;
  const mini=$('#pbMiniBubble'); if(mini)mini.innerHTML=a?`<img class="pb2-mini-bubble" src="${esc(cdn(a[1]||a[0]))}" alt="" title="${esc(bubble[1])}">`:'';
  box.classList.toggle('has-art',!!a);
  txt.style.color=a?(a[2]||'#ffffff'):'';
  if(!a){cv.width=0;cv.height=0;pbBubbleSrc='';pbBubbleImg=null;return}
  const src=cdn(a[0]);
  let tries=0;
  const paint=()=>{
    if(!pbBubbleImg||pbBubbleSrc!==src)return;
    const c=makeBubbleCanvas(pbBubbleImg); if(!c)return;
    cv.width=c.width; cv.height=c.height;
    const x=cv.getContext('2d'); x.imageSmoothingEnabled=false;
    x.clearRect(0,0,cv.width,cv.height);
    x.drawImage(c,0,0);
  };
  if(pbBubbleSrc===src&&pbBubbleImg){paint();return}
  pbBubbleSrc=src; pbBubbleImg=null;
  const im=new Image(); im.crossOrigin='anonymous';
  im.onload=()=>{if(pbBubbleSrc===src){pbBubbleImg=im;(im.decode?im.decode().catch(()=>{}):Promise.resolve()).then(()=>requestAnimationFrame(paint))}};
  im.onerror=()=>{if(pbBubbleSrc===src){box.classList.remove('has-art');txt.style.color=''}};
  im.src=src;
}
let pbBubbleRO=null;
function watchPbBubble(){
  const box=$('#pbBubble'); if(!box||pbBubbleRO||!('ResizeObserver' in window))return;
  let raf=0;
  pbBubbleRO=new ResizeObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(renderPbBubble)});
  pbBubbleRO.observe(box);
}
/* --- slot tabs: one panel at a time, preview stays in view --- */
function setPbTab(tab){
  pbActiveTab=tab;
  if(PB_SLOTS.some(([k])=>k===tab))pbOpenSlot=tab;
  syncPbTabs();
}
function syncPbTabs(){
  $$('[data-pb-tab]').forEach(b=>{
    const on=b.dataset.pbTab===pbActiveTab;
    b.classList.toggle('active',on); b.setAttribute('aria-selected',String(on));
  });
  $$('[data-pb-panel]').forEach(sec=>{sec.hidden=sec.dataset.pbPanel!==pbActiveTab});
  syncPbPickers();
}
/* --- pickers (only the open slot renders; 48 tiles max) --- */
function buildPbPickers(){
  const host=$('#pbPickers'); if(!host||(host.dataset.built&&host.dataset.lang===lang))return;
  host.dataset.built=1; host.dataset.lang=lang;
  host.innerHTML=PB_SLOTS.map(([slot,label])=>`
    <section class="pb2-picker pb2-panel" data-picker="${slot}" data-pb-panel="${slot}" ${slot===pbActiveTab?'':'hidden'}>
      <div class="pb2-picker-body" ${slot===pbOpenSlot?'':'hidden'}>
        <div class="pb2-picker-tools">
          <input type="search" class="pb2-search" data-slot="${slot}" value="${esc(pbQuery[slot]||'')}" placeholder="${esc(t({banner:'searchBanner',frame:'searchFrame',bubble:'searchBubble',badge:'searchBadge'}[slot]))}" aria-label="${esc(label)}" autocomplete="off">
          <select class="pb2-sort" data-slot="${slot}" aria-label="${esc(t('sort'))} ${esc(label)}">
            
            <option value="relevance" ${pbSort[slot]==='relevance'?'selected':''}>${t('sortRel')}</option>
            <option value="price-desc" ${pbSort[slot]==='price-desc'?'selected':''}>${t('sortPriceDesc')}</option>
            <option value="price-asc" ${pbSort[slot]==='price-asc'?'selected':''}>${t('sortPriceAsc')}</option>
            <option value="name" ${pbSort[slot]==='name'?'selected':''}>${t('sortName')}</option>
            <option value="name-desc" ${pbSort[slot]==='name-desc'?'selected':''}>${t('sortNameDesc')}</option>
          </select>
          <button type="button" class="ghost small pb2-shuffle" data-slot="${slot}" aria-label="${esc(t('shuffle'))} ${esc(label)}">${t('shuffle')}</button>
        </div>
        <div class="pb2-count" id="count-${slot}"></div>
        <div class="pb2-results" id="results-${slot}"></div><button type="button" class="ghost pb2-loadmore" id="more-${slot}" hidden></button>
      </div>
    </section>`).join('');
  host.querySelectorAll('.pb2-picker-head').forEach(head=>head.addEventListener('click',()=>setPbTab(head.dataset.acc)));
  let deb;
  host.querySelectorAll('.pb2-search').forEach(inp=>inp.addEventListener('input',()=>{
    clearTimeout(deb);
    deb=setTimeout(()=>{pbQuery[inp.dataset.slot]=inp.value;pbShown[inp.dataset.slot]=PB_PAGE;const r=$('#results-'+inp.dataset.slot);if(r)r.scrollTop=0;renderPicker(inp.dataset.slot)},130);
  }));
  host.querySelectorAll('.pb2-sort').forEach(sel=>sel.addEventListener('change',()=>{pbSort[sel.dataset.slot]=sel.value;pbShown[sel.dataset.slot]=PB_PAGE;renderPicker(sel.dataset.slot)}));
  host.querySelectorAll('.pb2-shuffle').forEach(b=>b.addEventListener('click',()=>randomSlot(b.dataset.slot)));
  host.querySelectorAll('.pb2-clear-slot').forEach(b=>b.addEventListener('click',()=>{pbSetSlot(b.dataset.slot,'',false);toast(t('slotCleared'))}));
  host.querySelectorAll('.pb2-loadmore').forEach(b=>b.addEventListener('click',()=>appendPicker(b.id.slice(5))));
  host.querySelectorAll('.pb2-results').forEach(box=>box.addEventListener('scroll',()=>{if(box.scrollTop+box.clientHeight>box.scrollHeight-700)appendPicker(box.id.slice(8))},{passive:true}));
  /* page-flow infinite: picker grid no longer traps scroll on mobile,
     so append when the load-more button nears the viewport instead */
  if('IntersectionObserver' in window){
    const io=new IntersectionObserver(es=>{for(const en of es){if(en.isIntersecting&&!en.target.hidden)appendPicker(en.target.id.slice(5))}},{rootMargin:'700px'});
    host.querySelectorAll('.pb2-loadmore').forEach(b=>io.observe(b));
  }
  if(document.body.dataset.pbTabsBound){syncPbTabs();return}
  document.body.dataset.pbTabsBound=1;
  $$('[data-pb-tab]').forEach(b=>b.addEventListener('click',()=>setPbTab(b.dataset.pbTab)));
  const tabs=$$('[data-pb-tab]');
  tabs.forEach((b,i)=>b.addEventListener('keydown',e=>{
    if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
    e.preventDefault();
    const next=tabs[(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];
    setPbTab(next.dataset.pbTab); next.focus();
  }));
  syncPbTabs();
}
function syncPbPickers(){
  $$('#pbPickers .pb2-picker').forEach(sec=>{
    const open=sec.dataset.picker===pbOpenSlot;
    sec.querySelector('.pb2-picker-head')?.setAttribute('aria-expanded',String(open));
    sec.querySelector('.pb2-picker-body').hidden=!open;
    sec.classList.toggle('open',open);
  });
  if(pbOpenSlot)renderPicker(pbOpenSlot);
}
function pbTile(slot,it){
  return `<button type="button" class="pb2-item ${profile[slot]===it[0]?'selected':''}" data-slot="${slot}" data-id="${esc(it[0])}" title="${esc(it[1])}" aria-pressed="${profile[slot]===it[0]}">
    <span class="pb2-thumb pb2-thumb-${slot}"><img loading="lazy" decoding="async" src="${esc(pbThumb(slot,it))}" alt="" onerror="this.style.opacity=.15">${it[8]?'<em class="pb2-video">VIDEO</em>':''}</span>
    <span class="pb2-item-name">${esc(it[1])}${it[5]&1?' <em>'+t('flagNew')+'</em>':''}</span>
    <span class="pb2-item-price ${it[4]?'pips':''}">${priceLabel(it)}</span></button>`;
}
function pbBindTiles(box){box.querySelectorAll('.pb2-item:not([data-bound])').forEach(b=>{b.dataset.bound=1;b.onclick=()=>{const slot=b.dataset.slot,id=b.dataset.id;if(profile[slot]===id){pbSetSlot(slot,'',false);const it=byId.get(id);toast(it?t('removedToast',{name:it[1]}):t('slotCleared'))}else pbSetSlot(slot,id)}})}
function pbPickerList(slot){
  const pool=pbPool(slot), q=norm(pbQuery[slot]||'');
  let list;
  if(!q)list=pool.map(it=>[0,it]);
  else{
    list=pool.map(it=>[score(it,q,false),it]).filter(x=>x[0]>=0);
    if(list.length<10)list=pool.map(it=>[score(it,q,true),it]).filter(x=>x[0]>=0);
  }
  const val=it=>it[4]?it[3]*250:it[3];
  const by={'price-asc':(a,b)=>val(a[1])-val(b[1])||a[1][1].localeCompare(b[1][1]),
    'price-desc':(a,b)=>val(b[1])-val(a[1])||a[1][1].localeCompare(b[1][1]),
    'name':(a,b)=>a[1][1].localeCompare(b[1][1]),
    'name-desc':(a,b)=>b[1][1].localeCompare(a[1][1]),
    'relevance':(a,b)=>b[0]-a[0]||((b[1][5]&1)-(a[1][5]&1))||a[1][1].localeCompare(b[1][1])};
  return list.sort(by[pbSort[slot]]||by.relevance).map(x=>x[1]);
}
function pbUpdateCount(slot){
  const total=(pbLists[slot]||[]).length, shown=Math.min(pbShown[slot],total);
  const count=$('#count-'+slot);
  if(count)count.textContent=t('itemsShowing',{total:fmt(total),show:fmt(shown)});
  const more=$('#more-'+slot);
  if(more){more.hidden=shown>=total;more.textContent=t('loadMore')+' ('+fmt(total-shown)+')'}
}
function pbPickerSig(slot){return (pbQuery[slot]||'')+'|'+pbSort[slot]+'|'+pbShown[slot]+'|'+lang+'|'+(PB_ASSETS?1:0)}
function renderPicker(slot){
  const box=$('#results-'+slot); if(!box||!DATA||slot!==pbOpenSlot)return;
  const list=pbPickerList(slot); pbLists[slot]=list;
  const sig=pbPickerSig(slot);
  if(box.dataset.sig===sig&&box.children.length){
    /* same tiles: only move the selected ring. Rebuilding innerHTML on
       every pick reloaded every thumbnail and made scroll jump/stick. */
    box.querySelectorAll('.pb2-item').forEach(b=>{
      const on=profile[slot]===b.dataset.id;
      b.classList.toggle('selected',on); b.setAttribute('aria-pressed',String(on));
    });
    pbUpdateCount(slot); return;
  }
  box.dataset.sig=sig;
  const show=list.slice(0,pbShown[slot]);
  box.innerHTML=show.length?show.map(it=>pbTile(slot,it)).join(''):`<div class="pb2-no-results">${t('noResults')}</div>`;
  pbBindTiles(box); pbUpdateCount(slot);
}
function appendPicker(slot){
  const box=$('#results-'+slot), list=pbLists[slot];
  if(!box||!list||slot!==pbOpenSlot||pbShown[slot]>=list.length)return;
  const from=pbShown[slot]; pbShown[slot]=Math.min(list.length,from+PB_PAGE);
  box.insertAdjacentHTML('beforeend',list.slice(from,pbShown[slot]).map(it=>pbTile(slot,it)).join(''));
  box.dataset.sig=pbPickerSig(slot);
  pbBindTiles(box); pbUpdateCount(slot);
}
function renderPbIdentity(){
  const ac=$('#pbAvatarClear'); if(ac)ac.hidden=!pbAvatar;
  const stars=Number.isFinite(+profile.stars)&&profile.stars!==null&&profile.stars!==''?Math.max(0,Math.min(5,+profile.stars)):5; profile.stars=stars;
  if(!/^#[0-9a-f]{6}$/i.test(profile.color||''))profile.color=PB_DEFAULT_COLOR;
  const skin=STAR_SKINS.find(([k])=>k===profile.starskin);
  const starUri=(skin&&skin[2])||PB_GOLD_STAR;
  $('#pbStars').innerHTML=Array.from({length:stars},()=>`<img class="pb2-starskin-img" src="${cdn(starUri)}" alt="" title="${esc(skin?skin[1]:'Gold Star')}">`).join('');
  const starPicker=$('#pbStarPicker');
  if(starPicker){
    starPicker.innerHTML=[0,1,2,3,4,5].map(n=>`<button type="button" class="pb2-star-btn ${n===stars?'active':''}" data-stars="${n}" role="radio" aria-checked="${n===stars}" aria-label="${n} ${t('stars')}"><span class="pb2-star-preview">${n===0?`<span class="pb2-star-none">${t('none')}</span>`:Array.from({length:n},()=>`<img src="${cdn(starUri)}" alt="">`).join('')}</span><span class="pb2-star-count">${n}</span></button>`).join('');
    starPicker.querySelectorAll('.pb2-star-btn').forEach(b=>b.onclick=()=>{const n=+b.dataset.stars;if(n===profile.stars)return;pbPushHistory();profile.stars=n;renderProfile()});
  }
  const skinPicker=$('#pbStarSkinPicker');
  if(skinPicker){
    skinPicker.innerHTML=STAR_SKINS.map(([k,name,uri])=>`<button type="button" class="pb2-starskin-btn ${profile.starskin===k?'active':''}" data-starskin="${k}" role="radio" aria-checked="${profile.starskin===k}" title="${esc(name)}">${uri?`<img src="${cdn(uri)}" alt="">`:'<span class="pb2-default-star">★</span>'}<span>${k===''?t('defaultSkin'):esc(name)}</span></button>`).join('');
    skinPicker.querySelectorAll('.pb2-starskin-btn').forEach(b=>b.onclick=e=>{e.stopPropagation();if(b.dataset.starskin!==profile.starskin){pbPushHistory();profile.starskin=b.dataset.starskin;renderProfile()}const pop=$('#pbStarSkinPop');if(pop)pop.hidden=true;$('#pbStarSkinToggle')?.setAttribute('aria-expanded','false')});
  }
  const skinName=$('#pbStarSkinName'); if(skinName)skinName.textContent=skin?(skin[0]===''?t('defaultSkin'):skin[1]):t('defaultSkin');
  const skinIcon=$('#pbStarSkinIcon'); if(skinIcon)skinIcon.src=cdn(starUri);
  const bioIn=$('#pbBio'); if(bioIn&&document.activeElement!==bioIn)bioIn.value=profile.bio||'';
  const curColor=String(profile.color||PB_DEFAULT_COLOR).toLowerCase();
  const colorsBox=$('#pbColors');
  if(colorsBox){
    const cols=PB_COLORS.filter(([n])=>!pbColorQuery||n.toLowerCase().includes(pbColorQuery));
    const sig=pbColorQuery+'|'+PB_COLORS.length+'|'+lang;
    if(colorsBox.dataset.sig===sig&&colorsBox.children.length){
      /* same list: update selection in place. Rebuilding innerHTML here
         detached the clicked button, so the document outside-click handler
         saw e.target outside #pbColorPop and closed the palette, and the
         palette scroll position reset on every pick. */
      colorsBox.querySelectorAll('.pb2-color').forEach(b=>{
        const on=String(b.dataset.color).toLowerCase()===curColor;
        b.classList.toggle('active',on); b.setAttribute('aria-pressed',String(on));
      });
    }else{
    colorsBox.dataset.sig=sig;
    const groups=new Map();
    for(const entry of cols){const g=entry[0].includes(' - ')?entry[0].split(' - ')[0]:'Default';if(!groups.has(g))groups.set(g,[]);groups.get(g).push(entry)}
    colorsBox.innerHTML=cols.length?[...groups].map(([group,list])=>`<div class="pb2-color-group"><h5>${esc(group)}</h5><div class="pb2-color-grid">${list.map(([name,col])=>{const short=name.includes(' - ')?name.split(' - ').slice(1).join(' - '):name;return `<button type="button" class="pb2-color ${curColor===String(col).toLowerCase()?'active':''}" data-color="${col}" data-name="${esc(name)}" title="${esc(name)} ${col}" aria-label="${t('idColor')} ${esc(name)}" aria-pressed="${curColor===String(col).toLowerCase()}"><span class="pb2-color-dot" style="background:${col}"></span><span class="pb2-color-name">${esc(short)}</span></button>`}).join('')}</div></div>`).join('')
      :`<div class="pb2-no-results">${t('noResults')}</div>`;
    colorsBox.querySelectorAll('.pb2-color').forEach(b=>b.onclick=e=>{
      e.stopPropagation();
      const cur=String(profile.color||PB_DEFAULT_COLOR).toLowerCase();
      if(String(b.dataset.color).toLowerCase()!==cur){pbPushHistory();profile.color=b.dataset.color}
      renderProfile(); /* stay open: live preview, close on outside/Esc/toggle */
    });
    }
  }
  const cur=PB_COLORS.find(([,c])=>String(c).toLowerCase()===curColor);
  const colorName=$('#pbColorName'); if(colorName)colorName.textContent=cur?cur[0]:(profile.color||PB_DEFAULT_COLOR);
  const colorHex=$('#pbColorHex'); if(colorHex)colorHex.textContent=curColor;
  const sw=$('#pbColorSwatch'); if(sw)sw.style.background=profile.color||PB_DEFAULT_COLOR;
  $('#pbName').textContent=pbUser||'Heiraad';
  $('#pbName').style.color=profile.color||PB_DEFAULT_COLOR;
  const un=$('#pbUsername'); if(un&&document.activeElement!==un)un.value=pbUser||'';
}
function renderProfile(){
  if(!DATA)return;
  buildPbPickers();
  let c=0,p=0;
  for(const [key] of PB_SLOTS){const it=byId.get(profile[key]);if(it){it[4]?p+=it[3]:c+=it[3]}}
  $('#profileTotal').innerHTML=`${t('setValue')} <img class="curIcon" src="assets/coin.png" alt=""> ${fmt(c)} · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(p)}`;
  const banner=byId.get(profile.banner), frame=byId.get(profile.frame), badge=byId.get(profile.badge);
  const bannerAsset=banner?pbAsset('banner',banner[0]):null;
  $('#pbBanner').innerHTML=banner
    ?`<img src="${esc(bannerAsset?cdn(bannerAsset[0]):imgUrl(banner))}" alt="${esc(banner[1])}">`
    :`<span>${t('banner')}</span>`;
  const frameAsset=frame?pbAsset('frame',frame[0]):null;
  const layer=frameAsset?(frameAsset[2]||'over'):'over';
  const avatarHtml=`<img class="pb2-avatarImg" src="${pbAvatar||PB_DEFAULT_AVATAR}" alt="">`;
  const frameHtml=frame?`<img class="pb2-frameImg" src="${esc(frameAsset?cdn(frameAsset[0]):imgUrl(frame))}" alt="${esc(frame[1])}">`:'';
  $('#pbFrame').innerHTML=layer==='under'?frameHtml+avatarHtml:avatarHtml+frameHtml;
  const badgeAsset=badge?pbAsset('badge',badge[0]):null;
  $('#pbBadgeArt').innerHTML=badge
    ?`<img class="pb2-badgeImg" src="${esc(badgeAsset?cdn(badgeAsset[0]):imgUrl(badge))}" alt="${esc(badge[1])}" title="${esc(badge[1])}">`:'';
  renderPbIdentity();
  renderPbBubble();
  for(const [key] of PB_SLOTS){
    const it=byId.get(profile[key]);
    const sel=$('#sel-'+key); if(sel)sel.textContent=it?it[1]:t('none');
  }
  syncPbTabs();
  $('#pbSummary').innerHTML=PB_SLOTS.map(([key])=>{
    const it=byId.get(profile[key]);
    return `<div class="pb2-summary-row"><span>${t({banner:'banner',frame:'frame',bubble:'chatBubble',badge:'badge'}[key])}</span><strong>${it?esc(it[1]):t('none')}</strong><span class="${it&&it[4]?'pips':''}">${it?priceLabel(it):''}</span></div>`;
  }).join('')+`<div class="pb2-summary-row total"><span>${t('total')}</span><strong></strong><span><img class="curIcon" src="assets/coin.png" alt=""> ${fmt(c)} · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(p)}</span></div>`;
  store.set('plato-profile',profile);
  if(state.view==='profile'){
    const q=pbParams();
    history.replaceState(null,'',q?'#profile?'+q:'#profile');
  }
}
function openProfile(){
  loadPbColors();
  watchPbBubble();
  renderProfile();
  if(!PB_ASSETS)loadPbAssets().then(d=>{if(d&&state.view==='profile')renderProfile()});
}
function pickSlot(slot){
  switchView('profile');
  setPbTab(slot);
  const input=document.querySelector(`.pb2-search[data-slot="${slot}"]`);
  if(input&&matchMedia('(min-width:1101px)').matches)setTimeout(()=>input.focus({preventScroll:true}),350);
}
function randomSlot(slot){
  const pool=pbPool(slot); if(!pool.length)return;
  let it=pool[Math.floor(Math.random()*pool.length)];
  if(pool.length>1&&it[0]===profile[slot])it=pool[(pool.indexOf(it)+1)%pool.length];
  pbSetSlot(slot,it[0]);
}
function tryOnProfile(it){
  const slot=slotFor(it); if(!slot){toast(t('onlyProfile'));return}
  pbActiveTab=slot; pbOpenSlot=slot;
  pbSetSlot(slot,it[0],false);
  closeDrawer(); switchView('profile');
  toast(t('addedProfile',{name:it[1]}));
}
/* --- PNG export: full in-game card, real assets --- */
async function downloadProfilePng(){
  const W=900,H=800,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const x=cv.getContext('2d');
  const load=async u=>{if(!u)return null;const once=src=>new Promise(r=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>r(im);im.onerror=()=>r(null);im.src=src});let im=await once(u);if(im)return im;try{const res=await fetch(u,{mode:'cors'});if(!res.ok)return null;const url=URL.createObjectURL(await res.blob());im=await once(url);URL.revokeObjectURL(url);return im}catch{return null}};
  const assetUrl=(slot,id,preview=false)=>{const a=pbAsset(slot,id);const it=byId.get(id);return a?cdn(preview?(a[1]||a[0]):a[0]):(it?imgUrl(it):null)};
  x.fillStyle='#000';x.fillRect(0,0,W,H);
  const bannerIm=await load(assetUrl('banner',profile.banner));
  if(bannerIm){
    const bh=Math.round(W*0.385); /* Platopedia banner 150/390 */
    x.save();x.beginPath();x.roundRect(0,0,W,bh,[28,28,0,0]);x.clip();
    x.drawImage(bannerIm,0,0,W,bh);x.restore();
  }
  const frameSize=Math.round(W*0.33),fx=(W-frameSize)/2,fy=Math.round(W*0.385-W*0.135);
  const avatarSize=Math.round(frameSize*0.84),ax=(W-avatarSize)/2,ay=fy+(frameSize-avatarSize)/2;
  const frameIm=await load(assetUrl('frame',profile.frame));
  const frameAsset=pbAsset('frame',profile.frame);
  const layer=frameAsset?(frameAsset[2]||'over'):'over';
  const drawAvatar=async()=>{
    const im=await load(pbAvatar||PB_DEFAULT_AVATAR);
    x.save();x.beginPath();x.arc(W/2,ay+avatarSize/2,avatarSize/2,0,Math.PI*2);x.clip();
    if(im)x.drawImage(im,ax,ay,avatarSize,avatarSize);
    else{x.fillStyle='#141b38';x.fillRect(ax,ay,avatarSize,avatarSize)}
    x.restore();
  };
  if(layer==='under'&&frameIm)x.drawImage(frameIm,fx,fy,frameSize,frameSize);
  await drawAvatar();
  if(layer!=='under'&&frameIm)x.drawImage(frameIm,fx,fy,frameSize,frameSize);
  let y=fy+frameSize+Math.round(W*0.075);
  x.textAlign='center';
  x.fillStyle=profile.color||PB_DEFAULT_COLOR;x.font='700 50px Inter,sans-serif';
  const name=pbUser||'Heiraad';
  const nameW=x.measureText(name).width;
  const stars=Math.max(0,Math.min(5,+profile.stars||0));
  const skin=STAR_SKINS.find(([k])=>k===profile.starskin);
  const sim=stars?await load(cdn((skin&&skin[2])||PB_GOLD_STAR)):null;
  const badgeIm=await load(assetUrl('badge',profile.badge));
  const starsW=sim&&stars?stars*48-3:0, badgeW=badgeIm?56:0;
  const groupW=nameW+(starsW?16+starsW:0)+(badgeW?16+badgeW:0);
  let sx=(W-groupW)/2;
  x.textAlign='left'; x.fillText(name,sx,y); sx+=nameW;
  if(starsW){sx+=16;for(let i=0;i<stars;i++){x.drawImage(sim,sx,y-40,45,45);sx+=48}sx-=2}
  if(badgeIm){sx+=16;x.drawImage(badgeIm,sx,y-48,56,56)}
  x.textAlign='center';
  y+=32;
  const bubbleIm=await load(assetUrl('bubble',profile.bubble));
  const bw=Math.round(W*0.795),bh2=Math.round(W*0.154),bx=(W-bw)/2;
  if(bubbleIm)drawNineSlice(x,bubbleIm,bx,y,bw,bh2);
  else{x.fillStyle='#26262c';x.beginPath();x.roundRect(bx,y,bw,bh2,24);x.fill()}
  const bubbleAsset=pbAsset('bubble',profile.bubble);
  x.fillStyle=bubbleAsset?(bubbleAsset[2]||'#ffffff'):'#ffffff';
  x.font='600 38px Inter,sans-serif';
  const words=(profile.bio||PB_SAMPLE_BIO).split(/\s+/),lines=[];let line='';
  for(const w of words){if(x.measureText(line?line+' '+w:w).width>bw-140&&line){lines.push(line);line=w}else line=line?line+' '+w:w}
  if(line)lines.push(line);
  lines.slice(0,2).forEach((l,i)=>x.fillText(l,W/2,y+bh2/2+(i-(Math.min(lines.length,2)-1)/2)*46+13));
  x.fillStyle='#9a9aa3';x.font='24px Inter,sans-serif';
  x.fillText('Plato Catalog — Heiraad Edition',W/2,H-36);
  try{const a=document.createElement('a');a.download='plato-profile.png';a.href=cv.toDataURL('image/png');a.click();toast(t('pngDownloaded'))}catch(e){dbg('PNG FAIL '+(e&&e.message));toast(t('downloadFailed'))}
}
function switchView(v){
  if(v==='people')v='catalog'; /* People experiment closed for now, direct links included */
  state.view=v;document.body.dataset.view=v;
  $$('.tab').forEach(t=>t.classList.toggle('active',t.dataset.view===v));
  for(const name of ['catalog','collection','profile','people']) $('#view-'+name).hidden=name!==v;
  if(v==='collection')renderCollection();
  if(v==='profile')openProfile()
  if(v==='people')renderPeople();
  window.scrollTo({top:0,behavior:reduceMotion.matches?'auto':'smooth'});
}

/* ---------- filters UI ---------- */
function buildFilters(){
  const typeCounts=new Map(), hueCounts=new Map();
  for(const it of ITEMS){typeCounts.set(it[2],(typeCounts.get(it[2])||0)+1);hueCounts.set(it[7],(hueCounts.get(it[7])||0)+1)}
  const idx=name=>DATA.types.indexOf(name);
  const row=name=>{const i=idx(name);return i<0?'':`<label class="check"><input type="checkbox" data-type="${i}" ${state.types.has(i)?'checked':''}> ${esc(typeLabel(name))}<span class="n">${fmt(typeCounts.get(i)||0)}</span></label>`};
  const sec=(key,rows)=>`<div class="type-sec">${t(key)}</div>`+rows.join('');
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
    ])
  ];
  const placed=new Set(['Banner','Frame','Chat','Badge','Star Skins','Bundle','Game - Card','Hype','Game - Pool (Cue)','Game - Pool (Table)','Game - Pool (Effect)','Game - Table Soccer (Team)','Game - Table Soccer (Stadium)','Game - Carrom (Striker)','Game - Carrom (Table)','Game - Dominoes (Tile)','Game - Dominoes (Mat)','Game - Skeeball (Ball)','Game - Skeeball (Theme)','Game - 4 in a Row (Token)','Game - 4 in a Row (Theme)','Game - Ocho','Game - Bowling','Game - Ludo','Game - Match Monsters','Game - Cup Pong','Game - Dice Party','Game - Basketball','Game - Bingo','Game - Card','Game - Brawlbots','Game - Legions','Game - Archery','Game - Werewolf']);
  const leftovers=DATA.types.filter(name=>!placed.has(name));
  if(leftovers.length)grouped.push(sec('secMoreGames',leftovers.map(row)));
  $('#typeList').innerHTML=grouped.join('');
  $('#flagList').innerHTML=FLAG_DEFS.map(([bit,label])=>
    `<label class="check"><input type="checkbox" data-flag="${bit}" ${state.flags.has(bit)?'checked':''}> ${t('flag'+label)}<span class="n">${fmt(ITEMS.filter(i=>i[5]&bit).length)}</span></label>`).join('');
  $('#hueList').innerHTML=DATA.hues.map((h,i)=>
    `<button class="hue ${state.hues.has(i)?'active':''}" data-hue="${i}" title="${esc(hueLabel(h))} (${fmt(hueCounts.get(i)||0)})" aria-label="${esc(hueLabel(h))}" style="background:${HUE_COLORS[h]||'#888'}"></button>`).join('');
  $$('#typeList input').forEach(el=>el.addEventListener('change',()=>{el.checked?state.types.add(+el.dataset.type):state.types.delete(+el.dataset.type);applyFilters()}));
  $$('#flagList input').forEach(el=>el.addEventListener('change',()=>{el.checked?state.flags.add(+el.dataset.flag):state.flags.delete(+el.dataset.flag);applyFilters()}));
  $$('#hueList .hue').forEach(el=>el.addEventListener('click',()=>{const i=+el.dataset.hue;state.hues.has(i)?state.hues.delete(i):state.hues.add(i);el.classList.toggle('active');applyFilters()}));
}
function bind(){
  let deb; $('#search').addEventListener('input',e=>{clearTimeout(deb);deb=setTimeout(()=>{state.q=e.target.value;if(state.view!=='catalog')switchView('catalog');applyFilters()},120)});
  $$('#currencySeg button').forEach(b=>b.addEventListener('click',()=>{$$('#currencySeg button').forEach(x=>x.classList.remove('active'));b.classList.add('active');state.currency=b.dataset.cur;applyFilters()}));
  for(const [id,key] of [['#priceMin','min'],['#priceMax','max']])
    $(id).addEventListener('input',e=>{
      const el=e.target, caret=el.selectionStart??el.value.length;
      const digitsBefore=parsePrice(el.value.slice(0,caret)).length;
      state[key]=parsePrice(el.value);
      el.value=formatPrice(state[key]);
      let pos=0,seen=0;
      while(pos<el.value.length&&seen<digitsBefore){if(/\d|[۰-۹]|[٠-٩]/.test(el.value[pos]))seen++;pos++}
      try{el.setSelectionRange(pos,pos)}catch{}
      clearTimeout(el._deb);el._deb=setTimeout(()=>applyFilters(),150);
    });
  $('#animatedOnly').addEventListener('change',e=>{state.animated=e.target.checked;applyFilters()});
  const syncReverseBtn=()=>{const rb=$('#reverseSort');if(rb)rb.setAttribute('aria-pressed',String(state.sort==='relevance'&&state.sortRev))};
  $('#sort').addEventListener('change',e=>{state.sort=e.target.value;syncReverseBtn();applyFilters()});
  $('#reverseSort')?.addEventListener('click',()=>{
    const pair={'price-asc':'price-desc','price-desc':'price-asc','name':'name-desc','name-desc':'name'};
    if(pair[state.sort]){state.sort=pair[state.sort];$('#sort').value=state.sort}
    else state.sortRev=!state.sortRev;
    syncReverseBtn();applyFilters();
  });
  $('#clearFilters').addEventListener('click',()=>{
    Object.assign(state,{q:'',currency:'',min:'',max:'',animated:false,sort:'relevance',sortRev:false});syncReverseBtn();
    state.types.clear();state.flags.clear();state.hues.clear();
    $('#search').value='';$('#priceMin').value='';$('#priceMax').value='';$('#animatedOnly').checked=false;$('#sort').value='relevance';
    $$('#sidebar input[type=checkbox]').forEach(el=>el.checked=false);
    $$('#hueList .hue').forEach(el=>el.classList.remove('active'));
    $$('#currencySeg button').forEach((x,i)=>x.classList.toggle('active',i===0));
    applyFilters(); toast(t('filtersCleared'));
  });
  $('#loadMore').addEventListener('click',renderMore);
  $('#langSel').addEventListener('change',e=>{lang=e.target.value;applyLang(true);toast(e.target.options[e.target.selectedIndex].text)});
  new IntersectionObserver(es=>{if(es[0].isIntersecting&&shown<filtered.length)renderMore()},{rootMargin:'800px'}).observe($('#sentinel'));
  $$('.tab').forEach(t=>t.addEventListener('click',()=>switchView(t.dataset.view)));
  $$('#collSeg button').forEach(b=>b.addEventListener('click',()=>{$$('#collSeg button').forEach(x=>x.classList.remove('active'));b.classList.add('active');state.collTab=b.dataset.coll;renderCollection()}));
  const side=$('#sidebar'), scrim=$('#scrim');
  const setSide=open=>{side.classList.toggle('open',open);scrim.hidden=!open;$('#filterBtn')?.setAttribute('aria-expanded',open);document.body.style.overflow=open?'hidden':''};
  $('#filterBtn').addEventListener('click',()=>setSide(!side.classList.contains('open')));
  $('#closeSidebar').addEventListener('click',()=>setSide(false));
  const af=$('#applyBtn'); if(af)af.addEventListener('click',()=>setSide(false));
  scrim.addEventListener('click',()=>setSide(false));
  $$('#drawer [data-close]').forEach(el=>el.addEventListener('click',closeDrawer));
  $('#dBack')?.addEventListener('click',closeDrawer);
  addEventListener('popstate',e=>{
    const id=e.state&&e.state.drawer;
    if(id&&byId.has(id)){
      const idx=drawerStack.lastIndexOf(id); if(idx>=0)drawerStack.length=idx+1;
      closeCartUI();openDrawer(byId.get(id),true,true);
    }else if(e.state&&e.state.cart){
      drawerStack=[];if(!$('#drawer').hidden)closeDrawerUI();
      openCart(true);
    }else{
      drawerStack=[];
      if(!$('#drawer').hidden)closeDrawerUI();
      if(!$('#cartDrawer').hidden){closeCartUI();if(lastFocus&&document.contains(lastFocus))lastFocus.focus()}
    }
  });
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&state.view==='profile'&&document.activeElement.tagName!=='INPUT'){e.preventDefault();pbUndo()}
    if(e.key==='Escape'){const skinPop=$('#pbStarSkinPop');if(skinPop&&!skinPop.hidden){skinPop.hidden=true;$('#pbStarSkinToggle')?.setAttribute('aria-expanded','false')}else{const pop=$('#pbColorPop');if(pop&&!pop.hidden){pop.hidden=true;$('#pbColorToggle')?.setAttribute('aria-expanded','false')}else if(!$('#cartDrawer').hidden)closeCart();else if(!$('#drawer').hidden)closeDrawer();else setSide(false)}}
    if(e.key==='Tab'){const dlg=!$('#cartDrawer').hidden?$('#cartDrawer'):(!$('#drawer').hidden?$('#drawer'):null);if(dlg){const f=[...dlg.querySelectorAll('button,a[href],input,select,audio[controls]')].filter(el=>!el.disabled&&el.offsetParent!==null);if(f.length){const first=f[0],last=f[f.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}}
    if(e.key==='/'&&document.activeElement.tagName!=='INPUT'&&document.activeElement.tagName!=='TEXTAREA'){e.preventDefault();$('#search').focus()}
    if(document.activeElement.tagName!=='INPUT'&&document.activeElement.tagName!=='TEXTAREA'){if(e.key==='1'&&!e.ctrlKey&&!e.metaKey)switchView('catalog');if(e.key==='2'&&!e.ctrlKey&&!e.metaKey)switchView('profile');if(e.key==='?')toast(t('keysHint'))}
  });
  $('#dOwned')?.addEventListener('click',()=>{if(!current)return;owned.has(current[0])?owned.delete(current[0]):owned.add(current[0]);saveCollection();openDrawer(current);applyFilters()});
  $('#dWish').addEventListener('click',()=>{if(!current)return;wish.has(current[0])?wish.delete(current[0]):wish.add(current[0]);saveCollection();openDrawer(current);applyFilters()});
  $('#dCart')?.addEventListener('click',()=>{if(!current)return;if(cart.includes(current[0])){cart=cart.filter(id=>id!==current[0]);toast(t('cartRemoved',{name:current[1]}))}else{cart.push(current[0]);toast(t('cartAdded',{name:current[1]}))}saveCart();renderCart();syncCartBtn()});
  $('#cartFab')?.addEventListener('click',()=>openCart());
  $$('#cartDrawer [data-cart-close]').forEach(el=>el.addEventListener('click',closeCart));
  $('#cartClear')?.addEventListener('click',()=>{cart=[];saveCart();renderCart();syncCartBtn();syncQuickAdd();toast(t('cartCleared'));$('#cartDrawer .close')?.focus()});
  $('#cartShare')?.addEventListener('click',async()=>{if(!cart.length)return;const ok=await copy(location.origin+location.pathname+'#cart='+cart.join(','));toast(ok?t('cartLinkCopied'):t('copyFailed'))});
  addEventListener('hashchange',()=>{if(location.hash.startsWith('#cart='))loadCartFromHash()});
  $('#dTry')?.addEventListener('click',()=>current&&tryOnProfile(current));
  let compare=[];
  $('#dCompare')?.addEventListener('click',()=>{if(!current)return;compare=compare.filter(x=>x[0]!==current[0]);compare.push(current);compare=compare.slice(-2);const bar=$('#compareBar');bar.hidden=false;bar.innerHTML=compare.map(it=>`<span><strong>${esc(it[1])}</strong><br>${esc(typeNameDisplay(it))} · ${priceLabel(it)}</span>`).join('<span>vs</span>')+'<button class="ghost small" id="compareClear">✕</button>';$('#compareClear').onclick=()=>{compare=[];bar.hidden=true};toast(compare.length<2?t('pickCompare'):t('comparing'))});
  $('#dCopy').addEventListener('click',async()=>{if(!current)return;const ok=await copy(location.origin+location.pathname+'#item='+current[0]);toast(ok?t('itemLinkCopied'):t('copyFailed'))});
  $('#exportColl').addEventListener('click',()=>{
    const blob=new Blob([JSON.stringify({owned:[...owned],wish:[...wish]},null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='plato-collection.json';a.click();URL.revokeObjectURL(a.href);toast(t('exported'));
  });
  $('#importColl').addEventListener('change',async e=>{
    try{const d=JSON.parse(await e.target.files[0].text());
      owned=new Set((d.owned||[]).filter(id=>byId.has(id)));wish=new Set((d.wish||[]).filter(id=>byId.has(id)));
      saveCollection();toast(t('imported'));
    }catch{toast(t('importFailed'))}
  });
  $('#shareProfile').addEventListener('click',async()=>{
    const q=pbParams();
    await copy(location.origin+location.pathname+'#profile'+(q?'?'+q:''));toast(t('profileLinkCopied'));
  });
  $('#downloadProfile').addEventListener('click',async()=>{
    try{await loadPbAssets();await downloadProfilePng();toast(t('pngDownloaded'))}
    catch(e){toast(t('downloadFailed'))}
  });
  $('#pbUndo')?.addEventListener('click',pbUndo);
  $('#clearProfile').addEventListener('click',()=>{
    if(!PB_SLOTS.some(([k])=>profile[k])){toast(t('cleared'));return}
    if(confirm(t('clearConfirm'))){
      pbPushHistory();
      profile={banner:'',frame:'',bubble:'',badge:PB_DEFAULT_BADGE,stars:5,starskin:'',color:PB_DEFAULT_COLOR,bio:''};
      renderProfile();toast(t('cleared'));
    }
  });
  let pbSaveDeb;
  const pbLightSave=()=>{clearTimeout(pbSaveDeb);pbSaveDeb=setTimeout(()=>renderProfile(),250)};
  $('#pbUsername').addEventListener('input',e=>{
    pbUser=e.target.value.slice(0,24);store.set('plato-pb-user',pbUser);
    $('#pbName').textContent=pbUser||'Heiraad';pbLightSave();
  });
  $('#pbBio')?.addEventListener('input',e=>{
    profile.bio=e.target.value.slice(0,80);
    $('#pbBioText').textContent=profile.bio||PB_SAMPLE_BIO;pbLightSave();
  });
  $('#pbAvatar').addEventListener('change',e=>{
    const f=e.target.files[0]; if(!f)return;
    const url=URL.createObjectURL(f), im=new Image();
    im.onload=()=>{
      const size=512,cv=document.createElement('canvas');cv.width=size;cv.height=size;
      const x=cv.getContext('2d'),side=Math.min(im.naturalWidth,im.naturalHeight);
      x.drawImage(im,(im.naturalWidth-side)/2,(im.naturalHeight-side)/2,side,side,0,0,size,size);
      pbAvatar=cv.toDataURL('image/jpeg',0.88);
      store.set('plato-pb-avatar',pbAvatar);
      URL.revokeObjectURL(url);renderProfile();toast(t('avatarUpdated'));
    };
    im.onerror=()=>{URL.revokeObjectURL(url);toast(t('downloadFailed'))};
    im.src=url;
  });
  $('#pbAvatarClear').addEventListener('click',()=>{pbAvatar='';store.set('plato-pb-avatar','');renderProfile();toast(t('avatarRemoved'))});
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
      if(!inside){pop.hidden=true;document.getElementById(toggleId)?.setAttribute('aria-expanded','false')}
    }
  });
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);return true}
  catch{try{const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();const ok=document.execCommand('copy');ta.remove();return ok}catch{return false}}
}
let detailsLoaded=false;
function loadDetails(){
  const go=async()=>{try{const r=await fetch('data/details.json');if(!r.ok)return;const det=await r.json();
    for(const id in det){const it=byId.get(id);if(it){it[9]=det[id][0]||'';it[10]=det[id][1]||''}}
    detailsLoaded=true; buildNormCache();
    if(state.q)applyFilters(true);
    if(current&&!$('#drawer').hidden)openDrawer(current,true);
  }catch(e){dbg('details fail '+(e&&e.message))}};
  if('requestIdleCallback' in window)requestIdleCallback(go,{timeout:2500});else setTimeout(go,800);
}
async function init(){
  dbg('init start');
  try{
    let res; for(let i=0;i<3;i++){try{res=await fetch('data/items.json');if(res.ok)break}catch(e){if(i===2)throw e} await new Promise(r=>setTimeout(r,600))} if(!res||!res.ok)throw new Error(res&&res.status);
    DATA=await res.json(); dbg('data loaded '+DATA.items.length); ITEMS=DATA.items; byId=new Map(ITEMS.map(i=>[i[0],i])); buildNormCache(); loadDetails();
    $('#metaLine').innerHTML=`${fmt(DATA.meta.count)} ${t('items')} · <img class="curIcon" src="assets/coin.png" alt=""> ${fmt(DATA.meta.coins)} · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(DATA.meta.pips)}`;
    buildFilters(); bind(); applyLang(); updateCollPill();
    renderCart();
    const hash=location.hash;
    loadCartFromHash();
    if(hash.startsWith('#item=')){const it=byId.get(hash.slice(6));if(it)openDrawer(it,false,'deep');else toast(t('notFound'))}
    if(hash==='#people')switchView('people');
    if(hash.startsWith('#user=')){switchView('people');openPerson(decodeURIComponent(hash.slice(6)))}
    if(hash==='#profile'||hash.startsWith('#profile?')){
      const q=new URLSearchParams(hash.slice(9));
      for(const k of ['banner','frame','bubble','badge']){const it=byId.get(q.get(k));if(it&&slotType[k]===typeName(it))profile[k]=q.get(k)}

      if(q.get('user')){pbUser=q.get('user').slice(0,24);store.set('plato-pb-user',pbUser)}
      if(q.get('stars')!==null)profile.stars=Math.max(0,Math.min(5,+q.get('stars')||0));
      if(STAR_SKINS.some(([k])=>k===q.get('starskin')))profile.starskin=q.get('starskin');
      if(/^#[0-9a-f]{6}$/i.test(q.get('color')||''))profile.color=q.get('color');
      if(q.get('bio'))profile.bio=q.get('bio').slice(0,80);
      switchView('profile');
    }
  }catch(err){
    $('#metaLine').textContent='Load error: '+(err&&err.message||err);
    $('#resultCount').textContent='Data load failed';
    console.error(err); dbg('INIT FAIL '+(err&&err.stack||err));
  }
}
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
init();
(()=>{let last=scrollY;addEventListener('scroll',()=>{const y=scrollY;const bar=document.querySelector('.topbar');if(bar){if(y>140&&y>last+4)bar.classList.add('hide');else if(y<last-4||y<140)bar.classList.remove('hide')}last=y},{passive:true})})();

/* ---------- EXPERIMENT: People / wishlist profiles prototype (mock, no backend) ---------- */
const PEOPLE=[
 {name:'Heiraad',verified:'verified',bio:'Catalog maker. Wishlist prototype owner.',color:'#d8c690',birthday:'11-18',expiresIn:6*24*3600+5*3600,wish:['70001','62415','30071','19534','63991','70007']},
 {name:'DemoCollector',verified:'pending',bio:'Sample profile for the experiment.',color:'#7c5cff',birthday:'12-20',expiresIn:2*24*3600+11*3600,wish:['70003','63992','30706']},
 {name:'SampleStar',verified:'unverified',bio:'Sample profile. Not a real Plato account.',color:'#22b8cf',birthday:'12-18',expiresIn:5*3600+42*60,wish:['70005','70006','63993','30702']},
 {name:'TestPlayer',verified:'unverified',bio:'Sample profile with an expired invite link.',color:'#ef6fb0',birthday:'01-05',expiresIn:-3600,wish:['63994','63995']},
 {name:'GiftQueen',verified:'verified',bio:'Sample verified gifter.',color:'#ffd166',birthday:'03-14',expiresIn:4*24*3600,wish:['70002','63996']},
 {name:'KindSoul',verified:'verified',bio:'Sample verified gifter.',color:'#8be28b',birthday:'09-02',expiresIn:3*24*3600,wish:['63997']},
];
const GIFTS=[
 ...Array.from({length:11},(_,i)=>({from:'GiftQueen',to:'SampleStar',item:'70005',confirmed:true})),
 ...Array.from({length:6},(_,i)=>({from:'Heiraad',to:'DemoCollector',item:'70003',confirmed:true})),
 ...Array.from({length:3},(_,i)=>({from:'KindSoul',to:'TestPlayer',item:'63994',confirmed:true})),
 ...Array.from({length:8},(_,i)=>({from:'DemoCollector',to:'SampleStar',item:'70006',confirmed:true})),
 {from:'KindSoul',to:'Heiraad',item:'70001',confirmed:false},
 {from:'GiftQueen',to:'Heiraad',item:'62415',confirmed:false},
 {from:'DemoCollector',to:'Heiraad',item:'30071',confirmed:false},
];
PEOPLE.forEach(p=>p.expiresAt=Date.now()+p.expiresIn*1000);
let peopleQ='', currentPerson=null;
function expiryText(p){
  const ms=p.expiresAt-Date.now(); if(ms<=0)return t('linkExpired');
  const mins=Math.floor(ms/60000),d=Math.floor(mins/1440),h=Math.floor(mins%1440/60),m=mins%60;
  return t('linkExpires',{n:d>0?t('days',{n:fmt(d),h:fmt(h)}):t('hours',{h:fmt(h),m:fmt(m)})});
}
function birthdayInfo(p){
  if(!p.birthday)return null;
  const [m,d]=p.birthday.split('-').map(Number);
  const now=new Date(), today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  let next=new Date(today.getFullYear(),m-1,d);
  if(next<today)next=new Date(today.getFullYear()+1,m-1,d);
  const days=Math.round((next-today)/86400000);
  const locale={en:'en-US',fa:'fa-IR-u-ca-gregory',es:'es-ES',fr:'fr-FR',ar:'ar-EG-u-ca-gregory'}[lang]||'en-US';
  const label=new Intl.DateTimeFormat(locale,{month:'long',day:'numeric'}).format(next);
  const when=days===0?t('birthdayToday'):days===1?t('birthdayTomorrow'):t('birthdayIn',{n:fmt(days)});
  return {days,label,when};
}
function birthdayText(p){const b=birthdayInfo(p);return b?`🎂 ${t('birthday')}: ${b.label} · ${b.when}`:''}
function verifyBadge(p){
  const icon=p.verified==='verified'?'✓':p.verified==='pending'?'…':'?';
  return `<span class="verify ${p.verified}" title="${esc(t(p.verified))}">${icon} ${esc(t(p.verified))}</span>`;
}
function personCard(p){
  const b=document.createElement('button');b.type='button';b.className='person-card';
  b.innerHTML=`<span class="person-avatar" style="background:${p.color}">${esc(p.name[0])}</span>
   <span class="person-main"><strong>${esc(p.name)}</strong> ${verifyBadge(p)}${p.name!=='Heiraad'?` <span class="verify sample">${esc(t('sample'))}</span>`:''}
   <small>${esc(p.bio)}</small><small>${esc(birthdayText(p))}</small><small>${fmt(p.wish.length)} · ${esc(t('wishlistTitle'))} · ${esc(expiryText(p))}</small></span>`;
  b.addEventListener('click',()=>openPerson(p.name)); return b;
}
function gifterBadge(n){return n>=10?t('badgeLegend'):n>=5?t('badgeGenerous'):n>=1?t('badgeHelper'):''}
function leaderboardRows(){
  const counts=new Map();
  GIFTS.filter(g=>g.confirmed).forEach(g=>{
    const p=PEOPLE.find(x=>x.name===g.from);
    if(p&&p.verified==='verified')counts.set(g.from,(counts.get(g.from)||0)+1);
  });
  return [...counts.entries()].map(([name,n])=>({p:PEOPLE.find(x=>x.name===name),n})).sort((a,b)=>b.n-a.n);
}
function renderPeople(){
  const list=$('#peopleList'); if(!list)return;
  if(currentPerson){renderPersonDetail();return}
  $('#peopleListWrap').hidden=false; $('#personDetail').hidden=true;
  const q=peopleQ.trim().toLowerCase();
  const rows=PEOPLE.filter(p=>!q||p.name.toLowerCase().includes(q)||p.bio.toLowerCase().includes(q));
  list.innerHTML='';
  const up=document.createElement('div');up.className='upcoming-birthdays';
  up.innerHTML=`<h3>🎂 ${esc(t('upcomingBirthdays'))}</h3>`;
  [...PEOPLE].filter(p=>p.birthday).sort((x,y)=>birthdayInfo(x).days-birthdayInfo(y).days)
    .forEach(p=>{const b=birthdayInfo(p);const row=document.createElement('button');row.type='button';row.className='birthday-row';
      row.innerHTML=`<span class="person-avatar" style="background:${p.color}">${esc(p.name[0])}</span><strong>${esc(p.name)}</strong><span>${esc(b.label)}</span><span class="birthday-when">${esc(b.when)}</span>`;
      row.addEventListener('click',()=>openPerson(p.name));up.appendChild(row)});
  list.appendChild(up);
  const lb=document.createElement('div');lb.className='upcoming-birthdays leaderboard';
  lb.innerHTML=`<h3>🏆 ${esc(t('leaderboard'))} · ${esc(t('topGifters'))}</h3><small class="lb-note">${esc(t('verifiedOnly'))}</small>`;
  leaderboardRows().forEach(({p,n},i)=>{const row=document.createElement('button');row.type='button';row.className='birthday-row';
    row.innerHTML=`<strong class="lb-rank">${fmt(i+1)}</strong><span class="person-avatar" style="background:${p.color}">${esc(p.name[0])}</span><strong>${esc(p.name)}</strong><span class="verify verified">✓ ${esc(gifterBadge(n))}</span><span class="birthday-when">${esc(t('giftsGiven',{n:fmt(n)}))}</span>`;
    row.addEventListener('click',()=>openPerson(p.name));lb.appendChild(row)});
  list.appendChild(lb);
  rows.forEach(p=>list.appendChild(personCard(p)));
  $('#peopleEmpty').hidden=rows.length>0;
  $('#peopleCount').textContent=fmt(rows.length);
}
function openPerson(name){
  const p=PEOPLE.find(x=>x.name.toLowerCase()===String(name).toLowerCase());
  if(!p){toast(t('noUsers'));return}
  currentPerson=p; history.replaceState(null,'','#user='+encodeURIComponent(p.name)); renderPersonDetail();
}
function renderPersonDetail(){
  const p=currentPerson, wrap=$('#personDetail'); if(!p||!wrap)return;
  $('#peopleListWrap').hidden=true; wrap.hidden=false;
  const expired=p.expiresAt<=Date.now();
  wrap.innerHTML=`<button class="ghost small" id="personBack">← ${esc(t('backPeople'))}</button>
   <div class="person-hero"><span class="person-avatar big" style="background:${p.color}">${esc(p.name[0])}</span>
   <div><h2>${esc(p.name)} ${verifyBadge(p)}${p.name!=='Heiraad'?` <span class="verify sample">${esc(t('sample'))}</span>`:''}</h2>
   <p>${esc(p.bio)}</p><p class="birthday-line">${esc(birthdayText(p))}</p><p class="expiry ${expired?'expired':''}">${esc(expiryText(p))}</p>
   <div class="drawer-actions"><button class="primary" id="personFriend" ${expired?'disabled':''}>${esc(t('addFriend'))}</button>
   <button class="ghost" id="personReport">${esc(t('report'))}</button></div></div></div>
   ${GIFTS.some(g=>g.to===p.name&&!g.confirmed)?`<h3>${esc(t('pendingGifts'))}</h3><div class="pending-gifts">${GIFTS.map((g,i)=>({g,i})).filter(({g})=>g.to===p.name&&!g.confirmed).map(({g,i})=>{const it=DATA?byId.get(g.item):null;return `<div class="pending-gift"><span>${esc(t('giftFrom',{name:g.from}))}: <strong>${esc(it?it[1]:g.item)}</strong></span><button class="primary small" data-confirm-gift="${i}">${esc(t('confirmGift'))}</button></div>`}).join('')}</div>`:''}
   <form id="editBirthdayForm" class="edit-birthday"><label>${esc(t('editBirthday'))} <input type="date" id="editBirthday" value="${new Date().getFullYear()}-${p.birthday||'01-01'}"></label><button class="ghost small">${esc(t('save'))}</button></form>
   <h3>${esc(t('wishlistTitle'))} · ${fmt(p.wish.length)}</h3><div class="grid" id="personWish"></div>`;
  $('#personBack').addEventListener('click',()=>{currentPerson=null;history.replaceState(null,'','#people');renderPeople()});
  $('#personFriend').addEventListener('click',()=>toast(t('friendMock')));
  $$('[data-confirm-gift]').forEach(b=>b.addEventListener('click',()=>{GIFTS[+b.dataset.confirmGift].confirmed=true;toast(t('giftConfirmed'));renderPersonDetail()}));
  $('#editBirthdayForm').addEventListener('submit',e=>{e.preventDefault();const v=$('#editBirthday').value;if(v){p.birthday=v.slice(5);toast(t('birthdaySaved'));renderPersonDetail()}});
  $('#personReport').addEventListener('click',()=>{if(confirm(t('report')+': '+p.name+'?'))toast(t('reported'))});
  const grid=$('#personWish');
  if(DATA)p.wish.map(id=>byId.get(id)).filter(Boolean).forEach(it=>grid.appendChild(card(it)));
}
(function bindPeople(){
  const search=$('#peopleSearch');
  if(search)search.addEventListener('input',e=>{peopleQ=e.target.value;currentPerson=null;renderPeople()});
  const modal=$('#loginModal');
  const open=()=>{modal.hidden=false;document.body.style.overflow='hidden'};
  const close=()=>{modal.hidden=true;document.body.style.overflow=''};
  $('#loginBtn')?.addEventListener('click',open);
  $$('[data-login-close]').forEach(el=>el.addEventListener('click',close));
  $('#loginGoogle')?.addEventListener('click',()=>{toast(t('googleMock'));close()});
  $('#loginEmailForm')?.addEventListener('submit',e=>{e.preventDefault();toast(t('codeSent',{email:$('#loginEmail').value}));close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal&&!modal.hidden)close()});
  setInterval(()=>{if(state.view==='people')renderPeople()},60000);
})();
