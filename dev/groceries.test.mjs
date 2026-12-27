import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { GROCERY_SITES } from '../js/grocery-sites.mjs';
import { chainOf, CHAINS } from '../js/groceries.mjs';
import { pip } from '../js/geo.js';
registerHooks({ resolve(s, c, next) { return next(s === 'three' ? new URL('../vendor/three.module.js', import.meta.url).href : s.startsWith('three/addons/') ? new URL('../vendor/addons/' + s.slice(13), import.meta.url).href : s, c); } });
const { playWorld } = await import('./play-world.mjs');
const { THREE, world, data } = await playWorld();
const street = GROCERY_SITES.filter((s) => !s.mall);

test('ketjut tunnistetaan nimestä', () => {
  for (const [name, id] of [['Alepa Jollas', 'alepa'], ['K-Market', 'kmarket'], ['K-Supermarket Hertta', 'ksuper'], ['S-market Redi', 'smarket'], ['Lidl', 'lidl'], ['Prisma', 'prisma'], ['RF Asian Market', null], ['Neste K', null], [null, null]]) assert.equal(chainOf(name), id, String(name));
});
test('kaikki kartan ketjukaupat ovat mukana omilla nimillään ja avaimillaan', () => {
  const count = (id) => GROCERY_SITES.filter((s) => chainOf(s.name) === id).length;
  assert.deepEqual(Object.fromEntries(Object.keys(CHAINS).map((id) => [id, count(id)])), { alepa: 19, smarket: 8, prisma: 1, kmarket: 24, ksuper: 4, kcity: 0, lidl: 7 });
  for (const key of ['id', 'key', 'name']) assert.equal(new Set(GROCERY_SITES.map((s) => s[key])).size, GROCERY_SITES.length, key);
  for (const k of data.kiosks.filter((k) => chainOf(k.name))) assert.ok(GROCERY_SITES.some((s) => chainOf(s.name) === chainOf(k.name) && Math.hypot(s.x - k.x, s.n - k.n) < 60), k.name + ' ' + k.x);
});
test('ovi on oikean rakennuksen ulkoseinässä ja sen edusta on vapaa', () => {
  for (const s of street) {
    const [x, n] = s.door, [ox, on] = s.out, near = data.buildings.filter((b) => !(b.mh > 3) && Math.hypot(b.pts[0][0] - x, b.pts[0][1] - n) < 260);
    const solid = (d, t = 0) => near.some((b) => pip(x + ox * d - on * t, n + on * d + ox * t, b.pts));
    assert.ok(solid(-0.3), s.name + ' seinä'); for (const t of [-1.2, 0, 1.2]) assert.ok(!solid(0.5, t) && !solid(2, t), s.name + ' edusta');
    assert.ok(world.walkable(...s.stop, 1.2) && world.onLand(...s.stop), s.name + ' pysähdyspaikka');
    assert.ok(Math.hypot(s.stop[0] - x, s.stop[1] - n) < 5.2, s.name);
  }
});
test('kauppakeskuksen kaupalla on toimiva kauppakeskus', () => { for (const s of GROCERY_SITES) if (s.mall) assert.ok(world.malls.some((m) => m.id === s.mall), s.name); });
test('julkisivu katsoo kadulle ja kyltti on oven yläpuolella', async () => {
  const { placeStorefront } = await import('../js/storefronts.js'), scene = new THREE.Scene();
  for (const s of street) {
    const g = placeStorefront(scene, world, s), front = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);
    assert.ok(front.x * s.out[0] - front.z * s.out[1] > 0.999, s.name);
    const sign = g.children.find((m) => m.name === 'Kaupan kyltti'); assert.ok(sign.position.y - sign.geometry.parameters.height / 2 > 2.6);
  }
});
