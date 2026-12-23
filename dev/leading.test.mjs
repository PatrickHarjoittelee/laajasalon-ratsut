import assert from 'node:assert/strict';
import test from 'node:test';
import { leadStep, LEAD_LENGTH, LEAD_BREAK } from '../js/leading.mjs';

const walk = (speed, turnRate, seconds) => {
  const leader = { x: 1.3, n: 0, h: 0 }, horse = { x: 0, n: 0, h: 0, v: 0 }, dt = 1 / 60;
  let max = 0;
  for (let i = 0; i < seconds * 60; i++) {
    leader.h += turnRate * dt; leader.x += Math.sin(leader.h) * speed * dt; leader.n -= Math.cos(leader.h) * speed * dt;
    Object.assign(horse, leadStep(horse, leader, speed, dt));
    horse.x += Math.sin(horse.h) * horse.v * dt; horse.n -= Math.cos(horse.h) * horse.v * dt;
    max = Math.max(max, Math.hypot(leader.x - horse.x, leader.n - horse.n));
  }
  return { max, end: Math.hypot(leader.x - horse.x, leader.n - horse.n), v: horse.v };
};
test('hevonen pysyy köyden päässä kävellen, juosten ja kaarteissa', () => {
  for (const [speed, turn] of [[1.8, 0], [4.4, 0], [1.8, 0.8], [4.4, 1.2]]) {
    const r = walk(speed, turn, 12);
    assert.ok(r.max < LEAD_BREAK - 1.5, `${speed} ${turn}: ${r.max}`);
    assert.ok(r.end < LEAD_LENGTH + 1.2, `${speed} ${turn}: ${r.end}`);
  }
});
test('hevonen seisoo, kun taluttaja seisoo vieressä', () => assert.equal(walk(0, 0, 3).v, 0));
