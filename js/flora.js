// Puut ja pensaat: OSM:n metsät, kaupungin puurekisteri ja istutukset. Maailma on jaettu ruutuihin, ja vain
// pelaajan ympäristö piirretään: lähellä tarkat mallit, kauempana yksinkertaiset ja kaukana joka kolmas puu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pip, area } from './geo.js';

const TILE = 60;                                         // m, ruudun sivu
const STEP = 12;                                         // m, matka jonka jälkeen piirrettävät valitaan uudelleen
export const SPRUCE = 0, PINE = 1, BIRCH = 2, LEAF = 3, BUSH = 4, FLOWER = 5;
const SIZE = [0.42, 0.6, 0.78, 0.95, 1.12, 1.3];         // puurekisterin kokoluokat rungon paksuuden mukaan

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- Mitä kasvaa missäkin (ei piirtämistä, testattava) ----
export function planFlora(data, city, { free, clearings = [] }) {
  const rnd = mulberry32(12345);
  const plants = [];                                     // [x, n, laji, koko]
  const blockedBy = new Map();                           // raivatut paikat ruuduittain
  for (const c of clearings) {
    for (let i = Math.floor((c[0] - c[2]) / TILE); i <= Math.floor((c[0] + c[2]) / TILE); i++) for (let j = Math.floor((c[1] - c[2]) / TILE); j <= Math.floor((c[1] + c[2]) / TILE); j++) {
      const k = i + ':' + j; if (!blockedBy.has(k)) blockedBy.set(k, []); blockedBy.get(k).push(c);
    }
  }
  const cleared = (x, n) => (blockedBy.get(Math.floor(x / TILE) + ':' + Math.floor(n / TILE)) || []).some((c) => Math.hypot(x - c[0], n - c[1]) < c[2]);
  const add = (x, n, kind, size, room) => { if (!cleared(x, n) && free(x, n, room)) plants.push([x, n, kind, size]); };
  const scatter = (poly, perM2, put) => {
    let x0 = 1e9, n0 = 1e9, x1 = -1e9, n1 = -1e9;
    for (const [x, n] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); n0 = Math.min(n0, n); n1 = Math.max(n1, n); }
    const exact = Math.abs(area(poly)) / perM2;
    let want = Math.floor(exact) + (rnd() < exact % 1 ? 1 : 0);
    for (let tries = want * 8 + 8; want > 0 && tries > 0; tries--) {
      const x = x0 + rnd() * (x1 - x0), n = n0 + rnd() * (n1 - n0);
      if (pip(x, n, poly)) { put(x, n); want--; }
    }
  };
  // Metsän valtapuu vaihtelee laikuittain: kuusikkoa, männikköä ja koivikkoa
  const forestKind = (x, n) => {
    const patch = Math.sin(x / 83 + 1.3) + Math.sin(n / 71) + Math.sin((x + n) / 127) + (rnd() - 0.5) * 2.4;
    return patch > 0.9 ? PINE : patch > -0.5 ? SPRUCE : rnd() < 0.7 ? BIRCH : LEAF;
  };
  const inTown = (x, n, room, kind, size) => add(x, n, kind, size, room);

  // Kaupungin puurekisteri ensin; OSM:n sama puu jätetään pois
  const seen = new Set(), cell = (x, n) => Math.round(x / 4) + ':' + Math.round(n / 4);
  for (const [x, n, kind, size] of city?.trees || []) {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) seen.add(cell(x + a * 4, n + b * 4));
    add(x, n, kind === 4 ? LEAF : kind, SIZE[size] * (kind === 4 ? 0.7 : 1) * (0.92 + rnd() * 0.16), 0.3);
  }
  for (const [x, n] of data.trees || []) if (!seen.has(cell(x, n))) add(x, n, rnd() < 0.25 ? BIRCH : LEAF, 0.65 + rnd() * 0.4, 0.3);
  for (const bed of city?.beds || []) scatter(bed.pts, bed.kind === 'kukka' ? 1.6 : 3.2, (x, n) => add(x, n, bed.kind === 'kukka' ? FLOWER : BUSH, bed.kind === 'kukka' ? 0.7 + rnd() * 0.4 : 0.6 + rnd() * 0.4, 0.2));

  for (const w of data.wood || []) {
    scatter(w, 90, (x, n) => add(x, n, forestKind(x, n), 0.7 + rnd() * 0.55, 2));
    scatter(w, 380, (x, n) => add(x, n, BUSH, 0.6 + rnd() * 0.6, 1));
  }
  for (const g of data.green || []) {
    if (g.kind === 'scrub') { scatter(g.pts, 9, (x, n) => add(x, n, BUSH, 0.8 + rnd() * 0.8, 1)); scatter(g.pts, 160, (x, n) => inTown(x, n, 2, BIRCH, 0.4 + rnd() * 0.3)); }
    // Pihojen, puistojen ja avokallioiden harva puusto: aineistossa ei ole näitä puita, joten paikat ovat arvioita
    else if (g.kind === 'residential') { scatter(g.pts, 900, (x, n) => inTown(x, n, 2, [BIRCH, LEAF, PINE, LEAF][Math.floor(rnd() * 4)], 0.5 + rnd() * 0.45)); scatter(g.pts, 420, (x, n) => add(x, n, BUSH, 0.6 + rnd() * 0.5, 1)); }
    else if (['park', 'garden', 'common', 'village_green', 'recreation_ground', 'cemetery'].includes(g.kind)) scatter(g.pts, 1100, (x, n) => inTown(x, n, 2, rnd() < 0.4 ? BIRCH : LEAF, 0.6 + rnd() * 0.5));
    else if (g.kind === 'bare_rock') scatter(g.pts, 420, (x, n) => add(x, n, PINE, 0.45 + rnd() * 0.35, 2));
    else if (g.kind === 'meadow' || g.kind === 'grassland') scatter(g.pts, 700, (x, n) => add(x, n, BUSH, 0.6 + rnd() * 0.5, 1));
  }
  return plants;
}

// ---- Mallit: runko ja latvus samassa geometriassa, väri kärjissä ----
const paint = (g, color, shade = 0.25) => {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  const c = new THREE.Color(color), p = g.attributes.position, out = new Float32Array(p.count * 3);
  let lo = 1e9, hi = -1e9;
  for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); }
  for (let i = 0; i < p.count; i++) {
    const k = 1 - shade + shade * 1.4 * ((p.getY(i) - lo) / (hi - lo || 1));      // alta tummempi, päältä valoisampi
    out[i * 3] = c.r * k; out[i * 3 + 1] = c.g * k; out[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
};
const ball = (x, y, z, r, tall, color, detail = 1) => { const g = new THREE.IcosahedronGeometry(r, detail); g.scale(1, tall, 1); g.computeVertexNormals(); smooth(g); g.translate(x, y, z); return paint(g, color); };
// Pyöreät normaalit, jotta latvus ei näytä särmikkäältä
function smooth(g) { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); g.attributes.normal.setXYZ(i, v.x, v.y, v.z); } }
const cone = (y, r, h, color, sides) => { const g = new THREE.ConeGeometry(r, h, sides, 1, true); g.translate(0, y + h / 2, 0); return paint(g, color, 0.4); };
const trunk = (h, r, color, sides = 6) => { const g = new THREE.CylinderGeometry(r * 0.65, r, h, sides, 1, true); g.translate(0, h / 2, 0); return paint(g, color, 0.15); };
const join = (...parts) => mergeGeometries(parts, false);

const MODELS = {
  [SPRUCE]: {
    near: () => join(trunk(2, 0.24, '#6b4a32'), cone(1.1, 2.5, 4.6, '#3d8052', 9), cone(3.7, 2.0, 4.2, '#458b58', 9), cone(6.3, 1.45, 4.2, '#4f9861', 8)),
    far: () => join(trunk(1.4, 0.24, '#6b4a32', 3), cone(1.1, 2.3, 9.3, '#458a57', 5)),
  },
  [PINE]: {
    near: () => join(trunk(8.6, 0.26, '#a8663f', 7), ball(0, 9.6, 0, 2.3, 0.72, '#5a9460'), ball(1.4, 8.2, 0.5, 1.5, 0.6, '#528a58'), ball(-1.3, 7.7, -0.5, 1.4, 0.6, '#528a58')),
    far: () => join(trunk(8.4, 0.24, '#a8663f', 3), ball(0, 9.1, 0, 2.4, 0.75, '#578f5c', 0)),
  },
  [BIRCH]: {
    near: () => join(trunk(5, 0.19, '#efece2', 7), ball(0, 6.4, 0, 1.9, 1.45, '#7fb052'), ball(0.8, 5, 0.5, 1.3, 1.1, '#76a64c'), ball(-0.7, 5.2, -0.6, 1.25, 1.1, '#88b95a')),
    far: () => join(trunk(4.4, 0.18, '#efece2', 3), ball(0, 6.1, 0, 1.95, 1.5, '#7dad51', 0)),
  },
  [LEAF]: {
    near: () => join(trunk(3.4, 0.3, '#75543a', 7), ball(0, 6.1, 0, 2.5, 0.95, '#5f9a48'), ball(1.7, 4.9, 0.6, 1.7, 0.9, '#578f43'), ball(-1.6, 5.1, 0.7, 1.7, 0.9, '#67a34e'), ball(0.1, 4.8, -1.8, 1.7, 0.9, '#5a9345')),
    far: () => join(trunk(3, 0.3, '#75543a', 3), ball(0, 5.6, 0, 2.9, 0.9, '#5d9747', 0)),
  },
  [BUSH]: { near: () => join(ball(0, 0.5, 0, 0.85, 0.85, '#5c944a'), ball(0.6, 0.38, 0.3, 0.6, 0.85, '#669f50', 0), ball(-0.5, 0.36, -0.35, 0.62, 0.85, '#548a44', 0)) },
  [FLOWER]: { near: () => {
    const parts = [ball(0, 0.18, 0, 0.5, 0.6, '#6aa34f', 0)];
    for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? 0.34 : 0; const g = new THREE.OctahedronGeometry(0.12, 0); g.translate(Math.cos(a) * r, 0.5 + (i % 2) * 0.1, Math.sin(a) * r); parts.push(paint(g, '#ffffff', 0.05)); }
    return join(...parts);
  } },
};
const BLOOMS = ['#ffd9ec', '#fff0a8', '#e6d6ff', '#ffffff', '#ffc9b8'];

// Kameran ja ratsastajan välissä oleva puu häipyy pisteinä, jottei se peitä näkymää
function fadingMaterial(uniforms) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uEye, uRider; varying float vSolid;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vec2 fa = uEye.xz, fb = uRider.xz - fa, fp = instanceMatrix[3].xz - fa;
        vSolid = smoothstep(2.0, 2.9, length(fp - fb * clamp(dot(fp, fb) / max(dot(fb, fb), 0.01), 0.0, 1.0)));
        #else
        vSolid = 1.0;
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSolid;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vSolid < 0.99) { if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) >= vSolid) discard; }`);
  };
  return m;
}

// Pensas painuu kasaan, kun hevonen kulkee sen läpi
function yieldingMaterial(uniforms) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uRider;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed.y *= 0.25 + 0.75 * smoothstep(0.7, 2.0, distance(instanceMatrix[3].xz, uRider.xz));\n#endif');
  };
  return m;
}

export function createFlora(scene, data, city, ground, { clearings = [], detail }) {
  const plants = planFlora(data, city, { free: ground.free, clearings });
  const rnd = mulberry32(4711);
  const tiles = new Map();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const lists = new Map();
  for (const plant of plants) {
    const k = Math.floor(plant[0] / TILE) + ':' + Math.floor(plant[1] / TILE) + ':' + plant[2];
    if (!lists.has(k)) lists.set(k, []); lists.get(k).push(plant);
  }
  const totals = {};
  for (const [k, list] of lists) {
    const [i, j, kind] = k.split(':').map(Number);
    const matrices = new Float32Array(list.length * 16), colors = new Float32Array(list.length * 3);
    list.forEach(([x, n, , size], t) => {
      const wide = size * (0.88 + rnd() * 0.24);
      m4.compose(p.set(x, ground.heightAt(x, n) - 0.05, -n), q.setFromAxisAngle(up, rnd() * 6.283), s.set(wide, size * (0.9 + rnd() * 0.25), wide)).toArray(matrices, t * 16);
      if (kind === FLOWER) c.set(BLOOMS[Math.floor(rnd() * BLOOMS.length)]);
      else { const v = 0.84 + rnd() * 0.3; c.setRGB(v * (0.94 + rnd() * 0.12), v, v * (0.92 + rnd() * 0.12)); }
      c.toArray(colors, t * 3);
    });
    const id = i + ':' + j;
    if (!tiles.has(id)) tiles.set(id, { x: (i + 0.5) * TILE, n: (j + 0.5) * TILE, groups: [] });
    tiles.get(id).groups.push({ kind, matrices, colors, count: list.length });
    totals[kind] = (totals[kind] || 0) + list.length;
  }

  const uniforms = { uEye: { value: new THREE.Vector3() }, uRider: { value: new THREE.Vector3() } };
  const fading = fadingMaterial(uniforms), plain = new THREE.MeshLambertMaterial({ vertexColors: true }), yielding = yieldingMaterial(uniforms);
  const layers = [];
  const layer = (kind, band, geometry, cap) => {
    const max = Math.min(totals[kind] || 0, cap);
    if (!max) return;
    const mesh = new THREE.InstancedMesh(geometry, band === 'thin' ? plain : band === 'bush' ? yielding : fading, max);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0; mesh.frustumCulled = false; mesh.name = 'Kasvit';
    mesh.castShadow = band === 'near'; mesh.receiveShadow = band === 'near';
    scene.add(mesh); layers.push({ kind, band, mesh, max });
  };
  for (const kind of [SPRUCE, PINE, BIRCH, LEAF]) {
    const far = MODELS[kind].far(), thin = far.clone().scale(1.45, 1.08, 1.45);
    layer(kind, 'near', MODELS[kind].near(), 3000); layer(kind, 'far', far, 9000); layer(kind, 'thin', thin, 9000);
  }
  layer(BUSH, 'bush', MODELS[BUSH].near(), 5000); layer(FLOWER, 'bush', MODELS[FLOWER].near(), 3000);

  let level = detail, atX = Infinity, atN = Infinity;
  function choose(x, n) {
    atX = x; atN = n;
    for (const l of layers) l.mesh.count = 0;
    const near = [];
    for (const t of tiles.values()) { const d = Math.hypot(t.x - x, t.n - n); if (d < level.thin + TILE) near.push([d, t]); }
    near.sort((a, b) => a[0] - b[0]);                    // jos paikat loppuvat, kaukaisimmat jäävät pois
    for (const [d, t] of near) {
      const band = d < level.near ? 'near' : d < level.far ? 'far' : 'thin';
      for (const g of t.groups) {
        const small = g.kind >= BUSH;
        if (small && d > level.bush) continue;
        const l = layers.find((o) => o.kind === g.kind && o.band === (small ? 'bush' : band));
        const count = Math.min(l.max - l.mesh.count, band === 'thin' && !small ? Math.ceil(g.count / 3) : g.count);
        if (count <= 0) continue;
        l.mesh.instanceMatrix.array.set(g.matrices.subarray(0, count * 16), l.mesh.count * 16);
        l.mesh.instanceColor.array.set(g.colors.subarray(0, count * 3), l.mesh.count * 3);
        l.mesh.count += count;
      }
    }
    for (const { mesh } of layers) {
      mesh.visible = mesh.count > 0;
      if (!mesh.count) continue;
      for (const a of [mesh.instanceMatrix, mesh.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, mesh.count * a.itemSize); a.needsUpdate = true; }
    }
  }
  return {
    plants,
    setDetail(next) { level = next; atX = Infinity; },
    // Raivaa paikan (esim. siirretty koti)
    clear(x, n, r) {
      for (const t of tiles.values()) {
        if (Math.hypot(t.x - x, t.n - n) > r + TILE) continue;
        for (const g of t.groups) {
          let keep = 0;
          for (let i = 0; i < g.count; i++) {
            if (Math.hypot(g.matrices[i * 16 + 12] - x, -g.matrices[i * 16 + 14] - n) < r) continue;
            g.matrices.copyWithin(keep * 16, i * 16, i * 16 + 16); g.colors.copyWithin(keep * 3, i * 3, i * 3 + 3); keep++;
          }
          g.count = keep;
        }
      }
      atX = Infinity;
    },
    update(rider, eye) {
      uniforms.uRider.value.set(rider.x, 0, -rider.n); uniforms.uEye.value.set(eye.x, 0, -eye.n);
      if (Math.hypot(rider.x - atX, rider.n - atN) > STEP || atX === Infinity) choose(rider.x, rider.n);
    },
    stats: () => Object.fromEntries(['near', 'far', 'thin', 'bush'].map((b) => [b, layers.filter((l) => l.band === b).reduce((sum, l) => sum + l.mesh.count, 0)])),
    triangles: () => layers.reduce((sum, l) => sum + l.mesh.count * l.mesh.geometry.attributes.position.count / 3, 0),
  };
}
