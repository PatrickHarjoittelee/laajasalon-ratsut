import assert from 'node:assert/strict';
import test from 'node:test';
import { isExhausted, RECOVERED } from '../js/stamina.mjs';

test('hevonen uupuu nollassa ja suostuu taas vasta levättyään', () => {
  assert.equal(isExhausted(0.5), false);
  assert.equal(isExhausted(0), true);
  assert.equal(isExhausted(RECOVERED - 0.1, true), true);
  assert.equal(isExhausted(RECOVERED, true), false);
});
