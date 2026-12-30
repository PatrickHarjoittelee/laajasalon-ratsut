// Kaverin koti ja kotitalli: vain jos pelaaja on itse sallinut sen. 55 bittiä kahdeksana 7 bitin palana (v).
//   24 < v < 28    ratsain        −40 < v < −36   jalan
// Palan bitit: numero 3, sisältö 7, tunniste 5. Nollat = kotia ei näytetä. Tarkkuus 1/8 m.
import { tagOf, partSender, partReceiver } from './outfit-signal.mjs';

const UNIT = 2 ** 13, PARTS = 8, STEP = 8;
const FIELDS = [['x', 17], ['n', 17], ['dx', 10], ['dn', 10]];

export function packHome(home) {
  let all = 0n;
  if (home) {
    const x = Math.round(home.x * STEP), n = Math.round(home.n * STEP);
    const values = { x, n, dx: Math.round(home.sx * STEP) - x, dn: Math.round(home.sn * STEP) - n };
    if (FIELDS.every(([key, bits]) => Number.isFinite(values[key]) && Math.abs(values[key]) < 2 ** (bits - 1))) {
      all = 1n;
      for (const [key, bits] of FIELDS) all = all << BigInt(bits) | BigInt(values[key] + 2 ** (bits - 1));
    }
  }
  const parts = Array.from({ length: PARTS }, (_, i) => Number(all >> BigInt(7 * i) & 127n)), tag = tagOf(parts);
  return parts.map((p, i) => (i * 128 + p) * 32 + tag);
}
function unpack(parts) {
  let all = parts.reduce((sum, p, i) => sum | BigInt(p) << BigInt(7 * i), 0n);
  if (!(all >> 54n)) return { home: null };
  const v = {};
  for (const [key, bits] of [...FIELDS].reverse()) { v[key] = Number(all & (1n << BigInt(bits)) - 1n) - 2 ** (bits - 1); all >>= BigInt(bits); }
  return { home: { x: v.x / STEP, n: v.n / STEP, sx: (v.x + v.dx) / STEP, sn: (v.n + v.dn) / STEP } };
}

export const homeSignal = (part, onFoot) => (onFoot ? -(36 + part / UNIT) : 24 + part / UNIT);
export function readHomeSignal(v) {
  if (!Number.isFinite(v)) return null;
  const k = (v < 0 ? -v - 36 : v - 24) * UNIT;
  if (!Number.isInteger(k) || k <= 0 || k >= 2 ** 15 || !(k % 32)) return null;
  return { onFoot: v < 0, index: Math.floor(k / 4096), data: Math.floor(k / 32) % 128, tag: k % 32 };
}
export const homeSender = (random) => partSender(packHome, random);
export const homeReceiver = () => partReceiver(PARTS, unpack);

// Vanhassa pelissä koti saatettiin asettaa oikealla osoitteella.
// Säilytä rakennukset, mutta pyydä uusi tietoinen jakovalinta päivityksen jälkeen.
export function normalizeHomeSharing(state) {
  const revoke = state.homePrivacyVersion !== 1 && state.shareHome === true;
  state.shareHome = !revoke && state.homePrivacyVersion === 1 && state.shareHome === true;
  state.homePrivacyVersion = 1;
  return revoke;
}
