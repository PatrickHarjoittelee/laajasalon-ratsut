import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WEST_BUILDINGS, westBuilding, westStyle, westWallCells, westLandmarkLabels } from '../js/west-landmarks.mjs';
import { OPENINGS } from '../js/built.mjs';
const buildings=JSON.parse(readFileSync(new URL('./west-landmarks-fixture.json',import.meta.url)));
test('city registry footprints identify all 11 intended structures, without altering unrelated buildings',()=>{
  assert.equal(buildings.length,WEST_BUILDINGS.length);
  for(const b of buildings) {
    const s=westBuilding(b);
    assert.ok(s,b.id);
    const st=westStyle(b,{color:'x',h:b.h,floors:1},3);
    if(s.top) assert.equal(st.h+3,s.top);
    if(s.floors) assert.equal(st.floors,s.floors);
    const cells=westWallCells(st,5,{front:true});
    if(cells) for(const row of [cells.ground,cells.upper]) {
      assert.equal(row.length,5);
      assert.ok(row.every(c=>OPENINGS.includes(c)));
    }
  }
  const base={h:8};
  assert.equal(westStyle({id:9,pts:[[0,0],[1,0],[1,1]]},base,0),base);
  assert.equal(westStyle({id:-794099,pts:[[0,0],[1,0],[1,1]]},base,0),base);
});
test('new landmarks are non-interactive map annotations, never demo points',()=>{
  const labels=westLandmarkLabels({buildings});
  assert.equal(labels.filter(i=>i.overview).length,2);
  assert.ok(labels.some(i=>i.name==='Kissalaakso'));
  assert.ok(labels.every(i=>Number.isFinite(i.x)&&Number.isFinite(i.n)&&!i.type&&!i.id));
  assert.deepEqual(westLandmarkLabels({buildings,demo:true}),[]);
  assert.deepEqual(westLandmarkLabels({buildings:[]}),[]);
});
