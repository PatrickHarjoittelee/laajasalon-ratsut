import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLES, specs, profile, newRide, stepRide, recharge, gateReached, formatTime } from '../js/ride-beta.mjs';
import { TRAITS, rangeKm, gaitSpeeds, stomachKwh, useWh } from '../js/breed-traits.mjs';
test('all vehicle performance parameters reuse real game profiles', () => {
  for (const [id, v] of Object.entries(VEHICLES)) {
    const t = TRAITS[v.breed], s = specs(id);
    assert.equal(profile(id), t); assert.equal(s.top, t.kmh);
    assert.equal(s.capacity, stomachKwh(t)); assert.equal(s.consumption, useWh(t));
    assert.deepEqual(s.speeds, gaitSpeeds(t)); assert.equal(s.range, rangeKm(t));
  }
});
test('acceleration is identical to horse coefficient, boost ramps, brake stops', () => {
  const s = newRide(); s.mode = 1;
  stepRide(s, {throttle:1}, .05);
  assert.ok(Math.abs(s.speed - specs(s.id).speeds[1] * .08) < 1e-10);
  s.mode = 3; for(let i=0;i<200;i++) stepRide(s,{throttle:1},.05);
  assert.equal(s.boost,1); assert.ok(s.speed > specs(s.id).speeds[2]); assert.ok(s.speed <= specs(s.id).speeds[3]);
  for(let i=0;i<100;i++) stepRide(s,{},.05); assert.equal(s.speed,0);
});
test('travel reduces charge, recharge resets, empty battery cannot accelerate', () => {
  const s = newRide('ebike'); for(let i=0;i<150;i++) stepRide(s,{throttle:1},.05);
  assert.ok(s.distance > 10); assert.ok(s.battery < 100);
  s.battery=0; s.speed=0; stepRide(s,{throttle:1},.05); assert.equal(s.speed,0);
  recharge(s); assert.equal(s.battery,100); assert.equal(s.energy,100);
});
test('jump rises and lands; blocked movement cannot earn distance', () => {
  const s=newRide(); s.speed=6; stepRide(s,{jump:true,throttle:1},.05); assert.ok(s.air>0);
  for(let i=0;i<40;i++)stepRide(s,{},.05); assert.equal(s.air,0);
  const d=s.distance,x=s.x,z=s.z; stepRide(s,{throttle:1},.05,()=>false);
  assert.equal(s.distance,d); assert.equal(s.x,x); assert.equal(s.z,z);
});
test('gate and timing helpers',()=>{const s=newRide();assert.equal(gateReached(s,[s.x,s.z]),true);assert.equal(gateReached(s,[s.x+15,s.z]),false);assert.equal(formatTime(65.25),'1:05.2');});
test('the public landing links to both games and the beta has its own entry', async () => {
  const { readFileSync }=await import('node:fs');
  const { execFileSync }=await import('node:child_process');
  const { fileURLToPath }=await import('node:url');
  const info=readFileSync(new URL('../info/index.html',import.meta.url),'utf8');
  const ride=readFileSync(new URL('../ajo/index.html',import.meta.url),'utf8');
  assert.match(info,/href="\.\.\/">Aloita ratsastus/);
  assert.match(info,/href="\.\.\/ajo\/">Sähköajotesti/);
  assert.match(ride,/id="play"/);
  for (const id of Object.keys(VEHICLES)) assert.match(ride,new RegExp('data-id="'+id+'"'));
  assert.doesNotMatch(readFileSync(new URL('../ajo/game.js',import.meta.url),'utf8'),/localStorage|sync\.js|account-menu/);
  execFileSync(process.execPath,['--check',fileURLToPath(new URL('../ajo/game.js',import.meta.url))]);
});
