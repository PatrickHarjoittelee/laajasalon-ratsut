// Oma koti ja kotitalli: molempiin pääsee sisään. Omat, yksinkertaiset mallit.
// Paikallinen koordinaatisto: x itään, z etelään (ovi on etelässä, z+), y lattiasta ylös.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ridingSupport } from './hoof-ground.mjs';

export const HOUSE = { hx: 5, hz: 4, wall: 2.8, ridge: 5.0, door: 1.1 };       // puolikkaat mitat (m)
export const BARN = { hx: 4.6, hz: 5, wall: 3.1, ridge: 5.6, door: 3.4 };
const T = 0.2;                                                                // seinän paksuus
const HORSE_SIZE = 0.5;                                                       // tätä leveämpi (hevonen) ei mahdu taloon

// ---- Palikat: kaikki saman osan muodot yhdeksi kappaleeksi, väri kärjissä ----
function kit() {
  const list = [];
  const add = (g, color) => {
    const ng = g.index ? g.toNonIndexed() : g;
    ng.deleteAttribute('uv');
    const c = new THREE.Color(color), n = ng.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    ng.setAttribute('color', new THREE.BufferAttribute(a, 3));
    list.push(ng);
  };
  const k = {
    add,
    // laatikko keskipisteen ja mittojen mukaan
    box(x, y, z, w, h, d, color, ry = 0) { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); add(g, color); },
    // pyöristetty tyyny tai kaluste
    soft(x, y, z, w, h, d, color, r = 0.08) {
      const s = new THREE.Shape(), a = w / 2 - r, b = d / 2 - r, q = Math.min(r * 1.5, a, b);
      s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, b - q); s.quadraticCurveTo(a, b, a - q, b);
      s.lineTo(-a + q, b); s.quadraticCurveTo(-a, b, -a, b - q); s.lineTo(-a, -b + q); s.quadraticCurveTo(-a, -b, -a + q, -b);
      const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, h - r * 2), bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2, curveSegments: 3 });
      g.translate(0, 0, r - h / 2); g.rotateX(-Math.PI / 2); g.translate(x, y, z); add(g, color);
    },
    cyl(x, y, z, r0, r1, h, color, seg = 14) { const g = new THREE.CylinderGeometry(r1, r0, h, seg); g.translate(x, y, z); add(g, color); },
    ball(x, y, z, r, color, sy = 1) { const g = new THREE.SphereGeometry(r, 10, 8); g.scale(1, sy, 1); g.translate(x, y, z); add(g, color); },
    ring(x, y, z, r, tube, color, arc = Math.PI * 2, turn = 0) { const g = new THREE.TorusGeometry(r, tube, 6, 18, arc); g.rotateZ(turn); g.translate(x, y, z); add(g, color); },
    // palkki pisteestä pisteeseen (aidat, ristilaudat)
    beam(p, q, w, h, color) {
      const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), g = new THREE.BoxGeometry(w, h, a.distanceTo(b));
      g.applyMatrix4(new THREE.Matrix4().lookAt(b, a, new THREE.Vector3(0, 1, 0)).setPosition(a.add(b).multiplyScalar(0.5))); add(g, color);
    },
    mesh(name) {
      const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#ffe2b8', emissiveIntensity: 0.14 });
      // lampun valo sävyttyy pinnan omalla värillä
      material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;'); };
      const m = new THREE.Mesh(mergeGeometries(list, false), material);
      list.forEach((g) => g.dispose());
      m.name = name; m.castShadow = m.receiveShadow = true;
      return m;
    },
  };
  return k;
}

// Seinän oma koordinaatisto: u seinää pitkin, d ulospäin seinän pinnasta (negatiivinen = sisäpuoli)
const onWall = (k, side, B) => (u, y, d, w, h, depth, color) => {
  const s = side === 'S' || side === 'E' ? 1 : -1, ns = side === 'S' || side === 'N';
  const at = ((ns ? B.hz : B.hx) + Math.sign(d) * T / 2 + d) * s;                // d = 0: seinän runko
  if (ns) k.box(u, y, at, w, h, depth, color); else k.box(at, y, u, depth, h, w, color);
};
function siding(k, side, B, color, line, gap = 0) {      // vaakalaudoitus, keskellä oviaukko
  const w = onWall(k, side, B), ns = side === 'S' || side === 'N', half = ns ? B.hx + T / 2 : B.hz - T / 2;
  const parts = gap ? [[-half, -gap / 2], [gap / 2, half]] : [[-half, half]];
  for (const [a, b] of parts) {
    w((a + b) / 2, B.wall / 2, 0, b - a, B.wall, T, color);
    for (let y = 0.35; y < B.wall; y += 0.35) w((a + b) / 2, y, 0.012, b - a, 0.035, 0.03, line);
  }
}
function windowOn(k, side, B, u, w, h, y, { curtain, flowers } = {}) {
  const p = onWall(k, side, B);
  p(u, y, 0.03, w + 0.24, h + 0.24, 0.08, '#fbf8f0'); p(u, y, 0.06, w, h, 0.06, '#8cc3e0'); p(u - w * 0.28, y + h * 0.1, 0.075, w * 0.16, h * 0.6, 0.05, '#c9e6f4');
  p(u, y, 0.09, 0.07, h, 0.05, '#fbf8f0'); p(u, y, 0.09, w, 0.07, 0.05, '#fbf8f0');
  p(u, y, -0.03, w + 0.2, h + 0.2, 0.06, '#fbf8f0'); p(u, y, -0.05, w, h, 0.05, '#b9dff0'); p(u, y, -0.075, 0.06, h, 0.04, '#fbf8f0');
  if (curtain) { for (const s of [-1, 1]) p(u + s * (w / 2 + 0.02), y - 0.05, -0.12, 0.3, h + 0.35, 0.1, curtain); p(u, y + h / 2 + 0.16, -0.12, w + 0.6, 0.07, 0.07, '#8a6242'); }
  if (flowers) {
    p(u, y - h / 2 - 0.2, 0.2, w + 0.1, 0.22, 0.28, '#8a5a3c');
    for (let i = 0; i < 6; i++) { const at = u + (i / 5 - 0.5) * (w - 0.1); p(at, y - h / 2 - 0.05, 0.2, 0.17, 0.16, 0.22, '#5f9e4f'); p(at, y - h / 2 + 0.05, 0.24, 0.12, 0.1, 0.14, flowers[i % flowers.length]); }
  }
}
// Harjakatto: harja z-suunnassa; turn kääntää sen x-suuntaan
function gableRoof(k, a, b, eave, ridge, color, wall, turn) {
  const o = 0.55, slope = (ridge - eave) / a, run = a + o, len = Math.hypot(run, run * slope), ang = Math.atan(slope);
  const put = (g, c) => { if (turn) g.rotateY(Math.PI / 2); k.add(g, c); };
  const dark = new THREE.Color(color).multiplyScalar(0.8);
  for (const s of [-1, 1]) {
    const slab = (along, w, lift, t, d, z, c) => { const g = new THREE.BoxGeometry(w, t, d); g.translate(s * (along - len / 2), lift, z); g.rotateZ(-s * ang); g.translate(s * run / 2, ridge - run * slope / 2 + 0.1, 0); put(g, c); };
    slab(len / 2, len, 0, 0.16, (b + o) * 2, 0, color);
    for (let i = 1; i < 6; i++) slab(len * i / 6, 0.07, 0.1, 0.05, (b + o) * 2, 0, dark);
    for (const e of [-1, 1]) slab(len / 2, len, -0.02, 0.26, 0.1, e * (b + o), '#fbf8f0');       // päätylaudat
  }
  const cap = new THREE.CylinderGeometry(0.14, 0.14, (b + o) * 2 + 0.1, 8); cap.rotateX(Math.PI / 2); cap.translate(0, ridge + 0.2, 0); put(cap, dark);
  const tri = new THREE.Shape([new THREE.Vector2(-a - T / 2, eave), new THREE.Vector2(a + T / 2, eave), new THREE.Vector2(0, ridge)]);
  for (const e of [-1, 1]) { const g = new THREE.ExtrudeGeometry(tri, { depth: T, bevelEnabled: false }); g.translate(0, 0, e * b - T / 2); put(g, wall); }
}

function picture(w, h, draw, lit = false) {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round((256 * h) / w);
  const x = c.getContext('2d');
  draw(x, c.width, c.height, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new (lit ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial)({ map: t }));
  m.userData.redraw = (time) => { draw(x, c.width, c.height, time); t.needsUpdate = true; };
  return m;
}

// Ruoat: valmistuvat hellalla, syödään ruokapöydässä
export const DISHES = {
  pancakes: { name: 'Pannukakut', emoji: '🥞', cost: 2, gives: { mood: 16 }, note: 'Hevosen mieliala +16' },
  soup: { name: 'Porkkanakeitto', emoji: '🥕', cost: 2, gives: { food: 16, mood: 4 }, note: 'Hevonen saa loput porkkanat: ruoka +16, mieliala +4' },
  porridge: { name: 'Kaurapuuro', emoji: '🥣', cost: 1, gives: { food: 9 }, note: 'Hevonen saa loput kaurat: ruoka +9' },
};
function dishMesh(id) {
  const k = kit();
  if (id === 'pancakes') {
    for (let i = 0; i < 5; i++) k.cyl((i % 2) * 0.012, 0.025 + i * 0.03, 0, 0.115, 0.115, 0.026, i % 2 ? '#e9b866' : '#d99a48');
    k.cyl(0, 0.17, 0, 0.07, 0.06, 0.012, '#c8433c'); k.ball(0.02, 0.19, 0, 0.03, '#d9483b');
  } else {
    k.cyl(0, 0.05, 0, 0.08, 0.14, 0.1, '#5b8a8f'); k.cyl(0, 0.098, 0, 0.125, 0.125, 0.012, id === 'soup' ? '#ea8a35' : '#ead9b4');
    for (let i = 0; i < 4; i++) k.ball(Math.cos(i * 1.7) * 0.06, 0.108, Math.sin(i * 1.7) * 0.06, 0.018, id === 'soup' ? '#6faa4c' : '#7a3f7d');
  }
  return k.mesh('Ruoka');
}

// ---- Koti ----
function buildHouse() {
  const B = HOUSE, { hx, hz } = B, solid = [], group = new THREE.Group(), k = kit();
  const block = (x, z, w, d) => solid.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  const wall = '#ecc768', line = '#d3ac4f', inside = '#f6ecd6';
  // lattia, terassi ja matot
  k.box(0, -0.06, 0, hx * 2, 0.12, hz * 2, '#c99a66');
  for (let i = -9; i <= 9; i++) k.box(i * 0.5, 0.002, 0, 0.025, 0.01, hz * 2, '#a97c4e');
  k.box(0, -0.06, hz + 0.95, 4.2, 0.12, 1.7, '#b48a5e');
  for (const s of [-1, 1]) { k.box(s * 1.95, 1.2, hz + 1.65, 0.14, 2.4, 0.14, '#fbf8f0'); k.box(s * 1.95, 0.75, hz + 0.9, 0.07, 0.08, 1.4, '#fbf8f0'); for (let i = 0; i < 4; i++) k.box(s * 1.95, 0.38, hz + 0.45 + i * 0.32, 0.05, 0.75, 0.05, '#fbf8f0'); block(s * 1.95, hz + 0.95, 0.1, 1.6); }
  k.soft(0, 0.03, hz + 0.75, 1.1, 0.05, 0.6, '#7c5a44', 0.02);
  k.soft(0, 0.03, hz - 0.85, 1.3, 0.05, 0.8, '#5b8a8f', 0.02);
  k.soft(2.75, 0.025, -1.6, 3.5, 0.05, 2.9, '#e3d9c6', 0.02); k.soft(2.75, 0.04, -1.6, 3.0, 0.05, 2.4, '#c8655a', 0.02);

  // keittiö takaseinällä: jääkaappi, hella, työtaso ja tiskiallas
  const kz = -hz + T / 2 + 0.34, front = kz + 0.33;
  k.soft(-4.42, 1.0, kz, 0.72, 2.0, 0.66, '#f4f6f6', 0.05); k.box(-4.42, 1.32, front, 0.66, 0.02, 0.02, '#b9c0c2'); k.box(-4.15, 1.6, front + 0.03, 0.04, 0.4, 0.04, '#9aa3a6'); k.box(-4.15, 0.95, front + 0.03, 0.04, 0.5, 0.04, '#9aa3a6');
  k.box(-2.0, 0.42, kz, 4.0, 0.84, 0.6, '#4f8086'); k.box(-2.0, 0.88, kz + 0.02, 4.06, 0.07, 0.68, '#e9dcc3');
  for (const x of [-3.72, -1.95, -1.3, -0.65, -0.24]) if (x !== -0.24) { k.box(x, 0.46, front - 0.01, 0.56, 0.68, 0.03, '#5f959b'); k.box(x + 0.2, 0.62, front + 0.02, 0.04, 0.16, 0.03, '#e6d9b0'); }
  // hella
  k.box(-2.85, 0.45, kz + 0.02, 0.78, 0.9, 0.64, '#f2f3f2'); k.box(-2.85, 0.925, kz + 0.02, 0.76, 0.03, 0.62, '#22262a');
  for (const [dx, dz, r] of [[-0.18, -0.14, 0.12], [0.18, -0.14, 0.09], [-0.18, 0.16, 0.09], [0.18, 0.16, 0.12]]) { k.cyl(-2.85 + dx, 0.945, kz + dz, r, r, 0.015, '#d9573c'); k.cyl(-2.85 + dx, 0.95, kz + dz, r * 0.7, r * 0.7, 0.015, '#3a3f44'); }
  k.box(-2.85, 0.4, front + 0.02, 0.62, 0.46, 0.03, '#2b3035'); k.box(-2.85, 0.69, front + 0.05, 0.6, 0.04, 0.05, '#b9c0c2');
  for (let i = 0; i < 4; i++) k.box(-3.09 + i * 0.16, 0.8, front + 0.03, 0.07, 0.07, 0.05, '#3a3f44');
  k.cyl(-3.03, 1.03, kz - 0.14, 0.13, 0.14, 0.16, '#c8433c'); k.cyl(-3.03, 1.12, kz - 0.14, 0.15, 0.13, 0.025, '#e06a5e'); k.ball(-3.03, 1.15, kz - 0.14, 0.03, '#22262a');
  // tiskiallas ja hana
  k.box(-1.2, 0.922, kz + 0.03, 0.96, 0.02, 0.52, '#cfd6d9'); k.box(-1.36, 0.93, kz + 0.04, 0.52, 0.015, 0.4, '#8d979c'); k.box(-1.36, 0.934, kz + 0.04, 0.42, 0.015, 0.3, '#6f7a80');
  k.cyl(-1.36, 1.07, kz - 0.2, 0.025, 0.025, 0.3, '#e4eaec', 8); k.box(-1.36, 1.22, kz - 0.1, 0.045, 0.045, 0.24, '#e4eaec'); k.box(-1.36, 1.18, kz + 0.01, 0.04, 0.08, 0.04, '#e4eaec');
  for (let i = 0; i < 4; i++) k.cyl(-0.98 + i * 0.07, 1.02, kz + 0.02, 0.11, 0.11, 0.02, i % 2 ? '#f6f3ea' : '#9cc4d8');
  k.cyl(-0.4, 1.0, kz - 0.05, 0.08, 0.1, 0.18, '#e6a33c'); k.ball(-0.4, 1.2, kz - 0.05, 0.14, '#5f9e4f');
  block(-2.4, kz, 4.9, 0.7);

  // ruokapöytä ja tuolit
  const tx = -2.7, tz = 0.75;
  k.soft(tx, 0.74, tz, 1.9, 0.1, 1.1, '#a86f42', 0.04);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    k.box(tx + a * 0.8, 0.35, tz + b * 0.42, 0.09, 0.7, 0.09, '#8a5836');
    const cx = tx + a * 0.45, cz = tz + b * 0.82;
    k.soft(cx, 0.45, cz, 0.44, 0.08, 0.42, '#f1ead9', 0.03); k.soft(cx, 0.78, cz + b * 0.19, 0.44, 0.5, 0.07, '#f1ead9', 0.03);
    for (const [e, f] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(cx + e * 0.17, 0.21, cz + f * 0.16, 0.045, 0.42, 0.045, '#d8cdb6');
    k.cyl(cx, 0.8, tz + b * 0.33, 0.13, 0.15, 0.02, '#ffffff'); k.cyl(cx + 0.22, 0.85, tz + b * 0.25, 0.035, 0.045, 0.12, '#7fb8d4', 8);
  }
  k.cyl(tx, 0.83, tz, 0.12, 0.21, 0.09, '#5b8a8f'); for (const [dx, dz, c] of [[-0.08, 0, '#d9483b'], [0.08, 0.03, '#e9a03b'], [0, -0.08, '#7eae45'], [0.01, 0.09, '#d9483b']]) k.ball(tx + dx, 0.91, tz + dz, 0.075, c);
  block(tx, tz, 2.0, 2.2);

  // sohva television edessä
  const sx = 2.75, sz = -0.35, sofa = '#4f7fa8', pillow = '#5c8db8';
  k.soft(sx, 0.26, sz, 2.7, 0.34, 1.0, sofa, 0.1); k.soft(sx, 0.62, sz + 0.4, 2.7, 0.75, 0.3, sofa, 0.12);
  for (const s of [-1, 1]) { k.soft(sx + s * 1.27, 0.46, sz, 0.28, 0.6, 1.02, sofa, 0.11); k.soft(sx + s * 0.57, 0.5, sz - 0.1, 1.1, 0.22, 0.78, pillow, 0.09); k.soft(sx + s * 0.92, 0.72, sz + 0.12, 0.4, 0.36, 0.18, s < 0 ? '#f0b84a' : '#e4705c', 0.08); }
  block(sx, sz, 2.8, 1.1);
  k.soft(sx, 0.38, -2.2, 1.2, 0.08, 0.6, '#a86f42', 0.03); for (const s of [-1, 1]) k.box(sx + s * 0.48, 0.18, -2.2, 0.07, 0.36, 0.45, '#8a5836'); k.box(sx + 0.25, 0.44, -2.17, 0.3, 0.05, 0.22, '#c8433c', 0.3); k.cyl(sx - 0.3, 0.48, -2.15, 0.045, 0.055, 0.12, '#f6f3ea', 8);
  block(sx, -2.2, 1.2, 0.6);
  k.soft(sx, 0.25, -hz + 0.42, 2.3, 0.42, 0.5, '#8a5836', 0.03); for (const s of [-0.55, 0.55]) k.box(sx + s, 0.25, -hz + 0.68, 1.0, 0.3, 0.02, '#a86f42');
  k.soft(sx, 1.1, -hz + 0.4, 1.9, 1.12, 0.1, '#1d2125', 0.03); k.box(sx, 0.5, -hz + 0.4, 0.5, 0.1, 0.2, '#1d2125');
  block(sx, -hz + 0.4, 2.4, 0.6);
  // kirjahylly, viherkasvi ja lattiavalaisin
  k.box(hx - 0.3, 0.85, 2.3, 0.36, 1.7, 1.5, '#8a5836');
  for (let r = 0; r < 4; r++) { k.box(hx - 0.32, 0.27 + r * 0.4, 2.3, 0.36, 0.34, 1.38, '#5f3d26'); for (let i = 0; i < 9; i++) k.box(hx - 0.42, 0.24 + r * 0.4, 1.72 + i * 0.14, 0.2, 0.2 + ((i * 7 + r * 3) % 4) * 0.025, 0.11, ['#c8433c', '#e9b44c', '#4f8086', '#f1ead9', '#6f8f4f'][(i + r * 2) % 5]); }
  block(hx - 0.3, 2.3, 0.5, 1.6);
  k.cyl(-hx + 0.5, 0.2, hz - 0.55, 0.17, 0.24, 0.4, '#d9774e'); for (let i = 0; i < 7; i++) { const a = i * 0.9; k.ball(-hx + 0.5 + Math.cos(a) * 0.2, 0.7 + (i % 3) * 0.22, hz - 0.55 + Math.sin(a) * 0.2, 0.2, i % 2 ? '#4f8f45' : '#66a656', 1.3); }
  block(-hx + 0.5, hz - 0.55, 0.5, 0.5);
  k.cyl(4.55, 0.03, 0.45, 0.17, 0.17, 0.05, '#3a3f44'); k.cyl(4.55, 0.8, 0.45, 0.025, 0.025, 1.55, '#3a3f44', 8); k.cyl(4.55, 1.62, 0.45, 0.26, 0.15, 0.32, '#ffe6a6');
  // viiritanko pihalla
  k.cyl(-hx - 1.1, 3.4, hz + 0.6, 0.07, 0.05, 7.4, '#f4f4f0', 8); k.ball(-hx - 1.1, 7.15, hz + 0.6, 0.12, '#f2c14e');
  k.beam([-hx - 1.05, 6.6, hz + 0.6], [-hx + 1.3, 6.1, hz + 0.6], 0.03, 0.55, '#3b6ea5'); k.beam([-hx - 1.05, 6.6, hz + 0.62], [-hx + 1.3, 6.1, hz + 0.62], 0.05, 0.16, '#f6c445');
  const base = k.mesh('Koti'); group.add(base);
  const tv = picture(1.76, 0.98, (c, w, h, time) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6fb7e6'); g.addColorStop(1, '#d9f0f7'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff3b8'; c.beginPath(); c.arc(w * 0.8, h * 0.24, 15, 0, 7); c.fill(); c.fillStyle = '#5f9e4f'; c.beginPath(); c.ellipse(w * 0.25, h * 1.05, w * 0.6, h * 0.42, 0, 0, 7); c.fill(); c.fillStyle = '#82bd62'; c.beginPath(); c.ellipse(w * 0.8, h * 1.1, w * 0.6, h * 0.42, 0, 0, 7); c.fill();
    c.font = '64px sans-serif'; c.textAlign = 'center'; c.fillText('🐎', w * (0.46 - ((time * 0.16) % 1.5) + (time * 0.16 % 1.5 > 0.75 ? 1.5 : 0)), h * 0.76 - Math.abs(Math.sin(time * 7)) * 9);
  }, true);
  tv.position.set(sx, 1.1, -hz + 0.462); group.add(tv);
  // höyry kattilan päällä ja valmiin ruoan paikka lautasella
  const steam = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; group.add(m); return m; });
  const dishes = Object.fromEntries(Object.keys(DISHES).map((id) => { const m = dishMesh(id); m.position.set(tx + 0.45, 0.81, tz + 0.33); m.visible = false; group.add(m); return [id, m]; }));
  // Toimintapaikat: h = katseen suunta, y = istuimen korkeus
  const spots = {
    stove: { x: -2.85, z: -2.8, h: Math.PI },
    sofa: [-0.57, 0.57].map((d) => ({ x: sx + d, z: sz - 0.18, h: Math.PI, y: 0.61 })),
    chair: { x: tx + 0.45, z: tz + 0.78, h: Math.PI, y: 0.49 },
    sofaArea: [sx, sz, 1.4, 0.55], tableArea: [tx, tz, 1.0, 1.1], pot: [-3.03, 1.15, kz - 0.14],
  };

  // seinät: jokainen omana kappaleenaan, jotta kameran eteen jäävä häipyy
  const sides = [];
  const side = (name, axis, at, build) => { const w = kit(); build(w, onWall(w, name, B)); const mesh = w.mesh('Kodin seinä'); group.add(mesh); sides.push({ mesh, axis, at, open: 0 }); return mesh; };
  const lining = (p, half, gap = 0) => { for (const [a, b] of gap ? [[-half, -gap / 2], [gap / 2, half]] : [[-half, half]]) { p((a + b) / 2, B.wall / 2, -0.01, b - a, B.wall, 0.02, inside); p((a + b) / 2, 0.08, -0.03, b - a, 0.16, 0.04, '#fbf8f0'); } };
  side('N', 'n', hz, (w, p) => {
    siding(w, 'N', B, wall, line); lining(p, hx - T / 2);
    p(-1.98, 1.2, -0.025, 4.0, 0.55, 0.03, '#dfeceb'); for (let i = -9; i <= 9; i++) p(-1.98 + i * 0.21, 1.2, -0.045, 0.015, 0.55, 0.01, '#bcd2d1');       // laatat
    for (const x of [-3.75, -1.95, -0.5]) { p(x, 1.95, -0.18, 0.84, 0.72, 0.34, '#4f8086'); for (const s of [-0.2, 0.2]) p(x + s, 1.95, -0.36, 0.38, 0.64, 0.03, '#5f959b'); }
    p(-2.85, 1.72, -0.2, 0.74, 0.16, 0.4, '#cfd6d9'); p(-2.85, 2.2, -0.14, 0.3, 0.85, 0.26, '#cfd6d9');       // liesituuletin
    windowOn(w, 'N', B, -1.22, 0.55, 0.8, 1.85, {});
  });
  const S = side('S', 'n', -hz, (w, p) => {
    siding(w, 'S', B, wall, line, B.door); lining(p, hx - T / 2, B.door);
    p(0, B.wall - 0.28, 0, B.door, 0.56, T, wall); p(0, B.wall - 0.3, -0.01, B.door, 0.6, 0.02, inside);
    for (const s of [-1, 1]) { p(s * (B.door / 2 + 0.07), 1.12, 0.03, 0.16, 2.26, 0.1, '#fbf8f0'); p(s * (B.door / 2 + 0.07), 1.12, -0.03, 0.14, 2.26, 0.08, '#fbf8f0'); p(s * (hx + 0.02), B.wall / 2, 0.03, 0.22, B.wall, 0.08, '#fbf8f0'); }
    p(0, 2.3, 0.03, B.door + 0.3, 0.14, 0.1, '#fbf8f0'); p(0, 2.3, -0.03, B.door + 0.28, 0.14, 0.08, '#fbf8f0');
    for (const s of [-1, 1]) windowOn(w, 'S', B, s * 3.05, 1.35, 1.15, 1.6, { curtain: '#e98f7a', flowers: ['#e2574c', '#f6c445', '#f2f0ea'] });
    p(0.95, 1.95, 0.12, 0.16, 0.26, 0.16, '#ffe6a6'); p(0.95, 2.12, 0.12, 0.22, 0.06, 0.22, '#3a3f44');       // ulkovalo
    p(-1.35, 1.6, -0.05, 0.9, 0.08, 0.04, '#8a5836'); for (const [u, c] of [[-1.62, '#c8433c'], [-1.35, '#3b6ea5'], [-1.08, '#e9b44c']]) p(u, 1.25, -0.12, 0.2, 0.62, 0.12, c);       // naulakko
  });
  for (const [name, axis, at] of [['E', 'x', hx], ['W', 'x', -hx]]) side(name, axis, at, (w, p) => {
    siding(w, name, B, wall, line); lining(p, hz - T / 2);
    for (const s of [-1, 1]) p(s * (hz + 0.02), B.wall / 2, 0.03, 0.22, B.wall, 0.08, '#fbf8f0');
    windowOn(w, name, B, name === 'E' ? -1.4 : 0.75, 1.5, 1.15, 1.6, { curtain: '#e98f7a', flowers: ['#f6c445', '#e98fb0', '#f2f0ea'] });
    if (name === 'W') { p(-1.4, 1.75, -0.04, 0.8, 0.62, 0.05, '#8a5836'); p(-1.4, 1.75, -0.07, 0.68, 0.5, 0.03, '#9fd0e6'); p(-1.4, 1.6, -0.08, 0.68, 0.2, 0.03, '#7bb35e'); }
  });
  // ovi saranoilla, samaa materiaalia kuin seinä
  const dk = kit();
  dk.box(B.door / 2, 1.1, 0, B.door - 0.04, 2.18, 0.09, '#3b6ea5');
  for (const [y, h] of [[0.55, 0.7], [1.6, 0.8]]) for (const z of [-0.05, 0.05]) dk.box(B.door / 2, y, z, B.door - 0.36, h, 0.03, y > 1 ? '#b9dff0' : '#2f5b8c');
  for (const z of [-0.09, 0.09]) dk.ball(B.door - 0.14, 1.05, z, 0.05, '#f2c14e');
  const door = dk.mesh('Kotiovi'); door.material.dispose(); door.material = S.material; door.position.set(-B.door / 2, 0, hz); S.add(door);

  const rk = kit();
  gableRoof(rk, hz, hx, B.wall, B.ridge, '#9c4338', wall, true);
  rk.box(2.2, B.ridge + 0.1, -1.5, 0.75, 2.2, 0.75, '#b4674f'); rk.box(2.2, B.ridge + 1.22, -1.5, 0.92, 0.14, 0.92, '#8a4a3a'); rk.box(2.2, B.ridge + 1.33, -1.5, 0.5, 0.12, 0.5, '#3a3f44');
  rk.box(0, 2.66, hz + 1.05, 4.5, 0.14, 1.9, '#9c4338'); rk.box(0, 2.56, hz + 1.95, 4.5, 0.2, 0.08, '#fbf8f0');      // kuistin katto
  rk.box(0, B.wall + 0.02, 0, hx * 2, 0.06, hz * 2, '#fbf5e6');
  rk.cyl(tx, 2.3, tz, 0.015, 0.015, 1.0, '#3a3f44', 6); rk.cyl(tx, 1.78, tz, 0.3, 0.12, 0.26, '#f0b84a');
  const roof = rk.mesh('Kodin katto'); group.add(roof);

  // seinät: ovi on aina kiinni kulkijalle, sisään ja ulos mennään E:llä
  block(0, -hz, hx * 2 + T, T); block(0, hz, hx * 2 + T, T); block(-hx, 0, T, hz * 2); block(hx, 0, T, hz * 2);
  return { group, base, roof, sides, solid, door, tv, steam, dishes, spots, porch: 1.8, width: 4.2 };
}

// ---- Kotitalli ----
function buildBarn(ground, paddockSide) {
  const B = BARN, { hx, hz } = B, solid = [], group = new THREE.Group(), k = kit(), g2 = B.door / 2;
  const block = (x, z, w, d) => solid.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  const wall = '#4b7f9e', line = '#3b6a87', wood = '#a9783f', dark = '#805a30', trim = '#fbf8f0';
  k.box(0, -0.06, 0, hx * 2, 0.12, hz * 2, '#b3a591');
  for (let z = -4; z <= 4; z++) k.box(0, 0.002, z, hx * 2, 0.01, 0.03, '#978a78');
  // oma karsina oikealla perällä: olkipeti, väliseinät, kalterit, portti auki, heinähäkki ja juomakuppi
  const x0 = 0.4, x1 = hx - T / 2, z0 = -hz + T / 2, z1 = -0.3, cx = (x0 + x1) / 2;
  k.soft(cx, 0.05, (z0 + z1) / 2, x1 - x0 - 0.05, 0.12, z1 - z0 - 0.05, '#e6c66f', 0.04);
  for (let i = 0; i < 46; i++) { const a = i * 2.4; k.box(x0 + 0.3 + ((i * 0.618) % 1) * (x1 - x0 - 0.6), 0.12, z0 + 0.3 + ((i * 0.377) % 1) * (z1 - z0 - 0.6), 0.42, 0.02, 0.035, i % 2 ? '#f3dc93' : '#cfa84e', a); }
  const partition = (a, b, fixed, alongX) => {
    const L = b - a, m = (a + b) / 2, put = (u, y, len, h, t, c) => (alongX ? k.box(u, y, fixed, len, h, t, c) : k.box(fixed, y, u, t, h, len, c));
    for (let y = 0.16; y < 1.3; y += 0.24) put(m, y, L, 0.215, 0.08, wood);
    put(m, 1.36, L, 0.09, 0.13, dark); put(m, 2.1, L, 0.09, 0.13, dark);
    for (let u = a + 0.12; u < b; u += 0.2) put(u, 1.73, 0.03, 0.68, 0.03, '#5a6167');
    for (const u of [a, b]) put(u, 1.1, 0.15, 2.2, 0.15, dark);
  };
  partition(z0, z1, x0, false);
  partition(x0, x0 + 0.5, z1, true); partition(x1 - 0.5, x1, z1, true);
  block(x0, (z0 + z1) / 2, 0.15, z1 - z0); block(x0 + 0.25, z1, 0.5, 0.15); block(x1 - 0.25, z1, 0.5, 0.15);
  k.box(cx, 2.42, z1, x1 - x0 + 0.1, 0.16, 0.16, dark); for (const x of [x0, x1]) k.box(x, 2.3, z1, 0.16, 0.4, 0.16, dark);
  k.box(x1 - 0.12, 0.62, z1 + 1.3, 0.08, 0.98, 2.3, wood); for (const y of [0.16, 0.62, 1.08]) k.box(x1 - 0.17, y, z1 + 1.3, 0.05, 0.1, 2.3, trim); k.beam([x1 - 0.17, 0.18, z1 + 0.2], [x1 - 0.17, 1.06, z1 + 2.4], 0.04, 0.09, trim);   // avoin portti
  k.box(cx - 0.8, 1.35, z0 + 0.24, 1.3, 0.7, 0.42, '#c9a94e'); for (let i = 0; i < 8; i++) k.box(cx - 1.42 + i * 0.18, 1.35, z0 + 0.48, 0.04, 0.8, 0.04, '#5a6167');
  k.soft(cx + 1.05, 0.95, z0 + 0.26, 0.6, 0.35, 0.44, '#5d7f93', 0.06); k.box(cx + 1.05, 1.12, z0 + 0.27, 0.44, 0.02, 0.28, '#a9d8ec');
  block(cx, z0 + 0.2, x1 - x0, 0.4);
  // vasen puoli: heinäpaalit, satula, kaurasaavi, harjat ja loimi
  const bale = (x, y, z, turn = 0) => { const w = turn ? 0.62 : 1.1, d = turn ? 1.1 : 0.62; k.soft(x, y + 0.27, z, w, 0.54, d, '#dcb552', 0.06); for (const s of [-0.28, 0.28]) k.box(x + (turn ? 0 : s), y + 0.27, z + (turn ? s : 0), turn ? w + 0.02 : 0.04, 0.56, turn ? 0.04 : d + 0.02, '#a8763a'); };
  bale(-3.9, 0, -4.5); bale(-2.75, 0, -4.5); bale(-3.3, 0.54, -4.5); bale(-4.15, 0, -3.6, 1); block(-3.3, -4.5, 2.4, 0.8); block(-4.15, -3.6, 0.7, 1.1);
  k.box(-4.15, 1.0, -1.7, 0.6, 0.08, 0.1, dark); k.soft(-4.0, 1.16, -1.7, 0.7, 0.2, 0.55, '#6e4124', 0.08); k.soft(-3.78, 1.3, -1.7, 0.16, 0.2, 0.4, '#54301a', 0.06); for (const s of [-1, 1]) k.box(-4.0, 0.92, -1.7 + s * 0.29, 0.34, 0.5, 0.05, '#7d4c2b');
  k.cyl(-4.05, 0.3, -0.5, 0.24, 0.29, 0.6, '#4a7d57'); k.cyl(-4.05, 0.58, -0.5, 0.25, 0.25, 0.05, '#dcc07a'); k.cyl(-4.05, 0.22, 0.25, 0.17, 0.23, 0.44, '#c8433c'); k.cyl(-4.05, 0.41, 0.25, 0.2, 0.2, 0.04, '#a9d8ec');
  block(-4.1, -0.75, 0.6, 2.6);
  k.box(-4.42, 1.55, 1.7, 0.08, 0.1, 1.5, dark); for (const [z, c, h] of [[1.15, '#c8433c', 0.7], [1.55, '#e9b44c', 0.5], [1.9, '#5a3a24', 0.8], [2.25, '#3b6ea5', 0.65]]) k.box(-4.34, 1.5 - h / 2, z, 0.08, h, 0.2, c);
  k.beam([-4.3, 0.1, 3.4], [-4.42, 1.6, 3.4], 0.05, 0.05, '#c9a26a'); k.box(-4.22, 0.14, 3.4, 0.16, 0.26, 0.4, '#d9b84a');
  // tarha: aita seuraa maata, aukko etelässä
  if (paddockSide) {
    const a = paddockSide * (hx + 0.5), b = paddockSide * (hx + 7.5), za = -4, zb = 4, mid = (a + b) / 2, y = (x, z) => ground(x, z);
    const rail = (p, q) => { const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2)); for (let i = 0; i <= n; i++) { const at = (j) => [p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n], [x, z] = at(i); k.box(x, y(x, z) + 0.62, z, 0.15, 1.3, 0.15, trim); k.ball(x, y(x, z) + 1.3, z, 0.11, trim); if (i < n) { const [u, v] = at(i + 1); for (const h of [0.55, 1.02]) k.beam([x, y(x, z) + h, z], [u, y(u, v) + h, v], 0.07, 0.13, trim); } } block((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.abs(q[0] - p[0]) + 0.12, Math.abs(q[1] - p[1]) + 0.12); };
    rail([a, za], [b, za]); rail([a, za], [a, zb]); rail([b, za], [b, zb]); rail([a, zb], [mid - paddockSide * 1.6, zb]); rail([mid + paddockSide * 1.6, zb], [b, zb]);
    const wx = mid + paddockSide * 1.6, gy = y(wx, za + 1); k.soft(wx, gy + 0.3, za + 0.8, 2.0, 0.5, 0.7, '#5d7f93', 0.08); k.box(wx, gy + 0.53, za + 0.8, 1.7, 0.03, 0.45, '#a9d8ec'); block(wx, za + 0.8, 2.0, 0.7);
  }
  const base = k.mesh('Kotitalli'); group.add(base);
  const plate = new THREE.Group(); plate.position.set(cx, 2.42, z1); group.add(plate);

  const sides = [];
  const side = (name, axis, at, build) => { const w = kit(); build(w, onWall(w, name, B)); const mesh = w.mesh('Kotitallin seinä'); group.add(mesh); sides.push({ mesh, axis, at, open: 0 }); };
  const lining = (p, half, gap = 0) => { for (const [a, b] of gap ? [[-half, -gap / 2], [gap / 2, half]] : [[-half, half]]) { p((a + b) / 2, B.wall / 2, -0.01, b - a, B.wall, 0.02, '#c79a62'); for (let y = 0.4; y < B.wall; y += 0.4) p((a + b) / 2, y, -0.025, b - a, 0.03, 0.01, '#a67c48'); } };
  side('N', 'n', hz, (w, p) => { siding(w, 'N', B, wall, line); lining(p, hx - T / 2); windowOn(w, 'N', B, -2, 1.1, 0.8, 2.15); });
  for (const [name, at] of [['E', hx], ['W', -hx]]) side(name, 'x', at, (w, p) => {
    siding(w, name, B, wall, line); lining(p, hz - T / 2);
    for (const s of [-1, 1]) p(s * (hz + 0.02), B.wall / 2, 0.03, 0.24, B.wall, 0.08, trim);
    for (const u of [-2.4, 2.4]) windowOn(w, name, B, u, 1.2, 0.8, 2.15, { flowers: ['#e2574c', '#f6c445', '#f2f0ea'] });
  });
  side('S', 'n', -hz, (w, p) => {
    siding(w, 'S', B, wall, line, B.door); lining(p, hx - T / 2, B.door);
    for (const s of [-1, 1]) {
      p(s * (g2 + 0.05), B.wall / 2, 0.03, 0.2, B.wall, 0.12, trim); p(s * (hx + 0.02), B.wall / 2, 0.03, 0.24, B.wall, 0.08, trim);
      const u = s * (g2 + 1.03), z = hz + T / 2 + 0.17;         // auki olevat ovet: valkoinen kehys ja risti
      w.box(u, 1.35, hz + T / 2 + 0.11, 1.62, 2.5, 0.08, '#3b6a87');
      for (const y of [0.18, 1.35, 2.52]) w.box(u, y, z, 1.62, 0.15, 0.05, trim); for (const e of [-1, 1]) w.box(u + e * 0.74, 1.35, z, 0.15, 2.5, 0.05, trim);
      for (const [a, b] of [[0.2, 1.33], [1.37, 2.5]]) { w.beam([u - 0.72, a, z], [u + 0.72, b, z], 0.05, 0.11, trim); w.beam([u - 0.72, b, z], [u + 0.72, a, z], 0.05, 0.11, trim); }
    }
  });
  const rk = kit();
  gableRoof(rk, hx, hz, B.wall, B.ridge, '#39454f', wall, false);
  rk.box(0, B.wall - 0.08, hz + 0.05, B.door + 0.3, 0.3, 0.3, trim);
  rk.box(0, 4.05, hz + 0.13, 1.3, 1.2, 0.08, trim); rk.box(0, 4.05, hz + 0.17, 1.05, 0.95, 0.06, '#3b6a87'); rk.beam([-0.5, 3.6, hz + 0.21], [0.5, 4.5, hz + 0.21], 0.04, 0.09, trim); rk.beam([-0.5, 4.5, hz + 0.21], [0.5, 3.6, hz + 0.21], 0.04, 0.09, trim);   // heinäluukku
  rk.ring(0, 3.28, hz + 0.24, 0.2, 0.05, '#f2c14e', Math.PI * 1.5, Math.PI * 0.75);
  for (const s of [-1, 1]) { rk.box(s * 2.25, 2.86, hz + 0.3, 0.2, 0.26, 0.2, '#ffe6a6'); rk.box(s * 2.25, 3.02, hz + 0.3, 0.28, 0.06, 0.28, '#3a3f44'); }
  for (const z of [-2.5, 0, 2.5]) rk.box(0, B.wall - 0.1, z, hx * 2, 0.2, 0.2, dark);
  rk.box(0, B.ridge + 0.55, 0, 1.0, 0.8, 1.0, wall); rk.box(0, B.ridge + 0.98, 0, 1.3, 0.12, 1.3, '#39454f'); rk.cyl(0, B.ridge + 1.3, 0, 0.7, 0.02, 0.6, '#39454f', 4); rk.cyl(0, B.ridge + 1.9, 0, 0.03, 0.03, 0.8, '#3a3f44', 6); rk.beam([-0.45, B.ridge + 2.1, 0], [0.45, B.ridge + 2.1, 0], 0.05, 0.07, '#f2c14e'); rk.box(-0.4, B.ridge + 2.1, 0, 0.2, 0.28, 0.04, '#f2c14e');
  const roof = rk.mesh('Kotitallin katto'); group.add(roof);

  const sw = hx - g2;
  block(0, -hz, hx * 2 + T, T); block(-hx, 0, T, hz * 2); block(hx, 0, T, hz * 2);
  for (const s of [-1, 1]) block(s * (g2 + sw / 2), hz, sw + T, T);
  return { group, base, roof, sides, solid, plate, plateWidth: x1 - x0 - 0.9, stall: { x: cx, z: -2.35 }, porch: 0, width: B.door + 0.3 };
}

// Nostaa rakennuksen maan päälle: lattia ylimmän kohdan tasalle, sokkeli alas ja ramppi tai portaat oven eteen
function settle(world, part, B, X, N, steps) {
  const top = (lx, lz) => ridingSupport(world, X + lx, N - lz);
  let hi = -Infinity, lo = Infinity;
  for (let x = -B.hx - 0.3; x <= B.hx + 0.31; x += 0.7) for (let z = -B.hz - 0.3; z <= B.hz + part.porch + 0.31; z += 0.7) { const y = top(x, z); hi = Math.max(hi, y); lo = Math.min(lo, y); }
  const floor = hi + 0.12, edge = B.hz + part.porch + (part.porch ? 0 : T / 2), half = part.width / 2;
  let reach = 1.2;
  for (let i = 0; i < 4; i++) reach = Math.min(6, Math.max(1, (floor - top(0, edge + reach)) * (steps ? 1.7 : 3.2)));
  const end = Math.min(floor, top(0, edge + reach)), k = kit(), deep = floor - lo + 0.4;
  k.box(0, -0.12 - deep / 2, 0, B.hx * 2 + T, deep, B.hz * 2 + T, '#9a968e');
  if (part.porch) k.box(0, -0.12 - deep / 2, B.hz + 0.95, part.width - 0.2, deep, 1.6, '#8f8b83');
  const drop = floor - end;
  if (steps) {
    const n = Math.max(1, Math.round(drop / 0.17));
    for (let i = 0; i < n; i++) { const h = drop * (1 - (i + 0.5) / n); k.box(0, -drop + h / 2 - 0.2, edge + (reach * (i + 0.5)) / n, 2.0, h + 0.4, reach / n + 0.02, i % 2 ? '#b0aca3' : '#bab6ad'); }
  } else {
    const g = new THREE.BoxGeometry(half * 2, 0.3, Math.hypot(reach, drop)); g.rotateX(Math.atan2(drop, reach)); g.translate(0, -drop / 2 - 0.15, edge + reach / 2); k.add(g, '#a79a86');
  }
  const foot = k.mesh('Sokkeli'); part.group.add(foot);
  part.group.position.set(X, floor, -N);
  // Kulkukorkeus lattialla ja rampilla
  const walk = steps ? 1 : half;
  const floorAt = (x, n) => {
    const lx = Math.abs(x - X), lz = N - n;
    if (lx <= B.hx && Math.abs(lz) <= B.hz) return floor + 0.018;
    if (lz > 0 && lz <= edge && lx <= half) return floor + 0.018;
    if (lz > edge && lz <= edge + reach && lx <= walk) return floor - (drop * (lz - edge)) / reach + 0.018;
    return -Infinity;
  };
  return { floor, floorAt, edge, reach };
}

// Hevosen nimikyltti karsinan päälle, luettavissa molemmilta puolilta
function namePlate(part, name) {
  for (const m of [...part.plate.children]) { part.plate.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }
  const w = Math.min(2.2, part.plateWidth);
  for (const s of [1, -1]) {
    const m = picture(w, 0.5, (c, W, H) => {
      c.fillStyle = '#f7e7bf'; c.fillRect(0, 0, W, H); c.strokeStyle = '#805a30'; c.lineWidth = 7; c.strokeRect(3, 3, W - 6, H - 6);
      c.fillStyle = '#4a2f18'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 30px system-ui, sans-serif'; c.fillText(name, W / 2, H / 2 + 2, W - 28);
    });
    m.position.z = s * 0.1; if (s < 0) m.rotation.y = Math.PI;
    part.plate.add(m);
  }
}

export function createHomestead(scene, world, home, horseName) {
  const flat = (x, n) => world.walkable(x, n, 0.5) && world.roadHeightAt(x, n) === -Infinity;
  const rects = (part, X, N) => part.solid.map(([a, b, c, d]) => [X + a, N - d, X + c, N - b]);
  const house = buildHouse(), H = settle(world, house, HOUSE, home.x, home.n, true);
  const blockers = [...rects(house, home.x, home.n), [home.x - HOUSE.hx, home.n - HOUSE.hz, home.x + HOUSE.hx, home.n + HOUSE.hz, HORSE_SIZE]];
  world.addBlockers(blockers);
  // tarha sille puolelle, jolla on tilaa
  const paddock = [1, -1].find((s) => {
    let hi = -Infinity, lo = Infinity;
    for (let x = 0; x <= 8; x += 1) for (let z = -5; z <= 6; z += 1) { const px = home.sx + s * (BARN.hx + x), pn = home.sn - z; if (!flat(px, pn)) return false; const y = world.heightAt(px, pn); hi = Math.max(hi, y); lo = Math.min(lo, y); }
    return hi - lo < 2.2;
  }) || 0;
  const probe = { group: new THREE.Group(), porch: 0, width: BARN.door + 0.3 }, level = settle(world, probe, BARN, home.sx, home.sn, false).floor;
  probe.group.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
  const barn = buildBarn((x, z) => world.heightAt(home.sx + x, home.sn - z) + 0.05 - level, paddock), A = settle(world, barn, BARN, home.sx, home.sn, false);
  const barnBlockers = rects(barn, home.sx, home.sn);
  world.addBlockers(barnBlockers); blockers.push(...barnBlockers);
  world.addFloor(H.floorAt); world.addFloor(A.floorAt);
  scene.add(house.group, barn.group);
  let plate = horseName; namePlate(barn, plate);

  const within = (B, X, N) => (x, n, m = 0) => Math.abs(x - X) < B.hx + m && Math.abs(n - N) < B.hz + m;
  const inHouse = within(HOUSE, home.x, home.n), inBarn = within(BARN, home.sx, home.sn);
  const rooms = [{ part: house, X: home.x, N: home.n, has: inHouse, open: 0 }, { part: barn, X: home.sx, N: home.sn, has: inBarn, open: 0 }];
  const fade = (o, mesh, hide, dt) => {
    const to = hide ? 1 : 0;
    if (o.open === to) return;
    o.open = to ? Math.min(1, o.open + dt * 4) : Math.max(0, o.open - dt * 4);
    mesh.visible = o.open < 1; mesh.castShadow = o.open < 0.5;
    mesh.material.transparent = o.open > 0; mesh.material.opacity = 1 - o.open;
  };
  let swing = 0, clock = 0, tvAt = 0;
  const place = (s) => ({ ...s, x: home.x + s.x, n: home.n - s.z });
  const off = ([x, z, w, d], px, pn) => Math.hypot(Math.max(0, Math.abs(px - home.x - x) - w), Math.max(0, Math.abs(home.n - pn - z) - d));
  const outside = { x: home.x, n: home.n - HOUSE.hz - 1.0, h: 0 }, inside = { x: home.x, n: home.n - HOUSE.hz + 1.0, h: Math.PI };
  const frontOf = (X, N, edge) => ({ x: X, n: N - edge.edge - edge.reach - 2.2, h: Math.PI });
  return {
    inHouse, inBarn, outside, inside, paddock,
    stall: { x: home.sx + barn.stall.x, n: home.sn - barn.stall.z, h: 0 },
    houseFront: frontOf(home.x, home.n, H), barnFront: frontOf(home.sx, home.sn, A),
    // 'out' = sisällä, 'in' = oven edessä, null = muualla
    doorAt(x, n) { return inHouse(x, n) ? 'out' : n < home.n - HOUSE.hz && Math.hypot(x - outside.x, n - outside.n) < 3.6 ? 'in' : null; },
    // Mitä kodin kalustetta kohdassa voi käyttää
    spotAt(x, n, served) {
      if (!inHouse(x, n)) return null;
      const { stove, sofa, chair, sofaArea, tableArea } = house.spots, at = place(stove);
      if (Math.hypot(x - at.x, n - at.n) < 1.2) return { kind: 'stove', ...at };
      if (served && off(tableArea, x, n) < 0.8) return { kind: 'table', ...place(chair) };
      if (off(sofaArea, x, n) < 0.7) return { kind: 'sofa', ...sofa.map(place).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] };
      return null;
    },
    // kitchen: { dish, left } = kokataan, kun left > 0, muuten ruoka on pöydässä
    showKitchen(dt, kitchen, watching) {
      clock += dt;
      const cooking = !!kitchen && kitchen.left > 0, [px, py, pz] = house.spots.pot;
      house.steam.forEach((m, i) => {
        const t = (clock * 0.7 + i / 5) % 1;
        m.visible = cooking; m.position.set(px + Math.sin(i * 2 + clock * 2) * 0.05, py + t * 0.75, pz + 0.05); m.scale.setScalar(0.6 + t * 1.3); m.material.opacity = 0.55 * (1 - t);
      });
      for (const id in house.dishes) house.dishes[id].visible = !!kitchen && !cooking && kitchen.dish === id;
      if (watching && clock - tvAt > 0.08) { tvAt = clock; house.tv.userData.redraw(clock); }
    },
    swingDoor() { swing = 1.4; },
    // Katto ja kameran eteen jäävä seinä häipyvät, kun joku on sisällä
    update(dt, p, eye, name) {
      if (name !== plate) { plate = name; namePlate(barn, name); }
      swing = Math.max(0, swing - dt);
      house.door.rotation.y = 1.7 * Math.min(1, swing * 2.2, (1.4 - swing) * 6 + 0.35) * (swing > 0 ? 1 : 0);
      for (const r of rooms) {
        const own = r.has(p.x, p.n, r.open ? 0.3 : 0); let hit = own;
        for (let k = 1; k <= 8 && !hit; k++) hit = r.has(p.x + ((eye.x - p.x) * k) / 8, p.n + ((eye.n - p.n) * k) / 8);
        fade(r, r.part.roof, hit, dt);
        r.part.base.material.emissiveIntensity = 0.14 + 0.36 * r.open;
        for (const w of r.part.sides) {
          const at = (w.axis === 'x' ? r.X : r.N) + w.at, a = p[w.axis] - at, b = eye[w.axis] - at;
          fade(w, w.mesh, hit && a * (b + Math.sign(b - a) * 0.8) < 0, dt);
        }
      }
    },
    remove() {
      world.removeBlockers(blockers); world.removeFloor(H.floorAt); world.removeFloor(A.floorAt);
      for (const r of rooms) { scene.remove(r.part.group); r.part.group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
    },
  };
}
