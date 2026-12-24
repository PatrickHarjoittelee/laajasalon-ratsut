import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lampRoadIndex } from '../js/street-lamps.mjs';
import { readFileSync } from 'node:fs';
test('ajotien valaisin osoittaa ajoradalle; erillinen kävelytie pitää oman valaisimensa', () => {
  const find = lampRoadIndex([{kind:'road',w:6.5,pts:[[0,0],[60,0]]},{kind:'path',w:2.4,pts:[[0,8],[60,8]]}]);
  assert.deepEqual(find(20,4), {kind:'road',dx:0,dn:-1});
  assert.deepEqual(find(20,-4), {kind:'road',dx:0,dn:1});
  assert.equal(find(20,8), null);
  assert.equal(find(20,100), null);
});
test('Laajasalon kartalla tunnistuu sekä ajotie- että kävelyvalaisimia', () => {
  const d=JSON.parse(readFileSync(new URL('../data/laajasalo.json', import.meta.url))), find=lampRoadIndex(d.roads);
  let road=0, walk=0;
  for (const [x,n] of d.lamps) { const r=find(x,n); if (!r) walk++; else {road++; assert.ok(Math.abs(Math.hypot(r.dx,r.dn)-1)<1e-6);}}
  assert.ok(road>20 && walk>20, `road ${road}, walk ${walk}`);
});
