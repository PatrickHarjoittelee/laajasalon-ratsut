import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bindTouchLayout, normalizeSteeringSide } from '../js/touch-controls.mjs';

function fixture(side, width = 130) {
  const panel = { dataset: {} }, touch = { x: 0, y: 0 };
  const handlers = {}, knob = { style: {} };
  const stick = {
    captured: null,
    querySelector: () => knob,
    getBoundingClientRect: () => ({
      width, height: width, top: 420,
      left: panel.dataset.steeringSide === 'right' ? 390 - width - 22 : 22,
    }),
    addEventListener(type, cb) { handlers[type] = cb; },
    setPointerCapture(id) { this.captured = id; },
    hasPointerCapture(id) { return this.captured === id; },
    releasePointerCapture(id) { assert.equal(this.captured, id); this.captured = null; },
  };
  panel.querySelector = () => stick;
  const layout = bindTouchLayout(panel, touch, side);
  const event = (type, dx, dy, id = 1) => {
    const r = stick.getBoundingClientRect();
    handlers[type]({ pointerId: id, clientX: r.left + width / 2 + dx, clientY: r.top + width / 2 + dy });
  };
  return { panel, touch, stick, knob, layout, event };
}

test('older, missing and corrupt preferences default to the old left-side controls; saved right side loads', () => {
  for (const value of [undefined, null, '', true, 'bad', 'left']) {
    assert.equal(normalizeSteeringSide(value), 'left');
    assert.equal(fixture(value).panel.dataset.steeringSide, 'left');
  }
  assert.equal(fixture(JSON.parse(JSON.stringify({ steeringSide: 'right' })).steeringSide).panel.dataset.steeringSide, 'right');
});

test('same physical swipe has same movement and steering in both layouts and on smaller screens', () => {
  for (const side of ['left', 'right']) for (const width of [100, 130]) {
    const { touch, event } = fixture(side, width);
    event('pointerdown', width * 25 / 130, -width * 50 / 130);
    assert.ok(Math.abs(touch.x - .5) < 1e-10);
    assert.ok(Math.abs(touch.y + 1) < 1e-10);
    event('pointermove', -width, width);
    assert.deepEqual(touch, { x: -1, y: 1 });
    event('pointerup', 0, 0);
    assert.deepEqual(touch, { x: 0, y: 0 });
  }
});

test('switching layouts resets active steering, clears capture, and allows a new gesture on opposite side', () => {
  const { touch, event, panel, layout, stick, knob } = fixture('left');
  event('pointerdown', 50, -50, 1);
  assert.deepEqual(touch, { x: 1, y: -1 });
  assert.equal(stick.captured, 1);
  event('pointerdown', 0, 0, 2); // secondary finger cannot replace steering pointer
  assert.equal(stick.captured, 1);
  event('pointercancel', 0, 0, 2);
  assert.deepEqual(touch, { x: 1, y: -1 });
  assert.equal(layout.setSide('right'), 'right');
  assert.equal(panel.dataset.steeringSide, 'right');
  assert.equal(stick.captured, null);
  assert.deepEqual(touch, { x: 0, y: 0 });
  assert.equal(knob.style.transform, '');
  event('pointermove', -50, 0, 1);
  assert.deepEqual(touch, { x: 0, y: 0 });
  event('pointerdown', -50, -25, 3);
  assert.deepEqual(touch, { x: -1, y: -.5 });
  event('lostpointercapture', 0, 0, 3);
  assert.deepEqual(touch, { x: 0, y: 0 });
});

test('all lower controls participate in the mirrored CSS layout and gear setting saves the preference', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.match(html, /#touch\[data-steering-side="right"\]\s*\{\s*direction: rtl;/);
  assert.match(html, /#touch \.btn\s*\{[\s\S]*?inset-inline-end:/);
  assert.match(html, /#stick\s*\{[^}]*inset-inline-start:/);
  for (const id of ['tGallop', 'tJump', 'tAct', 'tMount', 'tMenu']) {
    const tag = html.match(new RegExp('<div class="btn" id="' + id + '"[^>]*>'))?.[0];
    assert.ok(tag, id);
    assert.doesNotMatch(tag, /(?:left|right):/);
  }
  assert.match(js, /S\.steeringSide = normalizeSteeringSide\(S\.steeringSide\)/);
  assert.match(js, /bindTouchLayout\(\$\('#touch'\), touch, S\.steeringSide\)/);
  assert.match(js, /run: \(\) => \{ S\.steeringSide = touchLayout\.setSide\(S\.steeringSide === 'right' \? 'left' : 'right'\); save\(\); \}/);
});
