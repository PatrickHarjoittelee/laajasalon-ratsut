import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({ resolve(specifier, context, next) {
  return specifier === 'three' ? next(new URL('../vendor/three.module.js', import.meta.url).href, context) : next(specifier, context);
}});
const { WATER_Y, sinkStep, swimY } = await import('../js/swimming.mjs');

test('uidessa rungon keskikohta on tasan vedenpinnassa', () => {
  let sink = 0;
  for (let i = 0; i < 240; i++) sink = sinkStep(sink, true, 1 / 60);
  assert.ok(Math.abs(swimY(0.1, 1.2, sink) + 1.2 - WATER_Y) < 1e-3);
});
test('kuivalla maalla korkeus ei muutu ja siirtymä on sulava', () => {
  assert.equal(swimY(3.4, 1.2, 0), 3.4);
  assert.equal(swimY(3.4, 1.2, undefined), 3.4);
  let sink = 0, prev = 1;
  for (let i = 0; i < 60; i++) { sink = sinkStep(sink, true, 1 / 60); const y = swimY(1, 1.2, sink); assert.ok(y < prev && prev - y < 0.3); prev = y; }
});
