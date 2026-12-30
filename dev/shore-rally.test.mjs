import test from 'node:test';
import assert from 'node:assert/strict';
const { gameWorld } = await import('../tools/peli-maailma.mjs');
const { world, scene, data, THREE } = await gameWorld();
const { SHORE_RALLY, planShoreRally, heldHeight } = await import('../js/shore-rally.mjs');
const { createCourses, COURSE_DEFS } = await import('../js/courses.js');
const { buildLcTalli } = await import('../js/lctalli.js');
const { PISARA, buildPisara, onTerrace } = await import('../js/pisara.js');
const { makeShallows, SHOALS, SWIM_DEPTH } = await import('../js/shallows.mjs');
const { raceQuest } = await import('../js/quests.mjs');

buildLcTalli(scene, world, data, { makeLabel: () => new THREE.Object3D() });
const pisara = buildPisara(scene, world), plan = planShoreRally();
const span = (q) => { const [a, b] = [-1, 1].map((s) => [q.x - s * q.dn * q.w, q.n + s * q.dx * q.w]); return [a, b]; };

test('reitti kulkee järjestyksessä ja on ratsastettava tallin aitojen, talojen ja Pisaran ohi', () => {
  assert.ok(plan.length > 1500 && plan.length < 1800);
  assert.equal(plan.items.length, SHORE_RALLY.marks.length);
  plan.items.forEach((q, i) => {
    const [, x, n] = SHORE_RALLY.marks[i];
    assert.ok(Math.hypot(q.x - x, q.n - n) < 4, `${q.idx} on sivussa`);
    if (i) assert.ok(q.at - plan.items[i - 1].at >= 25, `${q.idx} on liian lähellä edellistä`);
    if (q.type === 'jump') for (const [px, pn] of span({ ...q, w: 3 })) assert.ok(world.rideable(px, pn, 0.8), `este ${q.idx} ei mahdu`);
  });
  for (const p of plan.route.slice(0, plan.length + 1)) assert.ok(world.rideable(p.x, p.n, 1.4), `ei pääse: ${p.x.toFixed(1)}, ${p.n.toFixed(1)}`);
});
test('reitti seuraa toivetta: hiekkaranta, kärki, tenniskenttä, kärki ja venevajan laituri', () => {
  const near = (x, n, r, from = 0) => { const i = plan.route.findIndex((p, k) => k >= from && Math.hypot(p.x - x, p.n - n) < r); assert.ok(i >= 0, `${x}, ${n}`); return i; };
  const beach = near(-1215, -806, 6), tip = near(-980, -1044, 8, beach), court = near(-1100, -716, 12, tip), again = near(-960, -1026, 8, court);
  assert.ok(near(-1061, -663.4, 2, again) > again);
  const end = plan.items.at(-1), pier = world.marine.outlines.find((o) => o.p.id === 156128304);
  assert.equal(end.kind, 'pier'); assert.ok(pier);
  assert.ok(Number.isFinite(world.roadHeightAt(plan.finish.x, plan.finish.n)), 'maali on laiturin kannella');
  assert.equal(world.roadHeightAt(end.x, end.n), -Infinity, 'hyppy alkaa vedestä');
  assert.ok(plan.finish.at - end.at < 6 && Math.abs(plan.finish.dx) < 0.15, 'maaliviiva on laiturin suuntainen');
});
test('kisa löytyy radoista ja tehtävistä, eikä veneitä ole hyppypaikalla', () => {
  assert.ok(COURSE_DEFS.some((d) => d.id === 'rantaralli')); assert.equal(raceQuest('rantaralli').repeat, true);
  let t = 0, done; const races = createCourses(new THREE.Scene(), world, data, { makeLabel: () => new THREE.Object3D(), toast() {}, onFinish: (r) => { done = r; }, now: () => t });
  const c = races.list.find((r) => r.id === 'rantaralli'); assert.ok(c.long && c.shore);
  races.start(c); t += 3000;
  for (const p of c.route) { if (!races.active) break; t += 90; races.update(0.09, p); }
  assert.equal(done?.passed, c.items.length); assert.equal(done.faults, 0);
  races.start(c); const j = c.items.at(-1), over = (y) => races.collide(j.x, j.n - 1, j.x, j.n + 1, y);
  assert.equal(over(1.2), null); assert.ok(over(0).hop > 0); assert.equal(c.state.hits, 1);
  for (const b of world.marine.boats) for (const s of SHOALS) assert.ok(Math.hypot(b.x - s.x, b.n - s.n) >= s.r, 'vene särkällä');
});
test('särkkä pitää veden kahlattavana, muualla syvyys ei muutu', () => {
  const width = 60, height = 60, pixels = new Uint8Array(width * height * 2);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) if (i > 5) { pixels[2 * (j * width + i)] = 255; pixels[2 * (j * width + i) + 1] = Math.min(255, (i - 5) * 8.5); }
  const make = (shoals) => makeShallows({ width, height, pixels, minX: 0, maxN: 60, step: 1, groundAt: () => 0.2, shoals });
  const plain = make([]), raised = make([{ x: 20, n: 30, r: 5, edge: 5, depth: 0.34 }]), depth = (s, x, n) => -0.25 - s.heightAt(x, n);
  assert.ok(depth(plain, 20, 30) > SWIM_DEPTH); assert.ok(Math.abs(depth(raised, 20, 30) - 0.34) < 0.01);
  assert.equal(depth(raised, 20, 50), depth(plain, 20, 50));
  let last = 0.34; for (let x = 20; x < 32; x += 0.5) { const d = depth(raised, x, 30); assert.ok(d >= last - 1e-6 && d - last < 0.35); last = d; }
});
test('laiturin reuna hypyn alla ei nosta ratsua, rinne seuraa maata', () => {
  assert.ok(Math.abs(heldHeight(1.5, -0.54, 0.47, 0.6) - 0.49) < 1e-9);
  assert.ok(Math.abs(heldHeight(0.3, 0.47, -0.54, 0.6) - 1.31) < 1e-9);
  assert.equal(heldHeight(0.4, -0.54, 0.47, 0.6), 0);
  assert.equal(heldHeight(1, 3, 3.25, 0.4), 1); assert.equal(heldHeight(1, undefined, 3, 0.4), 1);
});
test('Pisara: talo on kartalla, terassille ei pääse hevosella ja puomille pääsee', () => {
  assert.ok(data.buildings.some((b) => b.id === PISARA.id));
  assert.ok(world.walkable(pisara.stop.x, pisara.stop.n, 0.9));
  assert.ok(onTerrace(-1238, -738)); assert.ok(!world.rideable(-1238, -738, 0.9));
  assert.ok(!onTerrace(pisara.stop.x, pisara.stop.n)); assert.ok(world.floorAt(-1238, -738) > world.groundAt(-1238, -738));
});
