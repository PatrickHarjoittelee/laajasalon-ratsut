import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({ resolve(specifier, context, next) {
  return specifier === 'three' ? next(new URL('../vendor/three.module.js', import.meta.url).href, context) : next(specifier, context);
}});
const { shoreMaskData } = await import('../js/water.js');
const { WATER_Y } = await import('../js/swimming.mjs');
const { makeShallows, depthFromShore, WADE_WIDTH, WADE_DEPTH, SWIM_DEPTH } = await import('../js/shallows.mjs');
const { createSplashes, hoofSplashes } = await import('../js/splash.js');

// Suora ranta: maata x < 30, vettä siitä itään
const width = 40, height = 12, step = 3;
const make = (land = 0.05) => makeShallows({ width, height, pixels: shoreMaskData(width, height, (i) => i >= 10, step), minX: 0, maxN: 36, step, groundAt: () => land });

test('vesi syvenee rannasta tasaisesti puoleen metriin ja vasta sen jälkeen uidaan', () => {
  assert.equal(depthFromShore(0), 0);
  assert.equal(depthFromShore(WADE_WIDTH / 2), WADE_DEPTH / 2);
  assert.equal(depthFromShore(WADE_WIDTH), WADE_DEPTH);
  assert.ok(SWIM_DEPTH > WADE_DEPTH && depthFromShore(WADE_WIDTH + 2) > SWIM_DEPTH);
  const s = make(), depth = (x) => WATER_Y - s.heightAt(x, 18);
  assert.ok(Math.abs(depth(33.75) - 0.25) < 0.08, 'noin 25 cm vajaan neljän metrin päässä');
  assert.ok(depth(37.4) <= SWIM_DEPTH && depth(39) > SWIM_DEPTH);
  for (let x = 32; x < 45; x += 0.25) assert.ok(depth(x + 0.25) >= depth(x) - 1e-6);
});
test('ranta laskeutuu veteen ilman pykälää, kuiva maa pysyy ennallaan', () => {
  const s = make();
  assert.equal(s.heightAt(20, 18), 0.05);
  for (let x = 24; x < 45; x += 0.05) assert.ok(Math.abs(s.heightAt(x + 0.05, 18) - s.heightAt(x, 18)) < 0.03);
});
test('piirretty pohja on sama pinta, joka kannattelee kavioita', () => {
  const s = make(), g = s.build().geometry, p = g.attributes.position, k = g.index;
  assert.ok(k.count > 0);
  for (let t = 0; t < k.count; t += 3) {
    const v = [0, 1, 2].map((q) => k.getX(t + q)), mid = (f) => v.reduce((sum, i) => sum + p[f](i), 0) / 3;
    if (mid('getX') > 31.6) assert.ok(Math.abs(mid('getY') - s.heightAt(mid('getX'), -mid('getZ'))) < 1e-4);
  }
  assert.ok(Math.max(...Array.from({ length: p.count }, (_, i) => p.getX(i))) < 30 + WADE_WIDTH + 12, 'pohja vain rannan lähellä');
});
test('kaviot roiskauttavat vettä vain matalikolla, kiitolaukassa enemmän kuin ravissa', () => {
  const horse = { hoofSpot: (i) => [i % 2 ? 0.2 : -0.2, i < 2 ? 0.8 : -0.8] };
  const drops = (v, depth) => { const s = createSplashes({ random: () => 0.5 }); const hits = hoofSplashes(s, horse, 0b0011, 0, { x: 0, n: 0, h: 1, v }, () => depth); return [hits, s.active, s]; };
  assert.deepEqual(drops(12, 0).slice(0, 2), [0, 0]);
  const trot = drops(5, 0.25), gallop = drops(16, 0.25);
  assert.equal(trot[0], 2);
  assert.ok(gallop[1] > trot[1] * 1.5);
  for (let i = 0; i < 120; i++) gallop[2].update(1 / 60);
  assert.equal(gallop[2].active, 0); assert.equal(gallop[2].group.visible, false);
});
