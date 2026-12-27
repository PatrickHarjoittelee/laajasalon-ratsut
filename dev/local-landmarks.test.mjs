import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DOG_PARKS, dogParkSpots } from '../js/local-landmarks.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../data/laajasalo.json',import.meta.url)));
assert.equal(dogParkSpots(data).length,6);
assert.equal(new Set(DOG_PARKS.flatMap(p=>p.osm)).size,8);
for(const p of DOG_PARKS) {
  assert(p.name.includes('koira-aitaus'));
  for(const poly of p.polys) {
    assert(poly.length>=3);
    for(const [x,n] of poly) assert(Math.hypot(x-p.x,n-p.n)<160);
  }
}
assert.deepEqual(dogParkSpots({demo:true}),[]);
console.log('Local real-map landmarks OK');
