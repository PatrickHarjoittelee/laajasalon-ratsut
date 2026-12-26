import test from 'node:test';
import assert from 'node:assert/strict';
import { RIDER_CATALOG } from '../js/rider.mjs';
import { readFileSync } from 'node:fs';
import { OUTFIT_FIELDS, PET_CODES, packOutfit, outfitSignal, readOutfitSignal, outfitSender, outfitReceiver } from '../js/outfit-signal.mjs';
import { footSignal, readFootSignal, seatSignal } from '../js/foot-signal.mjs';
import { PETS, COLLARS } from '../js/pet-state.mjs';
import { petCoatChoices } from '../js/pet-coats.mjs';

// horse-tack tarvitsee three.js:n, joten luetaan vain sen värilistat.
const tackSource = readFileSync(new URL('../js/horse-tack.mjs', import.meta.url), 'utf8');
const colors = (name) => new Function('return ' + tackSource.match(new RegExp(name + '=Object\\.freeze\\((\\{[^}]*\\})'))[1])();
const PAD_COLORS = colors('PAD_COLORS'), BLANKET_COLORS = colors('BLANKET_COLORS');
let seed = 7;
const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32, pick = (a) => a[Math.floor(rnd() * a.length)];
const outfit = () => ({ rider: Object.fromEntries(RIDER_CATALOG.map((g) => [g.key, pick(g.options).id])),
  tack: { pad: pick(Object.keys(PAD_COLORS)), blanket: pick(['none', ...Object.keys(BLANKET_COLORS)]), saddlebag: rnd() < .5 }, pet: rnd() < .2 ? null : { id: pick(PETS).id, collar: Math.floor(rnd() * 4), coat: Math.floor(rnd() * 3) } });
const petsOf = ({ pet }) => (pet ? { active: pet.id, look: { [pet.id]: String(pet.collar) }, coats: pet.coat ? { [pet.id]: pet.coat } : {} } : { active: null, look: {}, coats: {} });

test('koko valikoima mahtuu verkkomuotoon', () => {
  assert.deepEqual(new Set(OUTFIT_FIELDS.slice(0, RIDER_CATALOG.length).map((f) => f.key)), new Set(RIDER_CATALOG.map((g) => g.key)));
  for (const f of OUTFIT_FIELDS) assert.ok(f.ids.length <= 2 ** f.bits, f.key);
  assert.equal(OUTFIT_FIELDS.reduce((s, f) => s + f.bits, 0), 48);         // lemmikki alkaa bitistä 48
  assert.ok(PET_CODES <= 256); assert.equal(COLLARS.length, 4);
  for (const p of PETS) assert.equal(petCoatChoices(p.kind, p.variant).length, 3, p.id);
  assert.deepEqual(new Set(OUTFIT_FIELDS.find((f) => f.key === 'pad').ids), new Set(Object.keys(PAD_COLORS)));
  assert.deepEqual(new Set(OUTFIT_FIELDS.find((f) => f.key === 'blanket').ids), new Set(['none', ...Object.keys(BLANKET_COLORS)]));
});
test('asu palautuu samana ratsain ja jalan, myös 32-bittisenä ja palvelimen rajoissa', () => {
  for (let i = 0; i < 400; i++) {
    const o = outfit(), next = outfitSender(rnd), read = outfitReceiver(); let got = null;
    for (let k = 0; k < 4; k++) {
      const v = outfitSignal(next(o.rider, o.tack, petsOf(o)), i % 2 === 0);
      assert.ok(Math.abs(v) < 40);
      const s = readOutfitSignal(Math.fround(v)); assert.equal(s.onFoot, i % 2 === 0);
      got = read(s) || got;
    }
    assert.deepEqual(got, o);
    assert.equal(read(readOutfitSignal(outfitSignal(next(o.rider, o.tack, petsOf(o)), false))), null);   // sama asu ei rakenna hahmoa uudelleen
  }
});
// Tunniste on 5-bittinen, joten kahden asun sekoitus voi hyvin harvoin vilahtaa. Sen pitää korjautua itsestään.
test('asun vaihdon jälkeen oikea asu on näkyvissä viimeistään kahden kierroksen päästä', () => {
  const next = outfitSender(rnd), read = outfitReceiver(); let shown = null, mixed = 0;
  for (let change = 0; change < 5000; change++) {
    const now = outfit();
    for (let i = 0; i < 8; i++) {
      const got = read(readOutfitSignal(outfitSignal(next(now.rider, now.tack, petsOf(now)), false)));
      if (got) { shown = got; try { assert.deepEqual(got, now); } catch { mixed++; } }
    }
    assert.deepEqual(shown, now, 'vaihto ' + change);
  }
  assert.ok(mixed < 50, 'sekoituksia ' + mixed + '/5000');
});
test('asupala, hevosen paikka ja talutus erottuvat toisistaan', () => {
  for (let i = 0; i < 3000; i++) {
    const o = outfit(), p = pick(packOutfit(o.rider, o.tack, petsOf(o)));
    assert.equal(readFootSignal(outfitSignal(p, false), 0, 0), null);      // myös edellinen peliversio näkee ratsastajan
    assert.ok(readFootSignal(outfitSignal(p, true), 0, 0));                // ja jalankulkijan
    assert.equal(readOutfitSignal(footSignal({ x: 0, n: 0 }, { x: rnd() * 900 - 450, n: rnd() * 900 - 450, h: rnd() * 6 })), null);
  }
  for (const v of [-36, -40, 0, 1.8, 13.9, 16.7, 16, 24, -32, undefined, Number((17.123456).toFixed(3))]) assert.equal(readOutfitSignal(v), null, String(v));
});
test('istuminen välittyy eikä sekoitu muihin viesteihin', () => {
  for (const y of [0, .42, .46, .6, 1.2]) for (const eat of [false, true]) for (const home of [false, true]) {
    const v = seatSignal({ y, eat, home });
    assert.ok(v > -40 && v < -32); assert.equal(readOutfitSignal(v), null);
    assert.deepEqual(readFootSignal(Math.fround(v), 0, 0), { leading: false, horse: null, seat: { y, eat, home } });
  }
  for (const v of [-36, -40, -20, 3]) assert.equal(readFootSignal(v, 0, 0)?.seat, undefined);
  for (let i = 0; i < 3000; i++) { const o = outfit(); for (const p of packOutfit(o.rider, o.tack, petsOf(o))) assert.equal(readFootSignal(outfitSignal(p, true), 0, 0).seat, undefined); }
});
