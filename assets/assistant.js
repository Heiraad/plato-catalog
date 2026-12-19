/* Plato Catalog smart set assistant v174.
   In-site rule engine only: no backend, no API key, no external call.
   Lazy-loaded on first open so initial load and RAM stay untouched.
   Pure parser/engine helpers are exported for node unit tests. */
(function(global){
'use strict';
const SLOTS=['banner','frame','bubble','badge'];
const SLOT_TYPE={banner:'Banner',frame:'Frame',bubble:'Chat',badge:'Badge'};
const HUES=['black','blue','cyan','green','grey','orange','pink','purple','red','white','yellow','yellow-green'];
const isPlaceholder=(p,c)=>p===99999||p===999999||(c===1&&p===999);
const pricesOf=it=>{const o=[{price:it[3],cur:it[4]}];if(typeof it[9]==='number')o.push({price:it[9],cur:it[4]?0:1});return o.filter(x=>!isPlaceholder(x.price,x.cur))};
const normText=s=>String(s||'')
  .replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c))
  .replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c))
  .toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g,'')
  .replace(/[إأآٱ]/g,'ا').replace(/ؤ/g,'و').replace(/[ئىي]/g,'ی')
  .replace(/ك/g,'ک').replace(/ة/g,'ه').replace(/\u200c/g,' ')
  .replace(/\s+/g,' ').trim();
const has=(text,words)=>words.some(w=>text.includes(normText(w)));

/* Theme dictionary: user words (FA/EN + basic AR/ES/FR) -> words matched
   against English item names, plus hues that usually carry the theme. */
const THEMES={
 halloween:{user:['halloween','هالووین','هالوین','هالوين','pumpkin party','کدو','روح و جن','ترس و وحشت'],names:['halloween','pumpkin','ghost','skeleton','vampire','witch','zombie','skull','spooky','haunted','graveyard','coffin','mummy','frankenstein','dracula','creepy','nightmare','bat','spider','monster','demon','goblin','reaper'],hues:['orange','black','purple']},
 christmas:{user:['christmas','xmas','کریسمس','بابا نوئل','navidad','noel','عيد الميلاد','الكريسماس'],names:['christmas','xmas','santa','reindeer','gingerbread','candy cane','holly','ornament','snowman','elf','mistletoe','nutcracker'],hues:['red','green','white']},
 romantic:{user:['romantic','love','valentine','عاشقانه','عشق','ولنتاین','romantico','romantique','رومانسي','حب'],names:['love','heart','rose','valentine','kiss','cupid','sweetheart','romance','amour','lover'],hues:['pink','red']},
 luxury:{user:['luxury','royal','لوکس','لاکچری','سلطنتی','شاهانه','شیک','با کلاس','لاکچری طور','elegant','classy','fancy','lujo','luxe','فاخر','ملكي'],names:['gold','golden','diamond','royal','crown','luxury','vip','premium','crystal','jewel','emerald','ruby','sapphire','platinum','king','queen','majestic','imperial'],hues:['yellow','purple','black']},
 gaming:{user:['gaming','gamer','گیمینگ','گیمر','بازی','juego','jeu','العاب','قيمنق'],names:['game','gamer','pixel','arcade','neon','cyber','robot','dragon','warrior','knight','quest','boss','level','retro','console','esport'],hues:['purple','cyan','blue']},
 cute:{user:['cute','kawaii','کیوت','بامزه','ناز','ملوس','گوگولی','دخترونه','دخترانه','girly','lindo','mignon','لطيف','كيوت'],names:['cute','kawaii','bunny','panda','strawberry','cupcake','rainbow','sweet','baby','kitty','bear','plush','pastel','candy'],hues:['pink','cyan','yellow']},
 dark:{user:['dark','scary','horror','تیره','ترسناک','وحشتناک','سیاه و ترسناک','خفن و ترسناک','مرموز','mysterious','oscuro','sombre','مظلم','مخيف'],names:['dark','shadow','night','horror','skull','ghost','demon','evil','nightmare','black','death','reaper','void','abyss','haunted','creepy'],hues:['black','purple','red']},
 space:{user:['space','galaxy','فضا','کهکشان','فضایی','ستاره ای','ستاره','ماه و ستاره','starry','espacio','espace','فضاء','مجرة'],names:['space','galaxy','star','moon','cosmic','planet','astronaut','nebula','alien','ufo','orbit','solar','lunar','meteor'],hues:['purple','blue','black']},
 nature:{user:['nature','forest','طبیعت','جنگل','گل','naturaleza','naturel','طبيعة','غابة'],names:['nature','forest','leaf','flower','garden','jungle','butterfly','tree','bloom','petal','moss','fern'],hues:['green','yellow-green','pink']},
 ocean:{user:['ocean','sea','beach','دریا','اقیانوس','ساحل','oceano','mer','بحر','محيط'],names:['ocean','sea','beach','wave','coral','shell','mermaid','shark','whale','turtle','surf','lagoon'],hues:['blue','cyan']},
 winter:{user:['winter','snow','زمستان','برف','زمستونی','invierno','hiver','شتاء','ثلج'],names:['winter','snow','ice','frost','frozen','glacier','snowflake','arctic','polar'],hues:['white','cyan','blue']},
 summer:{user:['summer','تابستان','تابستونی','verano','ete','صيف'],names:['summer','sun','beach','tropical','palm','sunset','lemon','watermelon','surf'],hues:['yellow','orange','cyan']},
 birthday:{user:['birthday','تولد','جشن تولد','برای تولد','cumpleanos','anniversaire','عيد ميلاد'],names:['birthday','cake','party','balloon','confetti','candle','celebration'],hues:['pink','yellow','cyan']},
 neon:{user:['neon','نئون','neon','نيون'],names:['neon','glow','cyber','laser','electric','vaporwave','synth'],hues:['cyan','pink','purple']},
 music:{user:['music','موسیقی','موزیک','musica','musique','موسيقى'],names:['music','guitar','piano','dj','vinyl','melody','rhythm','headphone','microphone','rock','jazz'],hues:['purple','pink','black']},
 sport:{user:['sport','ورزش','فوتبال','deporte','sport','رياضة'],names:['sport','football','soccer','basketball','tennis','racing','champion','trophy','medal','stadium'],hues:['green','blue','red']},
 food:{user:['food','غذا','خوراکی','comida','nourriture','طعام'],names:['pizza','burger','cake','coffee','donut','candy','chocolate','sushi','taco','ice cream','cookie'],hues:['orange','pink','yellow']},
 animal:{user:['animal','حیوان','گربه','سگ','animal','animaux','حيوان'],names:['cat','dog','fox','wolf','lion','tiger','bear','panda','bunny','owl','dragon','horse','penguin'],hues:['orange','grey','pink']}
};
const COLOR_WORDS={
 red:['red','قرمز','سرخ','rojo','rouge','احمر','حمراء'],
 black:['black','مشکی','سیاه','negro','noir','اسود','سوداء'],
 white:['white','سفید','blanco','blanc','ابيض','بيضاء'],
 blue:['blue','آبی','azul','bleu','ازرق','زرقاء'],
 green:['green','سبز','verde','vert','اخضر','خضراء'],
 pink:['pink','صورتی','rosa','rose','وردي','زهري'],
 purple:['purple','violet','بنفش','morado','violet','بنفسجي','ارجواني'],
 orange:['orange','نارنجی','naranja','برتقالي'],
 yellow:['yellow','زرد','amarillo','jaune','اصفر','صفراء'],
 cyan:['cyan','turquoise','فیروزه ای','فیروزه','turquesa','سماوي','فيروزي'],
 grey:['grey','gray','خاکستری','طوسی','gris','رمادي'],
 'yellow-green':['lime','سبز زرد','lima']
};
const COLOR_NAME_WORDS={red:['red','crimson','scarlet','ruby'],black:['black','onyx','obsidian','midnight'],white:['white','snow','pearl','ivory'],blue:['blue','azure','sapphire','navy'],green:['green','emerald','jade','mint'],pink:['pink','rose','blush'],purple:['purple','violet','amethyst','lavender'],orange:['orange','amber','sunset','tangerine'],yellow:['yellow','gold','golden','lemon','honey'],cyan:['cyan','turquoise','teal','aqua'],grey:['grey','gray','silver','ash','smoke'],'yellow-green':['lime','chartreuse']};
const FA_NUM={یک:1,دو:2,سه:3,چهار:4,پنج:5,شش:6,هفت:7,هشت:8,نه:9,ده:10,بیست:20,سی:30,چهل:40,پنجاه:50,صد:100};
function parseBudget(text){
  let t=' '+normText(text)+' ';
  for(const [w,n] of Object.entries(FA_NUM)) t=t.replace(new RegExp('(^|\\s)'+w+'(?=\\s|هزار)','g'),'$1'+n+' ');
  const out={coins:null,pips:null};
  const re=/(\d+(?:[.,]\d+)?)\s*(هزار|هزارتا|k|thousand|الف|mil|mille)?\s*(سکه|کوین|coins?|monedas?|pieces?|عملات?|پیپ|pips?|الماس|diamonds?|gemas?|diamants?|جواهر)?/g;
  let m;
  while((m=re.exec(t))){
    let val=parseFloat(m[1].replace(',','.'));
    if(!isFinite(val))continue;
    if(m[2])val*=1000;
    const cur=m[3]||'';
    if(/پیپ|pip|الماس|diamond|gema|diamant|جواهر/.test(cur))out.pips=Math.round(val);
    else if(cur)out.coins=Math.round(val);
    else if(val>=100&&out.coins===null&&/بودجه|سقف|تا|budget|under|max|hasta|jusqu/.test(t))out.coins=Math.round(val);
  }
  return out;
}
const NEG_BEFORE=['بدون','نه','نباشه','نباشد','نمیخوام','نمی خوام','no ','not ','without ','sin ','sans ','بدون اینکه'];
function negated(text,word){
  const w=normText(word);let i=text.indexOf(w);
  while(i>=0){
    const before=text.slice(Math.max(0,i-18),i);
    const after=text.slice(i+w.length,i+w.length+12);
    if(NEG_BEFORE.some(n=>before.includes(normText(n)))||/^( نباشه| نباشد| نمیخوام| نه)/.test(after))return true;
    i=text.indexOf(w,i+1);
  }
  return false;
}
function parseQuery(raw,prev){
  const text=normText(raw);
  const q=Object.assign({themes:[],colors:[],excludeColors:[],excludeThemes:[],coins:null,pips:null,mood:'',bestBuy:false,seed:0,rejectedIds:[],likedIds:[],busy:null,clarify:false},prev||{});
  q.themes=[...(q.themes||[])];q.colors=[...(q.colors||[])];
  q.excludeColors=[...(q.excludeColors||[])];q.excludeThemes=[...(q.excludeThemes||[])];
  q.rejectedIds=[...(q.rejectedIds||[])];q.likedIds=[...(q.likedIds||[])];
  const budget=parseBudget(raw);
  if(budget.coins!==null)q.coins=budget.coins;
  if(budget.pips!==null)q.pips=budget.pips;
  for(const [key,def] of Object.entries(THEMES)){
    const hit=def.user.find(w=>has(text,[w]));
    if(!hit)continue;
    if(negated(text,hit)){
      if(!q.excludeThemes.includes(key))q.excludeThemes.push(key);
      q.themes=q.themes.filter(t=>t!==key);
    }else if(!q.themes.includes(key))q.themes.push(key);
  }
  for(const [hue,words] of Object.entries(COLOR_WORDS)){
    const hit=words.find(w=>has(text,[w]));
    if(!hit)continue;
    if(negated(text,hit)){
      if(!q.excludeColors.includes(hue))q.excludeColors.push(hue);
      q.colors=q.colors.filter(c=>c!==hue);
    }else if(!q.colors.includes(hue))q.colors.push(hue);
  }
  if(has(text,['طلایی','gold','dorado','dore','ذهبي'])&&!negated(text,'طلایی')){if(!q.colors.includes('yellow'))q.colors.push('yellow');if(!q.themes.includes('luxury'))q.themes.push('luxury')}
  if(has(text,['نقره ای','نقره','silver','plateado','argente','فضي'])&&!q.colors.includes('grey'))q.colors.push('grey');
  /* comparatives and compound moods */
  if(has(text,['ارزونتر','ارزانتر','ارزون','ارزان','cheap','cheaper','barato','pas cher','رخيص','کم خرج','اقتصادی']))q.mood='cheap';
  if(has(text,['خفنتر','شیکتر','گرونتر','خفن','گرون','گران','premium','expensive','fancier','caro','cher','غالي','فخم','لاکچری تر']))q.mood='premium';
  if(has(text,['ارزون ولی شیک','ارزان ولی شیک','cheap but fancy','cheap but classy'])){q.mood='cheap';if(!q.themes.includes('luxury'))q.themes.push('luxury')}
  if(has(text,['ترسناکتر','scarier'])){if(!q.themes.includes('dark'))q.themes.push('dark');q.excludeThemes=q.excludeThemes.filter(t=>t!=='dark')}
  if(has(text,['کمتر ترسناک','نه خیلی ترسناک','not too scary','less scary'])){q.excludeThemes.push('dark');q.themes=q.themes.filter(t=>t!=='dark')}
  if(has(text,['قرمزتر','redder'])){if(!q.colors.includes('red'))q.colors.push('red')}
  if(has(text,['کمتر شلوغ','خلوت','ساده تر','ساده','مینیمال','minimal','less busy','clean look']))q.busy='low';
  else if(has(text,['شلوغ','پر جزئیات','busy','detailed']))q.busy='high';
  if(has(text,['برای تولد دخترم','تولد دختر','دخترم'])){if(!q.themes.includes('birthday'))q.themes.push('birthday');if(!q.themes.includes('cute'))q.themes.push('cute');if(!q.colors.includes('pink'))q.colors.push('pink')}
  if(has(text,['برای پسرم','تولد پسر'])){if(!q.themes.includes('birthday'))q.themes.push('birthday');if(!q.themes.includes('gaming'))q.themes.push('gaming')}
  if(has(text,['خرید','بخرم','بهترین خرید','best buy','what to buy','comprar','acheter','شراء','اشتري']))q.bestBuy=true;
  /* vague request: ask instead of guessing */
  const vague=has(text,['یه ست میخوام','یک ست میخوام','ست میخوام','یه چیزی','نمیدونم','نمی دونم','surprise me','i want a set','something nice','هر چی','هرچی']);
  q.clarify=!!(vague&&!q.themes.length&&!q.colors.length&&q.coins===null&&q.pips===null);
  q.raw=String(raw||'');
  return q;
}
function hashSeed(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0)/4294967295}
const nameTokenCache=new WeakMap();
function nameHas(it,phrase){
  let tokens=nameTokenCache.get(it);
  if(!tokens){tokens=it[1].toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(' ');tokens.set=new Set(tokens);nameTokenCache.set(it,tokens)}
  const parts=phrase.split(' ');
  if(parts.length===1)return tokens.set.has(parts[0])||tokens.set.has(parts[0]+'s')||tokens.set.has(parts[0]+'es');
  for(let i=0;i+parts.length<=tokens.length;i++){
    let ok=true;
    for(let j=0;j<parts.length;j++){
      const tok=tokens[i+j],want=parts[j];
      if(tok!==want&&tok!==want+'s'&&tok!==want+'es'){ok=false;break}
    }
    if(ok)return true;
  }
  return false;
}
function itemScore(it,q,ctx){
  const hue=HUES[it[7]]||'';
  let score=0;const reasons=[];
  if((q.excludeColors||[]).includes(hue))score-=90;
  for(const key of q.excludeThemes||[]){const def=THEMES[key];if(def&&def.names.some(w=>nameHas(it,w)))score-=70}
  if(q.busy==='low'&&it[8])score-=8;
  if(q.busy==='high'&&it[8])score+=8;
  if((q.rejectedIds||[]).includes(it[0]))score-=200;
  if((q.likedIds||[]).includes(it[0]))score+=25;
  for(const key of q.themes||[]){
    const def=THEMES[key];if(!def)continue;
    let hits=0;for(const w of def.names)if(nameHas(it,w))hits++;
    if(hits){score+=40+Math.min(30,(hits-1)*12);reasons.push('theme:'+key)}
    if(def.hues.includes(hue))score+=5;
  }
  for(const c of q.colors||[]){
    if(hue===c){score+=16;reasons.push('color:'+c)}
    if((COLOR_NAME_WORDS[c]||[]).some(w=>nameHas(it,w))){score+=10;if(!reasons.includes('color:'+c))reasons.push('color:'+c)}
  }
  if(it[8])score+=3;
  if(it[5]&4)score+=4; /* Rare */
  if(it[5]&1)score+=2; /* New */
  if(it[5]&2)score+=3; /* Discounted */
  const ps=pricesOf(it);const pv=ps.length?Math.min(...ps.map(x=>x.cur?x.price*250:x.price)):1e9;
  const variant=ctx&&ctx.variant||'balanced';
  if(ctx&&ctx.baseOnly)return{score,reasons,pv};
  if(variant==='cheap')score-=Math.log10(pv+10)*16;
  else if(variant==='premium')score+=Math.log10(pv+10)*7;
  else score-=Math.log10(pv+10)*5;
  if(q.mood==='cheap')score-=Math.log10(pv+10)*8;
  if(q.mood==='premium')score+=Math.log10(pv+10)*5;
  score+=hashSeed(it[0]+':'+(q.seed||0)+':'+variant)*6;
  if(ctx&&ctx.avoid&&ctx.avoid.has(it[0]))score-=55;
  return{score,reasons};
}
function choosePrice(it,q){
  const ps=pricesOf(it);if(!ps.length)return null;
  if(ps.length===1)return ps[0];
  /* dual currency: prefer the currency the user actually budgeted */
  if(q.pips!==null&&q.coins===null)return ps.find(x=>x.cur===1)||ps[0];
  return ps.find(x=>x.cur===0)||ps[0];
}
function buildSets(items,types,q,opts){
  opts=opts||{};
  const owned=opts.owned||new Set(),locked=opts.locked||{};
  const byId=new Map(items.map(it=>[it[0],it]));
  const caps={coins:q.coins,pips:q.pips};
  if(caps.coins!==null&&caps.pips===null)caps.pips=0;
  if(caps.pips!==null&&caps.coins===null)caps.coins=0;
  const pools={};
  for(const slot of SLOTS){
    if(locked[slot]&&byId.has(locked[slot])){pools[slot]=[byId.get(locked[slot])];continue}
    const ti=types.indexOf(SLOT_TYPE[slot]);
    pools[slot]=items.filter(it=>it[2]===ti&&pricesOf(it).length&&!owned.has(it[0]));
  }
  const variants=['balanced','cheap','premium'];
  const avoid=new Set();
  const sets=[];
  /* base score once per item; variants only adjust the price term,
     the variety hash and the cross-set avoid penalty */
  const baseCand={};
  for(const slot of SLOTS){
    baseCand[slot]=pools[slot].map(it=>{
      const s=itemScore(it,q,{baseOnly:true});
      return{it,slot,price:choosePrice(it,q),base:s.score,reasons:s.reasons,pv:s.pv,owned:owned.has(it[0])};
    }).filter(x=>x.price);
  }
  const implicit={cheap:{coins:6000,pips:6},balanced:{coins:20000,pips:15},premium:{coins:60000,pips:40}};
  for(const variant of variants){
    const vcaps={coins:caps.coins===null?implicit[variant].coins:caps.coins,
                 pips:caps.pips===null?implicit[variant].pips:caps.pips};
    const cand={};
    for(const slot of SLOTS){
      cand[slot]=baseCand[slot].map(c=>{
        let score=c.base;
        const logPv=Math.log10(c.pv+10);
        if(variant==='cheap')score-=logPv*16;
        else if(variant==='premium')score+=logPv*7;
        else score-=logPv*5;
        if(q.mood==='cheap')score-=logPv*8;
        if(q.mood==='premium')score+=logPv*5;
        score+=hashSeed(c.it[0]+':'+(q.seed||0)+':'+variant)*6;
        if(avoid.has(c.it[0]))score-=55;
        return{it:c.it,slot,price:c.price,score,reasons:c.reasons,owned:c.owned};
      }).sort((a,b)=>b.score-a.score).slice(0,locked[slot]?1:70);
    }
    /* beam search over 4 slots, budget checked at every step */
    let beam=[{picks:[],coins:0,pips:0,score:0,hues:{}}];
    for(const slot of SLOTS){
      const next=[];
      for(const state of beam){
        for(const c of cand[slot]){
          const coins=state.coins+(c.owned?0:(c.price.cur===0?c.price.price:0));
          const pips=state.pips+(c.owned?0:(c.price.cur===1?c.price.price:0));
          if(coins>vcaps.coins)continue;
          if(pips>vcaps.pips)continue;
          const hue=HUES[c.it[7]]||'';
          const coherence=(state.hues[hue]||0)*7;
          next.push({picks:[...state.picks,c],coins,pips,score:state.score+c.score+coherence,hues:Object.assign({},state.hues,{[hue]:(state.hues[hue]||0)+1})});
        }
      }
      next.sort((a,b)=>b.score-a.score);
      beam=next.slice(0,160);
      if(!beam.length)break;
    }
    let best=beam[0]||null;
    if(best){
      /* prefer using a sensible share of the budget in balanced/premium */
      const util=s=>{
        let u=0;
        if(caps.coins)u+=Math.min(1,s.coins/caps.coins);
        if(caps.pips)u+=Math.min(1,s.pips/caps.pips);
        return u;
      };
      const ranked=[...beam].sort((a,b)=>(b.score+(variant==='cheap'?-util(b)*8:util(b)*14))-(a.score+(variant==='cheap'?-util(a)*8:util(a)*14)));
      best=ranked[0];
      sets.push({variant,picks:best.picks,coins:best.coins,pips:best.pips,over:false});
      for(const p of best.picks)if(!locked[p.slot])avoid.add(p.it[0]);
    }
  }
  if(!sets.length){
    /* nearest possible: cheapest complete set, honestly labelled over */
    const picks=[];
    for(const slot of SLOTS){
      const pool=[...pools[slot]].sort((a,b)=>{
        const pa=choosePrice(a,q),pb=choosePrice(b,q);
        const va=pa?(pa.cur?pa.price*250:pa.price):1e12,vb=pb?(pb.cur?pb.price*250:pb.price):1e12;
        return va-vb;
      });
      const it=pool[0];if(!it)continue;
      picks.push({it,slot,price:choosePrice(it,q),score:0,reasons:[],owned:owned.has(it[0])});
    }
    if(picks.length===4){
      let coins=0,pips=0;
      for(const p of picks)if(!p.owned&&p.price)p.price.cur?pips+=p.price.price:coins+=p.price.price;
      sets.push({variant:'nearest',picks,coins,pips,over:true});
    }
  }
  return sets;
}
function bestBuys(items,types,q,opts){
  opts=opts||{};const owned=opts.owned||new Set();
  const caps={coins:q.coins,pips:q.pips};
  if(caps.coins!==null&&caps.pips===null)caps.pips=0;
  if(caps.pips!==null&&caps.coins===null)caps.coins=0;
  return items.filter(it=>pricesOf(it).length&&!owned.has(it[0]))
    .map(it=>{
      const price=choosePrice(it,q);
      const s=itemScore(it,q,{variant:'balanced'});
      const pv=price?(price.cur?price.price*250:price.price):1e9;
      const budgetPv=Math.max(caps.coins||0,(caps.pips||0)*250);
      const fill=budgetPv?Math.min(1,pv/budgetPv):0;
      const profileBonus=['Banner','Frame','Chat','Badge'].includes(types[it[2]])?10:0;
      return{it,price,score:s.score+profileBonus+((it[5]&2)?25:0)+((it[5]&4)?18:0)+((it[5]&1)?10:0)+(it[8]?8:0)+fill*4-Math.abs(Math.log10(pv+10)-Math.log10((budgetPv||pv)+10))*2,reasons:s.reasons};
    })
    .filter(x=>x.price&&(caps.coins===null||x.price.cur!==0||x.price.price<=caps.coins)&&(caps.pips===null||x.price.cur!==1||x.price.price<=caps.pips))
     .sort((a,b)=>b.score-a.score)
    .filter((x,i,arr)=>arr.slice(0,i).filter(y=>y.it[2]===x.it[2]).length<3)
    .slice(0,8);
}
/* Photo fingerprint: hue histogram (12 families, percent) from the
   uploaded image, compared with the precomputed catalog visual data
   (data/visual.json top colour clusters per item). Similarity is the
   histogram intersection, 0..100. Never an exact-match claim. */
function rgbToHueFamily(r,g,b){
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;
  if(mx<38)return'black';
  if(d<18)return mx>215?'white':'grey';
  let h;
  if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;
  h*=60;if(h<0)h+=360;
  if(h<15||h>=345)return'red';
  if(h<45)return'orange';
  if(h<70)return'yellow';
  if(h<95)return'yellow-green';
  if(h<160)return'green';
  if(h<200)return'cyan';
  if(h<255)return'blue';
  if(h<290)return'purple';
  return'pink';
}
function histogramFromPixels(data){
  const counts={};let total=0,transparent=0,pixels=0;
  for(let i=0;i<data.length;i+=4){
    pixels++;
    if(data[i+3]<40){transparent++;continue}
    const fam=rgbToHueFamily(data[i],data[i+1],data[i+2]);
    counts[fam]=(counts[fam]||0)+1;total++;
  }
  const hist={};
  if(total)for(const k in counts)hist[k]=counts[k]/total*100;
  return{hist,transparentRatio:pixels?transparent/pixels:0};
}
function visualSimilarity(hist,entry,hues){
  /* entry: [fingerprint, animated, [[hueIdx,pctTenths],...], familyIdx] */
  if(!entry||!Array.isArray(entry[2]))return 0;
  const itemHist={};
  for(const [hi,pct] of entry[2]){const fam=hues[hi];if(fam)itemHist[fam]=(itemHist[fam]||0)+pct/10}
  let inter=0;
  for(const k in hist)inter+=Math.min(hist[k],itemHist[k]||0);
  return Math.round(Math.min(100,inter));
}
function matchPhoto(items,types,visual,hist,opts){
  opts=opts||{};
  const aspect=opts.aspect||1;
  const guessTypes=aspect>1.45?['Banner','Chat']:aspect<0.72?['Banner']:['Frame','Badge','Chat','Banner'];
  const scored=[];
  for(const it of items){
    const entry=visual&&visual.items&&visual.items[it[0]];
    if(!entry)continue;
    let sim=visualSimilarity(hist,entry,visual.hues||HUES);
    const type=types[it[2]];
    if(guessTypes[0]===type)sim+=4;else if(guessTypes.includes(type))sim+=2;
    scored.push({it,sim:Math.min(100,sim)});
  }
  return scored.sort((a,b)=>b.sim-a.sim).slice(0,opts.limit||12);
}

/* Candidate retrieval for the AI proxy: top local matches per slot,
   compact, owned/rejected excluded. AI never sees the whole catalog. */
function retrieveCandidates(items,types,q,opts){
  opts=opts||{};const owned=opts.owned||new Set(),perSlot=opts.perSlot||25;
  const out=[];
  for(const slot of SLOTS){
    const ti=types.indexOf(SLOT_TYPE[slot]);
    const pool=items.filter(it=>it[2]===ti&&pricesOf(it).length&&!owned.has(it[0])&&!(q.rejectedIds||[]).includes(it[0]));
    const coinCap=q.coins,pipCap=q.pips!==null?q.pips:(q.coins!==null?0:null);
    const scored=pool.map(it=>({it,score:itemScore(it,q,{variant:q.mood==='cheap'?'cheap':q.mood==='premium'?'premium':'balanced'}).score,price:choosePrice(it,q)}))
      .filter(x=>x.price)
      .filter(x=>x.price.cur===0?(coinCap===null||x.price.price<=coinCap):(pipCap===null||x.price.price<=pipCap))
      .map(x=>{ /* budget fit: an item eating most of the cap makes a valid set unlikely */
        const cap=x.price.cur===0?coinCap:pipCap;
        if(cap!==null&&cap>0)x.score-=Math.max(0,(x.price.price/cap)-0.35)*30;
        return x;
      }).sort((a,b)=>b.score-a.score);
    const seen=new Set(),picked=[];
    for(const x of scored){ /* diversity: cap same hue */
      const hue=HUES[x.it[7]]||'';
      const sameHue=picked.filter(y=>(HUES[y.it[7]]||'')===hue).length;
      if(sameHue>=Math.ceil(perSlot/2)&&picked.length<perSlot)continue;
      picked.push(x);seen.add(x.it[0]);
      if(picked.length>=perSlot)break;
    }
    for(const x of scored){if(picked.length>=perSlot)break;if(!seen.has(x.it[0]))picked.push(x)}
    for(const x of picked)out.push({id:x.it[0],name:x.it[1],slot,price:x.price.price,cur:x.price.cur,hue:HUES[x.it[7]]||''});
  }
  return out;
}
/* Validate AI sets against the real catalog. Hallucinated ids, wrong
   slot types, owned items and over-budget sets are discarded/fixed.
   Returns sets in buildSets shape, or [] if nothing survives. */
function validateAiSets(items,types,q,aiSets,opts){
  opts=opts||{};const owned=opts.owned||new Set();
  const byId=new Map(items.map(it=>[it[0],it]));
  const caps={coins:q.coins,pips:q.pips};
  if(caps.coins!==null&&caps.pips===null)caps.pips=0;
  if(caps.pips!==null&&caps.coins===null)caps.coins=0;
  const out=[];
  for(const raw of (aiSets||[]).slice(0,3)){
    if(!Array.isArray(raw)||raw.length!==4)continue;
    const picks=[];let ok=true,coins=0,pips=0;
    SLOTS.forEach((slot,i)=>{
      const it=byId.get(String(raw[i]));
      if(!it||types[it[2]]!==SLOT_TYPE[slot]||owned.has(it[0])){ok=false;return}
      const price=choosePrice(it,q);
      if(!price){ok=false;return}
      if(price.cur===0)coins+=price.price;else pips+=price.price;
      picks.push({it,slot,price,score:0,reasons:[],owned:false});
    });
    if(!ok||picks.length!==4)continue;
    if(caps.coins!==null&&coins>caps.coins)continue;
    if(caps.pips!==null&&pips>caps.pips)continue;
    if(new Set(picks.map(p=>p.it[0])).size!==4)continue;
    out.push({variant:['balanced','cheap','premium'][out.length]||'balanced',picks,coins,pips,over:false,ai:true,why:(opts.reasons&&opts.reasons[out.length])||''});
  }
  return out;
}
/* Visual fingerprint matching (data/fingerprints.bin, build_fingerprints.py).
   Record: 4x4 RGB grid + dHash + aHash, aligned with items order. */
function fingerprintFromPixels(data,w,h){
  /* data: RGBA pixels of an already-resized image; caller supplies
     variants (full frame, center crops). Grid + hashes computed here. */
  const grid=new Float32Array(48),counts=new Float32Array(16);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,a=data[i+3];
    if(a<16)continue;
    const cx=Math.min(3,Math.floor(x/w*4)),cy=Math.min(3,Math.floor(y/h*4));
    const cell=cy*4+cx,weight=a/255;
    grid[cell*3]+=data[i]*weight;grid[cell*3+1]+=data[i+1]*weight;grid[cell*3+2]+=data[i+2]*weight;
    counts[cell]+=weight;
  }
  for(let c=0;c<16;c++){
    if(counts[c]>0){grid[c*3]/=counts[c];grid[c*3+1]/=counts[c];grid[c*3+2]/=counts[c]}
    else{grid[c*3]=grid[c*3+1]=grid[c*3+2]=128}
  }
  const lumAt=(fx,fy)=>{
    const x=Math.min(w-1,Math.floor(fx*w)),y=Math.min(h-1,Math.floor(fy*h));
    const i=(y*w+x)*4;
    if(data[i+3]<16)return 128;
    return 0.299*data[i]+0.587*data[i+1]+0.114*data[i+2];
  };
  let dhash=0n;
  for(let y=0;y<8;y++)for(let x=0;x<8;x++)
    dhash=(dhash<<1n)|(lumAt(x/9,(y+0.5)/8)>lumAt((x+1)/9,(y+0.5)/8)?1n:0n);
  const cells=[];
  for(let y=0;y<8;y++)for(let x=0;x<8;x++)cells.push(lumAt((x+0.5)/8,(y+0.5)/8));
  const avg=cells.reduce((a,b)=>a+b,0)/64;
  let ahash=0n;
  for(const v of cells)ahash=(ahash<<1n)|(v>=avg?1n:0n);
  return{grid,dhash,ahash};
}
function popcount64(x){let n=0;while(x){n+=Number(x&1n);x>>=1n}return n}
function parseFingerprints(buffer){
  const view=new DataView(buffer);
  const magic=String.fromCharCode(...new Uint8Array(buffer,0,4));
  if(magic!=='PLFP')throw new Error('bad fingerprint file');
  const recordSize=view.getUint8(5),count=view.getUint32(6,true);
  const fp=new TextDecoder().decode(new Uint8Array(buffer,10,16)).trim();
  return{recordSize,count,catalogFingerprint:fp,bytes:new Uint8Array(buffer,26)};
}
function matchFingerprints(items,parsed,variants,opts){
  opts=opts||{};
  const {recordSize,count,bytes}=parsed;
  const n=Math.min(count,items.length);
  const scored=[];
  for(let idx=0;idx<n;idx++){
    const off=idx*recordSize;
    let best=0;
    for(const v of variants){
      let gridErr=0;
      for(let i=0;i<48;i++)gridErr+=Math.abs(bytes[off+i]-v.grid[i]);
      gridErr/=48; /* 0..255 */
      let dh=0n,ah=0n;
      for(let i=0;i<8;i++){dh=(dh<<8n)|BigInt(bytes[off+48+i]);ah=(ah<<8n)|BigInt(bytes[off+56+i])}
      const hashSim=1-(popcount64(dh^v.dhash)+popcount64(ah^v.ahash))/128;
      const gridSim=Math.max(0,1-gridErr/110);
      const sim=Math.round(100*(0.62*gridSim+0.38*hashSim));
      if(sim>best)best=sim;
    }
    scored.push({it:items[idx],sim:best});
  }
  return scored.sort((a,b)=>b.sim-a.sim).slice(0,opts.limit||12);
}

const ENGINE={parseQuery,parseBudget,buildSets,bestBuys,itemScore,rgbToHueFamily,histogramFromPixels,visualSimilarity,matchPhoto,retrieveCandidates,validateAiSets,fingerprintFromPixels,parseFingerprints,matchFingerprints,negated,THEMES,HUES,SLOTS,SLOT_TYPE,normText};
if(typeof module!=='undefined'&&module.exports)module.exports=ENGINE;
global.PlatoAssistantEngine=ENGINE;
})(typeof window!=='undefined'?window:globalThis);

/* ================= UI (browser only) ================= */
(function(){
'use strict';
if(typeof document==='undefined')return;
const B=()=>window.__platoBridge;
const E=window.PlatoAssistantEngine;
const STR={
en:{title:'Smart Set Assistant',sub:'Theme, colors, budget. I build your set.',ph:'e.g. scary halloween, 5k coins',send:'Build',hello:'Hi! What set should I build for you?',owned:'My items',photo:'Photo colors',findPhoto:'Find item by photo',favs:'Saved sets',apply:'Apply to profile',share:'Copy link',save:'Save',lock:'Lock',unlock:'Unlock',have:'I own this',swap:'Change',total:'Total to pay',ownedTag:'owned',why:'Why',balanced:'Balanced',cheap:'Budget',premium:'Premium',nearest:'Closest possible',over:'This is over your budget. It is the cheapest complete set I could build.',within:'Within your budget',noBudget:'No budget set, sensible range',themeWhy:'matches your theme',colorWhy:'matches your colors',budgetWhy:'fits your budget',bestBuy:'Best buys for your budget',similar:'Closest matches',similarNote:'Ranked by color similarity. This is not an exact match guarantee.',open:'Open',buildAround:'Build set around it',ownedSearch:'Search an item you own…',ownedEmpty:'No owned items yet. Search and tap to add. I will never suggest them.',ownedCount:'owned items',photoDone:'I took the main colors from your photo and used them.',photoFail:'Could not read that image.',favEmpty:'No saved sets yet.',remove:'Remove',use:'Use in set',chips:['Scary halloween up to 5k coins and 10 pips','Cute pink set, cheap','Luxury gold set','Best buy up to 5000 coins'],refine:['Cheaper','More premium','Another option','Change the frame'],done:'Here are 3 sets. Tell me cheaper, more premium, or change a part.',copied:'Link copied',applied:'Set applied to your profile',saved:'Set saved',slot:{banner:'Banner',frame:'Frame',bubble:'Chat Bubble',badge:'Badge'},coins:'Coins',pips:'Pips',close:'Close',clearOwned:'Clear',palette:'Photo palette'},
fa:{title:'دستیار هوشمند ست ساز',sub:'تم و رنگ و بودجه رو بگو، ست میچینم.',ph:'مثلا هالووین ترسناک تا ۵هزار سکه',send:'بساز',hello:'سلام! چه ستی برات بسازم؟',owned:'آیتمهای من',photo:'رنگ از عکس',findPhoto:'پیدا کردن آیتم با عکس',favs:'ستهای ذخیره شده',apply:'اعمال روی پروفایل',share:'کپی لینک',save:'ذخیره',lock:'قفل',unlock:'باز کردن قفل',have:'اینو دارم',swap:'عوض کن',total:'جمع قابل پرداخت',ownedTag:'داری',why:'چرا',balanced:'متعادل',cheap:'ارزون',premium:'خفن',nearest:'نزدیکترین ممکن',over:'این از بودجه ات بیشتره. ارزونترین ست کاملی بود که شد ساخت.',within:'تو بودجه اته',noBudget:'بودجه نگفتی، تو بازه منطقی چیدم',themeWhy:'با تمت جوره',colorWhy:'با رنگهات جوره',budgetWhy:'تو بودجه ات جا میشه',bestBuy:'بهترین خریدها با بودجه ات',similar:'شبیه ترینها',similarNote:'بر اساس شباهت رنگ چیده شدن. تضمین تطابق دقیق نیست.',open:'باز کن',buildAround:'دورش ست بساز',ownedSearch:'آیتمی که داری رو جستجو کن…',ownedEmpty:'هنوز آیتمی ثبت نکردی. جستجو کن و بزن تا اضافه بشه. دیگه پیشنهادشون نمیدم.',ownedCount:'آیتم داری',photoDone:'رنگهای اصلی عکست رو گرفتم و استفاده کردم.',photoFail:'این عکس خونده نشد.',favEmpty:'هنوز ستی ذخیره نکردی.',remove:'حذف',use:'تو ست استفاده کن',chips:['هالووین ترسناک تا ۵هزار سکه و ۱۰ پیپ','ست کیوت صورتی ارزون','ست لوکس طلایی','بهترین خرید تا ۵۰۰۰ سکه'],refine:['ارزونتر','خفنتر','یکی دیگه','فریم رو عوض کن'],done:'اینم ۳ تا ست. بگو ارزونتر، خفنتر، یا یه بخشش رو عوض کنم.',copied:'لینک کپی شد',applied:'ست روی پروفایلت اعمال شد',saved:'ست ذخیره شد',slot:{banner:'بنر',frame:'فریم',bubble:'حباب چت',badge:'بج'},coins:'سکه',pips:'پیپ',close:'بستن',clearOwned:'پاک کردن',palette:'رنگهای عکس'},
ar:{title:'مساعد بناء المجموعات',sub:'قل لي الفكرة والألوان والميزانية وسأبني مجموعات كاملة.',ph:'مثال: هالوين مخيف 5000 عملة',send:'ابنِ',hello:'مرحبًا! ما المجموعة التي أبنيها لك؟',owned:'عناصري',photo:'ألوان من صورة',findPhoto:'ابحث عن عنصر بصورة',favs:'المحفوظة',apply:'طبّق على الملف',share:'انسخ الرابط',save:'احفظ',lock:'قفل',unlock:'افتح القفل',have:'أملك هذا',swap:'غيّر',total:'المجموع للدفع',ownedTag:'عندك',why:'لماذا',balanced:'متوازنة',cheap:'اقتصادية',premium:'فاخرة',nearest:'الأقرب الممكن',over:'هذا فوق ميزانيتك. هذه أرخص مجموعة كاملة.',within:'داخل ميزانيتك',noBudget:'بدون ميزانية محددة',themeWhy:'يناسب فكرتك',colorWhy:'يناسب ألوانك',budgetWhy:'يناسب ميزانيتك',bestBuy:'أفضل الشراءات بميزانيتك',similar:'الأقرب شبهًا',similarNote:'مرتبة حسب تشابه الألوان، ليست تطابقًا مضمونًا.',open:'افتح',buildAround:'ابنِ حوله',ownedSearch:'ابحث عن عنصر تملكه…',ownedEmpty:'لا عناصر بعد. ابحث واضغط للإضافة.',ownedCount:'عنصر عندك',photoDone:'أخذت ألوان صورتك واستخدمتها.',photoFail:'تعذر قراءة الصورة.',favEmpty:'لا مجموعات محفوظة.',remove:'حذف',use:'استخدمه',chips:['هالوين مخيف حتى 5000 عملة و10 نقاط','مجموعة وردية لطيفة رخيصة','مجموعة ذهبية فاخرة','أفضل شراء حتى 5000 عملة'],refine:['أرخص','أفخم','خيار آخر','غيّر الإطار'],done:'هذه 3 مجموعات. قل أرخص أو أفخم أو غيّر جزءًا.',copied:'نُسخ الرابط',applied:'طُبقت المجموعة',saved:'حُفظت المجموعة',slot:{banner:'بانر',frame:'إطار',bubble:'فقاعة',badge:'شارة'},coins:'عملة',pips:'نقطة',close:'إغلاق',clearOwned:'مسح',palette:'ألوان الصورة'},
es:{title:'Asistente de sets',sub:'Dime tema, colores y presupuesto. Armo sets completos del catálogo.',ph:'ej. halloween de miedo, 5k monedas',send:'Crear',hello:'¡Hola! ¿Qué set armo para ti?',owned:'Mis objetos',photo:'Colores de foto',findPhoto:'Buscar objeto por foto',favs:'Guardados',apply:'Aplicar al perfil',share:'Copiar enlace',save:'Guardar',lock:'Bloquear',unlock:'Desbloquear',have:'Ya lo tengo',swap:'Cambiar',total:'Total a pagar',ownedTag:'tuyo',why:'Por qué',balanced:'Equilibrado',cheap:'Económico',premium:'Premium',nearest:'Lo más cercano',over:'Supera tu presupuesto. Es el set completo más barato.',within:'Dentro de tu presupuesto',noBudget:'Sin presupuesto, rango sensato',themeWhy:'va con tu tema',colorWhy:'va con tus colores',budgetWhy:'entra en tu presupuesto',bestBuy:'Mejores compras con tu presupuesto',similar:'Más parecidos',similarNote:'Ordenados por similitud de color, sin garantía exacta.',open:'Abrir',buildAround:'Armar set con este',ownedSearch:'Busca un objeto que tengas…',ownedEmpty:'Aún no hay objetos. Busca y toca para añadir.',ownedCount:'objetos tuyos',photoDone:'Tomé los colores de tu foto.',photoFail:'No pude leer esa imagen.',favEmpty:'Sin sets guardados.',remove:'Quitar',use:'Usar en el set',chips:['Halloween de miedo hasta 5k monedas y 10 pips','Set rosa lindo y barato','Set dorado de lujo','Mejor compra hasta 5000 monedas'],refine:['Más barato','Más premium','Otra opción','Cambia el marco'],done:'Aquí hay 3 sets. Dime más barato, más premium o cambia una parte.',copied:'Enlace copiado',applied:'Set aplicado',saved:'Set guardado',slot:{banner:'Banner',frame:'Marco',bubble:'Burbuja',badge:'Insignia'},coins:'Monedas',pips:'Pips',close:'Cerrar',clearOwned:'Borrar',palette:'Colores de la foto'},
fr:{title:'Assistant de sets',sub:'Dis-moi thème, couleurs et budget. Je compose des sets complets.',ph:'ex. halloween effrayant, 5k pièces',send:'Créer',hello:'Salut ! Quel set je te compose ?',owned:'Mes objets',photo:'Couleurs photo',findPhoto:'Trouver par photo',favs:'Enregistrés',apply:'Appliquer au profil',share:'Copier le lien',save:'Enregistrer',lock:'Verrouiller',unlock:'Déverrouiller',have:'Je l’ai déjà',swap:'Changer',total:'Total à payer',ownedTag:'à toi',why:'Pourquoi',balanced:'Équilibré',cheap:'Économique',premium:'Premium',nearest:'Le plus proche',over:'Au-dessus de ton budget. C’est le set complet le moins cher.',within:'Dans ton budget',noBudget:'Sans budget, fourchette raisonnable',themeWhy:'va avec ton thème',colorWhy:'va avec tes couleurs',budgetWhy:'rentre dans ton budget',bestBuy:'Meilleurs achats avec ton budget',similar:'Les plus ressemblants',similarNote:'Classés par similarité de couleur, sans garantie exacte.',open:'Ouvrir',buildAround:'Composer autour',ownedSearch:'Cherche un objet que tu as…',ownedEmpty:'Aucun objet. Cherche et touche pour ajouter.',ownedCount:'objets à toi',photoDone:'J’ai pris les couleurs de ta photo.',photoFail:'Image illisible.',favEmpty:'Aucun set enregistré.',remove:'Retirer',use:'Utiliser',chips:['Halloween effrayant jusqu’à 5k pièces et 10 pips','Set rose mignon pas cher','Set doré de luxe','Meilleur achat jusqu’à 5000 pièces'],refine:['Moins cher','Plus premium','Autre option','Change le cadre'],done:'Voici 3 sets. Dis moins cher, plus premium ou change une partie.',copied:'Lien copié',applied:'Set appliqué',saved:'Set enregistré',slot:{banner:'Bannière',frame:'Cadre',bubble:'Bulle',badge:'Badge'},coins:'Pièces',pips:'Pips',close:'Fermer',clearOwned:'Effacer',palette:'Couleurs photo'}
};
const S=()=>STR[B().lang()]||STR.en;
let root=null,query=null,locked={},lastSets=[],photoColors=[],visualCache=null;
const AI_ENDPOINT='https://plato-assistant-ai.lesnarfan000.workers.dev'; /* Cloudflare Worker proxy. Key never lives here. */
let chatHistory=[];
const ownedSet=()=>new Set(B().store.get('plato-owned',[]).filter(x=>typeof x==='string'));
const saveOwned=s=>B().store.set('plato-owned',[...s].slice(0,2000));
function el(html){const d=document.createElement('div');d.innerHTML=html;return d.firstElementChild}
function priceHtml(p){if(!p)return'';return `<span class="as-price ${p.cur?'pip':''}"><img src="assets/${p.cur?'pip':'coin'}.png" alt="">${B().fmt(p.price)}</span>`}
function msg(text,who){
  const box=root.querySelector('.as-msgs');
  const m=el(`<div class="as-msg ${who||'bot'}"></div>`);m.textContent=text;box.appendChild(m);
  box.scrollTop=box.scrollHeight;return m;
}
function scrollEnd(){const b=root.querySelector('.as-msgs');requestAnimationFrame(()=>{b.scrollTop=b.scrollHeight})}
function whyText(set){
  if(set.why)return set.why;
  const s=S(),reasons=new Set();
  for(const p of set.picks)for(const r of p.reasons||[])reasons.add(r.split(':')[0]);
  const parts=[];
  if(reasons.has('theme'))parts.push(s.themeWhy);
  if(reasons.has('color'))parts.push(s.colorWhy);
  if(!set.over&&(query&&(query.coins!==null||query.pips!==null)))parts.push(s.budgetWhy);
  return parts.join(' · ');
}
function renderSets(sets){
  lastSets=sets;
  const s=S(),box=root.querySelector('.as-msgs');
  const wrap=el('<div class="as-sets"></div>');
  sets.forEach((set,idx)=>{
    const bannerPick=set.picks.find(p=>p.slot==='banner');
    const framePick=set.picks.find(p=>p.slot==='frame');
    const bubblePick=set.picks.find(p=>p.slot==='bubble');
    const card=el(`<article class="as-set"><div class="as-preview"><img class="as-preview-banner" loading="lazy" alt="" src="${bannerPick?B().esc(B().imgUrl(bannerPick.it)):''}"><img class="as-preview-frame" loading="lazy" alt="" src="${framePick?B().esc(B().imgUrl(framePick.it)):''}"><span class="as-preview-avatar"></span><span class="as-preview-name">Username ★★★★★</span><span class="as-preview-bubble"><img class="as-preview-bubble-art" loading="lazy" alt="" src="${bubblePick?B().esc(B().imgUrl(bubblePick.it)):''}"><b>Hey! This is my profile, what do you think?</b></span></div><header><strong>${B().esc(s[set.variant]||set.variant)}</strong><span>${set.over?B().esc(s.over):B().esc((query&&(query.coins!==null||query.pips!==null))?s.within:(s.noBudget||s.within))}</span></header><div class="as-items"></div><p class="as-why">${B().esc(whyText(set))}</p><div class="as-total"><span>${B().esc(s.total)}</span><b>${set.coins?priceHtml({price:set.coins,cur:0}):''} ${set.pips?priceHtml({price:set.pips,cur:1}):''}${!set.coins&&!set.pips?'0':''}</b></div><div class="as-actions"><button type="button" class="primary" data-act="apply">${B().esc(s.apply)}</button><button type="button" class="ghost small" data-act="share">${B().esc(s.share)}</button></div></article>`);
    const items=card.querySelector('.as-items');
    if(B().profileAsset){for(const pick of [bannerPick,framePick,bubblePick]){if(!pick)continue;
      B().profileAsset(pick.slot,pick.it[0]).then(a=>{if(!a||!a.url)return;
        if(pick.slot==='banner')card.querySelector('.as-preview-banner').src=a.url;
        if(pick.slot==='frame'){const f=card.querySelector('.as-preview-frame');f.src=a.url;f.classList.toggle('under',a.layer==='under')}
        if(pick.slot==='bubble'){const art=card.querySelector('.as-preview-bubble-art');art.src=a.url;
          const bub=card.querySelector('.as-preview-bubble');bub.classList.add('has-art');
          if(a.color)bub.querySelector('b').style.color=a.color}
      }).catch(()=>{})}}
    for(const p of set.picks){
      const isLocked=locked[p.slot]===p.it[0];
      const row=el(`<div class="as-item as-item-compact"><img loading="lazy" decoding="async" alt="" src="${B().esc(B().imgUrl(p.it))}"><div class="as-item-main"><b dir="auto">${B().esc(p.it[1])}</b><small>${B().esc(s.slot[p.slot])}${p.owned?' · '+B().esc(s.ownedTag):''}</small></div><span class="as-item-price">${p.owned?'':priceHtml(p.price)}</span><button type="button" class="ghost small as-overflow" aria-haspopup="menu" aria-expanded="false" aria-label="•••">•••</button><div class="as-item-menu" role="menu" hidden><button type="button" data-act="lock" aria-pressed="${isLocked}">${B().esc(isLocked?s.unlock:s.lock)}</button><button type="button" data-act="swap">${B().esc(s.swap)}</button><button type="button" data-act="have">${B().esc(s.have)}</button></div></div>`);
      row.querySelector('.as-overflow').addEventListener('click',e=>{
        const menu=row.querySelector('.as-item-menu');
        const open=menu.hidden;
        root.querySelectorAll('.as-item-menu').forEach(m=>{m.hidden=true});
        menu.hidden=!open;e.currentTarget.setAttribute('aria-expanded',String(open));
      });
      row.querySelector('[data-act="lock"]').addEventListener('click',()=>{
        if(locked[p.slot]===p.it[0])delete locked[p.slot];else locked[p.slot]=p.it[0];
        runQuery(null,true);
      });
      row.querySelector('[data-act="swap"]').addEventListener('click',async()=>{
        /* v185 in-place change: no rerender, no scroll jump, preload
           then crossfade only this row (and preview if banner/frame). */
        delete locked[p.slot];
        row.querySelector('.as-item-menu').hidden=true;
        if(!query)return;
        query.rejectedIds=[...new Set([...(query.rejectedIds||[]),p.it[0]])];
        const implicit={cheap:{coins:6000,pips:6},balanced:{coins:20000,pips:15},premium:{coins:60000,pips:40}}[set.variant]||{coins:20000,pips:15};
        const capCoins=query.coins!==null?query.coins:implicit.coins;
        const capPips=query.pips!==null?query.pips:implicit.pips;
        const used=new Set(lastSets.flatMap(x=>x.picks.map(y=>y.it[0])));
        const cands=E.retrieveCandidates(B().items(),B().types(),query,{owned:ownedSet(),perSlot:60})
          .filter(c=>c.slot===p.slot&&!used.has(c.id))
          .filter(c=>{
            const coins=set.coins-(p.owned||p.price.cur?0:p.price.price)+(c.cur?0:c.price);
            const pips=set.pips-(p.owned||!p.price.cur?0:p.price.price)+(c.cur?c.price:0);
            return coins<=capCoins&&pips<=capPips;
          });
        if(!cands.length)return;
        const pick=cands[Math.floor(Math.random()*Math.min(8,cands.length))];
        const it=B().byId(pick.id);if(!it)return;
        const url=B().imgUrl(it);
        const pre=new Image();pre.src=url;
        try{await (pre.decode?pre.decode():new Promise(r=>{pre.onload=r;pre.onerror=r}))}catch(e){}
        const box=root.querySelector('.as-msgs'),st=box.scrollTop;
        row.classList.add('as-swap-fade');
        await new Promise(r=>setTimeout(r,matchMedia('(prefers-reduced-motion: reduce)').matches?0:140));
        if(!p.owned){if(p.price.cur)set.pips-=p.price.price;else set.coins-=p.price.price}
        p.it=it;p.price={price:pick.price,cur:pick.cur};p.owned=false;
        if(p.price.cur)set.pips+=p.price.price;else set.coins+=p.price.price;
        row.querySelector('img').src=url;
        row.querySelector('.as-item-main b').textContent=it[1];
        row.querySelector('.as-item-main small').textContent=s.slot[p.slot];
        row.querySelector('.as-item-price').innerHTML=priceHtml(p.price);
        if(p.slot==='banner')card.querySelector('.as-preview-banner').src=url;
        if(p.slot==='frame')card.querySelector('.as-preview-frame').src=url;
        if(p.slot==='bubble')card.querySelector('.as-preview-bubble-art').src=url;
        if(B().profileAsset)B().profileAsset(p.slot,it[0]).then(a=>{if(!a||!a.url)return;
          if(p.slot==='banner')card.querySelector('.as-preview-banner').src=a.url;
          if(p.slot==='frame'){const f=card.querySelector('.as-preview-frame');f.src=a.url;f.classList.toggle('under',a.layer==='under')}
          if(p.slot==='bubble'){card.querySelector('.as-preview-bubble-art').src=a.url;
            const bub=card.querySelector('.as-preview-bubble');bub.classList.add('has-art');
            bub.querySelector('b').style.color=a.color||''}
        }).catch(()=>{});
        card.querySelector('.as-total b').innerHTML=`${set.coins?priceHtml({price:set.coins,cur:0}):''} ${set.pips?priceHtml({price:set.pips,cur:1}):''}${!set.coins&&!set.pips?'0':''}`;
        row.classList.remove('as-swap-fade');
        box.scrollTop=st;
      });
      row.querySelector('[data-act="have"]').addEventListener('click',()=>{
        const o=ownedSet();o.add(p.it[0]);saveOwned(o);
        if(locked[p.slot]===p.it[0])delete locked[p.slot];
        renderOwnedCount();runQuery(null,true);
      });
      items.appendChild(row);
    }
    card.querySelector('[data-act="apply"]').addEventListener('click',()=>{
      const ids={};for(const p of set.picks)ids[p.slot]=p.it[0];
      if(B().applySet(ids)){close();B().toast(s.applied)}
    });
    card.querySelector('[data-act="share"]').addEventListener('click',async()=>{
      const ids={};for(const p of set.picks)ids[p.slot]=p.it[0];
      const ok=await B().copy(B().shareLinkForSet(ids));B().toast(ok?s.copied:'✕');
    });
    card.querySelector('[data-act="save"]')?.addEventListener('click',()=>{
      const favs=B().store.get('plato-assistant-favs',[]);
      const ids={};for(const p of set.picks)ids[p.slot]=p.it[0];
      favs.unshift({ids,coins:set.coins,pips:set.pips,at:Date.now()});
      B().store.set('plato-assistant-favs',favs.slice(0,30));B().toast(s.saved);renderFavs();
    });
    wrap.appendChild(card);
  });
  box.appendChild(wrap);scrollEnd();
}
function renderBest(list){
  const s=S(),box=root.querySelector('.as-msgs');
  const wrap=el(`<div class="as-best"><h3>${B().esc(s.bestBuy)}</h3></div>`);
  for(const x of list){
    const row=el(`<div class="as-item"><img loading="lazy" decoding="async" alt="" src="${B().esc(B().imgUrl(x.it))}"><div class="as-item-main"><small>${B().esc(B().typeLabel(B().typeName(x.it)))}</small><b dir="auto">${B().esc(x.it[1])}</b><span>${priceHtml(x.price)}</span></div><div class="as-item-btns"><button type="button" class="ghost small" data-act="open">${B().esc(s.open)}</button><button type="button" class="ghost small" data-act="have">${B().esc(s.have)}</button></div></div>`);
    row.querySelector('[data-act="open"]').addEventListener('click',()=>{close();B().openItem(x.it[0])});
    row.querySelector('[data-act="have"]').addEventListener('click',()=>{const o=ownedSet();o.add(x.it[0]);saveOwned(o);renderOwnedCount();row.remove()});
    wrap.appendChild(row);
  }
  box.appendChild(wrap);scrollEnd();
}
function runQuery(text,silent){
  const s=S();
  if(text){
    msg(text,'user');
    const t=E.normText(text);
    const isRefine=query&&(/ارزونتر|ارزانتر|cheaper|خفنتر|premium|یکی دیگه|another|عوض کن|change|ترسناکتر|scarier|plus cher|moins cher|mas barato|ارخص/.test(t));
    if(isRefine){
      if(/ارزونتر|ارزانتر|cheaper|moins cher|mas barato|ارخص/.test(t)){
        if(query.coins)query.coins=Math.max(200,Math.round(query.coins*0.65));
        if(query.pips)query.pips=Math.max(1,Math.round(query.pips*0.7));
        query.mood='cheap';
      }
      if(/خفنتر|premium|plus cher|افخم/.test(t)){
        if(query.coins)query.coins=Math.round(query.coins*1.6);
        query.mood='premium';
      }
      if(/ترسناکتر|scarier/.test(t)&&!query.themes.includes('dark'))query.themes.push('dark');
      const slotWords={frame:['فریم','frame','قاب','marco','cadre','اطار'],banner:['بنر','banner','pancarta','banniere','بانر'],bubble:['حباب','bubble','burbuja','bulle','فقاعة'],badge:['بج','badge','insignia','شارة']};
      for(const [slot,words] of Object.entries(slotWords))if(words.some(w=>t.includes(E.normText(w))))delete locked[slot];
      query.seed=(query.seed||0)+1;
      const extra=E.parseQuery(text,null);
      for(const th of extra.themes)if(!query.themes.includes(th))query.themes.push(th);
      for(const c of extra.colors)if(!query.colors.includes(c))query.colors.push(c);
      if(extra.coins!==null)query.coins=extra.coins;
      if(extra.pips!==null)query.pips=extra.pips;
    }else{
      query=E.parseQuery(text,null);
      locked={};
    }
  }
  if(!query)query=E.parseQuery('',null);
  const q=Object.assign({},query,{colors:[...new Set([...(query.colors||[]),...photoColors])]});
  if(text)chatHistory.push({role:'user',text});
  if(q.clarify&&text){
    const ask=B().lang()==='fa'?'حس و حالش چی باشه، ترسناک، کیوت، لوکس یا گیمینگ؟ بودجه ات هم بگو، چند سکه و پیپ داری؟':'What vibe, scary, cute, luxury or gaming? And your budget in coins and pips?';
    msg(ask);chatHistory.push({role:'assistant',text:ask});return;
  }
  if(q.bestBuy&&(q.coins!==null||q.pips!==null)){
    renderBest(E.bestBuys(B().items(),B().types(),q,{owned:ownedSet()}));
    return;
  }
  const localSets=()=>E.buildSets(B().items(),B().types(),q,{owned:ownedSet(),locked});
  if(AI_ENDPOINT&&text){
    msg('…');
    const candidates=E.retrieveCandidates(B().items(),B().types(),q,{owned:ownedSet(),perSlot:25});
    const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),14000);
    fetch(AI_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},signal:ctrl.signal,
      body:JSON.stringify({message:text,history:chatHistory.slice(-7,-1),state:{themes:q.themes,colors:q.colors,excludeColors:q.excludeColors,coins:q.coins,pips:q.pips,mood:q.mood,rejectedIds:q.rejectedIds},candidates})})
      .then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})
      .then(ai=>{
        clearTimeout(timer);
        if(ai.reply){msg(ai.reply);chatHistory.push({role:'assistant',text:ai.reply})}
        if(ai.intent){
          if(Array.isArray(ai.intent.themes))query.themes=[...new Set([...query.themes,...ai.intent.themes])];
          if(typeof ai.intent.coins==='number')query.coins=ai.intent.coins;
          if(typeof ai.intent.pips==='number')query.pips=ai.intent.pips;
        }
        const sets=E.validateAiSets(B().items(),B().types(),q,ai.sets,{owned:ownedSet(),reasons:ai.reasons});
        if(sets.length<3){ /* AI sets that failed validation are replaced, never shown over budget */
          const sig=x=>x.picks.map(p=>p.it[0]).sort().join(',');
          const seen=new Set(sets.map(sig));
          for(const local of localSets()){if(sets.length>=3)break;if(!seen.has(sig(local))){local.variant=['balanced','cheap','premium'][sets.length]||'balanced';sets.push(local);seen.add(sig(local))}}
        }
        renderSets(sets.length?sets:localSets());
        renderRefineChips();
      })
      .catch(()=>{clearTimeout(timer);if(!silent)msg(s.done);renderSets(localSets());renderRefineChips()});
    return;
  }
  const sets=localSets();
  if(!silent)msg(s.done);
  renderSets(sets);
  renderRefineChips();
}
function renderRefineChips(){
  const s=S();let row=root.querySelector('.as-refine');
  if(row)row.remove();
  row=el('<div class="as-chips as-refine"></div>');
  for(const c of s.refine){
    const b=el(`<button type="button" class="ghost small"></button>`);b.textContent=c;
    b.addEventListener('click',()=>runQuery(c));
    row.appendChild(b);
  }
  root.querySelector('.as-msgs').appendChild(row);scrollEnd();
}
function renderOwnedCount(){
  const s=S(),n=ownedSet().size;
  const b=root&&root.querySelector('[data-tool="owned"]');
  if(b)b.textContent=`${s.owned} (${B().fmt(n)})`;
}
function renderOwnedPanel(){
  const s=S(),panel=root.querySelector('.as-owned');
  const o=ownedSet();
  const list=[...o].map(id=>B().byId(id)).filter(Boolean);
  panel.innerHTML=`<div class="as-panel-head"><strong>${B().esc(s.owned)}</strong><span>${B().fmt(list.length)} ${B().esc(s.ownedCount)}</span><button type="button" class="ghost small" data-act="clear">${B().esc(s.clearOwned)}</button></div><input type="search" class="as-owned-search" placeholder="${B().esc(s.ownedSearch)}" aria-label="${B().esc(s.ownedSearch)}"><div class="as-owned-results"></div><div class="as-owned-list">${list.length?'':`<p class="hint">${B().esc(s.ownedEmpty)}</p>`}</div>`;
  const listBox=panel.querySelector('.as-owned-list');
  for(const it of list.slice(0,60)){
    const row=el(`<div class="as-item"><img loading="lazy" alt="" src="${B().esc(B().imgUrl(it))}"><div class="as-item-main"><b dir="auto">${B().esc(it[1])}</b><small>${B().esc(B().typeLabel(B().typeName(it)))}</small></div><div class="as-item-btns"><button type="button" class="ghost small" data-act="use">${B().esc(s.use)}</button><button type="button" class="ghost small" data-act="remove">${B().esc(s.remove)}</button></div></div>`);
    row.querySelector('[data-act="remove"]').addEventListener('click',()=>{const oo=ownedSet();oo.delete(it[0]);saveOwned(oo);renderOwnedCount();renderOwnedPanel()});
    row.querySelector('[data-act="use"]').addEventListener('click',()=>{
      const slot=Object.keys(E.SLOT_TYPE).find(k=>E.SLOT_TYPE[k]===B().typeName(it));
      if(slot){locked[slot]=it[0];if(!query)query=E.parseQuery('',null);panel.hidden=true;runQuery(null,true)}
    });
    listBox.appendChild(row);
  }
  panel.querySelector('[data-act="clear"]').addEventListener('click',()=>{saveOwned(new Set());renderOwnedCount();renderOwnedPanel()});
  const input=panel.querySelector('.as-owned-search'),results=panel.querySelector('.as-owned-results');
  input.addEventListener('input',()=>{
    const q=E.normText(input.value);results.innerHTML='';
    if(q.length<2)return;
    const found=B().items().filter(it=>it[1].toLowerCase().includes(q)||it[0]===q).slice(0,24);
    for(const it of found){
      const row=el(`<button type="button" class="as-owned-hit"><img loading="lazy" alt="" src="${B().esc(B().imgUrl(it))}"><span dir="auto">${B().esc(it[1])}</span><small>${B().esc(B().typeLabel(B().typeName(it)))}</small></button>`);
      row.addEventListener('click',()=>{const oo=ownedSet();oo.add(it[0]);saveOwned(oo);renderOwnedCount();renderOwnedPanel()});
      results.appendChild(row);
    }
  });
}
function renderFavs(){
  const s=S(),panel=root.querySelector('.as-favs');if(!panel)return;
  const favs=B().store.get('plato-assistant-favs',[]);
  panel.innerHTML=`<div class="as-panel-head"><strong>${B().esc(s.favs)}</strong></div>${favs.length?'':`<p class="hint">${B().esc(s.favEmpty)}</p>`}`;
  favs.forEach((fav,i)=>{
    const names=Object.values(fav.ids||{}).map(id=>{const it=B().byId(id);return it?it[1]:id}).join(' · ');
    const row=el(`<div class="as-fav"><div class="as-item-main"><b dir="auto">${B().esc(names)}</b><small>${fav.coins?priceHtml({price:fav.coins,cur:0}):''} ${fav.pips?priceHtml({price:fav.pips,cur:1}):''}</small></div><div class="as-item-btns"><button type="button" class="ghost small" data-act="apply">${B().esc(s.apply)}</button><button type="button" class="ghost small" data-act="remove">${B().esc(s.remove)}</button></div></div>`);
    row.querySelector('[data-act="apply"]').addEventListener('click',()=>{if(B().applySet(fav.ids)){close();B().toast(s.applied)}});
    row.querySelector('[data-act="remove"]').addEventListener('click',()=>{const f=B().store.get('plato-assistant-favs',[]);f.splice(i,1);B().store.set('plato-assistant-favs',f);renderFavs()});
    panel.appendChild(row);
  });
}
async function readImage(file){
  const url=URL.createObjectURL(file);
  try{
    const im=new Image();await new Promise((res,rej)=>{im.onload=res;im.onerror=rej;im.src=url});
    const size=64,cv=document.createElement('canvas');
    const scale=Math.min(1,size/Math.max(im.naturalWidth,im.naturalHeight));
    cv.width=Math.max(1,Math.round(im.naturalWidth*scale));
    cv.height=Math.max(1,Math.round(im.naturalHeight*scale));
    const x=cv.getContext('2d',{willReadFrequently:true});
    x.drawImage(im,0,0,cv.width,cv.height);
    const data=x.getImageData(0,0,cv.width,cv.height).data;
    /* fingerprint variants: full frame + center crops, screenshot tolerant */
    const variants=[];
    for(const frac of [1,0.8,0.62]){
      const c2=document.createElement('canvas');c2.width=48;c2.height=48;
      const x2=c2.getContext('2d',{willReadFrequently:true});
      const sw=im.naturalWidth*frac,sh=im.naturalHeight*frac;
      x2.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)/2,sw,sh,0,0,48,48);
      const d2=x2.getImageData(0,0,48,48).data;
      /* drop near-uniform border background (screenshot frame) */
      const bg=[d2[0],d2[1],d2[2]];
      for(let i=0;i<d2.length;i+=4){
        if(Math.abs(d2[i]-bg[0])+Math.abs(d2[i+1]-bg[1])+Math.abs(d2[i+2]-bg[2])<36)d2[i+3]=0;
      }
      variants.push(E.fingerprintFromPixels(d2,48,48));
    }
    return{aspect:im.naturalWidth/Math.max(1,im.naturalHeight),variants,...E.histogramFromPixels(data)};
  }finally{URL.revokeObjectURL(url)}
}
async function onPhotoColors(file){
  const s=S();
  try{
    const r=await readImage(file);
    photoColors=Object.entries(r.hist).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k])=>k);
    msg(`${s.photoDone} ${s.palette}: ${photoColors.join(', ')}`);
    if(query)runQuery(null,true);
  }catch(e){msg(s.photoFail)}
}
async function onFindPhoto(file){
  const s=S();
  try{
    const r=await readImage(file);
    msg('…');
    let matches=null;
    try{
      const res=await fetch('data/fingerprints.bin');
      if(!res.ok)throw new Error(res.status);
      const parsed=E.parseFingerprints(await res.arrayBuffer());
      matches=E.matchFingerprints(B().items(),parsed,r.variants,{limit:12});
    }catch(e){
      const res=await fetch('data/visual.json');
      visualCache=await res.json();
      matches=E.matchPhoto(B().items(),B().types(),visualCache,r.hist,{aspect:r.aspect,limit:12});
      visualCache=null;
    }
    const box=root.querySelector('.as-msgs');
    const wrap=el(`<div class="as-best"><h3>${B().esc(s.similar)}</h3><p class="hint">${B().esc(s.similarNote)}</p></div>`);
    for(const m of matches){
      const row=el(`<div class="as-item"><img loading="lazy" decoding="async" alt="" src="${B().esc(B().imgUrl(m.it))}"><div class="as-item-main"><small>${B().esc(B().typeLabel(B().typeName(m.it)))} · ${B().fmt(m.sim)}%</small><b dir="auto">${B().esc(m.it[1])}</b></div><div class="as-item-btns"><button type="button" class="ghost small" data-act="open">${B().esc(s.open)}</button><button type="button" class="ghost small" data-act="have">${B().esc(s.have)}</button><button type="button" class="ghost small" data-act="around">${B().esc(s.buildAround)}</button></div></div>`);
      row.querySelector('[data-act="open"]').addEventListener('click',()=>{close();B().openItem(m.it[0])});
      row.querySelector('[data-act="have"]').addEventListener('click',()=>{const o=ownedSet();o.add(m.it[0]);saveOwned(o);renderOwnedCount();B().toast(s.ownedTag)});
      row.querySelector('[data-act="around"]').addEventListener('click',()=>{
        const slot=Object.keys(E.SLOT_TYPE).find(k=>E.SLOT_TYPE[k]===B().typeName(m.it));
        if(slot)locked[slot]=m.it[0];
        photoColors=Object.entries(r.hist).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k])=>k);
        if(!query)query=E.parseQuery('',null);
        runQuery(null,true);
      });
      wrap.appendChild(row);
    }
    box.appendChild(wrap);scrollEnd();
  }catch(e){msg(s.photoFail)}
}
function build(){
  const s=S();
  root=el(`<div id="assistantDrawer" class="drawer as-drawer" hidden role="dialog" aria-modal="true" aria-label="${B().esc(s.title)}">
    <div class="drawer-scrim" data-as-close aria-hidden="true"></div>
    <article class="drawer-panel as-panel">
      <header class="as-head"><div><h2>${B().esc(s.title)}</h2><p>${B().esc(s.sub)}</p></div><button type="button" class="ghost close" data-as-close aria-label="${B().esc(s.close)}">✕</button></header>
      <div class="as-tools">
        <button type="button" class="ghost small" data-tool="owned"></button>
        <label class="ghost small as-file">${B().esc(s.photo)}<input type="file" accept="image/*" hidden data-tool="photo"></label>
        <label class="ghost small as-file">${B().esc(s.findPhoto)}<input type="file" accept="image/*" hidden data-tool="find"></label>
        <button type="button" class="ghost small" data-tool="favs">${B().esc(s.favs)}</button>
      </div>
      <section class="as-owned" hidden></section>
      <section class="as-favs" hidden></section>
      <div class="as-msgs" aria-live="polite"></div>
      <form class="as-form"><input type="text" class="as-input" autocomplete="off" placeholder="${B().esc(s.ph)}" aria-label="${B().esc(s.title)}"><button type="submit" class="primary">${B().esc(s.send)}</button></form>
    </article></div>`);
  document.body.appendChild(root);
  root.querySelectorAll('[data-as-close]').forEach(n=>n.addEventListener('click',close));
  const form=root.querySelector('.as-form'),input=root.querySelector('.as-input');
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const v=input.value.trim();if(!v)return;
    input.value='';runQuery(v);
  });
  root.querySelector('[data-tool="owned"]').addEventListener('click',()=>{
    const p=root.querySelector('.as-owned');p.hidden=!p.hidden;
    if(!p.hidden)renderOwnedPanel();
  });
  root.querySelector('[data-tool="favs"]').addEventListener('click',()=>{
    const p=root.querySelector('.as-favs');p.hidden=!p.hidden;
    if(!p.hidden)renderFavs();
  });
  root.querySelector('[data-tool="photo"]').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)onPhotoColors(f)});
  root.querySelector('[data-tool="find"]').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)onFindPhoto(f)});
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.stopPropagation();close()}
    if(e.key==='Tab'){
      const f=[...root.querySelectorAll('button,input,label.as-file')].filter(n=>!n.disabled&&n.offsetParent!==null);
      if(f.length){const first=f[0],last=f[f.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
    }
  });
  msg(s.hello);
  const chips=el('<div class="as-chips"></div>');
  for(const c of s.chips){
    const b=el('<button type="button" class="ghost small"></button>');b.textContent=c;
    b.addEventListener('click',()=>runQuery(c));chips.appendChild(b);
  }
  root.querySelector('.as-msgs').appendChild(chips);
  renderOwnedCount();
}
let lastFocus=null;
function open(){
  if(!root)build();
  lastFocus=document.activeElement;
  root.hidden=false;document.body.style.overflow='hidden';
  renderOwnedCount();
  if(matchMedia('(pointer:fine)').matches)requestAnimationFrame(()=>root.querySelector('.as-input')?.focus({preventScroll:true}));
}
function close(){
  if(!root||root.hidden)return;
  root.hidden=true;document.body.style.overflow='';
  if(lastFocus&&document.contains(lastFocus))lastFocus.focus({preventScroll:true});
}
function relabel(){
  if(!root)return;
  const wasOpen=!root.hidden;
  root.remove();root=null;
  if(wasOpen)open();
}
window.PlatoAssistant={open,close,relabel,isOpen:()=>!!root&&!root.hidden};
})();
