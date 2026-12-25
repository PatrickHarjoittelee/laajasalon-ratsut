import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextSpeed, speedButtonState, syncSpeedButton } from '../js/speed-button.mjs';

test('four riding selections cycle with unique shades, icons, and names', () => {
  let gait = 0;
  const states = [];
  for (let i = 0; i < 4; i++) {
    states.push(speedButtonState(gait));
    gait = nextSpeed(gait).gait;
  }
  assert.equal(gait, 0);
  assert.deepEqual(states.map(s => s.label), ['Kävely', 'Ravi', 'Laukka', 'Kiitolaukka']);
  assert.deepEqual(states.map(s => s.icon), [0, 1, 2, 3]);
  assert.equal(new Set(states.map(s => s.shade)).size, 4);
  assert.equal(new Set(states.map(s => s.short)).size, 4);
});
test('walking and running toggle independently of the mounted selection', () => {
  for (let gait = 0; gait < 4; gait++) {
    const initial = { gait, fast: gait !== 0 };
    const toggled = nextSpeed(initial.gait, initial.fast);
    assert.deepEqual(toggled, { gait, fast: !initial.fast });
    assert.deepEqual(nextSpeed(toggled.gait, toggled.fast), initial);
    assert.equal(speedButtonState(gait, false).label, 'Kävely');
    assert.equal(speedButtonState(gait, true).label, 'Juoksu');
    assert.equal(speedButtonState(gait).icon, gait);
  }
});
test('button synchronizes visible text, accessible label, icon and shade including remount', () => {
  const store = {};
  const name = {};
  const button = {
    dataset: {},
    setAttribute: (key, value) => store[key] = value,
    querySelector: key => key === '.ic' ? { style: { setProperty: (k,v) => store[k] = v } } : name,
  };
  for (const [gait, fast] of [[1,null],[2,null],[3,null],[3,true],[3,false],[3,null],[0,null]]) {
    const s = syncSpeedButton(button, gait, fast);
    assert.equal(button.dataset.speed, s.shade);
    assert.equal(store['aria-label'], 'Vauhti: ' + s.label);
    assert.equal(store['--i'], s.icon);
    assert.equal(name.textContent, s.short);
  }
});
test('all four speed colors provide legible white text and initial state matches markup', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (let gait = 0; gait < 4; gait++) {
    const s = speedButtonState(gait);
    const color = html.match(new RegExp('#tGallop\\[data-speed="' + s.shade + '"\\] \\{ background: #(\\w{6});'))?.[1];
    assert.ok(color, s.shade);
    const srgb = color.match(/../g).map(h => parseInt(h,16)/255);
    const lin = srgb.map(c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4);
    assert.ok(1.05/(lin[0]*.2126 + lin[1]*.7152 + lin[2]*.0722 + .05) >= 4.5, color);
  }
  assert.match(html, /id="tGallop" role="button" data-speed="trot" aria-label="Vauhti: Ravi"/);
  assert.match(html, /class="speed-name" aria-hidden="true">Ravi</);
});
