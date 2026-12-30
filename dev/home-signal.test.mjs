import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { packHome, homeSignal, readHomeSignal, homeSender, homeReceiver, normalizeHomeSharing } from '../js/home-signal.mjs';
import { packOutfit, outfitSignal, readOutfitSignal } from '../js/outfit-signal.mjs';
import { footSignal, seatSignal, readFootSignal } from '../js/foot-signal.mjs';

const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
let seed = 3;
const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32;
const place = () => { const x = rnd() * 16000 - 8000, n = rnd() * 16000 - 8000; return { x, n, sx: x + rnd() * 100 - 50, sn: n + rnd() * 100 - 50 }; };

test('koti ja talli palautuvat 7 cm:n tarkkuudella ratsain ja jalan, myös 32-bittisenä', () => {
  for (let i = 0; i < 500; i++) {
    const home = place(), next = homeSender(rnd), read = homeReceiver(); let got = null;
    for (let k = 0; k < 8; k++) {
      const v = homeSignal(next(home), i % 2 === 0); assert.ok(Math.abs(v) < 40);
      const s = readHomeSignal(Math.fround(v)); assert.equal(s.onFoot, i % 2 === 0); got = read(s) || got;
    }
    for (const key of ['x', 'n', 'sx', 'sn']) assert.ok(Math.abs(got.home[key] - home[key]) < .07, key);
  }
});
test('kielto poistaa kodin kaverilta', () => {
  const next = homeSender(rnd), read = homeReceiver(); let last;
  for (const home of [place(), null]) for (let k = 0; k < 16; k++) last = read(readHomeSignal(homeSignal(next(home), false))) || last;
  assert.deepEqual(last, { home: null });
});
test('kotipalat eivät sekoitu asuun, istumiseen tai hevosen paikkaan', () => {
  for (let i = 0; i < 500; i++) for (const p of packHome(place())) for (const onFoot of [true, false]) {
    const v = homeSignal(p, onFoot);
    assert.equal(readOutfitSignal(v), null); assert.equal(readFootSignal(v, 0, 0)?.seat, undefined);
  }
  for (const p of packOutfit({ shirt: 'red' }, { pad: 'rose' })) for (const f of [true, false]) assert.equal(readHomeSignal(outfitSignal(p, f)), null);
  for (const v of [-36, -40, 24, 28, 0, 13.9, seatSignal({ y: .6, home: true }), footSignal({ x: 0, n: 0 }, { x: 9, n: 9, h: 1 }), undefined]) assert.equal(readHomeSignal(v), null, String(v));
});
test('vanhat kodit ja muu pelitallennus säilyvät, mutta aiempi jako perutaan kerran', () => {
  const home = place(), save = {home, coins:123, shareHome:true, share:true};
  assert.equal(normalizeHomeSharing(save), true);
  assert.equal(save.home, home); assert.equal(save.coins,123); assert.equal(save.share,true);
  assert.equal(save.shareHome,false); assert.equal(save.homePrivacyVersion,1);
  save.shareHome=true; assert.equal(normalizeHomeSharing(save),false); assert.equal(save.shareHome,true);
  const fresh = {}; assert.equal(normalizeHomeSharing(fresh), false); assert.equal(fresh.shareHome,false);
});

test('koti lähtee vain pelaajan luvalla; uuden ja siirretyn kodin jako alkaa pois päältä', () => {
  assert.match(main, /typeof S\.shareHome === 'boolean' && [^\n]*nextHomePart\(S\.shareHome \? S\.home : null\)/);
  assert.match(main, /!S\.shareHome && homeClearTicks > 0.*nextHomePart\(null\)/);
  const assign = main.slice(main.indexOf('function setHomeAt'),main.indexOf('function chooseHomeMap'));
  assert.ok(assign.indexOf('S.shareHome = false;') < assign.indexOf('S.home = {'));
  assert.ok(assign.indexOf('S.shareHome = false;') < assign.indexOf('save();'));
  assert.doesNotMatch(main,/askHomeShare|addressMenu|nominatim/i);
  assert.match(main,/label: 'Jaa kuvitteellinen pelikoti', run: \(\) => \{ S\.shareHome = true;/);
});

test('kartalla valinta vaatii vahvistuksen eikä peruuttaminen tai alueen lataus siirrä kotia',()=>{
  const text=main.slice(main.indexOf('function confirmMapHome('),main.indexOf('const toScr'));
  const status={}, big={open:true,homeMode:true}, S={home:null}, WORLD={minX:-500,maxX:500,minN:-500,maxN:500};
  let menu, calls=[], area=null, loading=false, after;
  const choose=new Function('$','big','WORLD','world','S','openMenu','closeMenu','setHomeAt','closeBigMap','netTick','missing','loadArea','loadingArea',text+';return confirmMapHome;')(
    ()=>status,big,WORLD,{onLand:(x)=>x>0},S,fn=>menu=fn,()=>{menu=null;},(x,n)=>{calls.push([x,n]);return true;},()=>{big.open=false;},()=>{},()=>area,(_r,cb)=>{after=cb;return Promise.resolve();},loading);
  choose(-10,10); assert.equal(menu,undefined); assert.match(status.textContent,/kuivalta/);
  choose(10,10); assert.deepEqual(calls,[]); menu().items[1].run(); assert.deepEqual(calls,[]);
  choose(20,30); menu().items[0].run(); assert.deepEqual(calls,[[20,30]]);
  big.open=true; area={id:'a'}; choose(40,50); menu().items[0].run(); assert.deepEqual(calls,[[20,30]]);
  big.open=false; after(); assert.deepEqual(calls,[[20,30]]);
});
