// Kaupungin rekisteritiedot pelin käyttöön: millainen talo missäkin on ja mitä pintaa tiet, polut ja kentät ovat.
// Ei piirtämistä. Aineisto: data/rakennettu.json (tools/fetch-hel.mjs).
import { WORLD, OLD_WORLD, pip } from './geo.js';

export const TYPES = ['omakoti', 'rivi', 'kerros', 'kivijalka', 'mokki', 'vaja', 'autotalli', 'tekniikka', 'koulu', 'kauppa', 'toimisto', 'halli', 'kirkko'];
export const SURFACES = [null, 'asphalt', 'pavers', 'sett', 'dust', 'gravel', 'sand', 'bark', 'red', 'wood', 'grass', 'turf', 'dirt'];

// ---- Pintaruudukko: sama 3 m ruutu kuin maaston väritekstuurissa ----
const STEP = 3;
export const OLD_GRID = { step: STEP, minX: OLD_WORLD.minX, maxN: OLD_WORLD.maxN, w: Math.ceil((OLD_WORLD.maxX - OLD_WORLD.minX) / STEP), h: Math.ceil((OLD_WORLD.maxN - OLD_WORLD.minN) / STEP) };
export const GRID = { ...OLD_GRID, minX: WORLD.minX, w: OLD_GRID.w + 1300 };
// Pakkaus: [väli edellisen jakson loppuun, pituus, pinta] peräkkäin
export function encodeGrid(cells) {
  const out = []; let end = 0;
  for (let i = 0; i < cells.length;) {
    if (!cells[i]) { i++; continue; }
    let j = i + 1; while (j < cells.length && cells[j] === cells[i]) j++;
    out.push(i - end, j - i, cells[i]); end = i = j;
  }
  return out;
}
export function decodeGrid(runs, size = GRID.w * GRID.h) {
  const cells = new Uint8Array(size); let at = 0;
  for (let i = 0; i + 2 < runs.length; i += 3) { at += runs[i]; cells.fill(runs[i + 2], at, at + runs[i + 1]); at += runs[i + 1]; }
  return cells;
}
// Säilytä vanhan 3 m ruudukon jokainen solu alkuperäisessä paikassa.
export function decodeLegacyGrid(runs,westRuns=null) {
  const east=decodeGrid(runs,OLD_GRID.w*OLD_GRID.h),cells=new Uint8Array(GRID.w*GRID.h),shift=GRID.w-OLD_GRID.w;
  const west=westRuns?decodeGrid(westRuns,shift*GRID.h):null;
  for(let j=0;j<GRID.h;j++){
    if(west)cells.set(west.subarray(j*shift,(j+1)*shift),j*GRID.w);
    cells.set(east.subarray(j*OLD_GRID.w,(j+1)*OLD_GRID.w),j*GRID.w+shift);
  }
  return cells;
}
// Pinta kohdassa tai aivan sen vieressä (kartan viivat ja kaupungin mittaukset eroavat muutaman metrin)
export function surfaceAt(cells, x, n, reach = 1) {
  const i = Math.floor((x - GRID.minX) / STEP), j = Math.floor((GRID.maxN - n) / STEP);
  const get = (a, b) => (a < 0 || b < 0 || a >= GRID.w || b >= GRID.h ? 0 : cells[b * GRID.w + a]);
  let best = get(i, j), near = Infinity;
  if (!best) for (let b = -reach; b <= reach; b++) for (let a = -reach; a <= reach; a++) {
    const v = get(i + a, j + b), d = a * a + b * b;
    if (v && d < near) { near = d; best = v; }
  }
  return SURFACES[best] ?? null;
}

// Jakaa tien osiin pinnan mukaan. find(x, n) → pinta tai null; lyhyet pätkät sulautuvat edelliseen.
export function splitBySurface(road, find, minLength = 14) {
  const pts = [road.pts[0]];
  for (let i = 1; i < road.pts.length; i++) {
    const p = road.pts[i - 1], q = road.pts[i], k = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 7));
    for (let j = 1; j <= k; j++) pts.push([p[0] + ((q[0] - p[0]) * j) / k, p[1] + ((q[1] - p[1]) * j) / k]);
  }
  if (pts.length < 2) return [];
  const spans = [];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i], s = find((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) ?? null, last = spans.at(-1);
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (last && last.s === s) { last.to = i; last.len += len; } else spans.push({ s, from: i - 1, to: i, len });
  }
  // lyhyet pätkät ja aukot naapurin mukaan
  for (let i = 0; i < spans.length && spans.length > 1;) {
    if (spans[i].len >= minLength && spans[i].s) { i++; continue; }
    if (!spans[i].s && spans[i].len >= 40) { i++; continue; }
    const a = spans[i - 1], b = spans[i + 1], into = !b || (a && a.len >= b.len) ? a : b;
    into.from = Math.min(into.from, spans[i].from); into.to = Math.max(into.to, spans[i].to); into.len += spans[i].len;
    spans.splice(i, 1);
    if (a && b && a.s === b.s) { a.to = b.to; a.len += b.len; spans.splice(i, 1); }
    i = Math.max(0, i - 1);
  }
  return spans.map(({ s, from, to }) => ({ ...road, pts: simplifyLine(pts.slice(from, to + 1)), ...(s ? { surface: s, city: true } : {}) }));
}
function simplifyLine(pts) {                             // tihennetyt välipisteet pois suorilta
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out.at(-1), b = pts[i], c = pts[i + 1];
    if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 0.05 * Math.hypot(c[0] - a[0], c[1] - a[1])) out.push(b);
  }
  out.push(pts.at(-1));
  return out;
}

// ---- Talot ----
export function matchHouses(buildings, houses = []) {
  const CELL = 40, grid = new Map(), found = new Map();
  for (const h of houses) { const k = Math.floor(h[0] / CELL) + ':' + Math.floor(h[1] / CELL); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(h); }
  for (const b of buildings) {
    let x0 = 1e9, x1 = -1e9, n0 = 1e9, n1 = -1e9, best = null;
    for (const [x, n] of b.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); n0 = Math.min(n0, n); n1 = Math.max(n1, n); }
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(n0 / CELL); j <= Math.floor(n1 / CELL); j++)
      for (const h of grid.get(i + ':' + j) || []) if ((!best || h[6] > best[6]) && pip(h[0], h[1], b.pts)) best = h;
    if (best) found.set(b, { type: TYPES[best[2]], facade: best[3], floors: best[4], year: best[5] });
  }
  return found;
}

const PAINT = {
  puuVanha: ['#b5432f', '#a83a2a', '#e6c26a', '#dcae55', '#f0eadc', '#efe3bd', '#c9d1b8', '#b9c7cc', '#d9c9a8'],
  puu: ['#e9e4d6', '#d8c48f', '#a9b7bb', '#b7a58a', '#8f5b43', '#cfd3cb', '#b5533a', '#7f8f86', '#e4d3a4'],
  puuUusi: ['#3d4043', '#55595c', '#e9e8e3', '#b9b4a8', '#8a7a68', '#2f3436', '#d5d2c8', '#6f7a78', '#a87f58'],
  tiiliVanha: ['#a4543c', '#9a4a36', '#b56a4c', '#8c4433'],
  tiili: ['#a65a43', '#b97b56', '#d9c39a', '#e8e2d2', '#c78f63', '#8f4a3a', '#cfae7d'],
  tiiliUusi: ['#d8d2c4', '#6b5148', '#9c5a47', '#efece4', '#58504c', '#b98a6a'],
  betoni: ['#d3cfc4', '#c4c1b8', '#ddd0b2', '#cdbfa6', '#d8d8d3', '#c9b8a4', '#bfc6c4'],
  rappaus: ['#f1ece0', '#f0dca4', '#eacb8c', '#e9e6de', '#dfc6a6', '#d9ddd3', '#e6b98f', '#cfd6d8', '#f3efe6'],
  pelti: ['#b9bec1', '#8e969b', '#d5d8d8', '#6e7a80', '#a3aeb0'],
};
const pick = (list, r) => list[Math.floor(r * list.length) % list.length];
const mix = (seed, k) => (((Math.imul((seed | 0) + k * 7919, 2654435761) >>> 0) % 9973) / 9973);

// Talon tyyli rekisteristä; tuntematon arvioidaan koosta. rnd: talon tunnus pitää ulkonäön aina samana.
export function houseStyle(b, info, size) {
  const r = (k) => mix(b.id, k);
  const type = info?.type ?? (size < 38 ? 'vaja' : b.h > 9.8 ? 'kerros' : size > 900 ? 'toimisto' : 'omakoti');
  const year = info?.year || ({ kerros: 1975, rivi: 1982, kivijalka: 1990, vaja: 1985 }[type] ?? 1950 + Math.floor(r(1) * 65));
  const small = ['vaja', 'mokki', 'autotalli'].includes(type);
  const guess = small ? 'puu' : type === 'tekniikka' || type === 'halli' ? 'pelti' : type === 'kerros' || type === 'kivijalka' ? (year < 1960 ? 'rappaus' : 'betoni') : type === 'omakoti' ? (r(2) < 0.6 ? 'puu' : 'tiili') : 'tiili';
  const wall = [guess, 'betoni', 'tiili', 'pelti', 'rappaus', 'puu', 'betoni', 'rappaus'][info?.facade ?? 0] ?? guess;
  const era = year < 1960 ? 'Vanha' : year >= 2005 ? 'Uusi' : '';
  const color = small && !info?.facade ? pick(['#a83a2a', '#8f4a36', '#7b6a55', '#b9b09c', '#5f6a5e'], r(3)) : pick(PAINT[wall + era] ?? PAINT[wall], r(3));

  // Kerroskorkeus ja koko korkeus, kun OSM:ssä ei ole mitattua korkeutta
  const step = { kerros: 3, kivijalka: 3.2, rivi: 2.9, omakoti: 2.85, mokki: 2.6, koulu: 3.7, kauppa: 4.4, toimisto: 3.5, halli: 5.6, kirkko: 7, vaja: 2.3, autotalli: 2.5, tekniikka: 3 }[type];
  const floors = small || type === 'tekniikka' ? 1 : info?.floors || Math.max(1, Math.round((b.h - 0.5) / 3));
  const h = b.hh || b.part || (!info?.floors && !small) ? b.h : step * floors + (type === 'kerros' ? 0.9 : 0.3);

  let roof = 'flat', slope = 0.5, roofColor = pick(['#74787c', '#67696c', '#8a8782'], r(4));
  if (type === 'omakoti' || type === 'mokki' || type === 'rivi' || type === 'kirkko') {
    roof = 'gabled'; roofColor = pick(['#4b4f55', '#7a4034', '#3b3f45', '#5b5b57', '#8c4a38'], r(4));
    if (type === 'kirkko') slope = 1.3;
    else if (year < 1960) { slope = 0.85; roofColor = pick(['#8c4334', '#7a3b2f', '#4a4d52', '#5d6b5f'], r(4)); if (r(5) < 0.25) roof = 'hipped'; }
    else if (year < 1980) { slope = 0.26; if (r(5) < 0.4 && type === 'omakoti') roof = 'flat'; roofColor = pick(['#4b4f55', '#5b5b57', '#6a6560'], r(4)); }
    else if (year >= 2005) { slope = 0.42; if (r(5) < 0.45) roof = 'skillion'; roofColor = pick(['#2f3337', '#3b3f45', '#50555a'], r(4)); }
  } else if (type === 'vaja' || type === 'autotalli') { roof = r(5) < 0.45 ? 'skillion' : 'gabled'; slope = 0.4; roofColor = pick(['#4b4f55', '#5b5b57', '#3f4348'], r(4)); }
  else if (type === 'kerros' && year < 1962) { roof = 'hipped'; slope = 0.45; roofColor = pick(['#7a4034', '#55595e', '#8c4a38'], r(4)); }
  return { type, year, wall, color, floors, h, roof, slope, roofColor };
}

// Seinän ruudut: palauttaa { ground: [...], upper: [...] }, kukin ruutu on aukon nimi (OPENINGS).
export const OPENINGS = ['umpi', 'ikkuna', 'levea', 'parveke', 'ovi', 'nayteikkuna', 'autotalli', 'pieni', 'lasiseina'];
export function wallCells(style, count, { front, long, seed = 0 }) {
  const row = (f) => Array.from({ length: count }, (_, i) => f(i));
  const mid = Math.floor((count - 1) / 2), r = (i) => mix(seed, i + 11);
  switch (style.type) {
    case 'kerros': case 'kivijalka': {
      if (!long) { const w = (i) => (i === mid && count > 1 ? 'pieni' : count > 3 && i % 3 === 1 ? 'ikkuna' : 'umpi'); return { ground: row(w), upper: row(w) }; }
      const every = style.year < 1960 ? 5 : 3, up = row((i) => (i % every === 1 ? 'parveke' : style.year > 2004 ? 'levea' : 'ikkuna'));
      return { upper: up, ground: style.type === 'kivijalka' ? row((i) => (i % 4 === 2 ? 'ovi' : 'nayteikkuna')) : row((i) => (front && i % 5 === 2 ? 'ovi' : 'ikkuna')) };
    }
    case 'rivi': return { ground: row((i) => (!long ? 'umpi' : i % 2 ? (front ? 'ovi' : 'levea') : 'ikkuna')), upper: row(() => (long ? 'ikkuna' : 'pieni')) };
    case 'koulu': case 'toimisto': return { ground: row((i) => (front && i === mid ? 'ovi' : 'levea')), upper: row(() => 'levea') };
    case 'kauppa': return { ground: row((i) => (front ? (i === mid && count > 1 ? 'ovi' : 'nayteikkuna') : 'umpi')), upper: row((i) => (i % 2 ? 'umpi' : 'pieni')) };
    case 'halli': return { ground: row((i) => (front && i % 3 === 1 ? 'autotalli' : 'umpi')), upper: row((i) => (i % 2 ? 'pieni' : 'umpi')) };
    case 'autotalli': return { ground: row(() => (front ? 'autotalli' : 'umpi')), upper: row(() => 'umpi') };
    case 'vaja': case 'tekniikka': return { ground: row((i) => (front && i === mid ? 'ovi' : 'umpi')), upper: row(() => 'umpi') };
    case 'kirkko': return { ground: row((i) => (front && i === mid ? 'ovi' : 'pieni')), upper: row(() => 'pieni') };
    default: return {
      ground: row((i) => (front && i === mid ? 'ovi' : long && style.year >= 1965 && r(i) < 0.35 ? 'levea' : r(i) < 0.8 ? 'ikkuna' : 'umpi')),
      upper: row((i) => (front && style.year >= 1970 && i === mid + 1 ? 'parveke' : r(i + 50) < 0.82 ? 'ikkuna' : 'umpi')),
    };
  }
}
