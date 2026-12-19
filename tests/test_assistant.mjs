import assert from 'node:assert';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const E=require('../assets/assistant.js');

/* parser: FA digits, هزار multiplier, both budgets, theme + color */
let q=E.parseQuery('هالووین ترسناک قرمز تا ۵هزار سکه و ۱۰ پیپ');
assert.equal(q.coins,5000);assert.equal(q.pips,10);
assert.ok(q.themes.includes('halloween'));assert.ok(q.colors.includes('red'));
q=E.parseQuery('cute pink set up to 5k coins');
assert.equal(q.coins,5000);assert.ok(q.themes.includes('cute'));assert.ok(q.colors.includes('pink'));
q=E.parseQuery('ست لوکس طلایی پنج هزار سکه');
assert.equal(q.coins,5000);assert.ok(q.themes.includes('luxury'));
q=E.parseQuery('best buy up to 3000 coins');
assert.equal(q.bestBuy,true);assert.equal(q.coins,3000);

/* engine on synthetic catalog */
const types=['Banner','Frame','Chat','Badge'];
const hues=E.HUES;
const mk=(id,name,t,price,cur,hue)=>[id,name,t,price,cur,0,'x.webp',hues.indexOf(hue),0];
const items=[];
for(let i=0;i<12;i++){
  items.push(mk('b'+i,'Pumpkin Ghost Banner '+i,0,400+i*100,0,'orange'));
  items.push(mk('f'+i,'Skull Frame '+i,1,300+i*80,0,'black'));
  items.push(mk('c'+i,'Haunted Chat '+i,2,200+i*60,0,'purple'));
  items.push(mk('g'+i,'Ghost Badge '+i,3,100+i*40,0,'white'));
}
items.push(mk('bp','Pumpkin Pip Banner',0,5,1,'orange'));
items.push(mk('nfs','Ghost Not For Sale',0,99999,0,'black'));
q=E.parseQuery('halloween scary up to 5000 coins and 10 pips');
let sets=E.buildSets(items,types,q,{owned:new Set(['b0','f0'])});
assert.equal(sets.length,3);
for(const set of sets){
  assert.equal(set.picks.length,4);
  assert.ok(set.coins<=5000,'coins within budget: '+set.coins);
  assert.ok(set.pips<=10,'pips within budget: '+set.pips);
  for(const p of set.picks){
    assert.notEqual(p.it[0],'nfs','placeholder excluded');
    assert.ok(!['b0','f0'].includes(p.it[0]),'owned excluded');
  }
}
/* locked owned item stays, priced as owned (0 missing) */
sets=E.buildSets(items,types,q,{owned:new Set(['b1']),locked:{banner:'b1'}});
assert.ok(sets.length>=1);
assert.equal(sets[0].picks[0].it[0],'b1');
assert.equal(sets[0].picks[0].owned,true);
/* impossible budget: nearest set labelled over */
q=E.parseQuery('halloween up to 100 coins');
sets=E.buildSets(items,types,q,{});
assert.equal(sets.length,1);assert.equal(sets[0].over,true);
/* best buys within budget, owned excluded */
q=E.parseQuery('best buy halloween up to 1000 coins');
const buys=E.bestBuys(items,types,q,{owned:new Set(['g0'])});
assert.ok(buys.length>0);
for(const b of buys){assert.ok(b.price.price<=1000);assert.notEqual(b.it[0],'g0')}

/* photo fingerprint matching */
assert.equal(E.rgbToHueFamily(200,30,30),'red');
assert.equal(E.rgbToHueFamily(10,10,10),'black');
assert.equal(E.rgbToHueFamily(240,240,240),'white');
const px=new Uint8ClampedArray([220,40,40,255, 220,40,40,255, 20,20,20,255, 0,0,0,0]);
const fp=E.histogramFromPixels(px);
assert.ok(Math.abs(fp.hist.red-66.7)<1);
assert.equal(fp.transparentRatio,0.25);
const visual={hues,items:{b0:[ 'x',0,[[hues.indexOf('orange'),900]],5],g0:['y',0,[[hues.indexOf('white'),900]],9]}};
const simRed=E.visualSimilarity({red:100},{},hues);
assert.equal(simRed,0);
const matches=E.matchPhoto(items,types,visual,{orange:100},{aspect:1.6});
assert.equal(matches[0].it[0],'b0');
assert.ok(matches[0].sim>=90);
console.log('assistant engine tests ok');

/* ---- brain v2: 40+ realistic FA/EN prompts ---- */
const cases=[
 ['هالووین ترسناک قرمز تا ۵هزار سکه و ۱۰ پیپ',q=>q.coins===5000&&q.pips===10&&q.themes.includes('halloween')&&q.colors.includes('red')],
 ['ست کیوت صورتی ارزون',q=>q.themes.includes('cute')&&q.colors.includes('pink')&&q.mood==='cheap'],
 ['ست لوکس طلایی زیر ۳هزار سکه',q=>q.themes.includes('luxury')&&q.colors.includes('yellow')&&q.coins===3000],
 ['ارزون ولی شیک میخوام',q=>q.mood==='cheap'&&q.themes.includes('luxury')],
 ['برای تولد دخترم یه ست بزن',q=>q.themes.includes('birthday')&&q.themes.includes('cute')],
 ['ست ستاره ای مشکی طلایی زیر ۳هزار',q=>q.themes.includes('space')&&q.colors.includes('black')&&q.colors.includes('yellow')],
 ['بدون قرمز یه ست ترسناک',q=>q.excludeColors.includes('red')&&!q.colors.includes('red')],
 ['نه خیلی ترسناک، یه ست تیره ملایم',q=>q.excludeThemes.includes('dark')],
 ['کمتر شلوغ و ساده تر',q=>q.busy==='low'],
 ['شیکتر و خفنتر',q=>q.mood==='premium'],
 ['ارزونترش کن',q=>q.mood==='cheap'],
 ['قرمزتر باشه',q=>q.colors.includes('red')],
 ['کریسمس سبز و قرمز تا ۲هزار سکه',q=>q.themes.includes('christmas')&&q.coins===2000],
 ['عاشقانه صورتی برای ولنتاین',q=>q.themes.includes('romantic')],
 ['گیمینگ بنفش نئون ۵ پیپ دارم',q=>q.themes.includes('gaming')&&q.pips===5],
 ['دریا و ساحل آبی',q=>q.themes.includes('ocean')&&q.colors.includes('blue')],
 ['زمستونی برفی سفید',q=>q.themes.includes('winter')],
 ['جنگل و طبیعت سبز',q=>q.themes.includes('nature')&&q.colors.includes('green')],
 ['موسیقی و گیتار مشکی',q=>q.themes.includes('music')],
 ['فوتبال و ورزش',q=>q.themes.includes('sport')],
 ['غذا و پیتزا',q=>q.themes.includes('food')],
 ['گربه و حیوان بامزه',q=>q.themes.includes('animal')],
 ['بودجه ام ده هزار سکه است ست لوکس',q=>q.coins===10000],
 ['فقط ۲۰ پیپ دارم ست خفن',q=>q.pips===20],
 ['بهترین خرید تا ۵۰۰۰ سکه',q=>q.bestBuy&&q.coins===5000],
 ['یه ست میخوام',q=>q.clarify===true],
 ['نمیدونم چی بزنم',q=>q.clarify===true],
 ['scary halloween red up to 5k coins and 10 pips',q=>q.coins===5000&&q.pips===10&&q.themes.includes('halloween')],
 ['cute pink cheap set',q=>q.themes.includes('cute')&&q.mood==='cheap'],
 ['luxury gold set under 3000 coins',q=>q.themes.includes('luxury')&&q.coins===3000],
 ['no red, dark scary set',q=>q.excludeColors.includes('red')],
 ['not too scary, something dark',q=>q.excludeThemes.includes('dark')],
 ['cheaper but fancy',q=>q.mood==='cheap'&&q.themes.includes('luxury')],
 ['for my daughter birthday',q=>q.themes.includes('birthday')],
 ['galaxy space purple 8 pips',q=>q.themes.includes('space')&&q.pips===8],
 ['ocean beach blue under 2k coins',q=>q.themes.includes('ocean')&&q.coins===2000],
 ['minimal clean look, less busy',q=>q.busy==='low'],
 ['more premium and fancier',q=>q.mood==='premium'],
 ['best buy up to 5000 coins',q=>q.bestBuy&&q.coins===5000],
 ['surprise me',q=>q.clarify===true],
 ['christmas green and red',q=>q.themes.includes('christmas')],
 ['romantic valentine pink',q=>q.themes.includes('romantic')],
 ['gaming neon purple',q=>q.themes.includes('gaming')],
];
let passed=0;
for(const [prompt,check] of cases){
  const qq=E.parseQuery(prompt);
  assert.ok(check(qq),'prompt failed: '+prompt+' -> '+JSON.stringify(qq));
  passed++;
}
console.log('brain prompts passed',passed+'/'+cases.length);
/* conversation memory: rejected excluded, budget kept */
let mem=E.parseQuery('هالووین تا ۵هزار سکه');
mem.rejectedIds=['b1','f1'];
mem=E.parseQuery('ارزونتر',mem);
assert.equal(mem.coins,5000);assert.ok(mem.rejectedIds.includes('b1'));
/* AI validation: hallucinated id and over-budget discarded */
q=E.parseQuery('halloween up to 5000 coins and 10 pips');
let aiSets=E.validateAiSets(items,types,q,[['b1','f1','c1','g1'],['nope','f1','c1','g1'],['bp','f11','c11','g11']],{owned:new Set()});
assert.ok(aiSets.length>=1);assert.equal(aiSets[0].picks.length,4);
for(const st of aiSets){assert.ok(st.coins<=5000);assert.ok(st.pips<=10)}
/* candidate retrieval compact + owned excluded */
const cands=E.retrieveCandidates(items,types,q,{owned:new Set(['b1']),perSlot:5});
assert.ok(cands.length<=20);assert.ok(!cands.some(c=>c.id==='b1'));
/* fingerprint match synthetic */
const fpData=new Uint8ClampedArray(48*48*4);
for(let i=0;i<fpData.length;i+=4){fpData[i]=220;fpData[i+1]=40;fpData[i+2]=40;fpData[i+3]=255}
const fp2=E.fingerprintFromPixels(fpData,48,48);
assert.ok(Math.abs(fp2.grid[0]-220)<2);
console.log('assistant brain v2 tests ok');
