import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { TRAITS, traitsOf, topKmh, speedGrade, gaitSpeeds, gaitAt, foodAfter, mealPercent, rangeKm, stomachKwh, raceTarget } from '../js/breed-traits.mjs';

registerHooks({ resolve: (id, context, next) => next(id === 'three' ? new URL('../vendor/three.module.js', import.meta.url).href : id.startsWith('three/addons/') ? new URL('../vendor/addons/' + id.slice(13), import.meta.url).href : id, context) });
const { BREEDS } = await import('../js/horse.js');

test('jokaisella rodulla on oma huippunopeus ja ominaisuudet asteikolla 1–5', () => {
  assert.equal(TRAITS.length, BREEDS.length);
  for (const t of TRAITS) for (const v of [speedGrade(t), t.stomach, t.use]) assert.ok(Number.isInteger(v) && v >= 1 && v <= 5);
  assert.equal(new Set(TRAITS.map((t) => t.kmh)).size, TRAITS.length);
  const byName = (name) => traitsOf(BREEDS.findIndex((b) => b.name === name));
  assert.equal(topKmh(byName('Englannintäysiverinen')), 70); assert.equal(speedGrade(byName('Englannintäysiverinen')), 5);
  assert.equal(topKmh(byName('Shetlanninponi')), 35); assert.equal(speedGrade(byName('Shetlanninponi')), 1);
});
test('askellajit nousevat kävelystä rodun huippunopeuteen', () => {
  for (const t of TRAITS) {
    const s = gaitSpeeds(t);
    assert.ok(Math.abs(s[3] * 3.6 - t.kmh) < 1e-9);
    assert.ok(s[0] < s[1] && s[1] < s[2] && s[2] < s[3]);
    assert.deepEqual(s.map((v) => gaitAt(v, t)), ['walk', 'trot', 'canter', 'gallop']);
  }
});
test('täysi vatsa riittää toimintamatkan verran, ja iso vatsa täyttyy hitaammin', () => {
  for (const t of TRAITS) {
    const ranges = ['walk', 'trot', 'canter', 'gallop'].map((g) => { const km = rangeKm(t, g); assert.ok(Math.abs(foodAfter(100, 0, km * 1000, t, g)) < 1e-9); return km; });
    assert.ok(ranges[0] > ranges[1] && ranges[1] > ranges[2] && ranges[2] > ranges[3]);   // hiljempaa pääsee pidemmälle
    assert.ok(Math.abs(mealPercent(45, t) / 100 * stomachKwh(t) - 13.5) < 0.3);
  }
  assert.ok(foodAfter(100, 3600, 0, traitsOf(7)) === 90);
});
test('hitaampi rotu saa pidemmän tavoiteajan', () => {
  const quest = { target: 100 }, fast = traitsOf(4), slow = traitsOf(1);
  assert.ok(raceTarget(quest, { long: true, length: 2000 }, slow) > raceTarget(quest, { long: true, length: 2000 }, fast));
  assert.ok(raceTarget(quest, {}, slow) > raceTarget(quest, {}, fast));
  assert.equal(raceTarget(undefined, {}, fast), undefined);
});
