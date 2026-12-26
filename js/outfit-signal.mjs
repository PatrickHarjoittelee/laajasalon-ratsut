// Kaverin asu: vaatteet, hiukset ja hevosen varusteet neljänä 14 bitin palana vauhtikentässä (v).
// Yksi pala synkronointia kohti. Verkossa kulkee vain valikoiman järjestysnumeroita, ei tekstiä.
//   16 ≤ v < 24     ratsain        −40 < v < −32   jalan
// Palan bitit: numero 2, sisältö 14, asun tunniste 5 (1–31). Tunniste kertoo, että palat ovat samaa asua.
import { RIDER_CATALOG } from './rider.mjs';

const UNIT = 2 ** 18, PARTS = 4;
const PADS = ['none', 'navy', 'rose', 'forest', 'cream'], BLANKETS = ['none', 'navy', 'rose', 'forest'];
// Kenttien leveydet ovat osa verkkomuotoa: uusia vaihtoehtoja vain listojen loppuun, uusia kenttiä vain tämän loppuun.
const WIDTH = { body: 1, skin: 3, hairColor: 4, hairLength: 3, hairStyle: 4, eyeColor: 3, faceDetail: 2, glasses: 2, shirt: 4,
  shirtStyle: 2, shirtPattern: 3, pants: 3, pantsPattern: 2, helmet: 3, boots: 1, saddle: 2 };
const FIELDS = [
  ...Object.entries(WIDTH).map(([key, bits]) => ({ key, bits, ids: RIDER_CATALOG.find((g) => g.key === key).options.map((o) => o.id) })),
  { key: 'pad', bits: 3, ids: PADS }, { key: 'blanket', bits: 2, ids: BLANKETS }, { key: 'saddlebag', bits: 1, ids: [false, true] },
];
export const OUTFIT_FIELDS = FIELDS;

const tagOf = (parts) => 1 + parts.reduce((h, p) => Math.imul(h ^ p, 16777619) >>> 0, 2166136261) % 31;

export function packOutfit(rider, tack) {
  let all = 0n;
  for (const { key, bits, ids } of FIELDS) all = all << BigInt(bits) | BigInt(Math.max(0, ids.indexOf((key in WIDTH ? rider : tack)?.[key])));
  const parts = Array.from({ length: PARTS }, (_, i) => Number(all >> BigInt(14 * i) & 16383n)), tag = tagOf(parts);
  return parts.map((p, i) => (i * 16384 + p) * 32 + tag);
}
function unpack(parts) {
  let all = parts.reduce((sum, p, i) => sum | BigInt(p) << BigInt(14 * i), 0n);
  const rider = {}, tack = {};
  for (const { key, bits, ids } of [...FIELDS].reverse()) {
    (key in WIDTH ? rider : tack)[key] = ids[Number(all & (1n << BigInt(bits)) - 1n)] ?? ids[0];
    all >>= BigInt(bits);
  }
  return { rider, tack };
}

export const outfitSignal = (part, onFoot) => (onFoot ? -(32 + part / UNIT) : 16 + part / UNIT);
export function readOutfitSignal(v) {
  if (!Number.isFinite(v)) return null;
  const k = (v < 0 ? -v - 32 : v - 16) * UNIT;
  if (!Number.isInteger(k) || k <= 0 || k >= 2 ** 21 || !(k % 32)) return null;
  return { onFoot: v < 0, index: Math.floor(k / 2 ** 19), data: Math.floor(k / 32) % 16384, tag: k % 32 };
}

// Lähettäjä: palat arvotussa järjestyksessä, jotta samaan tahtiin kyselevä kaveri saa ne kaikki.
export function outfitSender(random = Math.random) {
  let queue = [];
  return (rider, tack) => {
    const parts = packOutfit(rider, tack);
    if (!queue.length) for (let i = PARTS; i--;) queue.splice(Math.floor(random() * (queue.length + 1)), 0, i);
    return parts[queue.pop()];
  };
}
// Vastaanottaja: palauttaa asun vain, kun kaikki palat ovat koossa ja asu on uusi.
export function outfitReceiver() {
  let tag = 0, parts = [], shown = '';
  return (signal) => {
    if (signal.tag !== tag) { tag = signal.tag; parts = []; }
    parts[signal.index] = signal.data;
    if (Object.keys(parts).length < PARTS || tagOf(parts) !== tag || parts.join() === shown) return null;
    shown = parts.join();
    return unpack(parts);
  };
}
