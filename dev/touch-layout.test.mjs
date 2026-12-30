import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const rule = (selector) => [...html.matchAll(new RegExp(selector.replace(/[#.]/g, '\\$&') + '\\s*\\{([^}]*)\\}', 'g'))].map((m) => m[1]).join(' ');

test('hyppy on omalla ylimmällä rivillään ja muita painikkeita suurempi', () => {
  assert.match(html, /--jump-size: calc\(var\(--button-size\) \* 1\.4\d?\)/);
  const jump = rule('#touch #tJump');
  assert.match(jump, /width: var\(--jump-size\); height: var\(--jump-size\)/);
  assert.match(jump, /--rise: calc\(2 \* var\(--button-row\)\)/);
});
test('hevosen käskypainike on vauhtinapin vieressä entisellä hyppypaikalla', () => {
  assert.match(html, /#touch #tGallop, #touch #tMount \{ --rise: var\(--button-row\); \}/);
  assert.match(html, /#touch #tMount, #touch #tAct \{ --shift: var\(--button-step\); \}/);
});
test('toimintovihje väistää painikkeita molemmissa kätisyyksissä', () => {
  assert.match(html, /body:has\(#touch\[data-steering-side="right"\]\) #prompt \{ left: auto; right: 12px; \}/);
});
test('vaakaruudussa hyppy on ulkoreunassa ja kaikki muut painikkeet välin päässä siitä', () => {
  const at = html.indexOf('@media (max-height: 480px) and (min-width: 520px) {\n    #touch {'), block = html.slice(at, html.indexOf('\n  }', at));
  assert.ok(at > 0);
  assert.match(block, /--aside: calc\(var\(--jump-size\) \+ 2\dpx\)/);
  assert.match(block, /#tJump \{[^}]*--shift: 0px/);
  assert.match(block, /#tGallop, #touch #tMenu \{ --shift: var\(--aside\)/);
  assert.match(block, /#tMount, #touch #tAct \{ --shift: calc\(var\(--aside\) \+ var\(--button-step\)\)/);
});
test('autolaukan nappi on ohjaussauvan puolella, oletuksena pois ja piilossa kisan ulkopuolella', () => {
  assert.match(html, /<button type="button" class="btn" id="tAuto"[^>]*aria-pressed="false" hidden>/);
  assert.match(rule('#touch #tAuto'), /inset-inline-end: auto; inset-inline-start:/);
  assert.doesNotMatch(rule('#touch #tAuto'), /(?<!-)direction:/);   // oma suunta kääntäisi napin väärälle puolelle
});
