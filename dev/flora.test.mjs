import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pip } from '../js/geo.js';
import { DETAIL, LEVELS, lowerLevel, defaultLevel, createFrameWatch } from '../js/detail.mjs';
registerHooks({ resolve: (id, context, next) => id === 'three' ? { url: new URL('../vendor/three.module.js', import.meta.url).href, shortCircuit: true }
  : id.startsWith('three/addons/') ? { url: new URL('../vendor/addons/' + id.slice(13), import.meta.url).href, shortCircuit: true } : next(id, context) });
const { planFlora } = await import('../js/flora.js');
const { nearest } = await import('../js/grass.js');
const read = (f) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
const data = read('laajasalo.json'), city = read('vihrea.json');

test('jokainen metsä saa puunsa, ei vain listan ensimmäiset', () => {
  const plants = planFlora({ wood: data.wood }, null, { free: () => true });
  const trees = plants.filter((p) => p[2] < 4);
  assert.ok(trees.length > 38000, String(trees.length));
  const area = (w) => Math.abs(w.reduce((s, p, i) => { const q = w[(i + 1) % w.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  for (const w of data.wood.filter((o) => area(o) > 2000).slice(-40)) assert.ok(trees.some(([x, n]) => pip(x, n, w)));
});
test('raivattu paikka ja kielletty maa jäävät tyhjiksi, ja tulos on aina sama', () => {
  const square = [[0, 0], [200, 0], [200, 200], [0, 200]];
  const make = () => planFlora({ wood: [square] }, { trees: [[100, 100, 2, 3], [20, 20, 2, 3]], beds: [] }, { free: (x) => x < 150, clearings: [[100, 100, 30]] });
  const plants = make();
  assert.ok(plants.length > 100);
  assert.ok(plants.every(([x, n]) => x < 150 && Math.hypot(x - 100, n - 100) >= 30));
  assert.deepEqual(plants, make());
});
test('kaupungin aineisto: puut ja istutukset ovat pelialueella ja lähde on mukana', () => {
  assert.ok(city.trees.length > 3000 && city.beds.length > 400 && /CC BY 4\.0/.test(city.source));
  assert.ok(city.trees.every(([x, n, kind, size]) => Math.abs(x) < 3500 && Math.abs(n) < 3500 && kind >= 0 && kind <= 4 && size >= 0 && size <= 5));
});
test('ruohotupsu pysyy paikallaan, kunnes se jää alueen ulkopuolelle', () => {
  for (let o = 0; o < 26; o += 1.7) for (let c = -400; c < 400; c += 3.1) {
    const x = nearest(o, c, 26);
    assert.ok(Math.abs(x - c) <= 13.0001 && Math.abs((x - o) / 26 - Math.round((x - o) / 26)) < 1e-6);
  }
});
test('tarkkuustasot kevenevät järjestyksessä', () => {
  for (let i = 1; i < LEVELS.length; i++) for (const k of ['near', 'far', 'thin', 'bush', 'grass', 'tufts', 'pixels']) assert.ok(DETAIL[LEVELS[i]][k] > DETAIL[LEVELS[i - 1]][k], k);
  assert.equal(lowerLevel('tarkka'), 'normaali'); assert.equal(lowerLevel('kevyt'), 'kevyt'); assert.equal(defaultLevel(true), 'normaali');
});
test('kuva kevenee vain pitkään jatkuneesta hitaudesta, ei yksittäisestä nykäyksestä', () => {
  const run = (watch, dt, seconds) => { let hits = 0; for (let t = 0; t < seconds; t += dt) if (watch(dt)) hits++; return hits; };
  assert.equal(run(createFrameWatch(), 1 / 60, 60), 0);
  assert.equal(run(createFrameWatch(), 1 / 15, 9), 1);
  const w = createFrameWatch(); assert.equal(run(w, 1 / 15, 4.5), 0); assert.equal(run(w, 1 / 60, 30), 0); assert.equal(w(3), false);
});
