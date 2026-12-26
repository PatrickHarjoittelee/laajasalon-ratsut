import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { footSignal, readFootSignal } from '../js/foot-signal.mjs';
import { guardPress } from '../js/press-guard.mjs';

test('hevosen paikka palautuu metrin tarkkuudella koko pelialueella, myös 32-bittisenä', () => {
  for (let i = 0; i < 4000; i++) {
    const p = { x: Math.sin(i) * 9000, n: Math.cos(i * 1.7) * 9000 };
    const h = { x: p.x + Math.sin(i * 3) * 499, n: p.n + Math.cos(i * 5) * 499, h: i * .37 - 700 };
    const v = footSignal(p, h);
    assert.ok(v <= -16 && v > -32);                       // mahtuu palvelimen rajaan ±40
    for (const sent of [v, Math.fround(v)]) {
      const got = readFootSignal(sent, p.x, p.n);
      if (!got.horse) continue;                           // näyttää pyöristetyltä: paikka jätetään käyttämättä
      assert.ok(Math.abs(got.horse.x - h.x) <= .51 && Math.abs(got.horse.n - h.n) <= .51, i);
      const dh = got.horse.h - h.h; assert.ok(Math.abs(Math.atan2(Math.sin(dh), Math.cos(dh))) < .4);
    }
  }
});
test('ratsastusvauhti ei koskaan näytä jalan kulkemiselta', () => {
  for (let v = -14; v <= 40; v += .1) assert.equal(readFootSignal(v, 0, 0), null);
  assert.equal(readFootSignal(undefined, 0, 0), null);
});
test('taluttaminen, kaukainen hevonen ja pyöristetty arvo', () => {
  assert.deepEqual(readFootSignal(footSignal({ x: 0, n: 0 }, { x: 1, n: 1, h: 0 }, true), 0, 0), { leading: true, horse: null });
  assert.deepEqual(readFootSignal(footSignal({ x: 0, n: 0 }, { x: 900, n: 1, h: 0 }), 0, 0), { leading: false, horse: null });
  const v = footSignal({ x: 0, n: 0 }, { x: 37, n: -81, h: 1 });
  for (const d of [0, 1, 2, 3]) assert.deepEqual(readFootSignal(Number(v.toFixed(d)), 0, 0), { leading: false, horse: null });
});
test('valikon avaava sormi ei paina alle ilmestyvää riviä', () => {
  const on = {}, el = { addEventListener: (k, f) => { on[k] = f; } }, guard = guardPress(el);
  const click = (detail = 1) => { let stopped = false; on.click({ detail, stopPropagation() { stopped = true; }, preventDefault() {} }); return !stopped; };
  guard.reset(); assert.equal(click(), false);            // painallus tapahtui ennen valikkoa
  on.pointerdown(); assert.equal(click(), true);
  assert.equal(click(), false);
  assert.equal(click(0), true);                           // näppäimistö
});
test('peli lähettää jalkautuneen pelaajan oman paikan', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.match(main, /const \{ x, n \} = player, h = [^;]+, v = foot \? footSignal\(player, foot, foot\.leading\) : player\.v;/);
  assert.match(main, /setRemoteFoot\(r, readFootSignal\(f\.v, f\.x, f\.n\), f\)/);
});
