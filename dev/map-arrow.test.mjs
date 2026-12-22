import test from 'node:test';
import assert from 'node:assert/strict';
import { drawHeadingArrow } from '../js/map-arrow.mjs';

test('map arrow tip faces the same way as the horse at cardinal and diagonal headings', () => {
  const cases = [
    [0, 0, 1], [Math.PI / 2, 1, 0], [Math.PI, 0, -1],
    [-Math.PI / 2, -1, 0], [Math.PI / 4, Math.SQRT1_2, Math.SQRT1_2],
    [Math.PI * 7 / 4, -Math.SQRT1_2, Math.SQRT1_2],
  ];
  for (const [heading, east, south] of cases) {
    let angle, tip;
    const c = {
      save() {}, restore() {}, translate() {},
      rotate(a) { angle = a; },
      beginPath() {}, moveTo(x, y) { tip = [x, y]; },
      lineTo() {}, closePath() {}, stroke() {}, fill() {},
    };
    drawHeadingArrow(c, 20, 40, heading, 14, 10, 11, 5, 2.5);
    const [x, y] = tip;
    const length = Math.hypot(x, y);
    const dx = (x * Math.cos(angle) - y * Math.sin(angle)) / length;
    const dy = (x * Math.sin(angle) + y * Math.cos(angle)) / length;
    assert.ok(Math.abs(dx - east) < 1e-10 && Math.abs(dy - south) < 1e-10,
      `heading ${heading}: expected (${east}, ${south}), got (${dx}, ${dy})`);
  }
});
