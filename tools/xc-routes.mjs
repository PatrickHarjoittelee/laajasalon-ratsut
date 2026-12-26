// Etsii maastoratojen reitit oikeasta kartasta ja kirjoittaa js/xc-routes.mjs. Aja: node tools/xc-routes.mjs [sekuntia] [rata]
// Haku on aikarajoitettu, joten uusi ajo voi löytää eri reitin. dev/xc-course.test.mjs tarkistaa, että reitti on yhä ratsastettava.
// Reitti on noin 3 km pitkä käyrä: kaarteet loivia kiitolaukalle, väliä taloihin, aitoihin ja veteen, mieluiten metsää ja puistoa.
import { writeFileSync } from 'node:fs';
import { gameWorld } from './peli-maailma.mjs';
import { pip } from '../js/geo.js';
import { TRAM_ROUTES } from '../js/tram-routes.mjs';
import { project } from '../js/geo.js';

const { world, data, regions } = await gameWorld();
const STEP = 8, LENGTH = 3040, CELL = 4, CLEAR = 4.2, RADIUS = 44, APART = 30, SECONDS = Number(process.argv[2]) || 25;
const COURSES = [
  { id: 'tullisaari', areas: ['park', 'west'], near: [-1100, 1050], reach: 900, seed: 1 },
  { id: 'jollas', areas: ['south'], near: [1750, -1250], reach: 950, seed: 2 },
];
const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const NICE = new Set(['park', 'meadow', 'grass', 'grassland', 'nature_reserve', 'garden', 'recreation_ground', 'heath', 'scrub', 'farmland', 'beach']);
const AVOID = new Set(['residential', 'cemetery', 'construction', 'industrial', 'allotments', 'civil', 'commercial', 'retail']);
const reserve = data.reserve[0], rails = TRAM_ROUTES.flatMap((r) => r.latLon.map((q) => project(...q)));

function survey(c) {
  const rs = regions.filter((q) => c.areas.includes(q.id)), r = { left: Math.min(...rs.map((q) => q.left)), right: Math.max(...rs.map((q) => q.right)), bottom: Math.min(...rs.map((q) => q.bottom)), top: Math.max(...rs.map((q) => q.top)) };
  const x0 = Math.max(r.left + 30, c.near[0] - c.reach), x1 = Math.min(r.right - 30, c.near[0] + c.reach), n0 = Math.max(r.bottom + 30, c.near[1] - c.reach), n1 = Math.min(r.top - 30, c.near[1] + c.reach);
  const W = Math.ceil((x1 - x0) / CELL), H = Math.ceil((n1 - n0) / CELL), open = new Uint8Array(W * H), value = new Float32Array(W * H);
  const box = (pts) => { let a = 1e9, b = 1e9, d = -1e9, e = -1e9; for (const [x, n] of pts) { a = Math.min(a, x); d = Math.max(d, x); b = Math.min(b, n); e = Math.max(e, n); } return [a, b, d, e]; };
  const paint = (pts, v) => { const b = box(pts); for (let j = Math.max(0, Math.floor((b[1] - n0) / CELL)); j < Math.min(H, (b[3] - n0) / CELL); j++) for (let i = Math.max(0, Math.floor((b[0] - x0) / CELL)); i < Math.min(W, (b[2] - x0) / CELL); i++) if (pip(x0 + i * CELL, n0 + j * CELL, pts)) value[j * W + i] = v; };
  value.fill(0.35);
  for (const g of data.green) if (AVOID.has(g.kind)) paint(g.pts, 0);
  for (const g of data.green) if (NICE.has(g.kind)) paint(g.pts, 0.8);
  for (const w of data.wood) paint(w, 1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = x0 + i * CELL, n = n0 + j * CELL;
    if (Math.hypot(x - reserve.cx, n - reserve.cn) < 110 || rails.some((q) => Math.abs(q.x - x) < 25 && Math.abs(q.n - n) < 25)) continue;
    open[j * W + i] = world.onLand(x, n) && world.walkable(x, n, CLEAR) ? 1 : 0;
  }
  const at = (x, n) => { const i = Math.round((x - x0) / CELL), j = Math.round((n - n0) / CELL); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
  return { open, value, at, W, H, x0, n0 };
}

function search(c) {
  const map = survey(c), rnd = rng(c.seed), end = Date.now() + SECONDS * 1000, steps = Math.round(LENGTH / STEP);
  const starts = []; for (let k = 0; k < map.open.length; k++) if (map.open[k] && map.value[k] >= 0.8) starts.push(k);
  let best = null, tries = 0;
  while (Date.now() < end) {
    tries++;
    const k0 = starts[Math.floor(rnd() * starts.length)], path = [{ x: map.x0 + (k0 % map.W) * CELL, n: map.n0 + Math.floor(k0 / map.W) * CELL, h: rnd() * 6.283, k: 0, tried: 0 }];
    const used = new Map(), key = (p) => Math.floor(p.x / APART) + ':' + Math.floor(p.n / APART);
    const clash = (x, n, i) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of used.get((Math.floor(x / APART) + a) + ':' + (Math.floor(n / APART) + b)) || []) if (i - o.i > 12 && Math.hypot(o.x - x, o.n - n) < APART) return true; return false; };
    const look = (p, k, i, far) => {                     // montako askelta kaarella pääsee, ja kuinka hyvää maastoa
      let { x, n, h } = p, good = 0;
      for (let s = 1; s <= far; s++) { h += k * STEP; x += Math.sin(h) * STEP; n += Math.cos(h) * STEP; const q = map.at(x, n); if (q < 0 || !map.open[q] || clash(x, n, i + s)) return { free: s - 1, good }; good += map.value[q]; }
      return { free: far, good };
    };
    let budget = 2600;
    while (path.length <= steps && budget-- > 0) {
      const p = path.at(-1), i = path.length;
      if (!p.options) {
        p.options = [-1, -0.6, -0.3, 0, 0.3, 0.6, 1].map((f) => f / RADIUS).filter((k) => Math.abs(k - p.k) < 0.9 / RADIUS).map((k) => { const l = look(p, k, i, 14); return { k, score: l.free * 1.2 + l.good * 1.1 - Math.abs(k - p.k) * 60 + rnd() * 4, free: l.free }; }).filter((o) => o.free >= 3).sort((a, b) => a.score - b.score);
      }
      const o = p.options.pop();
      if (!o) { if (path.length < 4) break; for (let b = 0; b < 1 + rnd() * 10 && path.length > 2; b++) { const q = path.pop(), l = used.get(key(q)); if (l) used.set(key(q), l.filter((e) => e !== q)); } continue; }
      const h = p.h + o.k * STEP, q = { x: p.x + Math.sin(h) * STEP, n: p.n + Math.cos(h) * STEP, h, k: o.k, i };
      path.push(q); const id = key(q); if (!used.has(id)) used.set(id, []); used.get(id).push(q);
    }
    if (path.length <= steps) continue;
    const steep = path.slice(1).reduce((m, p, i) => Math.max(m, Math.abs(world.heightAt(p.x, p.n) - world.heightAt(path[i].x, path[i].n)) / STEP), 0);
    const nice = path.reduce((s, p) => s + map.value[map.at(p.x, p.n)], 0) / path.length;
    const turn = path.slice(1).reduce((s, p) => s + Math.min(1, Math.abs(p.k) * RADIUS), 0) / path.length;
    const climb = path.slice(1).reduce((s, p, i) => s + Math.abs(world.heightAt(p.x, p.n) - world.heightAt(path[i].x, path[i].n)), 0);
    const home = Math.hypot(path[0].x - c.near[0], path[0].n - c.near[1]), score = nice * 3 - Math.abs(turn - 0.45) + Math.min(climb, 200) / 400 - home / 1500 - Math.max(0, steep - 0.3) * 12;
    if (!best || score > best.score) best = { score, path, nice, steep, turn, climb };
  }
  console.log(c.id, tries, 'yritystä', best && { score: best.score.toFixed(2), luonto: best.nice.toFixed(2), jyrkin: best.steep.toFixed(2), kaarteet: best.turn.toFixed(2), nousut: Math.round(best.climb) });
  if (!best) throw Error('Reittiä ei löytynyt: ' + c.id);
  return best.path.filter((_, i) => i % 2 === 0 || i === best.path.length - 1).map((p) => [Math.round(p.x * 10) / 10, Math.round(p.n * 10) / 10]);
}
const only = process.argv[3];
const target = process.env.OUT || new URL('../js/xc-routes.mjs', import.meta.url);
const out = only ? { ...(await import('../js/xc-routes.mjs')).XC_ROUTES } : {};
for (const c of COURSES) if (!only || only === c.id) out[c.id] = search(c);
const text = `// Luotu komennolla node tools/xc-routes.mjs. Älä muokkaa käsin.\n// Maastoratojen reitit pelin koordinaatteina [x, n], pisteiden väli noin ${STEP * 2} m.\nexport const XC_ROUTES = {\n${Object.entries(out).map(([id, r]) => `  ${id}: ${JSON.stringify(r)},\n`).join('')}};\n`;
writeFileSync(target, text);
