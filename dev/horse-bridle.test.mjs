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
const { Color } = await import('../vendor/three.module.js');
const { createHorse, BREEDS } = await import('../js/horse.js');
const { headPoint } = await import('../js/horse-head.mjs');

function leatherOnHead(horse) {
  const mesh = horse.body.getObjectByName('Hevosen pää').children[0];
  const leather = new Color('#432c21');
  const { position: p, color: c } = mesh.geometry.attributes;
  const points = [];
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(c.getX(i) - leather.r) < 1e-6 && Math.abs(c.getY(i) - leather.g) < 1e-6 && Math.abs(c.getZ(i) - leather.b) < 1e-6) {
      points.push([p.getX(i), p.getY(i), p.getZ(i)]);
    }
  }
  return points;
}

test('cheekpieces pass below both eyes and over the poll behind the ears on every breed', () => {
  for (const [look, b] of BREEDS.entries()) {
    const leather = leatherOnHead(createHorse({ look }));
    const [, eyeY, eyeZ] = headPoint(b, -.105, .99);
    for (const side of [-1, 1]) {
      // Inspect every leather vertex alongside the eye in side profile, including
      // a generous margin for the eye oval and lashes, not just curve control points.
      const besideEye = leather.filter(([x, , z]) => x * side > 0 && Math.abs(z - eyeZ) < .058);
      assert.ok(besideEye.length >= 12, `${b.name}: the cheekpiece must be visible beside the eye`);
      assert.ok(besideEye.every(([, y]) => y < eyeY - b.hh * .145), `${b.name}: leather too close to the eye`);
    }
    const crown = leather.filter(([x, , z]) => Math.abs(x) < b.hw * .15 && z < 0);
    assert.ok(crown.length >= 8, `${b.name}: both cheekpieces must connect across the poll`);
    assert.ok(crown.every(([, , z]) => z < -.285 * b.hl - b.ear * .42), `${b.name}: crownpiece crosses the ear bases`);
  }
  assert.equal(leatherOnHead(createHorse({ withRider: false })).length, 0);
});
