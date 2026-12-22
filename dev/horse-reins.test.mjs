import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';

registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return next(new URL('../vendor/three.module.js', import.meta.url).href, context);
  if (specifier.startsWith('three/addons/')) {
    return next(new URL('../vendor/addons/' + specifier.slice('three/addons/'.length), import.meta.url).href, context);
  }
  return next(specifier, context);
}});
const { Vector3 } = await import('three');
const { createHorse, BREEDS } = await import('../js/horse.js');
const { headPoint } = await import('../js/horse-head.mjs');

test('both reins stay attached to the animated hands and bit across breeds, gaits and the jump', () => {
  for (let look = 0; look < BREEDS.length; look++) {
    for (const body of ['girl', 'boy']) {
      const horse = createHorse({ look, riderLook: { body } });
      const head = horse.group.getObjectByName('Hevosen pää');
      const rider = horse.group.getObjectByName('Ratsastaja');
      const mesh = horse.group.getObjectByName('Ohjakset');
      const positions = mesh.geometry.getAttribute('position');
      const stride = positions.count / 2;
      for (const [speed, air, vy] of [[0, 0, 0], [8, 0, 0], [17, 0, 0], [14, 1, 6], [14, 1, -6]]) {
        for (let f = 0; f < 20; f++) horse.animate(speed, 1 / 60, air, vy);
        for (const [i, sign] of [-1, 1].entries()) {
          const hand = new Vector3(sign * .35 * (body === 'boy' ? .52 / .46 : 1), 2.126, .476);
          const bit = new Vector3(...headPoint(BREEDS[look], .392, sign * 1.99)).add(new Vector3(sign * .013, 0, -.006));
          for (const [j, anchor, point] of [[i * stride, rider, hand], [(i+1) * stride - 4, head, bit]]) {
            const center = new Vector3();
            for (let k = j; k < j + 4; k++) center.add(new Vector3().fromBufferAttribute(positions, k));
            const expected = horse.body.worldToLocal(anchor.localToWorld(point));
            assert.ok(center.multiplyScalar(.25).distanceTo(expected) < 1e-6);
          }
        }
        assert.ok(positions.array.every(Number.isFinite));
      }
    }
  }
  assert.equal(createHorse({ withRider: false }).group.getObjectByName('Ohjakset'), undefined);
});
