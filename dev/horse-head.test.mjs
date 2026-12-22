import test from 'node:test';
import assert from 'node:assert/strict';
import { HEAD_MIN_Z, HEAD_MAX_Z, headSection, headPoint, faceMarkWeight } from '../js/horse-head.mjs';

const breed = { hw: .33, hh: .40, hl: .72, hA: .38 };
test('the nose is part of the continuous profile, with a narrower muzzle and a small lower lip', () => {
  let prevTop = Infinity;
  for (let z = -.28; z < HEAD_MAX_Z; z += .005) {
    const [width, top, bottom] = headSection(z);
    assert.ok(width >= 0 && top >= bottom && top <= prevTop + .00001);
    prevTop = top;
  }
  assert.ok(headSection(-.20)[0] > headSection(.40)[0] * 1.5);
  assert.ok(headSection(.49)[2] < headSection(.39)[2]);
  assert.ok(headSection(.55)[2] > headSection(.49)[2]);
  for (const z of [HEAD_MIN_Z, HEAD_MAX_Z]) {
    const [width, top, bottom] = headSection(z);
    assert.equal(width, 0);
    assert.equal(top, bottom);
  }
});
test('cheeks are symmetric and marks remain distinct on the surface', () => {
  const lower = headPoint(breed, -.20, 2.03);
  const upper = headPoint(breed, -.20, Math.PI - 2.03);
  assert.ok(lower[0] > upper[0]);
  for (const z of [-.3, -.20, .06, .4, .61]) {
    const a = headPoint(breed, z, .97), b = headPoint(breed, z, -.97);
    assert.deepEqual(a, [-b[0], b[1], b[2]]);
  }
  assert.equal(faceMarkWeight(0, -.18, 0), 0);
  assert.equal(faceMarkWeight(1, -.18, 0), 1);
  assert.equal(faceMarkWeight(1, .32, 0), 0);
  assert.ok(faceMarkWeight(2, .22, 0) > .95);
  assert.ok(faceMarkWeight(3, .22, .45) > faceMarkWeight(2, .22, .45));
});
