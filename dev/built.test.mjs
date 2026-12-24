import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { area } from '../js/geo.js';
import { GRID, SURFACES, TYPES, OPENINGS, encodeGrid, decodeGrid, surfaceAt, splitBySurface, matchHouses, houseStyle, wallCells } from '../js/built.mjs';
import { roadSurface, roadStyle, HOOF_SOUND, TILE_LENGTH } from '../js/road-surfaces.mjs';
const read = (f) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
const data = read('laajasalo.json'), built = read('rakennettu.json');

test('ruudukko säilyy pakkauksessa ja pinta löytyy myös aivan vierestä', () => {
  const cells = new Uint8Array(GRID.w * GRID.h); cells[5] = 1; cells[6] = 1; cells[7] = 4; cells[GRID.w * 9 + 3] = 2; cells[cells.length - 1] = 3;
  assert.deepEqual(decodeGrid(encodeGrid(cells)), cells);
  const at = (i, j) => [GRID.minX + (i + 0.5) * GRID.step, GRID.maxN - (j + 0.5) * GRID.step];
  assert.equal(surfaceAt(cells, ...at(7, 0)), 'dust'); assert.equal(surfaceAt(cells, ...at(4, 10)), 'pavers'); assert.equal(surfaceAt(cells, ...at(40, 40)), null);
});
test('tie vaihtaa pintaa oikeassa kohdassa eikä katkea, lyhyet aukot täyttyvät', () => {
  const road = { kind: 'path', w: 2, pts: [[0, 0], [300, 0]] };
  const parts = splitBySurface(road, (x) => (x < 100 ? 'dust' : x > 140 && x < 150 ? null : 'asphalt'));
  assert.deepEqual(parts.map((p) => p.surface), ['dust', 'asphalt']);
  assert.deepEqual(parts[0].pts[0], [0, 0]); assert.deepEqual(parts[0].pts.at(-1), parts[1].pts[0]); assert.deepEqual(parts[1].pts.at(-1), [300, 0]);
  assert.ok(Math.abs(parts[1].pts[0][0] - 100) < 8 && parts[1].pts.length === 2);
  assert.equal(splitBySurface(road, () => null)[0].surface, undefined);
});
test('kaupungin pinta voittaa, tuntematon metsäpolku on maata ja jokaisella pinnalla on kuvio ja ääni', () => {
  assert.equal(roadSurface({ kind: 'path', surface: 'dust', city: true }), 'dust');
  assert.equal(roadSurface({ kind: 'path', wild: true }), 'dirt');
  assert.equal(roadStyle('main', 'asphalt'), 'lane'); assert.equal(roadStyle('path', 'asphalt'), 'walk'); assert.equal(roadStyle('road', 'asphalt'), 'street'); assert.equal(roadStyle('minor', 'asphalt'), 'asphalt');
  for (const s of Object.keys(HOOF_SOUND)) for (const kind of ['main', 'path']) assert.ok(TILE_LENGTH[roadStyle(kind, s)], s);
});
test('valtaosa pelin taloista löytyy kaupungin rekisteristä, ja kaikki tyypit ovat edustettuina', () => {
  const known = matchHouses(data.buildings, built.houses);
  assert.ok(known.size > data.buildings.length * 0.8, `${known.size}/${data.buildings.length}`);
  const types = new Set([...known.values()].map((h) => h.type));
  for (const t of TYPES) assert.ok(types.has(t), t);
});
test('talon tyyli on järkevä ja aina sama', () => {
  const known = matchHouses(data.buildings, built.houses);
  for (const b of data.buildings) {
    const size = Math.abs(area(b.pts)), s = houseStyle(b, known.get(b), size);
    assert.ok(s.h > 1.8 && s.h < 75 && s.floors >= 1 && /^#[0-9a-f]{6}$/.test(s.color) && /^#[0-9a-f]{6}$/.test(s.roofColor), JSON.stringify([b.id, s]));
    for (const [count, front, long] of [[1, true, true], [7, false, true], [4, true, false]]) {
      const c = wallCells(s, count, { front, long, seed: b.id });
      assert.ok(c.ground.length === count && c.upper.length === count && [...c.ground, ...c.upper].every((o) => OPENINGS.includes(o)), s.type);
    }
  }
  const b = { id: 5, h: 8, pts: [] };
  assert.deepEqual(houseStyle(b, undefined, 120), houseStyle(b, undefined, 120));
  assert.equal(houseStyle(b, { type: 'kerros', facade: 2, floors: 6, year: 1985 }, 400).wall, 'tiili');
  assert.ok(houseStyle(b, { type: 'kerros', facade: 2, floors: 6, year: 1985 }, 400).h > 18);
  assert.equal(houseStyle({ ...b, hh: 1 }, { type: 'kerros', facade: 2, floors: 6, year: 1985 }, 400).h, 8);
});
