// Ruokakaupat (Alepa, S-market, Prisma, K-kaupat, Lidl) ja niiden kadunpuoleiset ovet -> js/grocery-sites.mjs
// Käyttö: node tools/groceries.mjs osm.json
// osm.json = { elements } OpenStreetMapista: shop- ja entrance-kohteet (center) sekä kauppojen osoitekadut (highway, geometry).
// © OpenStreetMapin tekijät (ODbL).
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { project, WORLD, pip } from '../js/geo.js';
import { chainOf } from '../js/groceries.mjs';
import { WEST_SHOPS } from '../js/west-service-data.mjs';

registerHooks({ resolve(s, c, next) { return next(s === 'three' ? new URL('../vendor/three.module.js', import.meta.url).href : s.startsWith('three/addons/') ? new URL('../vendor/addons/' + s.slice(13), import.meta.url).href : s, c); } });
const { playWorld } = await import('../dev/play-world.mjs');
const { world, data } = await playWorld();
const r1 = (v) => Math.round(v * 10) / 10, sep = (a, b) => Math.hypot(a.x - b.x, a.n - b.n);

// ---- Kaupat ----
const NAMES = { 'osm:way:47395023': 'Alepa Jollas', 'osm:way:220341511': 'K-Market Suomenlinna', 'osm:node:6060938333': 'Lidl Redi' };
const IN_MALL = { 'osm:node:7308570888': 'hertsi' };      // Prisman piste on kartan reunan takana, kauppa on Hertsissä
const osm = JSON.parse(readFileSync(process.argv[2])).elements;
const at = (e) => project(e.lat ?? e.center.lat, e.lon ?? e.center.lon);
const found = osm.filter((e) => /^(supermarket|convenience)$/.test(e.tags?.shop) && chainOf(e.tags.name || e.tags.brand)).map((e) => {
  const p = at(e), t = e.tags;
  return { id: `osm:${e.type}:${e.id}`, name: t.name || t.brand, branch: t.branch, street: t['addr:street'], x: r1(p.x), n: r1(p.n), kind: t.shop };
}).filter((s) => s.x > WORLD.minX + 10 && s.x < WORLD.maxX - 10 && s.n > WORLD.minN + 10 && s.n < WORLD.maxN);
const doors = osm.filter((e) => e.type === 'node' && e.tags?.entrance && !/^(staircase|garage|emergency|service|exit)$/.test(e.tags.entrance)).map((e) => ({ ...at(e), main: e.tags.entrance === 'main' || e.tags.entrance === 'shop' }));
// Pelissä jo olevat kaupat säilyttävät löytöavaimensa
const local = data.kiosks.filter((k) => chainOf(k.name)).map((k) => ({ ...k, key: `kiosk|${k.name}|${Math.round(k.x / 25)},${Math.round(k.n / 25)}` }));
const west = WEST_SHOPS.filter((k) => chainOf(k.name)).map((k) => ({ ...k, key: 'west-service|' + k.id }));
const old = [...local, ...west];
const list = found.map((s) => { const o = old.find((k) => chainOf(k.name) === chainOf(s.name) && sep(k, s) < 60); return { ...s, key: o?.key || 'grocery|' + s.id, name: NAMES[s.id] || (o?.id && o.name) || [s.name, s.branch || s.street].filter(Boolean).join(' ') }; });
for (const o of old) if (!list.some((s) => s.key === o.key)) console.log('Ei enää OSM:ssä:', o.name, o.x, o.n);

const named = new Map();
for (const e of osm) if (e.tags?.highway) { const list = named.get(e.tags.name) || []; named.set(e.tags.name, list); list.push({ pts: e.geometry.map((g) => { const p = project(g.lat, g.lon); return [p.x, p.n]; }) }); }

// ---- Ovi: rakennuksen seinä, jonka edestä pääsee esteettä kadulle ----
const streets = data.roads.filter((r) => r.kind !== 'path'), paths = data.roads.filter((r) => r.kind === 'path');
const onSeg = (p, a, b) => { const dx = b[0] - a[0], dn = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.n - a[1]) * dn) / (dx * dx + dn * dn || 1))); return { x: a[0] + dx * t, n: a[1] + dn * t }; };
const nearestOn = (p, roads, max) => { let best = null; for (const r of roads) for (let i = 1; i < r.pts.length; i++) { const q = onSeg(p, r.pts[i - 1], r.pts[i]), d = sep(p, q); if (d < (best?.d ?? max)) best = { ...q, d }; } return best; };
function frontOf(shop) {
  const address = named.get(shop.street) || [];
  const near = data.buildings.filter((b) => !(b.mh > 3) && b.pts.some((q) => Math.hypot(q[0] - shop.x, q[1] - shop.n) < 160));
  const wallGap = (b) => Math.min(...b.pts.map((q, i) => sep(shop, onSeg(shop, q, b.pts[(i + 1) % b.pts.length]))));
  const inside = near.filter((b) => pip(shop.x, shop.n, b.pts));
  const home = inside.length ? inside : near.sort((a, b) => wallGap(a) - wallGap(b)).slice(0, 1);
  const solid = (x, n) => near.some((b) => pip(x, n, b.pts));
  let best = null;
  for (const b of home) for (let i = 0; i < b.pts.length; i++) {
    const p = b.pts[i], q = b.pts[(i + 1) % b.pts.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 3.4) continue;
    const t = [(q[0] - p[0]) / len, (q[1] - p[1]) / len]; let out = [t[1], -t[0]];
    if (pip((p[0] + q[0]) / 2 + out[0] * 0.3, (p[1] + q[1]) / 2 + out[1] * 0.3, b.pts)) out = [-out[0], -out[1]];
    for (let l = 1.7; l <= len - 1.69; l += 0.5) {
      const x = p[0] + t[0] * l, n = p[1] + t[1] * l, away = (d, s = 0) => [x + out[0] * d + t[0] * s, n + out[1] * d + t[1] * s];
      if ([-1.6, 0, 1.6].some((s) => solid(...away(0.4, s)) || solid(...away(2.5, s)))) continue;
      const stop = [3, 3.5, 4, 5].map((d) => away(d)).find((f) => world.onLand(...f) && world.walkable(...f, 1.2));
      if (!stop) continue;
      const door = { x, n }, d = sep(door, shop);
      if (d > 45) continue;
      const street = nearestOn(door, streets, 60), path = nearestOn(door, paths, 40), mapped = doors.filter((e) => sep(e, door) < 1.5);
      // Näköyhteys kadulle: ei toista rakennusta välissä
      const sees = (r) => { if (!r) return false; const face = ((r.x - x) * out[0] + (r.n - n) * out[1]) / (r.d || 1); if (r.d > 1 && face < 0.5) return false; for (let k = 1; k < 12; k++) { const f = k / 12; if (r.d * f > 0.6 && solid(x + (r.x - x) * f, n + (r.n - n) * f)) return false; } return true; };
      const own = address.length ? nearestOn(door, address, 45) : null, addressed = sees(own);
      const cost = d - (addressed ? 14 - own.d * 0.2 : 0) + (sees(street) ? street.d * 0.35 : sees(path) ? 16 + path.d * 0.35 : 45) - (mapped.some((e) => e.main) ? 14 : mapped.length ? 8 : 0) + (3.2 - Math.min(3.2, l, len - l)) * 3 + ([-3, 3].some((s) => solid(...away(3, s))) ? 5 : 0);
      if (!best || cost < best.cost) best = { cost, x, n, out, half: Math.min(3.2, l, len - l), stop, d, street: sees(street) ? street.d : null, addressed, mapped: mapped.length, building: Number(b.id), h: b.h };
    }
  }
  return best;
}
const sites = [];
for (const s of list) {
  const mall = world.malls.find((m) => m.id === IN_MALL[s.id] || m.contains(s.x, s.n)), f = mall ? null : frontOf(s);
  console.log(s.name.padEnd(30), (s.street || '–').padEnd(22), mall ? 'KAUPPAKESKUS ' + mall.name : f ? `ovi ${r1(f.d)} m pisteestä, katu ${f.street === null ? '–' : r1(f.street) + ' m'}, osoitekatu ${f.addressed ? 'kyllä' : 'ei'}, OSM-ovi ${f.mapped}, puolikas ${r1(f.half)}` : 'EI OVEA');
  if (!mall && !f) continue;
  sites.push({ id: s.id, key: s.key, name: s.name, x: s.x, n: s.n, ...(mall ? { mall: mall.id } : { door: [r1(f.x), r1(f.n)], out: f.out.map((v) => Math.round(v * 1000) / 1000), half: r1(f.half), stop: f.stop.map(r1) }) });
}
sites.sort((a, b) => a.name.localeCompare(b.name, 'fi') || a.x - b.x);
writeFileSync(new URL('../js/grocery-sites.mjs', import.meta.url), `// Tehty työkalulla tools/groceries.mjs. Älä muokkaa käsin. © OpenStreetMapin tekijät (ODbL).
// x, n = kaupan paikka; door = oven kohta seinässä; out = ulos seinästä; half = julkisivun puolikas; stop = pysähdyspaikka
export const GROCERY_SITES = Object.freeze([
${sites.map((s) => '  ' + JSON.stringify(s)).join(',\n')},
]);
`);
console.log(`${sites.length} kauppaa`);
