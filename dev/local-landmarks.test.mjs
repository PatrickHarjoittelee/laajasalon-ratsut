import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DOG_PARKS, ALEPA, alepaSpots, dogParkSpots } from '../js/local-landmarks.mjs';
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
assert.deepEqual(alepaSpots({demo:true,kiosks:data.kiosks}),[]);
assert.equal(alepaSpots(data).length,3);
assert.deepEqual(alepaSpots(data).map(p=>p.name), ALEPA.map(p=>p.name));
for(const p of alepaSpots(data)) assert(data.kiosks.some(k=>k.x===p.x && k.n===p.n));
assert.equal(alepaSpots({kiosks:[]}).length,3);
assert.equal(alepaSpots({kiosks:[{name:'Alepa',x:ALEPA[0].x+1,n:ALEPA[0].n}]}).length,3);
console.log('Local real-map landmarks OK');
