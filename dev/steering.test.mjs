import test from 'node:test';
import assert from 'node:assert/strict';
import { stickSteer, walkTurn, rideTurn, turnDamper, DAMPING } from '../js/steering.mjs';

const deg = 180 / Math.PI;
test('eteen työnnetty sauva kulkee suoraan, vaikka peukalo on hieman vinossa', () => {
  for (const x of [-.26, -.15, 0, .1, .26]) assert.equal(stickSteer(x, -1), 0);
  assert.equal(stickSteer(.13, 0), 0);
  assert.equal(stickSteer(1, 0), 1); assert.equal(stickSteer(-1, -1), -1);
  let last = 0;
  for (let x = 0; x <= 1; x += .01) { const s = stickSteer(x, -1); assert.ok(s >= last && s - last < .03); last = s; }
});
test('levoton peukalo ei saa kävelijää heilumaan', () => {
  const turn = turnDamper(); let h = 0, before = 0, worst = 0, worstBefore = 0;
  for (let i = 0; i < 60 * 10; i++) {
    const x = .3 * Math.sin(i / 60 * 7) + .1 * Math.sin(i / 60 * 23);
    h += turn.step(stickSteer(x, -.95) * walkTurn(1.8), 1 / 60, DAMPING.walk); before += x * 2.6 / 60;
    worst = Math.max(worst, Math.abs(h) * deg); worstBefore = Math.max(worstBefore, Math.abs(before) * deg);
  }
  assert.ok(worst < 1.5, worst + '°'); assert.ok(worstBefore > 8 * worst, 'ennen ' + worstBefore + '°');
});
test('pieni korjaus jää pieneksi, eikä kääntyminen heilahda takaisin', () => {
  const turn = turnDamper(); let h = 0, top = 0;
  for (let i = 0; i < 90; i++) { h += turn.step(i < 12 ? walkTurn(1.8) : 0, 1 / 60, DAMPING.walk); top = Math.max(top, h); assert.ok(turn.rate >= 0); }
  assert.ok(h * deg < 20 && h * deg > 5, h * deg + '°'); assert.ok(top - h < 1e-9);
});
test('käännös onnistuu yhä ripeästi, ja irrotus pysäyttää sen nopeasti', () => {
  const turn = turnDamper(); let h = 0, t = 0;
  while (h < Math.PI / 2) { h += turn.step(walkTurn(1.8), 1 / 60, DAMPING.walk); t += 1 / 60; }
  assert.ok(t < 1.5, t + ' s');
  let after = 0; for (let i = 0; i < 60; i++) after += turn.step(0, 1 / 60, DAMPING.walk);
  assert.ok(after * deg < 13, after * deg + '°');
});
test('sama ohjaus kääntää yhtä paljon hitaalla ja nopealla laitteella', () => {
  const run = (fps) => { const turn = turnDamper(); let h = 0; for (let i = 0; i < fps * 2; i++) h += turn.step(i < fps ? 1.5 : 0, 1 / fps, DAMPING.walk); return h; };
  assert.ok(Math.abs(run(20) - run(120)) < 1e-3);
});
test('laukassa hevonen kääntyy yhtä jyrkästi kuin ennenkin', () => {
  const old = (v) => 2.4 - Math.min(1.5, v / 9);
  for (const v of [13.5, 15, 16.7]) assert.ok(Math.abs(rideTurn(v) - old(v)) < .01);
  for (const v of [2, 4, 7]) assert.ok(rideTurn(v) < old(v) && rideTurn(v) > old(v) * .75);
});
