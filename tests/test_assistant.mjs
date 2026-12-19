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
