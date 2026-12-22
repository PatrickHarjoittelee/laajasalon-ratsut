import test from 'node:test';
import assert from 'node:assert/strict';
import { FRONT_LENGTHS, HIND_LENGTHS, groundFoot, legPose } from '../js/horse-gait.mjs';
const idle = { z: 0, lift: 0 };
const defaults = { walk: 0, trot: 0, canter: 0, gallop: 0 };
const near = (a, b, tol = .01) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

function joints(front, pose) {
  let d = 0, z = 0, a = 0;
  return (front ? FRONT_LENGTHS : HIND_LENGTHS).map((l, i) => {
    a += [pose.upper, pose.knee, pose.hock][i];
    d += l * Math.cos(a);
    z -= l * Math.sin(a);
    return { d, z };
  });
}
test('standing rear legs have a forward stifle, a rearward hock and flat hooves', () => {
  const pose = legPose(false, idle);
  const [stifle, hock, ankle] = joints(false, pose);
  assert.ok(stifle.z > 0 && hock.z < 0 && hock.d > stifle.d);
  near(ankle.d, 1);
  near(pose.upper + pose.knee + pose.hock + pose.hoof, 0);
});

test('quarter phases keep distinct gaits, level stance and opposite bend directions', () => {
  for (const gait of Object.keys(defaults)) {
    const w = { ...defaults, [gait]: 1 };
    for (const reverse of [false, true]) {
      for (let i = 0; i < 4; i++) {
        const front = i < 2;
        for (let k = 0; k < 64; k++) {
          const foot = groundFoot(k * Math.PI / 32, i, w, 1, reverse);
          const p = legPose(front, foot);
          assert.ok(Object.values(p).every(Number.isFinite));
          assert.ok(p.knee > 0);
          assert.ok(front ? p.hock === 0 : p.hock < 0 && p.upper < 0);
          const ankle = joints(front, p).at(-1);
          if (!foot.lift) near(ankle.d, 1, .045);
          else assert.ok(ankle.d < 1.001);
        }
      }
    }
  }
  const trot = { ...defaults, trot: 1 };
  const contact = i => groundFoot(.23, i, trot, 1, false);
  assert.deepEqual(contact(0), contact(3));
  assert.deepEqual(contact(1), contact(2));
  assert.notDeepEqual(contact(0), contact(1));
});

test('jump trails the hind hooves on push-off, collects them at the apex, then extends downward', () => {
  const [push, apex, land] = [6, 0, -6].map(v => legPose(false, idle, 1, v));
  const [a, b, c] = [push, apex, land].map(p => joints(false, p).at(-1));
  assert.ok(a.z < 0 && b.z > 0 && b.d < a.d && c.d > b.d);
  assert.ok(apex.hock < push.hock && apex.hock < land.hock);
  const frontUp = joints(true, legPose(true, idle, 1, 0)).at(-1);
  const frontDown = joints(true, legPose(true, idle, 1, -6)).at(-1);
  assert.ok(frontDown.d > frontUp.d && frontDown.z > frontUp.z);
});
