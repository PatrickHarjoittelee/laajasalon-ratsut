import { paintSports, sportsAreaAt, sportsSurfaceAt, sportsFences, sportsHallStyle } from './sports-sites.mjs';
import { buildSports, addTennisHallSign } from './sports-render.js';
import { paintTrailGolf, buildTrailGolf } from './trail-golf.js';
import { markTrailRoads, TRAIL_WOODS, GOLF_ROCK, golfRockHeight } from './forest-trails.mjs';
// Rakentaa 3D-maailman OpenStreetMap-datasta: maa, meri, tiet, rakennukset, puut, törmäyskartta ja minikartta.
import { createColliders } from './collision.mjs';
import { foundationProfile, foundationDatum } from './building-foundations.mjs';
import { buildNamedBridges, bridgeInterior } from './bridges.js';
import { buildMapFences } from './map-fences-render.js';
import { buildMarinas } from './marinas.js';
import { schoolPlans,buildSchool } from './school.js';
import { saariMallPlan, mallPlan, buildMall } from './saari-mall.js';
import { MALL_SITES } from './mall-sites.mjs';
import { westParkFences } from './west-service-data.mjs';
import { WATER_Y } from './swimming.mjs';
import { makeShallows, SHOALS, SWIM_DEPTH } from './shallows.mjs';
import { pisaraStyle } from './pisara.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD, OLD_WORLD, pip, area } from './geo.js';
import { bridgeDecks, deckAt, junctions, nearIndex, splitAtJunctions, smoothRoads, joinLines, edgeAt, junctionFillets, hideUnderRoads, crosswalks } from './road-shape.mjs';
import { lampRoadIndex } from './street-lamps.mjs';
import { roadSurface, roadStyle, roadTile, TILE_LENGTH, HOOF_SOUND } from './road-surfaces.mjs';
import { GRID, SURFACES, decodeLegacyGrid, surfaceAt, splitBySurface, matchHouses, houseStyle, wallCells } from './built.mjs';
import { facadeLayer, facadeMaterial } from './facades.js';
import { westStyle, westWallCells } from './west-landmarks.mjs';
import { makeHoofGround } from './hoof-ground.mjs';
import { makeWater, waterPlane } from './water.js';
import { detailSaariRoad, makeSaariAggregate, saariCurbs } from './saari-street-pilot.js';

const CELL = 4;
export const MINI_S = 3; // metriä / pikseli minikartan pohjakuvassa

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pienet talot: punamulta, keltainen, valkoinen, harmaansininen. Kerrostalot: rapatut vaaleat ja tiilen sävyt.

const hashId = (id) => ((Math.imul((id | 0) + 7919, 2654435761) >>> 0) % 1000) / 1000;
function plain(g) { // yhdistämistä varten: ei-indeksoitu, uv nollilla
  const ng = g.index ? g.toNonIndexed() : g;
  ng.deleteAttribute('uv');
  ng.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
  return ng;
}
function paint(g, color) {
  const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function lam(color, layer = 0, extra = {}) {
  return new THREE.MeshLambertMaterial({
    color, polygonOffset: layer > 0, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer, side: THREE.DoubleSide, ...extra,
  });
}

function fillMesh(polys, color, y, layer) {
  const geos = [];
  for (const pts of polys) {
    if (!pts || pts.length < 3) continue;
    try {
      const shape = new THREE.Shape(pts.map(([x, n]) => new THREE.Vector2(x, n)));
      const g = new THREE.ShapeGeometry(shape);
      g.rotateX(-Math.PI / 2);
      g.deleteAttribute('uv');
      geos.push(g);
    } catch { /* viallinen monikulmio */ }
  }
  if (!geos.length) return null;
  const mesh = new THREE.Mesh(mergeGeometries(geos, false), lam(color, layer));
  mesh.position.y = y;
  return mesh;
}

// skirts: siltojen reunapalkit kerätään tähän
function ribbonMesh(lines, color, y, layer, gh = null, surface = null, skirts = null) {
  const pos = [], idx = [], uv = surface ? [] : null;
  for (let { pts, w, deck, before, after } of lines) {
    if (pts.length < 2) continue;
    if (gh) { // tihennetään, jotta tie seuraa maastoa
      const dense = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i - 1], q = pts[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.ceil(L / 4);
        for (let j = 1; j <= k; j++) dense.push([p[0] + ((q[0] - p[0]) * j) / k, p[1] + ((q[1] - p[1]) * j) / k]);
      }
      pts = dense;
    }
    const base = pos.length / 3;
    let distance = 0, last = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const { nx, nn, k: miter } = edgeAt(pts, i, before, after), hw = w / 2 * miter;
      // Reunat seuraavat maastoa erikseen: tie ei jää vaakasuoraksi rinteessä ilmaan tai maan alle, ja hevonen kulkee tien pinnalla
      const x1 = p[0] + nx * hw, n1 = p[1] + nn * hw, x2 = p[0] - nx * hw, n2 = p[1] - nn * hw;
      let g1 = gh ? gh(x1, n1) : 0, g2 = gh ? gh(x2, n2) : 0;
      // Leveän tien keskikohta voi olla kummulla: nostetaan tietä, jotta nurmi ei puske läpi
      if (gh && w > 4) { const up = Math.min(0.3, Math.max(0, ...[0.25, 0.5, 0.75].map((t) => gh(x1 + (x2 - x1) * t, n1 + (n2 - n1) * t) - g1 - (g2 - g1) * t))); g1 += up; g2 += up; }
      const dy = deck ? deckAt(deck, p[0], p[1]) : -Infinity;
      const y1 = gh ? Math.max(g1, dy) + 0.04 : 0, y2 = gh ? Math.max(g2, dy) + 0.04 : 0;
      const side = skirts && dy > Math.min(g1, g2) + 0.3 ? [[x1, y1, -n1], [x2, y2, -n2]] : null;
      if (side && last) for (const s of [0, 1]) {
        const [ax, ay, az] = last[s], [bx, by, bz] = side[s], t = y + 0.02, u = y - 0.75;
        skirts.push(ax, ay + t, az, bx, by + t, bz, bx, by + u, bz, ax, ay + t, az, bx, by + u, bz, ax, ay + u, az);
      }
      last = side;
      pos.push(x1, y1, -n1, x2, y2, -n2);
      if (uv) {
        if (i) distance += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
        const v = distance / TILE_LENGTH[surface.kind];
        uv.push(0, v, 1, v);
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const normals = new Float32Array(pos.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setIndex(idx);
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(g, lam(color, layer, surface ? { map: surface.map } : {}));
  mesh.position.y = y;
  return mesh;
}

// Tienpäiden puolikaaret ja risteysten kaarevat kulmat: viuhkat, jotka seuraavat maastoa. Jäävät teiden alle ja täyttävät vain kolot.
function fanMesh(fans, color, y, layer, gh, surface) {
  const pos = [], uv = [], idx = [];
  for (const { center: [cx, cn], rim, span } of fans) {
    const RINGS = Math.max(1, Math.ceil(span / 7)), base = pos.length / 3, put = (x, n) => { pos.push(x, gh(x, n) + 0.04, -n); uv.push(0.5 + (x - cx) / span * 0.3, n / TILE_LENGTH[surface.kind]); };
    put(cx, cn);
    for (let r = 1; r <= RINGS; r++) for (const [x, n] of rim) put(cx + (x - cx) * r / RINGS, cn + (n - cn) * r / RINGS);
    const m = rim.length, at = (r, i) => (r ? base + 1 + (r - 1) * m + i : base);
    for (let r = 0; r < RINGS; r++) for (let i = 1; i < m; i++) {
      if (r) idx.push(at(r, i - 1), at(r + 1, i - 1), at(r, i), at(r, i), at(r + 1, i - 1), at(r + 1, i)); else idx.push(base, at(1, i - 1), at(1, i));
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry(), normals = new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0));
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, lam(color, layer, { map: surface.map }));
  mesh.position.y = y;
  return mesh;
}

// Pieni toistuva kohinakuva: rikkoo tasaisen värin (nurmi ei näytä maalatulta lattialta)
function makeDetailTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    const px = r() * 256, py = r() * 256, rad = 1.5 + r() * 7;
    const v = r() < 0.5 ? 255 : 0;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      x.fillStyle = `rgba(${v},${v},${v},${0.035 + r() * 0.06})`;
      x.beginPath(); x.arc(px + ox, py + oy, rad, 0, 6.3); x.fill();
    }
  }
  for (let i = 0; i < 5000; i++) { // heinänkarvat
    const px = r() * 256, py = r() * 256, v = r() < 0.5 ? 255 : 0;
    x.fillStyle = `rgba(${v},${v},${v},0.16)`; x.fillRect(px, py, 1, 1 + r() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

const KIND_COLOR = {
  park: '#9fcb80', garden: '#a5cf86', common: '#9fcb80', village_green: '#9fcb80', recreation_ground: '#a3cf86',
  nature_reserve: '#8cbf7a', grass: '#a3cf86', meadow: '#abd48a', grassland: '#a8cf86', scrub: '#78a864',
  heath: '#8fa86a', wetland: '#7fb59a', bare_rock: '#a9a8a0', cemetery: '#8ab07c',
  residential: '#98c07e', industrial: '#aaa89c', commercial: '#b1afa3', retail: '#b1afa3', farmland: '#c9d27e',
  allotments: '#8dc06f', brownfield: '#b3a98a', construction: '#b8a98c', pitch: '#c7b777', playground: '#d6c88a', beach: '#ead9a0',
};
const FIELD_COLOR = { asphalt: '#8b8e8f', red: '#a8705f', pavers: '#aca496', sett: '#99968f', dust: '#d3c6a8', gravel: '#b9ab91', sand: '#e6d29c', bark: '#8f6a4b', grass: '#9fd07c', turf: '#5fb457', dirt: '#a58a63' };
const KIND_LAYER = { residential: 1, industrial: 1, commercial: 1, retail: 1, farmland: 1, allotments: 1, brownfield: 1, construction: 1, beach: 3, pitch: 4, playground: 4 };

// Kattomuodot suorakulmaiselle rakennukselle: harja-, aumakatto, pyramidi ja pulpettikatto.
// o: { shape, rh (kattokorkeus), across (harja poikittain), total (h on kokonaiskorkeus) }. Palauttaa { g, chim, wallH } tai null.
const PITCHED = new Set(['gabled', 'gambrel', 'saltbox', 'hipped', 'mansard', 'half-hipped', 'pyramidal', 'skillion']);
function roofGeo(pts, h, color, chimney, o = {}) {
  const shape = o.shape || o.guess || 'gabled';
  if (!PITCHED.has(shape)) return null;
  const tagged = !!o.shape;
  if (pts.length > 12) return null;
  const a = Math.abs(area(pts));
  if (a < 5 || a > (o.sports ? 4500 : tagged ? 1800 : 1100) || h > (tagged ? 30 : 16)) return null;
  let best = 0, th = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > best) { best = l; th = Math.atan2(q[1] - p[1], q[0] - p[0]); }
  }
  const c = Math.cos(th), sn = Math.sin(th);
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [x, n] of pts) {
    const u = x * c + n * sn, v = -x * sn + n * c;
    if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
  }
  const L = u1 - u0, W = v1 - v0;
  if (L * W <= 0 || a / (L * W) < 0.72) return null;
  const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, hu = L / 2 + 0.35, hv = W / 2 + 0.35;
  const alongU = o.across ? hu < hv : hu >= hv;       // harjan suunta
  const half = alongU ? hv : hu, lenHalf = alongU ? hu : hv;
  let rh = o.rh;
  if (!rh) rh = shape === 'pyramidal' ? Math.min(5, Math.max(1.2, Math.min(hu, hv) * 0.9)) : shape === 'skillion' ? Math.min(2.5, Math.max(1, half * 0.35)) : Math.min(tagged ? 5 : 3.4, Math.max(1.1, half * 0.5));
  if (!o.rh && !tagged && o.slope) rh = Math.min(6, Math.max(0.35, half * o.slope));
  const wallH = o.total ? Math.max(2.5, h - rh) : h;
  const ins = shape === 'hipped' || shape === 'mansard' ? Math.min(half * 0.95, lenHalf * 0.9) : shape === 'half-hipped' ? half * 0.4 : shape === 'pyramidal' ? lenHalf - 0.01 : 0;
  const P = (u, y, v) => [u * c - v * sn, y, -(u * sn + v * c)]; // (x, y, z = -n)
  const A = P(uc - hu, 0, vc + hv), B = P(uc + hu, 0, vc + hv), D = P(uc - hu, 0, vc - hv), E = P(uc + hu, 0, vc - hv);
  let tris;
  if (shape === 'skillion') {
    const up = (q) => [q[0], q[1] + rh, q[2]];
    if (alongU) { // korkea reuna v = vc - hv
      const D2 = up(D), E2 = up(E);
      tris = [[A, B, E2], [A, E2, D2], [A, D, D2], [B, E, E2], [D, E, E2], [D, E2, D2]];
    } else {      // korkea reuna u = uc - hu
      const A2 = up(A), D2 = up(D);
      tris = [[A2, D2, E], [A2, E, B], [A, B, A2], [D, E, D2], [A, D, D2], [A, D2, A2]];
    }
  } else if (alongU) {
    const R1 = P(uc - hu + ins, rh, vc), R2 = P(uc + hu - ins, rh, vc);
    tris = [[A, B, R2], [A, R2, R1], [D, R2, E], [D, R1, R2], [A, D, R1], [B, E, R2]];
  } else {
    const R1 = P(uc, rh, vc - hv + ins), R2 = P(uc, rh, vc + hv - ins);
    tris = [[B, E, R1], [B, R1, R2], [A, D, R1], [A, R1, R2], [A, B, R2], [D, E, R1]];
  }
  const cen = P(uc, rh / 3, vc);
  const pos = [], nor = [], col = [];
  const cc = new THREE.Color(color);
  for (const t of tris) {
    let [p1, p2, p3] = t;
    const e1 = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]], e2 = [p3[0] - p1[0], p3[1] - p1[1], p3[2] - p1[2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
    const mx = (p1[0] + p2[0] + p3[0]) / 3 - cen[0], my = (p1[1] + p2[1] + p3[1]) / 3 - cen[1], mz = (p1[2] + p2[2] + p3[2]) / 3 - cen[2];
    if (nx * mx + ny * my + nz * mz < 0) { [p2, p3] = [p3, p2]; nx = -nx; ny = -ny; nz = -nz; }
    const len = Math.hypot(nx, ny, nz) || 1; nx /= len; ny /= len; nz /= len;
    for (const q of [p1, p2, p3]) { pos.push(q[0], q[1] + wallH, q[2]); nor.push(nx, ny, nz); col.push(cc.r, cc.g, cc.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  let chim = null;
  if (chimney && shape !== 'skillion' && shape !== 'pyramidal') {
    const cp = alongU ? P(uc + hu * 0.45, 0, vc) : P(uc, 0, vc + hv * 0.45);
    chim = new THREE.BoxGeometry(0.6, 1.5, 0.6);
    chim.rotateY(-th);
    chim.translate(cp[0], wallH + rh * 0.9, cp[2]);
    chim = paint(plain(chim), '#8a4a3a');
  }
  return { g, chim, wallH };
}



export function buildWorld(scene, data, { lite = false } = {}) {
  if(!data.demo) data={...data,roads:markTrailRoads(data.roads)};
  const W = WORLD;
  const GW = Math.ceil((W.maxX - W.minX) / CELL) + 1;
  const GH = Math.ceil((W.maxN - W.minN) / CELL) + 1;
  const blocked = new Uint8Array(GW * GH);
  const cellOf = (x, n) => {
    const i = Math.floor((x - W.minX) / CELL), j = Math.floor((n - W.minN) / CELL);
    return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i;
  };
  function markPoly(poly) {
    let x0 = 1e9, n0 = 1e9, x1 = -1e9, n1 = -1e9;
    for (const [x, n] of poly) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (n < n0) n0 = n; if (n > n1) n1 = n;
      const c = cellOf(x, n); if (c >= 0) blocked[c] = 1;
    }
    const i0 = Math.max(0, Math.floor((x0 - W.minX) / CELL)), i1 = Math.min(GW - 1, Math.floor((x1 - W.minX) / CELL));
    const j0 = Math.max(0, Math.floor((n0 - W.minN) / CELL)), j1 = Math.min(GH - 1, Math.floor((n1 - W.minN) / CELL));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if (pip(W.minX + (i + 0.5) * CELL, W.minN + (j + 0.5) * CELL, poly)) blocked[j * GW + i] = 1;
      }
    }
  }
  // Karkea ruudukko (blocked) riittää puiden ja kivien sijoitteluun; kulku käyttää tarkkoja ääriviivoja (colliders)
  const colliders = createColliders();
  // The mapped pylon and bridge service room belong to the custom bridge structure.
  // The service room is at ground level underneath the east deck, not a blocking house.
  const mappedPylon = b => !data.demo && [1205899468,1197038742].includes(Number(b.id));
  const mallPlans = [saariMallPlan(data), ...MALL_SITES.map(config=>mallPlan(data,config))].filter(Boolean);
  const schools=schoolPlans(data);
  const publicPlans=[...mallPlans,...schools];
  const mallOwns = b => publicPlans.some(plan=>plan.owns(b));
  const mallContains = (x,n) => publicPlans.some(plan=>plan.contains(x,n));
  for (const b of data.buildings) { if (mappedPylon(b)) continue; markPoly(b.pts); if (!mallOwns(b) && !(b.mh > 3)) colliders.addPolygon(b.pts); }   // ilmassa olevan osan ali mahtuu
  for (const w of data.water) markPoly(w);

  // ---- Maa ja meri ----
  // Rantaviivan renkaista puuttuu manner, jonka viiva jatkuu kartan ulkopuolelle. Kaupungin korkeusmallista leivottu maa-alue täydentää sen.
  const hasLand = data.land.length > 0;
  const landCells = hasLand && data.elev?.land ? decodeLegacyGrid(data.elev.land,data.elev.westLand) : null;
  const paintLand = (ctx, fill) => { if (!landCells) return; ctx.fillStyle = fill; for (let j = 0; j < GRID.h; j++) for (let i = 0; i < GRID.w;) { let k = i; while (k < GRID.w && landCells[j * GRID.w + k]) k++; if (k > i) ctx.fillRect(i, j, k - i, 1); i = k + 1; } };
  const landBoxes = data.land.map((r) => {
    let x0 = 1e9, n0 = 1e9, x1 = -1e9, n1 = -1e9;
    for (const [x, n] of r) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (n < n0) n0 = n; if (n > n1) n1 = n; }
    return { r, x0, n0, x1, n1 };
  });
  const inLandArea = (x, n) => {
    if (landCells) { const i = Math.floor((x - W.minX) / GRID.step), j = Math.floor((W.maxN - n) / GRID.step); if (i >= 0 && j >= 0 && i < GRID.w && j < GRID.h) { if (x<OLD_WORLD.minX && data.elev.westLand) return !!landCells[j*GRID.w+i]; if(landCells[j*GRID.w+i])return true; } }
    if (!hasLand) return true;
    for (const b of landBoxes) if (x >= b.x0 && x <= b.x1 && n >= b.n0 && n <= b.n1 && pip(x, n, b.r)) return true;
    return false;
  };

  // ---- Maaston väri: yksi tekstuuri (maa, puistot, metsä, vesi) ----
  const TS = 3; // m / pikseli
  const tw = Math.ceil((W.maxX - W.minX) / TS), th = Math.ceil((W.maxN - W.minN) / TS);
  const tcv = document.createElement('canvas'); tcv.width = tw; tcv.height = th;
  const tx = tcv.getContext('2d', { willReadFrequently: true });
  const TX = (x) => (x - W.minX) / TS, TY = (n) => (W.maxN - n) / TS;
  const tpoly = (pts, fill) => { tx.beginPath(); pts.forEach(([x, n], i) => (i ? tx.lineTo(TX(x), TY(n)) : tx.moveTo(TX(x), TY(n)))); tx.closePath(); tx.fillStyle = fill; tx.fill(); };
  tx.fillStyle = '#3f86b0'; tx.fillRect(0, 0, tw, th);
  if (hasLand) data.land.forEach((r) => tpoly(r, '#8fb872')); else { tx.fillStyle = '#8fb872'; tx.fillRect(0, 0, tw, th); }
  if(data.elev?.westLand){tx.fillStyle='#3f86b0';tx.fillRect(0,0,1300,th);}
  paintLand(tx, '#8fb872');
  const greens = data.green.filter((g) => KIND_COLOR[g.kind]).sort((a, b) => (KIND_LAYER[a.kind] ?? 2) - (KIND_LAYER[b.kind] ?? 2));
  for (const g of greens) tpoly(g.pts, KIND_COLOR[g.kind]);
  data.wood.forEach((w) => tpoly(w, '#6aa561'));
  if(!data.demo){TRAIL_WOODS.filter(w=>w.paint!==false).forEach(w=>tpoly(w.poly,'#6aa561'));paintTrailGolf(tpoly);}
  data.water.forEach((w) => tpoly(w, '#3f86b0'));
  // Kaupungin kentät, aukiot ja pysäköintialueet: oikea pinta (nurmi, hiekka, kivituhka, asfaltti)
  const fields = data.built ? decodeLegacyGrid(data.built.surfaces.field) : null;
  if (fields) for (let j = 0; j < th; j++) for (let i = 0; i < tw;) {
    const v = fields[j * GRID.w + i]; let k = i + 1;
    while (k < tw && fields[j * GRID.w + k] === v) k++;
    const c = v && FIELD_COLOR[SURFACES[v]];
    if (c) { tx.fillStyle = c; tx.fillRect(i, j, k - i, 1); }
    i = k;
  }
  if(!data.demo)paintSports(tpoly);
  const pix = tx.getImageData(0, 0, tw, th).data;
  const maskPixel = (i, j) => {
    if (data.elev?.westLand && landCells && i<1300) return !landCells[j * GRID.w + i];
    const k = (j * tw + i) * 4;
    return pix[k + 2] > pix[k] + 40 && pix[k + 2] > pix[k + 1] + 10;
  };
  const isWaterPx = (x, n) => {
    const i = Math.floor(TX(x)), j = Math.floor(TY(n));
    return i < 0 || j < 0 || i >= tw || j >= th || maskPixel(i, j);
  };
  // Kosteikot ja muut viheralueet voivat jatkua rantaviivan ulkopuolelle. Kaikki maaksi piirretty myös kantaa.
  const onLand = (x, n) => inLandArea(x, n) || !isWaterPx(x, n);
  const water = makeWater({ width: tw, height: th, isWater: maskPixel, minX: W.minX, maxN: W.maxN, metersPerPixel: TS, lite });
  const sea = new THREE.Mesh(waterPlane(), water.material);
  sea.name = 'Väreilevä vesi';
  sea.renderOrder = -1;                  // läpikuultavista ensimmäisenä: nimilaput, lasit ja roiskeet piirtyvät veden päälle
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = WATER_Y;
  scene.add(sea);
  // Maaston kuvassa vesi on hiekkaa: muuten sininen vuotaisi rannan nurmelle, kun kuvaa pehmennetään
  const beach = tx.getImageData(0, 0, tw, th), bp = beach.data;
  for (let j = 0, k = 0; j < th; j++) for (let i = 0; i < tw; i++, k += 4) if (water.pixels[k / 2] || (bp[k + 2] > bp[k] + 15 && bp[k + 2] > bp[k + 1] - 8)) { bp[k] = 201; bp[k + 1] = 184; bp[k + 2] = 140; }
  tx.putImageData(beach, 0, 0);
  const groundTex = new THREE.CanvasTexture(tcv);
  groundTex.colorSpace = THREE.SRGBColorSpace; groundTex.anisotropy = 4;
  groundTex.wrapS = groundTex.wrapT = THREE.ClampToEdgeWrapping;

  // ---- Korkeusmalli ja maastomesh ----
  const E = data.elev;
  const eAt = (x, n) => {
    if (!E) return 0;
    const fx = (x - E.minX) / E.step, fy = (n - E.minN) / E.step;
    let i = Math.floor(fx), j = Math.floor(fy);
    i = Math.max(0, Math.min(E.w - 2, i)); j = Math.max(0, Math.min(E.h - 2, j));
    const ax = Math.max(0, Math.min(1, fx - i)), ay = Math.max(0, Math.min(1, fy - j)), k = j * E.w + i, v = E.vals;
    return ((v[k] * (1 - ax) + v[k + 1] * ax) * (1 - ay) + (v[k + E.w] * (1 - ax) + v[k + E.w + 1] * ax) * ay) * E.unit;
  };
  const rockBase = E && !data.demo ? eAt(...GOLF_ROCK.centre) : 0;
  const T = 12.5;
  const NX = Math.ceil((tw * TS) / T) + 1, NZ = Math.ceil((th * TS) / T) + 1;
  const TH = new Float32Array(NX * NZ);     // pelin maanpinta (>= 0.05)
  const meshY = new Float32Array(NX * NZ);  // piirrettävä pinta
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const x = W.minX + i * T, n = W.minN + j * T;
      const raw = E ? Math.max(0.05, eAt(x, n)) : 0.05;
      const g = E && !data.demo ? golfRockHeight(x,n,raw,rockBase) : raw;
      TH[j * NX + i] = g;
      if (!isWaterPx(x, n)) { meshY[j * NX + i] = g; continue; }
      meshY[j * NX + i] = WATER_Y + 0.05;      // ranta laskeutuu vesirajaan, muttei jää veden alle; vedessä pinta on matalikon pohja
      // Kosteikon reuna laskeutuu veteen, muttei jää sen alle
      edge: for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const px = x + a * T / 2, pn = n + b * T / 2;
        if (isWaterPx(px, pn) || inLandArea(px, pn)) continue;
        meshY[j * NX + i] = TH[j * NX + i] = Math.min(g, 0.1);
        break edge;
      }
    }
  }
  const detail = makeDetailTexture();
  let terrainGeo = null;
  const sampleTerrain = (values, x, n) => {
    const fx = (x - W.minX) / T, fy = (n - W.minN) / T;
    let i = Math.floor(fx), j = Math.floor(fy);
    i = Math.max(0, Math.min(NX - 2, i)); j = Math.max(0, Math.min(NZ - 2, j));
    const ax = Math.max(0, Math.min(1, fx - i)), ay = Math.max(0, Math.min(1, fy - j)), k = j * NX + i;
    // Sama kolmiojako kuin maastoverkossa (a,b,c / b,d,c), jotta tiet, hevonen ja maa ovat täsmälleen samalla pinnalla
    if (ax + ay <= 1) return values[k] + ax * (values[k + 1] - values[k]) + ay * (values[k + NX] - values[k]);
    return values[k + NX + 1] + (1 - ax) * (values[k + NX] - values[k + NX + 1]) + (1 - ay) * (values[k + 1] - values[k + NX + 1]);
  };
  const heightAt = (x,n) => E ? sampleTerrain(TH,x,n) : 0;
  const drawnHeightAt = (x,n) => sampleTerrain(meshY,x,n);
  {
    const pos = new Float32Array(NX * NZ * 3), uv = new Float32Array(NX * NZ * 2), idx = new Uint32Array((NX - 1) * (NZ - 1) * 6);
    for (let j = 0; j < NZ; j++) {
      for (let i = 0; i < NX; i++) {
        const k = j * NX + i, x = W.minX + i * T, n = W.minN + j * T;
        pos[k * 3] = x; pos[k * 3 + 1] = meshY[k]; pos[k * 3 + 2] = -n;
        uv[k * 2] = (x - W.minX) / (tw * TS); uv[k * 2 + 1] = 1 - (W.maxN - n) / (th * TS);
      }
    }
    let q = 0;
    for (let j = 0; j < NZ - 1; j++) {
      for (let i = 0; i < NX - 1; i++) {
        const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1;
        idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c;   // yläpuoli (z = -n)
      }
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    tg.setIndex(new THREE.BufferAttribute(idx, 1));
    tg.computeVertexNormals();
    const tmat = new THREE.MeshLambertMaterial({ map: groundTex });
    tmat.onBeforeCompile = (sh) => {
      sh.uniforms.detailMap = { value: detail };
      sh.uniforms.coastMask = { value: water.mask };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform sampler2D detailMap;\nuniform sampler2D coastMask;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          // Ground's CanvasTexture is flipped; the mask's first row is geographic north.
          if (texture2D(coastMask, vec2(vMapUv.x, 1.0 - vMapUv.y)).r >= 0.5) discard;
          float dA = texture2D(detailMap, vWPos.xz * 0.19).r;
          float dB = texture2D(detailMap, vWPos.xz * 0.023 + 0.37).r;
          diffuseColor.rgb *= (0.74 + 0.52 * dA) * (0.82 + 0.36 * dB);`);
    };
    const terrain = new THREE.Mesh(tg, tmat);
    terrain.receiveShadow = true;
    terrain.name = 'Maasto'; terrain.userData.tiles = 'view';
    scene.add(terrain);
    terrainGeo = tg;
  }
  // Tasoitetaan rakennettava alue (talli, kentät): solmut saavat keskikohdan korkeuden, reunalla pehmeä siirtymä
  function levelArea(cx, cn, hx, hn, blend = 30) {
    const base = heightAt(cx, cn);
    const x0 = cx - hx - T, x1 = cx + hx + T, n0 = cn - hn - T, n1 = cn + hn + T;
    const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
    for (let j = 0; j < NZ; j++) {
      const n = W.minN + j * T;
      if (n < n0 - blend || n > n1 + blend) continue;
      for (let i = 0; i < NX; i++) {
        const x = W.minX + i * T;
        if (x < x0 - blend || x > x1 + blend) continue;
        const k = j * NX + i;
        if (meshY[k] < 0) continue;                        // vesi pysyy vetenä
        const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(n0 - n, 0, n - n1));
        const t = sm(1 - d / blend);
        TH[k] += (base - TH[k]) * t; meshY[k] = TH[k];
        if (terrainGeo) terrainGeo.attributes.position.setY(k, meshY[k]);
      }
    }
    if (terrainGeo) { terrainGeo.attributes.position.needsUpdate = true; terrainGeo.computeVertexNormals(); }
    return base;
  }
  const reserve = data.reserve || [];
  const inReserve = (x, n) => reserve.some((r) => Math.abs(x - r.cx) < r.hx + 8 && Math.abs(n - r.cn) < r.hn + 8);
  for (const r of reserve) levelArea(r.cx, r.cn, r.hx, r.hn);

  // ---- Tiet: jaettu, metrimitassa toistuva tekstuuri. Ei erillisiä sorakiviä tai reunakivimeshejä. ----
  const roadGroups = new Map();
  const maps = new Map();
  const built = data.built, grids = built ? { drive: decodeLegacyGrid(built.surfaces.drive), foot: decodeLegacyGrid(built.surfaces.foot) } : null;
  const beaches = data.green.filter(g => g.kind === 'beach');
  const fieldAt = (x, n) => (fields ? HOOF_SOUND[SURFACES[fields[Math.floor(TY(n)) * GRID.w + Math.floor(TX(x))]]] : null);
  const hoofGround = makeHoofGround((x, n) => (!data.demo&&sportsSurfaceAt(x,n)) || fieldAt(x, n) || (beaches.some(g => pip(x, n, g.pts)) ? 'dirt' : 'grass'));
  // LC - Tallin alueelta jätetään tiet ja polut pois (talli ja kentät ovat niiden päällä)
  const decks = bridgeDecks(data.roads, heightAt, (x, n) => x > W.minX && x < W.maxX && n > W.minN && n < W.maxN && isWaterPx(x, n));
  const crossing = nearIndex(junctions(data.roads.filter((r) => r.kind !== 'path')));
  const skirts = [];
  const insideReserve = (x, n) => reserve.some((r) => Math.abs(x - r.cx) < r.hx && Math.abs(n - r.cn) < r.hn);
  const insideNamedBridge = bridgeInterior(!data.demo);
  const roadPieces = (road) => {
    // Named bridge structure owns the deck above water. Retain regular road approaches.
    if (!reserve.length && data.demo) return [road];
    const dense = [road.pts[0]];
    for (let i = 1; i < road.pts.length; i++) {
      const p = road.pts[i - 1], q = road.pts[i], k = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 6));
      for (let j = 1; j <= k; j++) dense.push([p[0] + ((q[0] - p[0]) * j) / k, p[1] + ((q[1] - p[1]) * j) / k]);
    }
    const out = []; let run = [];
    for (const pt of dense) {
      if (insideReserve(pt[0], pt[1]) || (isWaterPx(pt[0],pt[1]) && insideNamedBridge(pt[0],pt[1]))) { if (run.length > 1) out.push({ ...road, pts: run }); run = []; } else run.push(pt);
    }
    if (run.length > 1) out.push({ ...road, pts: run });
    return out;
  };
  // Pinta kaupungin mittauksista. Kävelytie katsoo ensin kevyen liikenteen, ajotie ajoratojen kerrosta.
  const inForest = (x, n) => { const i = Math.floor(TX(x)), j = Math.floor(TY(n)), k = (j * tw + i) * 4; return i >= 0 && j >= 0 && i < tw && j < th && pix[k] === 0x6a && pix[k + 1] === 0xa5 && pix[k + 2] === 0x61; };
  const usable = (s) => (HOOF_SOUND[s] ? s : null);
  const surfaced = (road) => {
    if(road.forestTrail)return [road];
    if (road.kind === 'path') { const m = road.pts[Math.floor(road.pts.length / 2)]; if (inForest(m[0], m[1])) road = { ...road, wild: true }; }
    if (!grids) return [road];
    const layer = road.kind === 'path' ? grids.foot : grids.drive;
    return splitBySurface(road, (x, n) => usable(surfaceAt(layer, x, n)));
  };
  const dryRoad = (x, n) => !insideReserve(x, n) && !isWaterPx(x, n);
  const rounded = smoothRoads(data.roads, { fixed: (r) => decks.has(r), valid: dryRoad }).map((r) => (decks.has(r) ? { ...r, deck: decks.get(r) } : r));
  // Suojatiet asfalttikaduille. Kaistaviivat katkeavat niiden kohdalla.
  const zebras = data.demo ? [] : crosswalks(rounded.filter((r) => /^(road|main)$/.test(r.kind) && !r.deck), rounded.filter((r) => r.kind === 'path' && !r.deck && !r.forestTrail))
    .filter(({ x, n }) => dryRoad(x, n) && !inForest(x, n) && (!grids || (usable(surfaceAt(grids.drive, x, n)) || 'asphalt') === 'asphalt'));
  const zebraNear = nearIndex(zebras.map(({ x, n }) => [x, n]));
  const noLines = (x, n, reach) => crossing(x, n, reach) || zebraNear(x, n, 4);
  const lined = (road) => (/^(lane|street)$/.test(roadStyle(road.kind, roadSurface(road))) ? splitAtJunctions(road, noLines, road.w + 1) : [road]);
  const hide = hideUnderRoads(rounded.filter((r) => r.kind !== 'path' && !r.deck));
  const { lines: pieces, ends: roadEnds } = joinLines(rounded.flatMap((r) => (r.kind === 'path' && !r.deck ? hide(r) : [r])).flatMap(roadPieces).flatMap(surfaced).flatMap(lined));
  for (const road of pieces) {
    const surface = roadSurface(road);
    const key = road.kind + ':' + surface + (road.plain ? ':risteys' : '');
    if (!roadGroups.has(key)) roadGroups.set(key, { surface, kind: road.kind, plain: road.plain, lines: [] });
    roadGroups.get(key).lines.push(road);
  }
  // Ajotiet ovat selvästi ylempänä kuin kävelytiet ja polut, joten kävelytie ei piirry ajoradan yli.
  const ROAD_LEVEL = { path: [0.07, 5], minor: [0.1, 6], road: [0.11, 7], main: [0.12, 8] };
  const roadTint = (surface, kind) => (surface === 'asphalt' && kind === 'road' ? '#eeeeef' : '#ffffff');
  const tileMap = (style) => {
    if (!maps.has(style)) {
      const w = lite ? 128 : 256, h = w * 2;
      const texture = new THREE.DataTexture(roadTile(style, w, h), w, h);
      texture.wrapT = THREE.RepeatWrapping;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = lite ? 2 : 4;
      texture.needsUpdate = true;
      maps.set(style, texture);
    }
    return maps.get(style);
  };
  const saariAggregate = data.demo ? null : makeSaariAggregate();
  for (const { surface, kind, plain, lines } of roadGroups.values()) {
    const style = plain ? 'joint' : roadStyle(kind, surface);
    tileMap(style);
    const [y, layer] = ROAD_LEVEL[kind] || ROAD_LEVEL.minor, up = plain ? 0.004 : 0;   // risteyksen pinta peittää viivojen päät
    const tint = roadTint(surface, kind);
    const m = ribbonMesh(lines, tint, y + up, layer + (plain ? 0.4 : 0), heightAt, { kind: style, map: maps.get(style) }, skirts);
    if (m) {
      m.name = `Tie: ${kind} · ${surface}`; m.receiveShadow = true; m.userData.tiles = 'near'; scene.add(m);
      hoofGround.addMesh(m.geometry.attributes.position.array, m.geometry.index.array, HOOF_SOUND[surface], layer, m.position.y);
      // Saari east frontage only: shading and decorative low granite curbs.
      if (saariAggregate && ['road','path'].includes(kind)) {
        detailSaariRoad(m, saariAggregate, kind);
        if (kind === 'road' && surface === 'asphalt') {
          const curb = saariCurbs(m, crossing);
          if (curb) scene.add(curb);
        }
      }
    }
  }

  // Kulmien täytöt teiden alle
  const fans = new Map();
  const addFan = (road, center, rim) => {
    if (!dryRoad(...center) || !rim.every(([x, n]) => dryRoad(x, n))) return;
    const surface = roadSurface(road), k = road.kind + ':' + surface;
    if (!fans.has(k)) fans.set(k, { kind: road.kind, surface, list: [] });
    fans.get(k).list.push({ center, rim, span: Math.max(...rim.map(([x, n]) => Math.hypot(x - center[0], n - center[1]))) });
  };
  for (const { line, p, dir } of roadEnds) addFan(line, p, Array.from({ length: 7 }, (_, i) => {
    const a = Math.PI * (i / 6 - 0.5), c = Math.cos(a) * line.w / 2, d = Math.sin(a) * line.w / 2;
    return [p[0] + dir[0] * c - dir[1] * d, p[1] + dir[1] * c + dir[0] * d];
  }));
  for (const { road, center, rim } of junctionFillets(data.roads, (r) => decks.has(r))) {
    if (road.kind === 'path' && inForest(...center)) addFan({ ...road, wild: true }, center, rim);
    else addFan(grids ? { ...road, ...((s) => (s ? { surface: s, city: true } : {}))(usable(surfaceAt(road.kind === 'path' ? grids.foot : grids.drive, ...center))) } : road, center, rim);
  }
  for (const { kind, surface, list } of fans.values()) {
    const [y, layer] = ROAD_LEVEL[kind] || ROAD_LEVEL.minor, style = kind === 'path' ? roadStyle(kind, surface) : surface === 'asphalt' ? 'joint' : surface;
    const m = fanMesh(list, roadTint(surface, kind), y - 0.006, layer - 0.4, heightAt, { kind: style, map: tileMap(style) });
    if (!m) continue;
    m.name = `Risteys: ${kind} · ${surface}`; m.receiveShadow = true; m.userData.tiles = 'near'; scene.add(m);
    hoofGround.addMesh(m.geometry.attributes.position.array, m.geometry.index.array, HOOF_SOUND[surface], layer - 0.4, m.position.y);
  }

  if (zebras.length) {
    const pos = [], idx = [], put = (x, n) => pos.push(x, Math.max(hoofGround.heightAt(x, n), heightAt(x, n) + 0.12) + 0.012, -n);
    for (const { x, n, along: [ax, an], step: [sx, sn], w } of zebras) {
      const half = w / 2 - 0.45, count = Math.floor((2 * half + 0.5) / 1), first = -(count - 1) / 2;
      for (let i = 0; i < count; i++) {
        const base = pos.length / 3, s = first + i;
        for (const l of [-1.5, 0, 1.5]) for (const e of [-0.25, 0.25]) put(x + sx * (s + e) + ax * l, n + sn * (s + e) + an * l);
        for (const k of [0, 2]) idx.push(base + k, base + k + 2, base + k + 1, base + k + 1, base + k + 2, base + k + 3);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.Mesh(g, lam('#e4e6e4', 11)); m.name = 'Suojatiet'; m.receiveShadow = true; m.userData.tiles = 'near'; m.userData.count = zebras.length; scene.add(m);
  }

  if (skirts.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(skirts, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, lam('#a7a49b')); m.name = 'Sillat'; m.castShadow = true; scene.add(m);
  }

  // ---- Rakennukset: tyyppi, julkisivu, kerrokset ja ikä kaupungin rekisteristä (built.mjs), kuviot facades.js ----
  const lampAt = lampRoadIndex(data.roads);
  let districtMaterial;
  function addDistrict(scene, part) {
  const geos = [], known = part ? new Map() : matchHouses(data.buildings, built?.houses);
  const buildings = part ? part.buildings.map(([index,meta,info])=>{
    const b=Object.assign(data.buildings[index],meta);
    if(info)known.set(b,info);
    return b;
  }) : data.buildings;
  const quads = { pos: [], nor: [], uv: [], col: [], facade: [] };
  const quad = (p, q, y0, y1, nx, nz, cols, rows, c, layer) => {
    for (const [e, y, u, v] of [[p, y0, 0, 0], [q, y0, cols, 0], [q, y1, cols, rows], [p, y0, 0, 0], [q, y1, cols, rows], [p, y1, 0, rows]]) {
      quads.pos.push(e[0], y, -e[1]); quads.nor.push(nx, 0, nz); quads.uv.push(u, v); quads.col.push(c.r, c.g, c.b); quads.facade.push(layer);
    }
  };
  const PLINTH = new THREE.Color('#8f8d88'), blank = facadeLayer('rappaus', 'umpi');
  for (const b of buildings) {
    if (mappedPylon(b) || mallOwns(b)) continue;
    try {
      const pts = b.pts.slice();
      if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
      if (pts.length < 3) continue;
      const sa = area(pts), ccw = sa > 0, ar = Math.abs(sa);
      // Rakennus seuraa pohjan todellista korkeinta maastokohtaa, myös
      // pitkien seinien välissä. Kivijalka sulkee rinteen eikä peitä ikkunoita.
      const profile = foundationProfile(pts, heightAt, {minX:W.minX,minN:W.minN,step:T}, drawnHeightAt);
      // Towers have fixed surveyed top elevations, while standard buildings
      // retain their storeys above the split-level foundation.
      const baseStyle = pisaraStyle(b, westStyle(b, houseStyle(b, known.get(b), ar), profile.high + .05));
      const style = data.demo ? baseStyle : sportsHallStyle(b,baseStyle);
      const wallC = new THREE.Color(((style.west||style.sports) ? style.color : b.wc || style.color)).multiplyScalar(0.94 + 0.12 * hashId(b.id));
      // katto ensin: kattomuoto voi muuttaa seinän korkeutta (OSM:n height = kokonaiskorkeus)
      const roofColor = (style.west||style.sports) ? style.roofColor : b.rc || style.roofColor, home = style.type === 'omakoti' || style.type === 'rivi';
      const rg = b.rs || style.roof !== 'flat' ? roofGeo(b.pts, style.h, roofColor, home && hashId(b.id + 3) > 0.35 && !b.part, { shape: b.rs, guess: style.roof, slope: style.slope, rh: b.rh, across: !!b.ro, total: style.sports || !!(b.hh && b.rs), sports: style.sports }) : null;
      const top = rg ? rg.wallH : style.h;
      const y0 = b.mh && top - b.mh > 2 ? b.mh : 0;
      const floors = Math.max(1, Math.min(style.floors, Math.round((top - y0) / 2.2)));
      const datum = foundationDatum(profile, y0);
      if(style.sports)addTennisHallSign(scene,b,datum);
      const base = y0 || .25;      // julkisivun alin rivi on maan yläpuolella
      const lengths = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
      const longest = Math.max(...lengths), doors = lengths.filter((l) => l >= 2.4);
      const front = lengths.indexOf(style.type === 'autotalli' && ar < 45 && doors.length ? Math.min(...doors) : longest);
      const rowH = (top - base) / floors, G = (y) => y + datum;
      const width = style.type === 'kauppa' || style.type === 'halli' ? 4 : 3.2;
      const entries = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length], len = lengths[i];
        if (len < 0.3) continue;
        const dx = (q[0] - p[0]) / len, dn = (q[1] - p[1]) / len, nx = ccw ? dn : -dn, nz = ccw ? dx : -dx;
        // The entire skirt reaches below the exact minimum ground height
        // along this edge, so the terrain clips its visible lower edge.
        // This is a continuous slope-fitted foundation without adding
        // hundreds of thousands of hidden triangles or filling underpasses.
        if (!y0) quad(p,q,profile.edges[i].reduce((low,v)=>Math.min(low,v.bottom),Infinity),G(base),nx,nz,1,1,PLINTH,blank);
        const count = Math.max(1, Math.round(len / width)), at = (k) => [p[0] + dx * len * k / count, p[1] + dn * len * k / count];
        const cells = len < 1.7 ? { ground: ['umpi'], upper: ['umpi'] } : westWallCells(style,count,{ front: i === front }) || wallCells(style, count, { front: i === front, long: len > longest * 0.6, seed: b.id + i });
        for (const [row, lo, hi, rows] of [[cells.ground, base, base + rowH, 1], [cells.upper, base + rowH, top, floors - 1]]) {
          if (!rows) continue;
          for (let a = 0; a < row.length;) {                 // samanlaiset vierekkäiset ruudut yhdeksi pinnaksi
            let z = a + 1; while (z < row.length && row[z] === row[a]) z++;
            quad(at(a), at(z), G(lo), G(hi), nx, nz, z - a, rows, wallC, facadeLayer(style.wall, row[a]));
            if (rows === 1 && row[a] === 'ovi' && row === cells.ground) entries.push([at((a + z) / 2), Math.atan2(dn, dx), nx, nz]);
            a = z;
          }
        }
      }
      const parts = [];
      // lippa oven päälle
      if (!y0 && ['omakoti', 'rivi', 'kerros', 'koulu', 'toimisto', 'kauppa'].includes(style.type)) for (const [e, turn, nx, nz] of entries.slice(0, 6)) {
        const lid = new THREE.BoxGeometry(home ? 1.7 : 2.6, 0.14, 1.1); lid.rotateY(turn);
        lid.translate(e[0] + nx * 0.55, base + Math.min(2.6, rowH * 0.86), -e[1] + nz * 0.55);
        parts.push(paint(plain(lid), roofColor));
      }
      if (rg) {
        parts.push(plain(rg.g));
        if (rg.chim) parts.push(rg.chim);
      } else {
        const cg = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, n]) => new THREE.Vector2(x, n))));
        cg.translate(0, 0, ar > 60 ? top - 0.35 : top);       // tasakatto jää räystään sisäpuolelle
        cg.rotateX(-Math.PI / 2);
        parts.push(paint(plain(cg), roofColor));
      }
      for (const g of parts) { g.translate(0, datum, 0); geos.push(g); }
    } catch { /* ohitetaan */ }
  }
  if (quads.pos.length) {
    const walls = new THREE.BufferGeometry();
    for (const [name, key, size] of [['position', 'pos', 3], ['normal', 'nor', 3], ['uv', 'uv', 2], ['color', 'col', 3]]) walls.setAttribute(name, new THREE.Float32BufferAttribute(quads[key], size));
    const merged = mergeGeometries([walls, ...geos], false), facade = new Float32Array(merged.attributes.position.count).fill(blank);
    facade.set(quads.facade);
    merged.setAttribute('facade', new THREE.BufferAttribute(facade, 1));
    const mesh = new THREE.Mesh(merged, districtMaterial ||= facadeMaterial());
    mesh.name = 'Talot'; mesh.userData.tiles = 'view';
    mesh.position.y = 0.05;
    mesh.castShadow = true; mesh.receiveShadow = true;
    scene.add(mesh);
    geos.forEach((g) => g.dispose());
  }

  // Katulamput: kävelyteiden nykyinen pallomalli, ajoradoille korkea teräspylväs
  // ja kadulle kääntyvä valaisinvarsi, jossa on matala LED-valaisin.
  const walkLamps = [], roadLamps = [];
  for (const [x, n] of ((part || data).lamps || [])) {
    if (!onLand(x, n) || inReserve(x, n)) continue;
    const road = lampAt(x, n);
    (road ? roadLamps : walkLamps).push([x, n, road]);
  }
  if (walkLamps.length) {
    const pG = new THREE.CylinderGeometry(0.07, 0.1, 6, 5); pG.translate(0, 3, 0);
    const hG = new THREE.SphereGeometry(0.32, 6, 5); hG.translate(0, 6.15, 0);
    const poles = new THREE.InstancedMesh(pG, new THREE.MeshLambertMaterial({ color: '#4a4f55' }), walkLamps.length);
    const heads = new THREE.InstancedMesh(hG, new THREE.MeshBasicMaterial({ color: '#ffe9a8' }), walkLamps.length);
    const m4 = new THREE.Matrix4();
    walkLamps.forEach(([x, n], i) => { m4.makeTranslation(x, 0.05 + heightAt(x, n), -n); poles.setMatrixAt(i, m4); heads.setMatrixAt(i, m4); });
    poles.name = 'Kävelytien valaisinpylväät'; heads.name = 'Kävelytien valaisimet';
    poles.userData.tiles = heads.userData.tiles = 'near';
    scene.add(poles, heads);
  }
  if (roadLamps.length) {
    const pole = new THREE.CylinderGeometry(0.075, 0.14, 8.0, 7); pole.translate(0, 4, 0);
    const armPart = (a, b) => {
      const d = b.clone().sub(a), g = new THREE.CylinderGeometry(0.055, 0.074, d.length(), 7);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      g.translate(...a.clone().add(b).multiplyScalar(0.5).toArray()); return g;
    };
    const V = (x, y) => new THREE.Vector3(x, y, 0);
    const arm = mergeGeometries([pole, armPart(V(0, 7.7), V(0.55, 8.15)), armPart(V(0.55, 8.15), V(1.7, 8.23))], false);
    const head = new THREE.BoxGeometry(1.0, 0.18, 0.42); head.translate(1.88, 8.23, 0);
    const lens = new THREE.BoxGeometry(0.82, 0.035, 0.32); lens.translate(1.88, 8.12, 0);
    const steel = new THREE.MeshLambertMaterial({ color: '#858a8d' }), casing = new THREE.MeshLambertMaterial({ color: '#626970' });
    const meshes = [new THREE.InstancedMesh(arm, steel, roadLamps.length),
      new THREE.InstancedMesh(head, casing, roadLamps.length),
      new THREE.InstancedMesh(lens, new THREE.MeshBasicMaterial({ color: '#e5e6db' }), roadLamps.length)];
    const m4 = new THREE.Matrix4();
    roadLamps.forEach(([x, n, r], i) => {
      m4.makeRotationY(Math.atan2(r.dn, r.dx)); m4.setPosition(x, heightAt(x, n) + 0.05, -n);
      meshes.forEach(m => m.setMatrixAt(i, m4));
    });
    meshes.forEach((m, i) => { m.name = ['Ajotien valaisinpylväät', 'Ajotien LED-kotelot', 'Ajotien LED-linssit'][i]; m.userData.tiles = 'near'; scene.add(m); });
  }

  }
  if (!data.regional) addDistrict(scene);

  // ---- Kalliot: lohkareet kalliopolygoneissa, kallioseinämillä, OSM-kivissä ja metsissä ----
  {
    const spots = []; // [x, n, koko]
    const rr = mulberry32(777);
    const inPoly = (poly, perM2, cap, size) => {
      const a = Math.abs(area(poly));
      let want = Math.min(cap, Math.floor(a / perM2));
      let x0 = 1e9, n0 = 1e9, x1 = -1e9, n1 = -1e9;
      for (const [x, n] of poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (n < n0) n0 = n; if (n > n1) n1 = n; }
      for (let tries = 0; want > 0 && tries < want * 8; tries++) {
        const x = x0 + rr() * (x1 - x0), n = n0 + rr() * (n1 - n0);
        if (!pip(x, n, poly)) continue;
        const c = cellOf(x, n); if (c < 0 || blocked[c]) continue;
        spots.push([x, n, size * (0.5 + rr() * 1.2)]); want--;
      }
    };
    for (const g of data.green) if (g.kind === 'bare_rock') inPoly(g.pts, 55, 140, 1.9);
    for (const w of data.wood) inPoly(w, 4500, 25, 1.2);   // siellä täällä kiviä metsässä
    for (const cl of data.cliffs || []) {
      for (let i = 1; i < cl.length; i++) {
        const p = cl[i - 1], q = cl[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        for (let d = 0; d < L; d += 2.6) {
          const t = d / L, x = p[0] + (q[0] - p[0]) * t + (rr() - 0.5) * 2, n = p[1] + (q[1] - p[1]) * t + (rr() - 0.5) * 2;
          if (onLand(x, n)) spots.push([x, n, 1.4 + rr() * 1.6]);
        }
      }
    }
    for (const [x, n] of data.rocks || []) if (onLand(x, n)) spots.push([x, n, 1.3 + rr() * 0.8]);
    const rocks = spots.filter(([x, n]) => onLand(x, n) && !inReserve(x, n)).slice(0, 1800);
    if (rocks.length) {
      const rg = new THREE.DodecahedronGeometry(1, 0);
      const rm = new THREE.InstancedMesh(rg, new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), rocks.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), col = new THREE.Color();
      rocks.forEach(([x, n, k], i) => {
        e.set((rr() - 0.5) * 0.5, rr() * 6.28, (rr() - 0.5) * 0.5); q.setFromEuler(e);
        sc.set(k * (0.9 + rr() * 0.5), k * (0.45 + rr() * 0.3), k * (0.9 + rr() * 0.5));
        ps.set(x, heightAt(x, n) + k * 0.12, -n);
        m4.compose(ps, q, sc); rm.setMatrixAt(i, m4);
        const g = 0.5 + rr() * 0.22; col.setRGB(g, g * (0.97 + rr() * 0.06), g * (0.93 + rr() * 0.08)); rm.setColorAt(i, col);
      });
      rm.castShadow = true; rm.receiveShadow = true;
      rm.userData.tiles = 'near';
      scene.add(rm);
      // pienet kivet tukevat: estävät kulun vain suurimmat lohkareet
      for (const [x, n, k] of rocks) if (k > 2.2) { colliders.addCircle(x, n, k); const c = cellOf(x, n); if (c >= 0) blocked[c] = 1; }
    }
  }

  // ---- Matalikko: pohja näkyy ja kantaa rantaviivasta uintisyvyyteen ----
  const shallows = makeShallows({ width: tw, height: th, pixels: water.pixels, minX: W.minX, maxN: W.maxN, step: TS, groundAt: drawnHeightAt, shoals: SHOALS });
  const seabed = shallows.build(detail);
  scene.add(seabed);
  const namedBridges = buildNamedBridges(scene, {heightAt}, hoofGround, !data.demo);
  const marine = buildMarinas(scene, {heightAt, inSea:(x,n)=>isWaterPx(x,n)&&!onLand(x,n)}, hoofGround, data.demo ? null : data.marine);
  // Kaupungin aidat/kaiteet. Karttarekisterin puuttuvat korkeudet ovat pelillisiä arvioita.
  const fenceGround = (x, n) => {
    const h = hoofGround.heightAt(x,n);
    return onLand(x,n) ? Math.max(heightAt(x,n), Number.isFinite(h) ? h : -Infinity) : h;
  };
  const mapFences = buildMapFences(scene, [...(data.fences || []), ...westParkFences(data)], { heightAt: fenceGround, onLand: (x,n) => Number.isFinite(fenceGround(x,n)), inReserve });
  const sportsFenceLayer = !data.demo ? buildMapFences(scene,sportsFences(),{heightAt:fenceGround,onLand:(x,n)=>Number.isFinite(fenceGround(x,n)),inReserve:insideReserve}) : null;
  const sportsBlocked=(x,n,r,jump)=>sportsFenceLayer?.blocked(x,n,r,jump)||false;
  const sports = !data.demo ? buildSports(scene,drawnHeightAt,onLand,colliders) : null;
  // ---- Kulku ja vapaat paikat ----
  const fine = [];                    // [x0, n0, x1, n1, vähin säde]: vähimmäissäde päästää ihmisen, mutta ei hevosta
  const floors = [];                  // rakennusten lattiat: (x, n) → korkeus tai -Infinity
  const floorAt = (x, n) => { let y = -Infinity; for (const f of floors) y = Math.max(y, f(x, n)); return y; };
  const drop = (list, items) => { for (const item of items) { const i = list.indexOf(item); if (i >= 0) list.splice(i, 1); } };
  // Vesi, jossa voi uida: sama maski, jolla vedenpinta piirretään. Siltojen kohdalla ollaan sillalla, ylängön lammet jäävät esteiksi.
  const hillPonds = data.water.filter((w) => Math.max(...w.map(([x, n]) => heightAt(x, n))) > 2);
  const isPond = (x, n) => hillPonds.some((w) => pip(x, n, w));
  const inWater = (x, n, limit) => isWaterPx(x, n) && hoofGround.heightAt(x, n, limit) === -Infinity;
  // Veden syvyys jalkojen alla (m); sillalla ja laiturilla 0
  const wadeDepth = (x, n, limit) => hoofGround.heightAt(x, n, limit) > -Infinity ? 0 : Math.max(0, WATER_Y - shallows.heightAt(x, n));
  const deepWater = (x, n, limit) => inWater(x, n, limit) && wadeDepth(x, n, limit) > SWIM_DEPTH;
  const open = (x, n, r) => {
    if (x < W.minX + 6 || x > W.maxX - 6 || n < W.minN + 6 || n > W.maxN - 6) return false;
    if (r >= .7 && publicPlans.some(plan=>plan.horseBlocked(x,n,r))) return false; // Saari is pedestrians only
    for (const f of fine) if (!(r < f[4]) && x + r > f[0] && x - r < f[2] && n + r > f[1] && n - r < f[3]) return false;
    return !colliders.hits(x, n, r) && !namedBridges.blocked(x,n,r);
  };
  // Kuiva maa: paikkojen sijoittelu, kaverit ja jalankulku
  function walkable(x, n, r = 1.2) { return open(x, n, r) && !mapFences.blocked(x,n,r) && !sportsBlocked(x,n,r) && ((onLand(x, n) && !data.water.some((w) => pip(x, n, w))) || Number.isFinite(hoofGround.heightAt(x,n))); }
  // Jalankulkija ja talutettu hevonen kahlaavat matalikolla
  function wadeable(x, n, r = .35, limit) { return open(x, n, r) && !mapFences.blocked(x, n, r) && !sportsBlocked(x,n,r) && inWater(x, n, limit) && !isPond(x, n) && wadeDepth(x, n, limit) <= SWIM_DEPTH; }
  // Ratsu pääsee myös veteen
  function rideableTerrain(x,n,r = 1.2) { return open(x,n,r) && !isPond(x,n); }
  function rideable(x, n, r = 1.2, jump) { return rideableTerrain(x,n,r) && !mapFences.blocked(x,n,r,jump) && !sportsBlocked(x,n,r,jump); }
  function findFree(x, n, maxR = 200, clear = 2.5) {
    for (let r = 0; r <= maxR; r += 3) {
      const steps = r === 0 ? 1 : Math.max(8, Math.round((r * 2 * Math.PI) / 4));
      for (let k = 0; k < steps; k++) {
        const a = (k / steps) * Math.PI * 2 + r;
        const px = x + Math.cos(a) * r, pn = n + Math.sin(a) * r;
        if (onLand(px,pn) && !mallContains(px,pn) && walkable(px, pn, clear)) return { x: px, n: pn };
      }
    }
    return null;
  }

  // ---- Minikartan pohjakuva ----
  const mc = document.createElement('canvas');
  mc.width = Math.ceil((W.maxX - W.minX) / MINI_S);
  mc.height = Math.ceil((W.maxN - W.minN) / MINI_S);
  const cx = mc.getContext('2d');
  const X = (x) => (x - W.minX) / MINI_S, Y = (n) => (W.maxN - n) / MINI_S;
  const poly = (pts, fill) => { cx.beginPath(); pts.forEach(([x, n], i) => (i ? cx.lineTo(X(x), Y(n)) : cx.moveTo(X(x), Y(n)))); cx.closePath(); cx.fillStyle = fill; cx.fill(); };
  cx.fillStyle = '#3f86b0'; cx.fillRect(0, 0, mc.width, mc.height);
  if (hasLand) data.land.forEach((r) => poly(r, '#8fb872')); else { cx.fillStyle = '#8fb872'; cx.fillRect(0, 0, mc.width, mc.height); }
  if(data.elev?.westLand){cx.fillStyle='#3f86b0';cx.fillRect(0,0,1300*GRID.step/MINI_S,mc.height);}
  cx.save(); cx.scale(GRID.step / MINI_S, GRID.step / MINI_S); paintLand(cx, '#8fb872'); cx.restore();
  data.green.forEach((g) => poly(g.pts, KIND_COLOR[g.kind] || '#a9d38a'));
  data.wood.forEach((w) => poly(w, '#5f9a5a'));
  data.water.forEach((w) => poly(w, '#3f86b0'));
  if(!data.demo)paintSports(poly);
  cx.lineCap = 'round'; cx.lineJoin = 'round';
  // Ajotiet päällimmäisinä ja pari pikseliä paksumpina kuin kävelytiet, polut ja hiekkatiet
  const ROAD_PX = { path: 1, minor: 2, road: 3.2, main: 4.4 }, ORDER = ['path', 'minor', 'road', 'main'];
  for (const r of data.roads.slice().sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))) {
    cx.beginPath(); r.pts.forEach(([x, n], i) => (i ? cx.lineTo(X(x), Y(n)) : cx.moveTo(X(x), Y(n))));
    cx.strokeStyle = r.kind === 'path' ? '#d9c79c' : '#f4f1ea';
    cx.lineWidth = ROAD_PX[r.kind] || 2;
    cx.stroke();
  }
  for (const b of namedBridges.bridges) {
    cx.beginPath(); b.sections.forEach((p,i) => { const x=X(p.center[0]),y=Y(p.center[1]); i?cx.lineTo(x,y):cx.moveTo(x,y); });
    cx.strokeStyle='#e6e1d7';cx.lineWidth=Math.max(2,b.sections[Math.floor(b.sections.length/2)].width/MINI_S);cx.stroke();
  }
  for(const d of marine.outlines) {
    const shade=d.p.mat==='wood'?'#94704b':d.p.mat==='rock'?'#777c7b':'#c3c3b9';
    poly(d.poly,shade); cx.strokeStyle=shade; cx.lineWidth=.5; cx.stroke();
  }
  data.buildings.forEach((b) => { if (!mappedPylon(b)) poly(b.pts, '#b9b2a6'); });

  const isSea = (x, n) => hasLand && x >= W.minX && x <= W.maxX && n >= W.minN && n <= W.maxN && !onLand(x, n);
  // ---- Kasvien paikat (flora.js, grass.js) ----
  const onRoad = (x, n) => hoofGround.heightAt(x, n) > -Infinity;
  const flora = {
    localFree: (x,n) => walkable(x,n,.25),
    heightAt: (x, n) => shallows.heightAt(x, n) + 0.05,
    // Vapaa maa: ei talossa, vedessä, tallialueella eikä tiellä (room = väli tien reunaan)
    free: (x, n, room = 0) => {
      const c = cellOf(x, n);
      if (c < 0 || blocked[c] || (!data.demo&&sportsAreaAt(x,n)) || !onLand(x, n) || isWaterPx(x, n) || wadeDepth(x, n) > 0 || inReserve(x, n) || onRoad(x, n)) return false;
      return !(room > 0 && (onRoad(x + room, n) || onRoad(x - room, n) || onRoad(x, n + room) || onRoad(x, n - room)));
    },
    // Nurmen väri (0–255) tai null, jos kohdassa ei kasva ruohoa
    grassAt: (x, n) => {
      const i = Math.floor(TX(x)), j = Math.floor(TY(n));
      if (i < 0 || j < 0 || i >= tw || j >= th || (!data.demo&&sportsAreaAt(x,n))) return null;
      const k = (j * tw + i) * 4, r = pix[k], g = pix[k + 1], b = pix[k + 2];
      if (!(g > r + 6 && g > b + 25) || insideReserve(x, n) || hoofGround.at(x, n) !== 'grass' || onRoad(x, n) || wadeDepth(x, n) > 0 || floorAt(x, n) > -Infinity || colliders.hits(x, n, 0.2)) return null;
      return [r, g, b];
    },
  };
  const result = { addDistrict, flora, sports, sportsFenceLayer, walkable, rideable, rideableTerrain, mapFences, namedBridges, marine, inWater, deepWater, wadeDepth, wadeable, groundAt: shallows.heightAt, findFree, onLand, isSea, heightAt, roadHeightAt: hoofGround.heightAt, hoofSurface: hoofGround.at, addHoofZone: hoofGround.addZone, addRideSurface: (positions,indices,surface) => hoofGround.addMesh(positions,indices,surface,100), addBlockers: (rects) => fine.push(...rects), removeBlockers: (rects) => drop(fine, rects), floorAt, addFloor: (f) => floors.push(f), removeFloor: (f) => drop(floors, [f]), updateWater: water.update, mini: { canvas: mc, S: MINI_S } };
  if(!data.demo)buildTrailGolf(scene,result);
  // The shared collision footprint layer exists even for areas awaiting
  // district detail streaming. Every mall uses the same interior builder.
  result.malls = mallPlans.map(plan=>{
    const foundation=foundationProfile(plan.outline,heightAt,{minX:W.minX,minN:W.minN,step:T},drawnHeightAt);
    return buildMall(scene,result,plan,{
      block:poly=>colliders.addPolygon(poly),foundationHigh:foundation.high,foundationEdges:foundation.edges,
    });
  }).filter(Boolean);
  result.mallAt=(x,n)=>result.malls.find(m=>m.contains(x,n))||null;
  result.schools=schools.map(plan=>{const foundation=foundationProfile(plan.outline,heightAt,{minX:W.minX,minN:W.minN,step:T},drawnHeightAt);return buildSchool(scene,result,plan,{block:poly=>colliders.addPolygon(poly),foundationHigh:foundation.high,foundationEdges:foundation.edges});}).filter(Boolean);
  result.schoolAt=(x,n)=>result.schools.find(s=>s.contains(x,n))||null;
  // Compatibility for the existing Saari tests/legacy callers.
  result.saariMall=result.malls.find(m=>m.id==='saari')||null;
  return result;
}
