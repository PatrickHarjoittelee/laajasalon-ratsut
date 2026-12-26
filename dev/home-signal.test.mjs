import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { packHome, homeSignal, readHomeSignal, homeSender, homeReceiver } from '../js/home-signal.mjs';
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
test('koti lähtee vain pelaajan luvalla, ja osoitehaun koti on aina aluksi piilossa', () => {
  assert.match(main, /typeof S\.shareHome === 'boolean' && [^\n]*nextHomePart\(S\.shareHome \? S\.home : null\)/);
  assert.equal(main.match(/nextHomePart\(/g).length, 1);
  assert.match(main, /if \(setHomeAt\(p\.x, p\.n\)\) \{ S\.shareHome = false; save\(\);/);
});
