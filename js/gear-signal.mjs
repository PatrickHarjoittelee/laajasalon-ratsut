// Kaverin taso ja kokemuksella avatut varusteet yhtenä 14 bitin palana vauhtikentässä (v). Ei tekstiä.
//   28 ≤ v < 30     ratsain        −34,25 < v ≤ −32,25   jalan
// Askel 2^-13 ei ole koskaan asupala, eikä alue osu kotipalaan, istumiseen tai talutukseen.
import { GEAR_SLOTS, MAX_LEVEL } from './experience.mjs';

const UNIT = 2 ** 13;
const BITS = { outer: 3, whip: 1, gloves: 1, legs: 2, ears: 1, rosette: 1 };   // + taso 4 bittiä
export function packGear(level, gear) {
  let all = Math.max(1, Math.min(MAX_LEVEL, level));
  for (const [slot, bits] of Object.entries(BITS)) all = all * 2 ** bits + Math.max(0, GEAR_SLOTS[slot].indexOf(gear?.[slot]));
  return all;
}
export const gearSignal = (level, gear, onFoot) => (onFoot ? -(32.25 + packGear(level, gear) / UNIT) : 28 + packGear(level, gear) / UNIT);
export function readGearSignal(v) {
  if (!Number.isFinite(v)) return null;
  let k = (v < 0 ? -v - 32.25 : v - 28) * UNIT;
  if (!Number.isInteger(k) || k <= 0 || k >= 2 ** 14) return null;
  const gear = {}, code = k;
  for (const [slot, bits] of Object.entries(BITS).reverse()) { gear[slot] = GEAR_SLOTS[slot][k % 2 ** bits] ?? 'none'; k = Math.floor(k / 2 ** bits); }
  return k >= 1 && k <= MAX_LEVEL ? { onFoot: v < 0, code, level: k, gear } : null;
}
