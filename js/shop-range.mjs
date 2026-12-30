// Kauppojen valikoimat ja pelin omat tarjoukset pelikolikoilla. Tuotteet ovat pelin keksimiä, eivät ketjujen tuotteita.
import { CHAINS } from './groceries.mjs';
import { today } from './campaigns.mjs';

const item = (id, label, emoji, cost, gives) => Object.freeze({ id, label, emoji, cost, gives: Object.freeze(gives) });
// Samat tuotteet joka kaupassa; vesi ja porkkana tulevat kioskivalikosta
export const COMMON = Object.freeze([item('omena', 'Omena', '🍎', 2, { food: 10, mood: 8 })]);
const S_RANGE = [item('ruispala', 'Ruispalat reppuun', '🍞', 5, { food: 26, mood: 4 }), item('marjapiirakka', 'Marjapiirakka', '🥧', 7, { mood: 24 })];
const K_RANGE = [item('korvapuusti', 'Paistopisteen korvapuusti', '🥐', 5, { mood: 19 }), item('juureskori', 'Lähitilan juureskori', '🥕', 8, { food: 42, mood: 5 })];
export const RANGE = Object.freeze({
  lidl: [item('rinkeli', 'Lämmin suolarinkeli', '🥨', 4, { mood: 16 }), item('omenapussi', 'Iso omenapussi', '🍏', 6, { food: 34, mood: 6 }), item('harjapaketti', 'Viikon harjapaketti', '🪮', 9, { clean: 45, mood: 4 })],
  smarket: [...S_RANGE, item('kauralehti', 'Kauralehdet hevoselle', '🌾', 6, { food: 34, energy: 4 })],
  prisma: [...S_RANGE, item('perhepakkaus', 'Tallin perhepakkaus', '🧺', 12, { food: 48, mood: 14 }), item('hoitosetti', 'Harja- ja sienisetti', '🧽', 10, { clean: 55 })],
  alepa: [item('smoothie', 'Marjasmoothie', '🍓', 4, { mood: 12, energy: 4 }), item('patukka', 'Kaurapatukka', '🍫', 3, { food: 14, mood: 5 })],
  kmarket: [...K_RANGE, item('mansikkarasia', 'Mansikkarasia', '🍓', 6, { mood: 21 })],
  ksuper: [...K_RANGE, item('herkkutiski', 'Herkkutiskin eväsboksi', '🥗', 9, { food: 24, mood: 19 })],
  kcity: [...K_RANGE, item('retkikori', 'Retkikori', '🧺', 12, { food: 40, mood: 20 })],
  kioski: [item('jaatelo', 'Jäätelötötterö', '🍦', 4, { mood: 18 }), item('kaakao', 'Kuuma kaakao', '☕', 4, { mood: 12, energy: 5 }), item('vohveli', 'Vohveli ja hillo', '🧇', 6, { mood: 25 })],
});
export const rangeOf = (store) => [...COMMON, ...(RANGE[store.chain] || RANGE.kioski)];
export const hash = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };

// Päivän pelitarjous: joka kaupalla oma, kaikille pelaajille sama
export function offerOf(store, date = today()) {
  const range = rangeOf(store).filter((p) => p.cost >= 4), h = hash(store.key + '|' + date), product = range[h % range.length], percent = [25, 30, 40, 50][(h >>> 8) % 4];
  return { product, percent, price: Math.min(product.cost - 1, Math.max(1, Math.round(product.cost * (1 - percent / 100)))) };
}
export const giveText = (gives) => Object.entries(gives).map(([k, v]) => `${{ food: 'ruoka', mood: 'mieliala', clean: 'puhtaus', energy: 'energia' }[k]} +${v}`).join(' · ');
export function offerPoster(store, date = today()) {
  const { product, percent, price } = offerOf(store, date), chain = CHAINS[store.chain];
  return { mark: 'PELITARJOUS TÄNÄÄN', title: product.label, emoji: product.emoji, deal: `−${percent} %`, text: `${price} pelikolikkoa (ennen ${product.cost})`,
    back: chain?.back || '#355c7d', ink: chain?.text || '#ffffff', footer: 'Vain pelissä' };
}

// Viikon kaverikuponki: kummallakin kaverilla on puolikas. Puolikkaat yhdistetään saman ketjun kaupalla.
export const PAIR_VALUE = 10;
const PAIR_CHAINS = ['kmarket', 'smarket', 'alepa', 'lidl', 'ksuper'];
export const weekOf = (date = today()) => Math.floor((Date.parse(date) / 864e5 + 3) / 7);          // vaihtuu maanantaina
export const pairChain = (week) => PAIR_CHAINS[week % PAIR_CHAINS.length];
export function normalizePair(raw, week = weekOf()) { return raw?.week === week ? { week, half: raw.half === true, used: raw.used === true } : { week, half: false, used: false }; }
// Tieto omasta puolikkaasta kavereille (v): ennätysviestien käyttämätön kahdeksas ratapaikka, 30 + 7/4 ≤ v < 32
export const pairSignal = (week) => 31.75 + (week % 4096) / 2 ** 19;
export function readPairSignal(v, week = weekOf()) { const k = (v - 31.75) * 2 ** 19; return Number.isInteger(k) && k >= 0 && k < 4096 && k === week % 4096; }
