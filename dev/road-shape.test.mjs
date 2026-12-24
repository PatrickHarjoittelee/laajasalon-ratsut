import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { project, centroid } from '../js/geo.js';
import { GRID, decodeLegacyGrid } from '../js/built.mjs';
import { bridgeDecks, deckAt, junctions, nearIndex, splitAtJunctions } from '../js/road-shape.mjs';
import { makeHoofGround, stepLimit, trackedGroundPose } from '../js/hoof-ground.mjs';
const read = (f) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));

test('silta kulkee suoraan penkereeltä toiselle, myös monesta pätkästä koottuna', () => {
  const water = (x) => x > 40 && x < 160, height = (x) => (water(x) ? 0.05 : x <= 40 ? Math.min(6, 0.5 + (40 - x) * 0.5) : Math.min(4, 0.5 + (x - 160) * 0.5));
  const roads = [{ kind: 'road', pts: [[0, 0], [90, 0]] }, { kind: 'road', pts: [[200, 0], [90, 0]] }, { kind: 'road', pts: [[0, 50], [30, 50]] }];
  const decks = bridgeDecks(roads, height, water);
  assert.equal(decks.size, 2);
  const mid = deckAt(decks.get(roads[0]), 100, 0); assert.ok(mid > 4.3 && mid < 5.8, String(mid));
  for (let x = 28; x < 166; x += 2) assert.ok(Math.abs(deckAt(decks.get(roads[1]), x, 0) - deckAt(decks.get(roads[1]), x + 2, 0)) < 0.1);
  assert.equal(deckAt(decks.get(roads[0]), 10, 0), -Infinity);
});
test('sillan alta pääsee, ja sillalla pysytään sillalla', () => {
  const g = makeHoofGround(() => 'grass'); g.addMesh([0, 5, 0, 0, 5, -9, 9, 5, 0, 9, 5, -9], [0, 1, 2, 1, 3, 2], 'asphalt', 1);
  assert.equal(g.heightAt(4, 4), 5); assert.equal(g.heightAt(4, 4, stepLimit({ x: 4, n: 4, gx: 3, gn: 4, gy: 0.1 })), -Infinity);
  assert.equal(g.heightAt(4, 4, stepLimit({ x: 4, n: 4, gx: 3, gn: 4, gy: 4.8 })), 5); assert.equal(stepLimit({ x: 90, n: 4, gx: 3, gn: 4, gy: 0 }), Infinity);
});
test('kaistaviivat katkeavat risteyksessä mutta eivät mutkassa', () => {
  const a = { kind: 'road', pts: [[0, 0], [50, 0], [100, 0]] }, b = { kind: 'road', pts: [[50, 0], [50, 60]] }, c = { kind: 'road', pts: [[100, 0], [130, 30]] };
  const at = junctions([a, b, c]); assert.deepEqual(at, [[50, 0]]);
  const parts = splitAtJunctions(a, nearIndex(at)); assert.deepEqual(parts.map((p) => p.plain), [false, true, false]);
  assert.deepEqual(parts[0].pts.at(-1), parts[1].pts[0]); assert.deepEqual(parts[2].pts.at(-1), [100, 0]);
});
test('Herttoniemi, koulu ja muut talot ovat kuivalla maalla', () => {
  const m = read('elevation.json'), land = decodeLegacyGrid(m.land), d = read('laajasalo.json');
  const dry = (x, n) => land[Math.floor((GRID.maxN - n) / GRID.step) * GRID.w + Math.floor((x - GRID.minX) / GRID.step)] === 1;
  const s = project(60.18681, 25.04394); assert.ok(dry(s.x, s.n));
  const all = d.buildings.map((b) => centroid(b.pts)).filter((c) => c.x > GRID.minX && c.n < GRID.maxN && c.n > GRID.maxN - GRID.h * GRID.step && c.x < GRID.minX + GRID.w * GRID.step), ok = all.filter((c) => dry(c.x, c.n)).length;
  assert.ok(ok > all.length * 0.985, `${ok}/${all.length}`);
  const sea = project(60.1795, 25.075); assert.ok(!dry(sea.x, sea.n));
});
test('LC - Talli on kuivalla maalla Stansvikin puistossa', async () => {
  const { registerHooks } = await import('node:module');
  registerHooks({ resolve: (s, c, next) => next(s === 'three' ? new URL('../vendor/three.module.js', import.meta.url).href : s.startsWith('three/addons/') ? new URL('../vendor/addons/' + s.slice(13), import.meta.url).href : s, c) });
  const { planLcTalli } = await import('../js/lctalli.js');
  const d = read('laajasalo.json'), m = read('elevation.json'), b = readFileSync(new URL('../data/elevation.bin', import.meta.url));
  d.elev = { ...m, vals: new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) };
  const p = planLcTalli(d);
  assert.ok(Math.hypot(p.cx + 1160, p.cn + 739) < 60, `${p.cx}, ${p.cn}`);
  assert.ok(d.elev.vals[Math.round((p.cn - m.minN) / 10) * m.w + Math.round((p.cx - m.minX) / 10)] > 20);
});
test('penkereen vierestä uiva hevonen ei hyppää sillalle', () => {
  const g = makeHoofGround(() => 'grass'); g.addMesh([0, 6, 0, 0, 6, -9, 9, 6, 0, 9, 6, -9], [0, 1, 2, 1, 3, 2], 'asphalt', 1);
  const world = { heightAt: () => 4.8, roadHeightAt: g.heightAt, inWater: (x, n, limit) => g.heightAt(x, n, limit) === -Infinity };
  const swimmer = { x: -2, n: 4, h: 0 }; for (; swimmer.x < 8; swimmer.x += 0.5) assert.ok(trackedGroundPose(world, swimmer, 1).y < 5.5, `x ${swimmer.x}`);
  const rider = { x: 1, n: 4, h: 0 }; for (; rider.x < 8; rider.x += 0.5) assert.ok(trackedGroundPose(world, rider, 1).y > 5.9);
});

test('mutka pyöristyy rajatusti, yhteiset solmut ja tien päät säilyvät', async () => {
  const { roundRoadBends, sharedRoadNodes } = await import('../js/road-shape.mjs');
  const pts = [[0,0],[12,0],[12,12],[30,12]], roads = [{pts}, {pts: [[12,12],[12,25]]}];
  const rounded = roundRoadBends(pts, 6.5, sharedRoadNodes(roads));
  assert.deepEqual(rounded[0], pts[0]); assert.deepEqual(rounded.at(-1), pts.at(-1));
  assert.ok(rounded.some(p => p[0] === 12 && p[1] === 12));
  assert.ok(!rounded.some(p => p[0] === 12 && p[1] === 0));
  assert.ok(rounded.length > pts.length);
  for (const [x,n] of rounded) if (x <= 12 && n < 12) assert.ok(Math.min(Math.abs(n), Math.abs(x-12)) <= 1);
  assert.deepEqual(roundRoadBends(pts, 6.5, () => false, () => false), pts);
  const a = roundRoadBends([[0,0],[1,0],[1,1]], 5);
  assert.deepEqual(a, [[0,0],[1,0],[1,1]]);
});
