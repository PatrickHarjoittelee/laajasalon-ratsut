import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { HOOF_TIMBRE, STRIKE_VARIANTS, HOOF_FILE, HOOF_SLOT, HOOF_SLOTS, hoofStrike } from '../js/hoof-sound.mjs';
const RATE = 44100;
const energy = (d, a, b) => { let e = 0; for (let i = Math.round(a * RATE); i < Math.min(d.length, b * RATE); i++) e += d[i] * d[i]; return e; };
const crossings = (d) => { let n = 0; const end = .05 * RATE; for (let i = 1; i < end; i++) if (d[i] * d[i - 1] < 0) n++; return n / .05 / 2; };

test('isku on lyhyt, puhdas ja päättyy hiljaisuuteen', () => {
  for (const surface of Object.keys(HOOF_TIMBRE)) for (let v = 0; v < STRIKE_VARIANTS; v++) {
    const d = hoofStrike(surface, v, RATE);
    assert.ok(d.every(Number.isFinite) && Math.max(...d.map(Math.abs)) <= 1.0001);
    assert.ok(Math.abs(d[0]) < .01 && Math.abs(d.at(-1)) < .001);
    assert.ok(energy(d, 0, .1) / energy(d, 0, 1) > .93, surface);
  }
});
test('kova alusta kopisee kirkkaammin kuin nurmi, eikä kumpikaan sihise kuin virveli', () => {
  const f = Object.fromEntries(Object.keys(HOOF_TIMBRE).map((s) => [s, crossings(hoofStrike(s, 1, RATE))]));
  assert.ok(f.asphalt > 2 * f.grass, JSON.stringify(f));
  assert.ok(f.asphalt < 1400, JSON.stringify(f));
});
test('variaatiot eroavat toisistaan mutta ovat toistettavia', () => {
  assert.deepEqual(hoofStrike('dirt', 2, RATE), hoofStrike('dirt', 2, RATE));
  assert.notDeepEqual(hoofStrike('dirt', 2, RATE), hoofStrike('dirt', 3, RATE));
});
test('kaviotallenteen jokaisessa lohkossa on terävä isku alussa ja hiljainen loppu', () => {
  const wav = readFileSync(new URL('../' + HOOF_FILE, import.meta.url));
  const rate = wav.readUInt32LE(24), at = wav.indexOf('data') + 8, size = Math.round(HOOF_SLOT * rate);
  assert.equal((wav.length - at) / 2, size * HOOF_SLOTS);
  for (let s = 0; s < HOOF_SLOTS; s++) {
    let first = 0, last = 0;
    for (let i = 0; i < size; i++) { const v = Math.abs(wav.readInt16LE(at + (s * size + i) * 2)) / 32768; if (i < rate * .04) first = Math.max(first, v); if (i > size - rate * .008) last = Math.max(last, v); }
    assert.ok(first > .8 && last < .02, `${s}: ${first} ${last}`);
  }
});
