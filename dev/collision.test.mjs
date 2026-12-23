import assert from 'node:assert/strict';
import test from 'node:test';
import { createColliders, slideStep } from '../js/collision.mjs';

const box = (x0, n0, x1, n1) => [[x0, n0], [x1, n0], [x1, n1], [x0, n1]];
const turn = (pts, a, ox, on) => pts.map(([x, n]) => [ox + x * Math.cos(a) - n * Math.sin(a), on + x * Math.sin(a) + n * Math.cos(a)]);

test('väli seinään on sama talon paikasta ja kulmasta riippumatta', () => {
  for (let k = 0; k < 40; k++) {
    const a = k * 0.37, ox = k * 7.3 - 90, on = k * 3.1 - 50, c = createColliders();
    c.addPolygon(turn(box(-6, -4, 6, 4), a, ox, on));
    const at = (d) => turn([[0, 4 + d]], a, ox, on)[0];
    assert.equal(c.hits(...at(0.85), 0.9), true);
    assert.equal(c.hits(...at(0.95), 0.9), false);
    assert.equal(c.hits(ox, on, 0.9), true);
  }
});

test('kahden metrin talovälistä mahtuu läpi, puolentoista metrin välistä ei', () => {
  for (const [gap, open] of [[2, true], [1.5, false]]) {
    const c = createColliders();
    c.addPolygon(box(-10, 0, 0, 20)); c.addPolygon(box(gap, 0, gap + 10, 20));
    assert.equal(!c.hits(gap / 2, 10, 0.9), open);
  }
});

test('hevonen liukuu vinoa seinää pitkin eikä mene seinästä läpi', () => {
  const c = createColliders(), a = 0.6;
  c.addPolygon(turn(box(-30, 0, 30, 8), a, 0, 0));
  const free = (x, n) => !c.hits(x, n, 0.9);
  let x = 0, n = -6;
  for (let i = 0; i < 200; i++) { const s = slideStep(free, x, n, 0, 0.1); if (s) { x = s.x; n = s.n; } assert.ok(free(x, n)); }
  assert.ok(Math.hypot(x, n + 6) > 8);
});
