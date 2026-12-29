import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS_XP, MAX_LEVEL, TITLES, GEAR_SLOTS, UNLOCKS, DAILY_CAP, XP, levelOf, levelProgress, normalizeXp, addXp, addMetres, ownGear, normalizeGear, speedReach, energyThrift, turnBoost } from '../js/experience.mjs';
import { packGear, gearSignal, readGearSignal } from '../js/gear-signal.mjs';
import { readHomeSignal, homeSignal, packHome } from '../js/home-signal.mjs';
import { readFootSignal, footSignal, seatSignal } from '../js/foot-signal.mjs';
import { readOutfitSignal, outfitSignal, packOutfit } from '../js/outfit-signal.mjs';
import { TRAITS, raceTarget } from '../js/breed-traits.mjs';
import { energyAfterMovement } from '../js/stamina.mjs';

test('jokainen taso toisesta alkaen avaa näkyvän varusteen', () => {
  assert.equal(TITLES.length, MAX_LEVEL);
  for (let l = 2; l <= MAX_LEVEL; l++) { assert.ok(LEVELS_XP[l - 1] > LEVELS_XP[l - 2]); assert.ok(UNLOCKS.some((u) => u.level === l), 'taso ' + l); }
  for (const u of UNLOCKS) assert.ok(GEAR_SLOTS[u.slot].includes(u.value));
});
test('taso nousee rajalla ja kertoo mitä avautui, myös kahden tason hypyssä', () => {
  const xp = normalizeXp(null, {});
  assert.equal(addXp(xp, 39, '2026-01-01').level, null);
  assert.deepEqual(addXp(xp, 1, '2026-01-01').unlocked.map((u) => u.value), ['boots']);
  assert.deepEqual(addXp(xp, 210, '2026-01-01').unlocked.map((u) => u.level), [3, 4]);
  assert.equal(levelProgress({ total: 99999 }).share, 1); assert.equal(levelOf({ total: NaN }), 1);
});
test('päiväkatto pitää, eikä kellon siirto taaksepäin avaa sitä', () => {
  const xp = normalizeXp(null, {});
  for (let i = 0; i < 50; i++) addXp(xp, XP.care, '2026-01-02', 'care');
  assert.equal(xp.total, DAILY_CAP.care);
  assert.equal(addXp(xp, 5, '2026-01-01', 'care').gain, 0);
  assert.equal(addXp(xp, 5, '2026-01-03', 'care').gain, 5);
  for (let i = 0; i < 100000; i++) addMetres(xp, .2, '2026-01-03');
  assert.equal(xp.total, DAILY_CAP.care + 5 + DAILY_CAP.ride);
});
test('vanha tallennus saa hyvityksen kerran, ja rikkinäinen tallennus siistitään', () => {
  const S = { quests: { progress: { a: 'done', b: 'hunting' }, best: { x: 90 } }, found: ['p', 'q'], shoes: [1] };
  const xp = normalizeXp(undefined, S);
  assert.equal(xp.total, XP.quest + 2 * XP.place + XP.shoe + XP.record);
  assert.deepEqual(normalizeXp(JSON.parse(JSON.stringify(xp)), S).total, xp.total);
  assert.equal(normalizeXp({ total: -5, used: 3, metres: 'x' }, S).total, 0);
});
test('varuste vaatii tason', () => {
  assert.equal(ownGear({ outer: 'master', whip: 'black' }, 3).outer, 'none');
  assert.equal(ownGear({ outer: 'master', whip: 'black' }, 3).whip, 'black');
  assert.equal(ownGear({ outer: 'master' }, 10).outer, 'master');
  assert.equal(normalizeGear({ outer: 'toString' }).outer, 'none');
});
test('kokenut saa enemmän irti, mutta rodun huippunopeus ei ylity', () => {
  assert.equal(speedReach(10), 1);
  for (let l = 1; l < 10; l++) { assert.ok(speedReach(l) < speedReach(l + 1)); assert.ok(energyThrift(l) > energyThrift(l + 1)); assert.ok(turnBoost(l) < turnBoost(l + 1)); }
  const c = { long: true, length: 2500 };
  assert.ok(raceTarget({}, c, TRAITS[0], speedReach(1)) > raceTarget({}, c, TRAITS[0]));   // aloittelijan aikaraja on reilu
  assert.ok(energyAfterMovement(80, 60, 12, { thrift: energyThrift(10) }) > energyAfterMovement(80, 60, 12));
});
test('taso ja varusteet kulkevat verkossa eivätkä sekoitu muihin viesteihin', () => {
  const values = Object.values(GEAR_SLOTS), slots = Object.keys(GEAR_SLOTS);
  const all = values.reduce((list, options, i) => list.flatMap((g) => options.map((v) => ({ ...g, [slots[i]]: v }))), [{}]);
  const seen = new Set();
  for (const gear of all) for (let level = 1; level <= MAX_LEVEL; level++) for (const onFoot of [false, true]) {
    const v = gearSignal(level, gear, onFoot), got = readGearSignal(Math.fround(v));
    assert.ok(Math.abs(v) < 40);
    assert.deepEqual([got.level, got.gear, got.onFoot], [level, gear, onFoot]);
    assert.equal(readHomeSignal(v), null); assert.equal(readOutfitSignal(v), null);
    const old = readFootSignal(v, 0, 0);                 // edellinen peliversio: ratsain tai jalan, ei talutusta eikä istumista
    if (onFoot) { assert.equal(old.leading, false); assert.equal(old.seat, undefined); } else assert.equal(old, null);
    seen.add(packGear(level, gear));
  }
  assert.equal(seen.size, all.length * MAX_LEVEL);
  for (const foot of [true, false]) for (const p of packHome({ x: 1234.5, n: -321.25, sx: 1240, sn: -330 })) assert.equal(readGearSignal(homeSignal(p, foot)), null);
  for (const foot of [true, false]) for (const p of packOutfit({}, {}, null)) assert.equal(readGearSignal(outfitSignal(p, foot)), null);
  for (let y = 0; y < 2.5; y += .01) for (const eat of [false, true]) assert.equal(readGearSignal(seatSignal({ y, eat, home: true })), null);
  for (const v of [0, 5, 20, -16.3, -36, -40, NaN, footSignal({ x: 0, n: 0 }, { x: 20, n: 9, h: 1 })]) assert.equal(readGearSignal(v), null);
});
