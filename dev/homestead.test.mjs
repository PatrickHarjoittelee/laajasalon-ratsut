import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => next(s === 'three' ? new URL('../vendor/three.module.js', import.meta.url).href : s.startsWith('three/addons/') ? new URL('../vendor/addons/' + s.slice(13), import.meta.url).href : s, c) });
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => t[k] ?? (() => ({ addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) }) }) };
const THREE = await import('three');
const { createHomestead, HOUSE, BARN, DISHES } = await import('../js/homestead.js');
const { slideStep } = await import('../js/collision.mjs');
const { ridingSupport } = await import('../js/hoof-ground.mjs');

function makeWorld(slope = 0) {
  const fine = [], floors = [], drop = (l, xs) => xs.forEach((x) => l.splice(l.indexOf(x), 1));
  return { fine, floors, heightAt: (x) => x * slope, roadHeightAt: () => -Infinity, walkable: (x, n, r) => !fine.some((f) => !(r < f[4]) && x + r > f[0] && x - r < f[2] && n + r > f[1] && n - r < f[3]),
    floorAt: (x, n) => Math.max(-Infinity, ...floors.map((f) => f(x, n))), addBlockers: (r) => fine.push(...r), removeBlockers: (r) => drop(fine, r), addFloor: (f) => floors.push(f), removeFloor: (f) => drop(floors, [f]) };
}
const home = { x: 0, n: 0, sx: 24, sn: 0 };
function walk(world, from, to, r) {                          // kulkee kohti maalia liukuen seiniä pitkin
  let p = { ...from };
  for (let i = 0; i < 2000 && Math.hypot(to.x - p.x, to.n - p.n) > 0.15; i++) { const d = Math.hypot(to.x - p.x, to.n - p.n), s = slideStep((x, n) => world.walkable(x, n, r), p.x, p.n, ((to.x - p.x) / d) * 0.05, ((to.n - p.n) / d) * 0.05); if (!s) break; p = s; }
  return Math.hypot(to.x - p.x, to.n - p.n) <= 0.15;
}
for (const slope of [0, 0.12]) test(`koti ja talli toimivat, rinne ${slope}`, () => {
  const world = makeWorld(slope), scene = new THREE.Scene(), h = createHomestead(scene, world, home, 'Salama');
  // hevonen mahtuu tallin ovesta omaan karsinaan ja takaisin
  assert.ok(walk(world, h.barnFront, { x: 24, n: -3 }, 0.9)); assert.ok(walk(world, { x: 24, n: -3 }, { x: h.stall.x, n: -1 }, 0.9)); assert.ok(walk(world, { x: h.stall.x, n: -1 }, h.stall, 0.9)); assert.ok(walk(world, h.stall, { x: h.stall.x, n: -2 }, 0.9));
  assert.ok(!walk(world, { x: 24 + BARN.hx + 0.3 + 1, n: 3 }, h.stall, 0.9), 'ei seinän läpi');
  // selästä pääsee alas karsinassa
  assert.ok(world.walkable(h.stall.x + 1.3, h.stall.n, 0.35));
  // ihminen liikkuu kotona, hevonen ei mahdu eikä ovi päästä läpi ilman E:tä
  assert.ok(world.walkable(h.inside.x, h.inside.n, 0.35) && world.walkable(h.outside.x, h.outside.n, 0.35)); assert.ok(!world.walkable(h.inside.x, h.inside.n, 0.9)); assert.ok(!walk(world, h.outside, h.inside, 0.35));
  for (const [x, n] of [[-0.4, 2.6], [-3.4, 2.7], [2, 1.4], [3.6, -2.4]]) { assert.ok(walk(world, h.inside, { x: 0.5, n: -1.6 }, 0.35)); assert.ok(walk(world, { x: 0.5, n: -1.6 }, { x: 0.6, n }, 0.35) && walk(world, { x: 0.6, n }, { x, n }, 0.35), `${x},${n}`); }
  assert.equal(h.doorAt(h.inside.x, h.inside.n), 'out'); assert.equal(h.doorAt(h.outside.x, h.outside.n), 'in'); assert.equal(h.doorAt(0, 12), null);
  // hella, ruokapöytä ja sohva ovat käytettävissä, mutta ulko-oven edessä E vie ulos
  const stove = h.spotAt(-2.6, 2.6); assert.equal(stove.kind, 'stove'); assert.ok(world.walkable(stove.x, stove.n, 0.35));
  assert.ok(walk(world, { x: -0.4, n: 2.6 }, stove, 0.35));
  assert.equal(h.spotAt(2, 1.4).kind, 'sofa'); assert.ok(h.spotAt(3.4, 1.4).x > h.spotAt(2, 1.4).x);
  assert.equal(h.spotAt(-1.2, -1.2, false), null); assert.equal(h.spotAt(-1.2, -1.2, true).kind, 'table');
  assert.equal(h.spotAt(h.inside.x, h.inside.n, true), null); assert.equal(h.spotAt(h.outside.x, h.outside.n, true), null);
  const food = () => scene.children[0].children.filter((m) => m.name === 'Ruoka' && m.visible).length;
  for (const dish in DISHES) { h.showKitchen(0.1, { dish, left: 2 }, false); assert.equal(food(), 0); h.showKitchen(0.1, { dish, left: 0 }, true); assert.equal(food(), 1); }
  h.showKitchen(0.1, null, false); assert.equal(food(), 0);
  // lattia on maan yläpuolella, ja portaat ja ramppi nousevat ilman isoja askelia
  for (let x = -HOUSE.hx; x <= HOUSE.hx; x++) for (let n = -HOUSE.hz; n <= HOUSE.hz; n++) assert.ok(world.floorAt(x, n) > world.heightAt(x, n) + 0.05);
  for (const [x, a] of [[0, h.houseFront.n], [24, h.barnFront.n]]) for (let n = a, y = ridingSupport(world, x, n); n < -3.5; n += 0.1) { const next = ridingSupport(world, x, n); assert.ok(Math.abs(next - y) < 0.25, `${x} ${n}: ${next - y}`); y = next; }
  // katto häipyy vain sisällä ja palaa
  const roof = scene.children[1].children.find((m) => m.name === 'Kotitallin katto');
  for (let i = 0; i < 30; i++) h.update(0.05, h.stall, { x: h.stall.x, n: h.stall.n - 6 }, 'Salama'); assert.equal(roof.visible, false);
  for (let i = 0; i < 30; i++) h.update(0.05, { x: 24, n: -30 }, { x: 24, n: -38 }, 'Tähti'); assert.equal(roof.visible, true);
  h.remove(); assert.equal(world.fine.length + world.floors.length + scene.children.length, 0);
});
