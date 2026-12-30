// Rantaravintola Pisara Stansvikissa. Talo on kartan oikea rakennus. Terassi, kyltit ja kalusteet ovat pelin omia tulkintoja.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PISARA = Object.freeze({
  id: 156128272,                                          // OSM-rakennus
  name: 'Rantaravintola Pisara', key: 'kiosk|pisara', color: '#2f7fa8',
  wall: [[-1227.8, -743.2], [-1241.1, -727.6]],           // meren puoleinen seinä
  stop: [-1220.5, -749.5],                                // hevospuomin edusta
});
const LENGTH = 17, DEPTH = 6.2, GAP = 1.2;                // terassi: pituus, syvyys ja etäisyys seinän alkupäästä
export const pisaraStyle = (b, style) => (b.id === PISARA.id ? { ...style, west: 'villa', type: 'omakoti', floors: 1, h: 4.6, wall: 'puu', color: '#fbf9f2', roof: 'hipped', slope: 0.42, roofColor: '#59413a' } : style);

const [A, B] = PISARA.wall, L = Math.hypot(B[0] - A[0], B[1] - A[1]);
const along = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], out = [-along[1], along[0]];          // merelle päin
// Terassin paikalliset koordinaatit: u seinää pitkin, d ulos seinästä
const spot = (u, d) => [A[0] + along[0] * u + out[0] * d, A[1] + along[1] * u + out[1] * d];
export const onTerrace = (x, n, edge = 0) => {
  const dx = x - A[0], dn = n - A[1], u = dx * along[0] + dn * along[1], d = dx * out[0] + dn * out[1];
  return u >= GAP - edge && u <= GAP + LENGTH + edge && d >= -edge && d <= DEPTH + edge;
};

function signMaterial() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192;
  const g = c.getContext('2d');
  g.fillStyle = '#17445c'; g.fillRect(0, 0, 1024, 192);
  g.strokeStyle = '#f3e7c9'; g.lineWidth = 8; g.strokeRect(12, 12, 1000, 168);
  g.fillStyle = '#7fd0ea'; g.beginPath(); g.moveTo(104, 34); g.bezierCurveTo(150, 92, 160, 158, 104, 158); g.bezierCurveTo(48, 158, 58, 92, 104, 34); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(88, 122, 8, 17, 0.4, 0, Math.PI * 2); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#f3e7c9'; g.font = '600 38px system-ui, sans-serif'; g.fillText('RANTARAVINTOLA', 580, 54);
  g.fillStyle = '#ffffff'; g.font = '800 92px system-ui, sans-serif'; g.fillText('PISARA', 580, 124);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map });
}

export function buildPisara(scene, world) {
  const geos = [], color = new THREE.Color(), group = new THREE.Group(); group.name = PISARA.name;
  const turn = Math.atan2(out[0], -out[1]);               // paikallinen +z osoittaa merelle, +x = seinää pitkin takaisin A:n suuntaan
  const paint = (g, col) => {
    const flat = g.index ? g.toNonIndexed() : g; flat.deleteAttribute('uv'); color.set(col);
    const a = new Float32Array(flat.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([color.r, color.g, color.b], i);
    flat.setAttribute('color', new THREE.BufferAttribute(a, 3)); geos.push(flat);
  };
  const place = (g, col, u, y, d) => { const [x, n] = spot(u, d); paint(g.rotateY(turn).translate(x, y, -n), col); };
  const box = (u, y, d, w, h, t, col) => place(new THREE.BoxGeometry(w, h, t), col, u, y, d);
  const ground = (x, n) => Math.max(world.groundAt(x, n), world.roadHeightAt(x, n));
  // Kansi seinänvieren korkeimman maan tasolla, rinteen puolella pilarit
  let floor = -Infinity;
  for (let u = GAP; u <= GAP + LENGTH; u += 1) for (const d of [0.2, 2, 4, DEPTH]) floor = Math.max(floor, ground(...spot(u, d)));
  floor += 0.12;
  const mid = GAP + LENGTH / 2;
  for (let i = 0; i < 21; i++) box(mid, floor - 0.05, (i + 0.5) * DEPTH / 21, LENGTH, 0.1, DEPTH / 21 - 0.025, i % 3 ? '#a9805a' : '#b58c66');
  box(mid, floor - 0.2, DEPTH - 0.06, LENGTH, 0.24, 0.12, '#e9e2d3');
  for (const u of [GAP + 0.06, GAP + LENGTH - 0.06]) box(u, floor - 0.2, DEPTH / 2, 0.12, 0.24, DEPTH, '#e9e2d3');
  for (let u = GAP + 0.3; u <= GAP + LENGTH; u += 3.28) for (const d of [2.6, DEPTH - 0.3]) {
    const low = ground(...spot(u, d)) - 0.3, h = floor - 0.1 - low;
    if (h > 0.35) box(u, low + h / 2, d, 0.2, h, 0.2, '#7b6a58');
  }
  // Valkoinen kaide, portaat puomin puoleisessa päässä
  const rail = (u0, d0, u1, d1) => {
    const n = Math.max(1, Math.round(Math.hypot(u1 - u0, d1 - d0) / 1.55)), side = u0 === u1;
    for (let i = 0; i <= n; i++) box(u0 + (u1 - u0) * i / n, floor + 0.5, d0 + (d1 - d0) * i / n, 0.09, 1, 0.09, '#f7f4ec');
    for (const y of [0.35, 0.66, 1]) box((u0 + u1) / 2, floor + y, (d0 + d1) / 2, side ? 0.07 : Math.abs(u1 - u0), y === 1 ? 0.08 : 0.05, side ? Math.abs(d1 - d0) : 0.07, '#f7f4ec');
  };
  rail(GAP + 0.08, DEPTH - 0.08, GAP + LENGTH - 0.08, DEPTH - 0.08);
  rail(GAP + LENGTH - 0.08, 0.2, GAP + LENGTH - 0.08, DEPTH - 0.08);
  rail(GAP + 0.08, 2.6, GAP + 0.08, DEPTH - 0.08);
  for (const [i, u] of [GAP - 0.2, GAP - 0.6].entries()) { const low = ground(...spot(u, 1.4)) - 0.2, top = floor - 0.02 - 0.17 * (i + 1); if (top - low > 0.05) box(u, (top + low) / 2, 1.4, 0.4, top - low, 2, '#a9805a'); }
  // Lasiovet ja ikkunat terassille
  for (let i = 0; i < 6; i++) {
    const u = GAP + 1.5 + i * 2.8, door = i === 2 || i === 3;
    box(u, floor + 1.1, 0.06, 2.1, 2.2, 0.1, '#ffffff');
    for (const s of [-1, 1]) box(u + s * 0.5, floor + (door ? 1.08 : 1.25), 0.12, 0.88, door ? 2 : 1.6, 0.04, '#8fc3d6');
    if (door) for (const s of [-1, 1]) box(u + s * 0.12, floor + 1.05, 0.17, 0.04, 0.5, 0.05, '#46525a');
  }
  // Pöydät, tuolit ja päivänvarjot
  const parasols = ['#2f7fa8', '#f3efe4', '#d9634f'];
  for (let i = 0; i < 5; i++) {
    const u = GAP + 2 + i * 3.25, d = 3.9, y = floor;
    place(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 14), '#f4efe2', u, y + 0.74, d);
    place(new THREE.CylinderGeometry(0.04, 0.05, 2.5, 6), '#d8d2c4', u, y + 1.25, d);
    place(new THREE.CylinderGeometry(0.3, 0.32, 0.08, 12), '#6f6a62', u, y + 0.04, d);
    place(new THREE.ConeGeometry(1.45, 0.55, 8), parasols[i % 3], u, y + 2.55, d);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.6, cu = u + Math.cos(a) * 0.98, cd = d + Math.sin(a) * 0.98;
      box(cu, y + 0.44, cd, 0.42, 0.05, 0.42, '#3f6f86');
      box(cu + Math.cos(a) * 0.19, y + 0.7, cd + Math.sin(a) * 0.19, 0.3, 0.46, 0.3, '#3f6f86');
      for (const s of [-0.16, 0.16]) box(cu + s, y + 0.22, cd, 0.04, 0.44, 0.34, '#46525a');
    }
    place(new THREE.CylinderGeometry(0.05, 0.04, 0.14, 8), '#e8a23f', u + 0.22, y + 0.84, d + 0.12);
    place(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 10), '#ffffff', u - 0.2, y + 0.785, d - 0.15);
  }
  for (let i = 0; i < 6; i++) {                            // kukkalaatikot kaiteella
    const u = GAP + 1.8 + i * 2.7; box(u, floor + 0.86, DEPTH + 0.06, 1, 0.2, 0.2, '#8a5a3c');
    for (let k = 0; k < 5; k++) place(new THREE.IcosahedronGeometry(0.12, 0), k % 2 ? '#5d9445' : ['#f25f7a', '#ffd45c', '#ffffff'][(i + k) % 3], u - 0.4 + k * 0.2, floor + 1.02, DEPTH + 0.06);
  }
  // Hevospuomi ja vesiastia talon kulmalla, pääkyltti ratsastajan korkeudella
  const [px, pn] = PISARA.stop, at = (dx, dn) => [px + dx, pn + dn];
  const post = (g, col, [x, n], y) => paint(g.translate(x, y, -n), col);
  const rack = ground(...at(0, 4));
  for (const s of [-1, 0, 1]) post(new THREE.BoxGeometry(0.14, 1.5, 0.14), '#7b5a3e', at(s * 1.8, 4), rack + 0.55);
  post(new THREE.BoxGeometry(4, 0.12, 0.12), '#93704f', at(0, 4), rack + 1.15);
  post(new THREE.BoxGeometry(1.5, 0.5, 0.6), '#5e6f78', at(3.1, 4), rack + 0.25); post(new THREE.BoxGeometry(1.36, 0.02, 0.46), '#57aecb', at(3.1, 4), rack + 0.5);
  const sign = signMaterial(), boards = [];
  const stand = at(-4.6, 0.6), sy = ground(...stand);
  for (const s of [-1, 1]) post(new THREE.BoxGeometry(0.12, 2.7, 0.12), '#f3efe4', [stand[0] + s * 1.45, stand[1]], sy + 1.2);
  post(new THREE.BoxGeometry(2.9, 0.62, 0.08), '#17445c', stand, sy + 2.15);
  for (const s of [0, 1]) boards.push(new THREE.PlaneGeometry(3, 0.5625).translate(0, 0, 0.05).rotateY(s * Math.PI).translate(stand[0], sy + 2.15, -stand[1]));
  const [wx, wn] = spot(mid, 0.2);
  box(mid, floor + 2.85, 0.1, 6, 1.05, 0.12, '#17445c');
  boards.push(new THREE.PlaneGeometry(6, 1.125).rotateY(turn).translate(wx, floor + 2.85, -wn));
  const body = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshLambertMaterial({ vertexColors: true }));
  body.name = 'Pisaran terassi'; body.castShadow = body.receiveShadow = true;
  const signs = new THREE.Mesh(mergeGeometries(boards), sign); signs.name = 'Pisaran kyltit';
  group.add(body, signs); scene.add(group);
  // Hevonen ei nouse terassille eikä kävele puomin läpi. Lattia pitää myös ruohon poissa kannelta.
  const solid = [];
  for (let u = GAP + 0.75; u < GAP + LENGTH; u += 1.45) for (let d = 0.75; d < DEPTH; d += 1.45) { const [x, n] = spot(u, d); solid.push([x - 0.9, n - 0.9, x + 0.9, n + 0.9]); }
  solid.push([px - 1.9, pn + 3.9, px + 3.9, pn + 4.3], [stand[0] - 1.5, stand[1] - 0.1, stand[0] + 1.5, stand[1] + 0.1]);
  world.addBlockers(solid);
  world.addFloor((x, n) => (onTerrace(x, n) ? floor : -Infinity));
  return { group, floor, stop: { x: px, n: pn }, clearings: [[...spot(mid - 4.5, 3), 8], [...spot(mid + 4.5, 3), 8], [px, pn, 8]] };
}
