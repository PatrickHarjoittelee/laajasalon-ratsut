import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SAARI_T, saariJunction, saariShoulder } from '../js/saari-junction.mjs';

const data = JSON.parse(readFileSync(new URL('../data/laajasalo.json', import.meta.url), 'utf8'));
const dist = ([x, n], [a, b]) => Math.hypot(x - a, n - b);
const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

test('Saari preview clips only the two matching asphalt roads with the original widths', () => {
  const shape = saariJunction(data.roads);
  assert.ok(shape);
  assert.equal(shape.trims.size, 2);
  assert.deepEqual(shape.arms.map(a => a.half * 2).sort(), [4.5, 6.5, 6.5]);
  for (const [original, remaining] of shape.trims) {
    assert.ok(original.pts.some(p => dist(p, SAARI_T) < .02));
    assert.ok(remaining.every(road => road.w === original.w && road.pts.every(p => dist(p, SAARI_T) > .02)));
  }
  for (const a of shape.arms) assert.ok(Math.abs(dist(a.r, a.l) - a.half * 2) < 1e-10);
  assert.equal(saariJunction(data.roads.slice(0, 3)), null);
});

test('Saari outline is simple and the shoulder does not extend across any entrance', () => {
  const { rim } = saariJunction(data.roads);
  const extended = saariShoulder(rim);
  for (let i = 0; i < rim.length; i++) {
    const next = (i + 1) % rim.length;
    const a = rim[i].p, b = rim[next].p;
    const d = dist(a, extended[i]);
    if (rim[i].cut) assert.equal(d, 0);
    else assert.ok(d >= .299 && d < .465 && cross(a, b, extended[i]) <= 1e-10);
    for (let j = i + 2; j < rim.length; j++) {
      const k = (j + 1) % rim.length;
      if (k === i) continue;
      const c = rim[j].p, e = rim[k].p;
      assert.ok(cross(a, b, c) * cross(a, b, e) >= 0 || cross(c, e, a) * cross(c, e, b) >= 0);
    }
  }
});
