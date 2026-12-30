import { traitsOf, gaitSpeeds, gaitAt, stomachKwh, useWh, rangeKm, foodAfter } from './breed-traits.mjs';
import { energyAfterMovement } from './stamina.mjs';

// Pelilliset arvot tulevat suoraan ratsastuspelin hevosprofiileista, eivät
// oikeiden sähköajoneuvojen teknisistä tiedoista tai liikennesäännöistä.
export const VEHICLES = Object.freeze({
  scooter: Object.freeze({ label: 'Sähköskuutti', breed: 1, color: '#41c9bf', wheel: .24 }),
  bmx: Object.freeze({ label: 'E-BMX', breed: 7, color: '#dc8c38', wheel: .33 }),
  ebike: Object.freeze({ label: 'E-bike', breed: 0, color: '#7099ef', wheel: .38 }),
});
export const MODES = ['Eco', 'Cruise', 'Sport', 'Boost'];
export const vehicle = id => VEHICLES[id] || VEHICLES.bmx;
export const profile = id => traitsOf(vehicle(id).breed);
export function specs(id) {
  const t = profile(id);
  return { top: t.kmh, capacity: stomachKwh(t), consumption: useWh(t), range: rangeKm(t), speeds: gaitSpeeds(t) };
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function newRide(id = 'bmx') {
  return { id: VEHICLES[id] ? id : 'bmx', mode: 1, x: 0, z: -64, yaw: Math.PI / 2, speed: 0, boost: 0, battery: 100, energy: 100, distance: 0, air: 0, vy: 0 };
}
export function stepRide(s, input, dt, isFree = () => true) {
  dt = clamp(dt, 0, .05);
  const t = profile(s.id), [eco, cruise, sport, top] = gaitSpeeds(t);
  const fwd = clamp(input.throttle || 0, -1, 1), steer = clamp(input.steer || 0, -1, 1);
  s.mode = clamp(Math.round(s.mode), 0, 3);
  s.boost = s.mode === 3 && fwd > 0 ? Math.min(1, s.boost + dt / 2.6) : Math.max(0, s.boost - dt * .8);
  const limit = [eco, cruise, sport, sport + (top - sport) * s.boost][s.mode];
  const target = fwd > 0 ? fwd * limit * (.55 + .45 * s.energy / 100) : fwd * 2.5;
  const desired = s.battery > 0 ? target : Math.min(0, target);
  s.speed += (desired - s.speed) * Math.min(1, dt * (Math.abs(desired) > Math.abs(s.speed) ? 1.6 : 3));
  if (Math.abs(s.speed) < .05 && !desired) s.speed = 0;
  // Steering slows at higher speed. Turning at rest is allowed for touch accessibility.
  s.yaw += steer * (1.7 - .8 * Math.min(1, Math.abs(s.speed) / top)) * dt;
  if (input.jump && s.air <= .001 && Math.abs(s.speed) > 1) {
    s.vy = 6.2 + 2.6 * clamp(Math.abs(s.speed) / sport, 0, 1);
    s.air = .002;
    s.energy = Math.max(0, s.energy - 1.2);
  }
  if (s.air || s.vy) {
    s.vy -= 22 * dt; s.air = Math.max(0, s.air + s.vy * dt);
    if (!s.air) s.vy = 0;
  }
  const dx = Math.sin(s.yaw) * s.speed * dt, dz = Math.cos(s.yaw) * s.speed * dt;
  const fromX = s.x, fromZ = s.z;
  if (isFree(s.x + dx, s.z + dz, s.air)) { s.x += dx; s.z += dz; }
  else s.speed *= .3;
  const metres = Math.hypot(s.x - fromX, s.z - fromZ);
  s.distance += metres;
  s.battery = clamp(foodAfter(s.battery, dt, metres, t, gaitAt(s.speed, t)), 0, 100);
  s.energy = energyAfterMovement(s.energy, dt, Math.abs(s.speed), { traits: t, airborne: s.air > 0 });
  return s;
}
export function recharge(s) { s.battery = 100; s.energy = 100; }
export function gateReached(s, gate, radius = 8) { return Math.hypot(s.x - gate[0], s.z - gate[1]) <= radius; }
export function formatTime(seconds) { const n = Math.floor(Math.max(0, seconds) * 10); return Math.floor(n / 600) + ':' + String(Math.floor(n / 10) % 60).padStart(2, '0') + '.' + n % 10; }
