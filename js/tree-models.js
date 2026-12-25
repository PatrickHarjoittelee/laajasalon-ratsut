// Puiden mallit: kaareva runko ja oksat, tummat latvuksen ytimet sekä niiden päällä neulas- ja lehtitupsut.
// Kaikki osat ovat samassa geometriassa ja samassa kuvassa (atlas), joten puulaji on yksi piirtokutsu.
import * as THREE from 'three';

export const SPRUCE = 0, PINE = 1, BIRCH = 2, LEAF = 3, BUSH = 4, FLOWER = 5;
export const VARIANTS = 2;                               // eri muotoa lajia kohti lähellä pelaajaa

export function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- Atlas: 4 × 2 ruutua, 256 px ----
const CELL = 256, COLS = 4, ROWS = 2;
const LEAVES = 0, NEEDLES = 1, FROND = 2, SOLID = 3, BIRCH_BARK = 4, PINE_BARK = 5, BARK = 6, SMALL_LEAVES = 7;
const cellUv = (cell, u, v) => [((cell % COLS) + 0.02 + u * 0.96) / COLS, (Math.floor(cell / COLS) + 0.02 + v * 0.96) / ROWS];

export function leafAtlas() {
  const canvas = document.createElement('canvas'); canvas.width = CELL * COLS; canvas.height = CELL * ROWS;
  const g = canvas.getContext('2d', { willReadFrequently: true }), rnd = mulberry32(77);
  const grey = (v) => `rgb(${Math.round(v * 255)},${Math.round(v * 255)},${Math.round(v * 248)})`;
  const inCell = (cell, draw) => { g.save(); g.beginPath(); g.rect((cell % COLS) * CELL, Math.floor(cell / COLS) * CELL, CELL, CELL); g.clip(); g.translate((cell % COLS) * CELL, Math.floor(cell / COLS) * CELL); draw(); g.restore(); };
  const leaves = (count, long, wide) => {
    for (let i = 0; i < count; i++) {
      const a = rnd() * 6.283, r = 108 * Math.pow(rnd(), 0.62), v = 0.7 + 0.22 * (i / count) + (rnd() - 0.5) * 0.16;
      g.save(); g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); g.rotate(a + (rnd() - 0.5) * 1.6);
      g.fillStyle = grey(Math.min(1, v)); g.beginPath(); g.moveTo(-long, 0); g.quadraticCurveTo(0, -wide, long, 0); g.quadraticCurveTo(0, wide, -long, 0); g.fill();
      g.strokeStyle = grey(v * 0.8); g.lineWidth = 1.5; g.beginPath(); g.moveTo(-long, 0); g.lineTo(long * 0.8, 0); g.stroke(); g.restore();
    }
  };
  inCell(LEAVES, () => leaves(120, 19, 17));
  inCell(SMALL_LEAVES, () => leaves(170, 14, 13));
  inCell(NEEDLES, () => {
    for (let k = 0; k < 15; k++) {
      const a = k * 2.4, r = 74 * Math.sqrt(1 - k / 15), x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
      for (let i = 0; i < 46; i++) { const b = (i / 46) * 6.283 + rnd() * 0.1, l = 34 + rnd() * 16; g.strokeStyle = grey(0.58 + 0.3 * (k / 15) + rnd() * 0.12); g.lineWidth = 4.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); }
    }
  });
  inCell(FROND, () => {                                  // kuusen oksa: tyvi ylhäällä (v = 0), kärki alhaalla
    const twig = (x0, y0, x1, y1, needle, v) => {
      const l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l, dy = (y1 - y0) / l;
      for (let k = 0; k < l; k += 2.6) for (const side of [-1, 1]) {
        const w = needle * (1 - 0.55 * k / l) * (0.8 + rnd() * 0.4), x = x0 + dx * k, y = y0 + dy * k;
        g.strokeStyle = grey(Math.min(1, v + 0.2 * k / l + rnd() * 0.12)); g.lineWidth = 3.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx * w * 0.8 - dy * w * side, y + dy * w * 0.8 + dx * w * side); g.stroke();
      }
    };
    for (let k = 0; k < 9; k++) for (const side of [-1, 1]) {
      const y = 6 + k * 23 + (side > 0 ? 8 : 0), l = (104 * Math.pow(1 - y / 262, 0.7) + 8) * Math.min(1, 0.6 + k * 0.2) * (0.85 + rnd() * 0.2);
      twig(128, y, 128 + side * l * 0.84, Math.min(246, y + l * 0.55), 13, 0.6);
    }
    twig(128, 0, 128, 238, 15, 0.66);
  });
  inCell(SOLID, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, CELL, CELL); });
  inCell(BIRCH_BARK, () => {
    g.fillStyle = grey(0.96); g.fillRect(0, 0, CELL, CELL);
    for (let i = 0; i < 26; i++) { g.fillStyle = grey(0.12 + rnd() * 0.3); g.beginPath(); g.ellipse(rnd() * CELL, rnd() * CELL, 10 + rnd() * 30, 2 + rnd() * 5, (rnd() - 0.5) * 0.15, 0, 6.283); g.fill(); }
  });
  inCell(PINE_BARK, () => {
    g.fillStyle = grey(0.6); g.fillRect(0, 0, CELL, CELL);
    for (let i = 0; i < 90; i++) { g.fillStyle = grey(0.75 + rnd() * 0.25); g.beginPath(); g.ellipse(rnd() * CELL, rnd() * CELL, 8 + rnd() * 10, 16 + rnd() * 22, 0, 0, 6.283); g.fill(); }
  });
  inCell(BARK, () => {
    g.fillStyle = grey(0.88); g.fillRect(0, 0, CELL, CELL);
    for (let i = 0; i < 60; i++) { const x = rnd() * CELL, y = rnd() * CELL; g.strokeStyle = grey(0.5 + rnd() * 0.25); g.lineWidth = 2 + rnd() * 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 14, y + 40 + rnd() * 60); g.stroke(); }
  });
  // Läpinäkyvien kohtien väri lehtien väriseksi, jottei reunoihin tule mustaa kaukana
  const px = g.getImageData(0, 0, canvas.width, canvas.height).data, out = new Uint8Array(px.buffer.slice(0));
  for (let i = 0; i < out.length; i += 4) if (out[i + 3] < 8) out[i] = out[i + 1] = out[i + 2] = 190;
  const map = new THREE.DataTexture(out, canvas.width, canvas.height);
  map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = 2; map.needsUpdate = true;
  return map;
}

// ---- Rakennuspalikat ----
function builder(seed) {
  const pos = [], nor = [], uv = [], col = [], rnd = mulberry32(seed), c = new THREE.Color();
  const vertex = (p, n, t, color) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(...t); col.push(...color); };
  const tint = (hex, k) => { c.set(hex); return [c.r * k, c.g * k, c.b * k]; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  return {
    rnd,
    // Runko tai oksa: points = [x, y, z, säde], väri vaihtuu tyvestä latvaan
    limb(points, sides, bark, low, high = low) {
      const rings = points.map(([x, y, z, r]) => Array.from({ length: sides + 1 }, (_, i) => { const a = (i / sides) * 6.283185; const d = V(Math.cos(a), 0, Math.sin(a)); return { p: V(x + d.x * r, y, z + d.z * r), d }; }));
      const y0 = points[0][1], y1 = points.at(-1)[1];
      const shade = (k) => { const t = (points[k][1] - y0) / (y1 - y0 || 1), a = tint(low, 0.85), b = tint(high, 1); return a.map((v, i) => v + (b[i] - v) * t); };
      for (let k = 1; k < rings.length; k++) for (let i = 0; i < sides; i++) {
        const A = rings[k - 1][i], B = rings[k - 1][i + 1], C = rings[k][i], D = rings[k][i + 1], lo = shade(k - 1), hi = shade(k), u0 = i / sides, u1 = (i + 1) / sides;
        for (const [q, u, v, s] of [[A, u0, 0, lo], [C, u0, 1, hi], [B, u1, 0, lo], [B, u1, 0, lo], [C, u0, 1, hi], [D, u1, 1, hi]]) vertex(q.p, q.d, cellUv(bark, u, v), s);
      }
    },
    // Latvuksen tumma ydin, joka tukkii tupsujen raot
    core(x, y, z, r, tall, color) {
      const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, spin = rnd() * 6.283;
      for (let i = 0; i < p.count; i++) {
        const d = V(p.getX(i), p.getY(i), p.getZ(i)).normalize().applyAxisAngle(V(0, 1, 0), spin);
        vertex(V(x + d.x * r, y + d.y * r * tall, z + d.z * r), d, cellUv(SOLID, 0.5, 0.5), tint(color, 0.6 + 0.2 * d.y));
      }
    },
    // Tupsut pallon pinnalla. Normaalit osoittavat ytimestä ulos, joten valo piirtää latvuksen pyöreäksi
    tufts(x, y, z, r, tall, count, size, cell, color, droop = 0) {
      const spin = rnd() * 6.283;
      for (let i = 0; i < count; i++) {
        const h = 1 - (2 * i + 1) / count, a = i * 2.39996 + spin, s = Math.sqrt(1 - h * h), d = V(Math.cos(a) * s, h, Math.sin(a) * s);
        const at = V(x + d.x * r * 0.86, y + d.y * r * tall * 0.86 - droop * s, z + d.z * r * 0.86);
        const face = d.clone().add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(2.2)).normalize();
        const right = V(0, 1, 0).cross(face).normalize(), up = face.clone().cross(right), turn = rnd() * 6.283, w = size * (0.8 + rnd() * 0.4) / 2;
        const e = right.clone().multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn)).multiplyScalar(w), f = right.multiplyScalar(-Math.sin(turn)).addScaledVector(up, Math.cos(turn)).multiplyScalar(w);
        const k = 0.94 + rnd() * 0.16;
        const corner = (m, n) => { const q = at.clone().addScaledVector(e, m).addScaledVector(f, n), out = V((q.x - x) / r, (q.y - y) / (r * tall), (q.z - z) / r); return [q, out.clone().normalize().lerp(d, 0.3).add(V(0, 0.25, 0)).normalize(), cellUv(cell, (m + 1) / 2, (n + 1) / 2), tint(color, k * (0.86 + 0.26 * Math.max(-1, Math.min(1, out.y))))]; };
        const A = corner(-1, -1), B = corner(1, -1), C = corner(-1, 1), D = corner(1, 1);
        for (const v of [A, B, C, C, B, D]) vertex(...v);
      }
    },
    // Kuusen oksakerros: oksat rungosta ulos ja alas
    whorl(y, reach, drop, count, wide, color, k) {
      const spin = rnd() * 6.283;
      for (let i = 0; i < count; i++) {
        const a = spin + ((i + (rnd() - 0.5) * 0.4) / count) * 6.283, d = V(Math.cos(a), 0, Math.sin(a)), side = V(-d.z, 0, d.x), l = reach * (0.86 + rnd() * 0.24), tilt = (rnd() - 0.5) * 0.35;
        const corner = (m, t) => { const q = V(0, y - drop * t, 0).addScaledVector(d, l * t).addScaledVector(side, m * wide); q.y += m * tilt * wide; return [q, d.clone().multiplyScalar(0.75).add(V(0, 0.75, 0)).addScaledVector(side, m * 0.3).normalize(), cellUv(FROND, (m + 1) / 2, t), tint(color, k * (0.62 + 0.46 * t))]; };
        const A = corner(-1, 0), B = corner(1, 0), C = corner(-1, 1), D = corner(1, 1);
        for (const v of [A, B, C, C, B, D]) vertex(...v);
      }
    },
    cone(y, r, h, sides, color, k) {
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * 6.283185, b = ((i + 1) / sides) * 6.283185, A = V(Math.cos(a), 0.3, Math.sin(a)), B = V(Math.cos(b), 0.3, Math.sin(b));
        for (const [p, n] of [[V(A.x * r, y, A.z * r), A], [V(0, y + h, 0), A.clone().add(B).normalize()], [V(B.x * r, y, B.z * r), B]]) vertex(p, n, cellUv(SOLID, 0.5, 0.5), tint(color, k));
      }
    },
    add(g, color) {                                      // valmis pieni geometria yhdellä värillä
      g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) vertex(V().fromBufferAttribute(p, i), V().fromBufferAttribute(n, i), cellUv(SOLID, 0.5, 0.5), tint(color, 1));
    },
    done() {
      const g = new THREE.BufferGeometry();
      for (const [name, list, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
      return g;
    },
  };
}

// ---- Lajit ----
function spruce(near, seed) {
  const b = builder(seed), top = 10.6;
  b.limb([[0, 0, 0, 0.27], [0, 3, 0, 0.18]], near ? 6 : 3, BARK, '#6a5140', '#5d4636');
  if (near) {
    b.cone(1.3, 1.25, 5, 7, '#3a6b40', 0.5); b.cone(4.2, 0.62, 5.9, 6, '#417747', 0.56);
    const tiers = 13;
    for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), reach = 2.6 * Math.pow(1 - t, 0.8) + 0.34; b.whorl(1.7 + t * 8.75, reach, 0.35 + reach * 0.36, Math.round(8 - t * 4), 0.26 + reach * 0.34, '#62a263', 0.86 + t * 0.24); }
    b.limb([[0, 9.9, 0, 0.07], [0, top + 0.5, 0, 0.01]], 3, SOLID, '#6cab6c');
  } else {
    b.cone(1.2, 1.6, 9, 5, '#417747', 0.72);
    for (let i = 0; i < 4; i++) { const t = i / 3, reach = 2.7 * (1 - t) + 0.6; b.whorl(2.8 + t * 7.2, reach, 1 + reach * 0.42, 5, 0.65 + reach * 0.42, '#62a263', 0.86 + t * 0.2); }
  }
  return b.done();
}

// Lehtipuut ja männyt: clumps = [x, y, z, säde, litteys]
function crowned(near, seed, { trunk, sides, bark, low, high, clumps, tuft, cell, leaf, core, density, droop = 0, stubs = 0 }) {
  const b = builder(seed);
  b.limb(near ? trunk : [trunk[0], trunk.at(-1)], near ? sides : 3, bark, low, high);
  const at = (y) => { let i = trunk.findIndex((p) => p[1] >= y); if (i < 1) i = trunk.length - 1; const p = trunk[i - 1], q = trunk[i], t = Math.min(1, (y - p[1]) / (q[1] - p[1])); return p.map((v, k) => v + (q[k] - v) * t); };
  for (const [x, y, z, r, tall] of clumps) {
    if (near && Math.hypot(x, z) > 0.5) { const s = at(y - 0.35 - Math.hypot(x, z) * 0.45), w = Math.max(0.05, s[3] * 0.5); b.limb([[s[0], s[1], s[2], w], [x * 0.9, y - r * tall * 0.25, z * 0.9, 0.03]], 3, SOLID, high); }
    b.core(x, y, z, r * 0.8, tall, core);
    b.tufts(x, y, z, r, tall, Math.round(density * r * (near ? 1 : 0.62)), tuft * (near ? 1 : 1.35), cell, leaf, droop);
  }
  if (near) for (let i = 0; i < stubs; i++) { const y = trunk.at(-1)[1] * (0.45 + i * 0.1), a = b.rnd() * 6.283, s = at(y), l = 0.5 + b.rnd() * 0.5; b.limb([[s[0], y, s[2], 0.04], [s[0] + Math.cos(a) * l, y + 0.12, s[2] + Math.sin(a) * l, 0.015]], 3, SOLID, '#7d6a58'); }
  return b.done();
}
const PINES = [
  { trunk: [[0, 0, 0, 0.36], [0.02, 0.7, 0, 0.27], [0.12, 4, 0.05, 0.22], [0.02, 7, 0.14, 0.16], [0.18, 9.9, 0.05, 0.07]], clumps: [[0.2, 10.3, 0, 1.5, 0.62], [1.35, 9.1, 0.55, 1.35, 0.5], [-1.2, 9.35, 0.5, 1.25, 0.52], [0.1, 9.0, -1.35, 1.25, 0.5], [-1.45, 7.9, -0.7, 1.05, 0.46], [1.5, 7.55, -0.55, 0.95, 0.46]] },
  { trunk: [[0, 0, 0, 0.35], [0, 0.7, 0.02, 0.26], [-0.14, 3.6, 0.08, 0.21], [0.1, 6.8, -0.06, 0.16], [-0.1, 9.6, 0.1, 0.07]], clumps: [[-0.15, 10.1, 0.1, 1.4, 0.7], [1.5, 9.4, -0.3, 1.15, 0.5], [-1.5, 8.8, -0.3, 1.35, 0.48], [0.35, 8.5, 1.4, 1.2, 0.48], [0.9, 7.3, -1.2, 1.05, 0.45]] },
];
const BIRCHES = [
  { trunk: [[0, 0, 0, 0.23], [0.05, 0.6, 0, 0.17], [0.12, 3, 0.05, 0.14], [0, 6, 0.1, 0.09], [0.1, 8.4, 0, 0.04]], clumps: [[0.1, 8.1, 0, 1.0, 1.25], [0.75, 6.5, 0.35, 1.15, 1.15], [-0.7, 6.3, -0.4, 1.15, 1.2], [0.1, 5.0, 0.85, 1.05, 1.1], [0.3, 4.8, -0.95, 1.05, 1.1], [-0.95, 4.5, 0.5, 0.9, 1.05]] },
  { trunk: [[0, 0, 0, 0.22], [-0.03, 0.6, 0.03, 0.16], [-0.16, 3, 0, 0.13], [0.04, 6, -0.08, 0.09], [-0.05, 8.7, 0, 0.04]], clumps: [[-0.05, 8.4, 0, 0.9, 1.4], [-0.65, 6.9, 0.35, 1.05, 1.2], [0.75, 6.2, -0.25, 1.2, 1.2], [-0.5, 5.2, -0.8, 1.05, 1.1], [0.3, 4.7, 0.95, 1.0, 1.1]] },
];
const LEAFY = [
  { trunk: [[0, 0, 0, 0.46], [0, 0.6, 0, 0.32], [0.08, 2.4, 0.04, 0.26], [0, 5.4, 0, 0.12]], clumps: [[0, 7.0, 0.1, 1.75, 0.85], [1.65, 5.7, 0.4, 1.6, 0.85], [-1.5, 5.8, 0.75, 1.55, 0.85], [0.1, 5.5, -1.7, 1.6, 0.85], [0.35, 4.7, 1.75, 1.35, 0.8], [-1.55, 4.6, -0.95, 1.3, 0.8]] },
  { trunk: [[0, 0, 0, 0.44], [0.03, 0.6, 0, 0.31], [-0.1, 2.2, 0.06, 0.25], [0.12, 5.6, 0, 0.11]], clumps: [[0.25, 7.3, -0.1, 1.6, 0.95], [-1.35, 6.3, -0.3, 1.6, 0.85], [1.55, 5.8, -0.8, 1.5, 0.85], [0.4, 5.4, 1.55, 1.65, 0.82], [-0.6, 4.5, -1.6, 1.35, 0.8]] },
];
const FAR = {
  [PINE]: [[0, 9.7, 0, 2.0, 0.6], [0.2, 8.3, 0.2, 1.7, 0.42]],
  [BIRCH]: [[0, 7.3, 0, 1.4, 1.35], [0, 5.3, 0, 1.75, 1.05]],
  [LEAF]: [[0, 6.5, 0, 2.3, 0.85], [0.1, 5, 0, 2.6, 0.62]],
};
const STYLE = {
  [PINE]: { sides: 7, bark: PINE_BARK, low: '#7f6656', high: '#d07f4c', tuft: 1.55, cell: NEEDLES, leaf: '#6ba268', core: '#4a7c4a', density: 9.5, stubs: 3 },
  [BIRCH]: { sides: 7, bark: BIRCH_BARK, low: '#dcd8ce', high: '#f6f3ea', tuft: 1.3, cell: SMALL_LEAVES, leaf: '#93c264', core: '#648f45', density: 11, droop: 0.22 },
  [LEAF]: { sides: 8, bark: BARK, low: '#7b6250', high: '#8d7058', tuft: 1.75, cell: LEAVES, leaf: '#74b058', core: '#4c7f3b', density: 8.5 },
};
const SHAPES = { [PINE]: PINES, [BIRCH]: BIRCHES, [LEAF]: LEAFY };

export function treeModel(kind, band, variant = 0) {
  const near = band === 'near';
  if (kind === SPRUCE) return spruce(near, 11 + variant * 7);
  const shape = SHAPES[kind][variant % VARIANTS];
  return crowned(near, 31 + kind * 10 + variant, { ...STYLE[kind], ...shape, clumps: near ? shape.clumps : FAR[kind] });
}
export function bushModel() {
  const b = builder(5);
  for (const [x, y, z, r, n] of [[0, 0.5, 0, 0.75, 10], [0.6, 0.36, 0.3, 0.52, 6], [-0.52, 0.34, -0.35, 0.54, 6]]) { b.core(x, y, z, r * 0.8, 0.85, '#4a7c3c'); b.tufts(x, y, z, r, 0.85, n, 0.85, SMALL_LEAVES, '#74ad5c'); }
  return b.done();
}
export function flowerModel() {
  const b = builder(6);
  b.core(0, 0.16, 0, 0.4, 0.6, '#6aa34f'); b.tufts(0, 0.18, 0, 0.45, 0.6, 5, 0.7, SMALL_LEAVES, '#7cb75f');
  for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? 0.34 : 0, g = new THREE.OctahedronGeometry(0.12, 0); g.translate(Math.cos(a) * r, 0.5 + (i % 2) * 0.1, Math.sin(a) * r); b.add(g, '#ffffff'); }
  return b.done();
}
