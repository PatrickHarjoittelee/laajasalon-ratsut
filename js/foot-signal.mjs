// Kaveri jalan: tieto kulkee palvelimen nykyisessä vauhtikentässä (v, sallittu alue ±40),
// jota kukaan ei käytä liikkeen piirtämiseen. Vauhti alle −15 ei ole koskaan ratsastusta.
//   −32 < v ≤ −16  jalan, hevonen odottaa pakatussa paikassa (1 m tarkkuus, suunta 45°)
//   −32,2 < v < −32 istuu: istuinkorkeus senttimetreinä, syökö ja onko istuin kaverin omassa kodissa
//   −36            taluttaa hevosta
//   −40            jalan, hevosen paikka ei tiedossa (yli 500 m päässä)
const FLAG = 2 ** 23, UNIT = 2 ** 19, LEADING = -36, FAR = -40;
const low = (v) => ((Math.round(v) % 1024) + 1024) % 1024;
const near = (bits, at) => { const d = (((bits - at) % 1024) + 1536) % 1024 - 512; return Math.round(at + d); };
const finite = (...a) => a.every(Number.isFinite);

export function footSignal(person, horse, leading = false) {
  if (leading) return LEADING;
  if (!finite(horse.x, horse.n) || Math.max(Math.abs(horse.x - person.x), Math.abs(horse.n - person.n)) > 500) return FAR;
  const turn = ((Math.round((horse.h || 0) / (Math.PI / 4)) % 8) + 8) % 8;
  return -(FLAG + low(horse.x) * 8192 + low(horse.n) * 8 + turn) / UNIT;
}

const SEAT_UNIT = 2 ** 13;                               // 32-kertainen askel: ei sekoitu asupaloihin
export const seatSignal = ({ y, eat = false, home = false }) =>
  -(32 + (1 + Math.max(0, Math.min(255, Math.round(y * 100))) + (eat ? 256 : 0) + (home ? 512 : 0)) / SEAT_UNIT);
function readSeat(v) {
  const k = (-v - 32) * SEAT_UNIT - 1;
  return Number.isInteger(k) && k >= 0 && k < 1024 ? { y: (k % 256) / 100, eat: !!(k & 256), home: !!(k & 512) } : null;
}

// null = ratsain. horse puuttuu, jos paikkaa ei tiedetä tai palvelin on pyöristänyt luvun.
export function readFootSignal(v, x, n) {
  if (!Number.isFinite(v) || v > -15) return null;
  const seat = readSeat(v);
  if (seat) return { leading: false, horse: null, seat };
  if (v < -32) return { leading: Math.abs(v - LEADING) < 1, horse: null };
  const packed = -v * UNIT, k = Math.round(packed);
  if (Math.abs(packed - k) > 1e-3 || Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-7) return { leading: false, horse: null };
  const bits = k - FLAG;
  return { leading: false, horse: { x: near(Math.floor(bits / 8192) % 1024, x), n: near(Math.floor(bits / 8) % 1024, n), h: (bits % 8) * Math.PI / 4 } };
}
