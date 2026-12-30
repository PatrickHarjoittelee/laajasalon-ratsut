import assert from 'node:assert/strict';
import test from 'node:test';
import { gameWorld } from '../tools/peli-maailma.mjs';
const { THREE, scene, world, data } = await gameWorld();
const { createCourses } = await import('../js/courses.js');
const { findQuest } = await import('../js/quests.mjs');
const { TRAITS, gaitSpeeds, raceTarget } = await import('../js/breed-traits.mjs');
let time = 0, result = null;
const races = createCourses(scene, world, data, { makeLabel: () => new THREE.Object3D(), toast() {}, onFinish: (r) => { result = r; }, now: () => time });
const long = races.list.filter((c) => c.kind === 'xc' && !c.trail && !c.shore);   // rantarallilla on omat testinsä
const GALLOP = 70 / 3.6;                                 // m/s, nopeimman rodun kiitolaukka

test('pitkät reitit ovat oikeassa pelimaailmassa vapaita, kuivalla maalla ja riittävän loivia', () => {
  assert.equal(long.length, 2);
  for (const c of long) {
    assert.ok(c.long, c.name);
    for (const p of c.route) assert.ok(world.onLand(p.x, p.n) && world.walkable(p.x, p.n, 2.5), `${c.id} ${p.x} ${p.n}`);
    for (let i = 20; i < c.route.length - 20; i += 5) {  // kaarresäde
      const [a, b, d] = [c.route[i - 20], c.route[i], c.route[i + 20]];
      const area = Math.abs((b.x - a.x) * (d.n - a.n) - (b.n - a.n) * (d.x - a.x)) / 2, side = (p, q) => Math.hypot(p.x - q.x, p.n - q.n);
      assert.ok(area < 1e-6 || side(a, b) * side(b, d) * side(a, d) / (4 * area) > 34, `${c.id} liian jyrkkä kaarre kohdassa ${i}`);
    }
  }
});
test('kisa kestää kiitolaukallakin vähintään kaksi minuuttia, ja tavoiteaikaan ehtii', () => {
  for (const c of long) {
    assert.ok(c.length / GALLOP > 122, c.id);             // vähintään 2 min, palvelin hylkää alle 120 s ajat
    for (const t of TRAITS) {
      const fastest = c.length / gaitSpeeds(t)[3], target = raceTarget(findQuest('race-' + c.id), c, t);
      assert.ok(target > fastest + 20 && target < fastest * 1.2 + 6, `${c.id} ${fastest} ${target}`);
    }
  }
});
test('radalla on puunrunkoja, kukkapenkkejä ja parkkeerattu auto, ja portteja on harvassa', () => {
  for (const c of long) {
    const kinds = new Set(c.items.map((i) => i.kind));
    for (const k of ['log', 'flowers', 'car']) assert.ok(kinds.has(k));
    const gates = c.items.filter((i) => i.type === 'gate');
    assert.ok(gates.length < 10 && c.fences.length >= 15);
    for (let i = 1; i < c.items.length; i++) assert.ok(c.items[i].at - c.items[i - 1].at > 52);
  }
});
test('hyppy vie yli, kolautus maksaa kolme sekuntia eikä pysäytä, ohitus kymmenen', () => {
  const c = long[0], cross = (o, y) => races.collide(o.x - o.dx, o.n - o.dn, o.x + o.dx, o.n + o.dn, y);
  assert.equal(cross(c.fences[0], 0), null);             // ei esteitä ilman kisaa
  races.start(c); time += 3000;
  assert.equal(cross(c.fences[0], c.fences[0].h + 0.1), null); assert.equal(c.state.hits, 0);
  const hit = cross(c.fences[1], 0.2); assert.equal(hit.hit, false); assert.ok(hit.hop > 5); assert.equal(c.state.hits, 1);
  assert.equal(cross(c.fences[1], 0.2), null); assert.equal(c.state.hits, 1);
  let prev = c.start; result = null;
  const last = c.route.slice(0, c.length + 6);
  for (const [i, p] of last.entries()) { const o = i > c.items[4].at - 12 && i < c.items[4].at + 12 ? 6 : 0; time += 1000 / GALLOP; races.update(0, { x: p.x + o * c.items[4].dn, n: p.n - o * c.items[4].dx }); prev = p; }
  assert.equal(result.hits, 1); assert.equal(result.faults, 1); assert.equal(result.passed, c.items.length - 1);
  assert.ok(Math.abs(result.total - result.time - 13) < 1e-9 && result.time > 120);
  assert.equal(c.group.visible, false);
});
test('radalta eksyminen keskeyttää kisan ja piilottaa viivan', () => {
  const c = long[1]; races.start(c); assert.ok(c.line.visible);
  races.update(0, { x: c.start.x + 5000, n: c.start.n });
  assert.equal(races.active, null); assert.equal(c.line.visible, false);
});
