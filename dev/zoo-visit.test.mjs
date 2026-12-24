import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pip, project } from '../js/geo.js';
import { buyZooTicket, makeZooVisit, ZOO_TICKET_PRICE } from '../js/zoo-visit.mjs';
const land = JSON.parse(readFileSync(new URL('../data/west/land-00.json', import.meta.url))).land;
const onLand = (x, n) => land.some(p => pip(x, n, p));
const world = { onLand, isSea: (x, n) => !onLand(x, n), findFree: (x, n) => onLand(x, n) ? { x, n } : null };
const inside = project(60.17640, 24.98284), outside = project(60.1769741, 24.9828819);
test('zoo ticket costs exactly 15 game coins, persists after reload, and never charges twice', () => {
  const z = makeZooVisit(world), save = { coins: 14 };
  assert.equal(ZOO_TICKET_PRICE, 15);
  assert.ok(!z.allows(outside, inside.x, inside.n, save));
  assert.ok(z.allows(inside, outside.x, outside.n, save));
  assert.equal(buyZooTicket(save), 'short');
  assert.deepEqual(save, { coins: 14 });
  assert.deepEqual(z.travelDestination(inside, save), outside);
  save.coins = 20;
  assert.equal(buyZooTicket(save), 'bought');
  assert.equal(buyZooTicket(save), 'owned');
  assert.equal(save.coins, 5);
  const loaded = JSON.parse(JSON.stringify(save));
  assert.ok(z.allows(outside, inside.x, inside.n, loaded));
  assert.equal(z.travelDestination(inside, loaded), inside);
});
test('visitor attractions are controlled and the public corridor stays open', () => {
  const z = makeZooVisit(world);
  for(const coords of [[60.1755133,24.9826815],[60.1746359,24.9839068],[60.1760143,24.9847572],[60.1740040,24.9860380],[60.1739560,24.9806496],[60.1744139,24.9887279],[60.1746240,24.9887915],[60.17555,24.9816194]]) {
    const p = project(...coords); assert.ok(z.contains(p.x,p.n));
  }
  for(const coords of [[60.1772218,24.9817467],[60.1772036,24.9832642],[60.1770027,24.9835034],[60.1769493,24.9851203],[60.1763259,24.988058],[60.1762444,24.9923944]]) {
    const p = project(...coords); assert.ok(!z.contains(p.x,p.n));
  }
});
test('current visit is free only after a mounted swim reaches zoo land', () => {
  const z = makeZooVisit(world), save = { coins: 10 };
  let hit;
  outer: for (let x = inside.x - 160; x < inside.x + 320; x += 2) for (let n = inside.n - 355; n < inside.n + 40; n += 2) {
    if (!z.contains(x,n)) continue;
    for (const [dx,dn] of [[2,0],[-2,0],[0,2],[0,-2]]) if (!onLand(x+dx,n+dn)) {
      hit = [{ x:x+dx, n:n+dn }, { x,n }]; break outer;
    }
  }
  assert.ok(hit);
  const [sea, shore] = hit;
  z.moved(sea, { ...sea, x: sea.x + 0.001 }, true);
  assert.ok(!z.hasAccess(save));
  assert.ok(!z.allows(sea, shore.x, shore.n, save));
  assert.ok(z.allows(sea, shore.x, shore.n, save, true));
  z.moved(sea, shore, true);
  assert.ok(z.hasAccess(save));
  assert.deepEqual(save, { coins: 10 });
  z.moved(shore, outside);
  assert.ok(!z.hasAccess(save));
  z.moved(sea, shore, true);
  assert.deepEqual(z.travelDestination(inside, save), outside);
  assert.ok(!z.hasAccess(save));
});
