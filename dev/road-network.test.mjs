import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { smoothRoads, joinLines, edgeAt, junctionFillets, hideUnderRoads } from '../js/road-shape.mjs';

const dist = (p, pts) => Math.min(...pts.slice(1).map((b, i) => { const a = pts[i], dx = b[0] - a[0], dn = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dn) / (dx * dx + dn * dn || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dn * t); }));
const turns = (pts) => pts.slice(1, -1).map((p, i) => { const a = pts[i], b = pts[i + 2]; let d = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); });
const road = (pts, kind = 'road', w = 6.5) => ({ pts, kind, w });

test('mutka pyöristyy myös risteyksessä ja kahden tien saumassa', () => {
  const [a, b, c] = smoothRoads([road([[0, 0], [40, 0]]), road([[40, 0], [60, 30]]), road([[40, 0], [30, 30]])]);
  assert.deepEqual(a.pts.at(-1), b.pts[0]);                              // sauma pysyy kiinni
  assert.ok(Math.max(...turns([...a.pts, ...b.pts.slice(1)])) < 0.3);
  assert.deepEqual(c.pts, [[40, 0], [30, 30]]);
  const through = smoothRoads([road([[0, 0], [30, 0], [50, 25]]), road([[30, 0], [30, -40]])])[0];
  assert.ok(through.pts.length > 5); assert.ok(dist([30, 0], through.pts) <= 1.001);
});
test('silta ja vesiraja pysyvät ennallaan', () => {
  const r = road([[0, 0], [30, 0], [30, 30]]);
  assert.equal(smoothRoads([r], { fixed: () => true })[0], r);
  assert.deepEqual(smoothRoads([r], { valid: () => false })[0].pts, r.pts);
});
test('peräkkäisten pätkien reunat osuvat samaan pisteeseen', () => {
  const { lines, ends } = joinLines([road([[0, 0], [10, 0]]), road([[10, 0], [18, 6]])]);
  const p = edgeAt(lines[0].pts, 1, lines[0].before, lines[0].after), q = edgeAt(lines[1].pts, 0, lines[1].before, lines[1].after);
  for (const k of ['nx', 'nn', 'k']) assert.ok(Math.abs(p[k] - q[k]) < 1e-9, k);
  assert.ok(p.k > 1); assert.equal(ends.length, 2);
});
test('risteyksen kulma kaartuu tien reunalta toiselle', () => {
  const arms = [road([[0, 0], [40, 0]]), road([[0, 0], [-40, 0]]), road([[0, 0], [0, 40]])], fans = junctionFillets(arms);
  assert.equal(fans.length, 2);
  for (const { rim } of fans) { assert.ok(Math.abs(rim[0][1] - 3.25) < 1e-9 || Math.abs(rim.at(-1)[1] - 3.25) < 1e-9); assert.ok(rim.every(([x, n]) => Math.hypot(x, n) < 14)); }
});
test('kävelytie katkeaa ajoradan kohdalla mutta ulottuu reunan alle', () => {
  const hide = hideUnderRoads([road([[-30, 0], [30, 0]])]), parts = hide(road([[0, -20], [0, 20]], 'path', 2.4));
  assert.equal(parts.length, 2);
  for (const { pts } of parts) assert.ok(Math.min(...pts.map((p) => Math.abs(p[1]))) < 3.25);
  const free = road([[0, 10], [20, 12]], 'path', 2.4); assert.deepEqual(hide(free), [free]);
});
test('oikea kartta: keskilinja siirtyy enintään metrin ja luvut ovat ehjiä', () => {
  const { roads } = JSON.parse(readFileSync(new URL('../data/laajasalo.json', import.meta.url)));
  const smooth = smoothRoads(roads);
  assert.equal(smooth.length, roads.length);
  smooth.forEach((r, i) => { for (const p of r.pts) assert.ok(dist(p, roads[i].pts) <= 1.01, `tie ${i}`); });
  for (const { rim } of junctionFillets(roads)) assert.ok(rim.flat().every(Number.isFinite));
});
test('suojatie tulee kadun ylitykseen, ei kadun viereen eikä katuun päättyvälle polulle', async () => {
  const { crosswalks } = await import('../js/road-shape.mjs');
  const street = [road([[-50, 0], [50, 0]])], path = (...pts) => road(pts, 'path', 2.4);
  assert.equal(crosswalks(street, [path([5, -20], [5, 20])]).length, 1);
  assert.equal(crosswalks(street, [path([5, -20], [5, 0]), path([5, 0], [5, 20])]).length, 1);   // ylitys kahdesta polusta
  assert.equal(crosswalks(street, [path([5, -20], [5, 0])]).length, 0);
  assert.equal(crosswalks(street, [path([-40, 5], [40, 5])]).length, 0);
  assert.equal(crosswalks(street, [path([5, -20], [5, 20]), path([8, -20], [8, 20])]).length, 1);
  const [z] = crosswalks(street, [path([-10, -10], [10, 10])]);           // vino ylitys: raidat kadun suuntaan
  assert.deepEqual(z.along, [1, 0]); assert.ok(Math.abs(Math.abs(z.step[1]) - 1) < 1e-9);
});
