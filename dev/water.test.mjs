import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';

registerHooks({ resolve(specifier, context, next) {
  return specifier === 'three' ? next(new URL('../vendor/three.module.js', import.meta.url).href, context) : next(specifier, context);
}});
const { shoreMaskData, makeWater } = await import('../js/water.js');

test('shoreline mask keeps land dry and darkens water with distance', () => {
  const w = 36, h = 15, bytes = shoreMaskData(w, h, (x) => x >= 4, 3);
  const channel = (x, y, c) => bytes[2 * (y * w + x) + c];
  assert.equal(bytes.length, w * h * 2);
  assert.equal(channel(3, 5, 0), 0);
  assert.equal(channel(4, 5, 0), 255);
  assert.ok(channel(4, 5, 1) < channel(8, 5, 1));
  assert.equal(channel(17, 5, 1), 255);
});

test('same data texture is used by water material and terrain, with a mobile shader variant', () => {
  const water = makeWater({ width: 3, height: 7, isWater: () => true, minX: -4, maxN: 12, metersPerPixel: 3, lite: true });
  assert.equal(water.mask, water.material.uniforms.shoreMap.value);
  assert.equal(water.material.defines.WATER_LITE, 1);
  assert.equal(water.material.fog, true);
  water.update(42, null, 0.3);
  assert.equal(water.material.uniforms.elapsed.value, 42);
  assert.equal(water.material.uniforms.daylight.value, 0.3);
});

test('a small inland pond is fully masked as water but has no open-sea pixels', () => {
  const w = 20, h = 20;
  const bytes = shoreMaskData(w, h, (x,y) => x >= 8 && x <= 12 && y >= 7 && y <= 13, 3);
  assert.equal(bytes[0], 0);
  assert.equal(bytes[2 * (10*w+10)], 255);
  assert.ok(bytes[2 * (10*w+10) + 1] < 128);
});
