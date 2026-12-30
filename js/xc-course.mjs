// Pitkä maastorata: valmiista reitistä portit ja hypättävät esteet (puunrungot, kukkapenkit, pensasaita, tukkipino, parkkeerattu auto).
import * as THREE from 'three';
import { parkingGeometries } from './car-models.js';
import { courseMarkColors } from './race-decor.mjs';

export const JUMP_WIDTH = 6.4;                           // m, esteen leveys radan poikki
export const JUMPS = Object.freeze({                     // h = korkeus, joka hevosen pitää ylittää
  log: { name: 'Puunrunko', h: 0.7 },
  flowers: { name: 'Kukkapenkki', h: 0.75 },
  hedge: { name: 'Pensasaita', h: 0.9 },
  pile: { name: 'Tukkipino', h: 1 },
  car: { name: 'Parkkeerattu auto', h: 1.25 },
  boat: { name: 'Soutuvene', h: 0.8 },
  pier: { name: 'Laituri', h: 0.8, width: 10 },            // oikea laituri: vain liput lisätään
});
// J = este, G = portti. Vaikein (auto) tulee vasta, kun rytmi on löytynyt.
const PROGRAM = ['log', 'flowers', 'G', 'log', 'hedge', 'car', 'G', 'flowers', 'pile', 'log', 'G', 'hedge', 'car', 'flowers', 'G', 'pile', 'log', 'hedge', 'G', 'flowers', 'car', 'log', 'G', 'pile'];
export const XC_LENGTH = 2450;                           // m: 70 km/h ≈ 2:05, 35 km/h ≈ 4:10
const FIRST = 90, LAST = 80;                            // m: matka ensimmäiselle esteelle ja viimeiseltä maaliin

// Tasavälinen reitti (1 m) harvoista pisteistä
export function smoothRoute(points) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, n]) => new THREE.Vector3(x, 0, n)), false, 'centripetal');
  curve.arcLengthDivisions = points.length * 20;
  return curve.getSpacedPoints(Math.round(curve.getLength())).map((p) => ({ x: p.x, n: p.z }));
}
// fits(kohta) kertoo, mahtuuko portti tai este siihen; muuten etsitään lähin sopiva paikka
export function planCourse(points, fits = () => true, program = PROGRAM) {
  const all = smoothRoute(points), route = all.slice(0, XC_LENGTH + 60);
  const frame = (i) => { const a = route[Math.max(0, i - 2)], b = route[Math.min(route.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.n - a.n) || 1; return { ...route[i], dx: (b.x - a.x) / l, dn: (b.n - a.n) / l, at: i }; };
  let end = XC_LENGTH - 12;
  while (end < route.length - 12 && !fits(frame(end))) end++;
  route.length = end + 12;
  const gap = (end - LAST - FIRST) / (program.length - 1);
  const bend = (i) => { const a = frame(i - 18), b = frame(i + 12); return Math.abs(a.dx * b.dn - a.dn * b.dx); };
  const items = program.map((kind, k) => {
    const mid = Math.round(FIRST + gap * k);
    const spots = Array.from({ length: 25 }, (_, d) => mid + (d % 2 ? (d + 1) / 2 : -d / 2)).filter((i) => fits(frame(i)));
    const at = spots.reduce((a, i) => (kind !== 'G' && bend(i) < bend(a) - 0.01 ? i : a), spots[0] ?? mid);   // este suoralle
    return { ...frame(at), type: kind === 'G' ? 'gate' : 'jump', kind: kind === 'G' ? null : kind, idx: k + 1 };
  });
  const s = frame(0);
  return { route, items, finish: { ...frame(end), type: 'gate', idx: 0 }, start: { x: s.x, n: s.n, h: Math.atan2(route[8].x - s.x, -(route[8].n - s.n)) }, length: end };
}

// Pienin etäisyys reittiin; hint nopeuttaa, kun ratsastaja etenee
export function routeDistance(route, p) {
  let best = Infinity;
  for (let i = 0; i < route.length; i += 6) best = Math.min(best, Math.hypot(route[i].x - p.x, route[i].n - p.n));
  return best;
}

const FLOWERS = ['#f25f7a', '#ffd45c', '#fffaf1', '#b06be0', '#ff914d'];
// put(geometria, väri, x, y, z): x radan poikki, z radan suuntaan, y maasta. Kaikki osat menevät radan yhteen malliin.
export function buildJump(kind, put, seed = 0) {
  const half = (JUMPS[kind].width ?? JUMP_WIDTH) / 2, box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const log = (r, y, z, length, color) => {
    put(new THREE.CylinderGeometry(r * 0.94, r, length, 10).rotateZ(Math.PI / 2), color, 0, y, z);
    for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.03, 10).rotateZ(Math.PI / 2), '#d9b784', s * (length / 2 + 0.01), y, z); put(new THREE.CylinderGeometry(r * 0.4, r * 0.4, 0.04, 8).rotateZ(Math.PI / 2), '#b98f5a', s * (length / 2 + 0.012), y, z); }
  };
  const bush = (x, y, z, r, color) => put(new THREE.IcosahedronGeometry(r, 1), color, x, y, z);
  if (kind === 'log') {
    const bark = ['#6f5138', '#7d5c40', '#5f4a38'][seed % 3];
    log(0.36, 0.34, 0, JUMP_WIDTH - 0.3, bark);
    for (const [x, a, l] of [[-1.7, 0.5, 0.5], [0.6, -0.7, 0.62], [2.1, 0.3, 0.42]]) put(new THREE.CylinderGeometry(0.04, 0.075, l, 6).rotateX(a), bark, x, 0.66, Math.sin(a) * 0.25);
    for (const x of [-2.4, -0.6, 1.5]) put(new THREE.SphereGeometry(0.3, 7, 4, 0, Math.PI * 2, 0, 1.1).scale(1.6, 0.5, 0.8), '#6f9b47', x, 0.6, 0);
  } else if (kind === 'pile') {
    for (const z of [-0.33, 0.33]) log(0.3, 0.29, z, JUMP_WIDTH - 0.4, '#8a6545');
    log(0.28, 0.76, 0, JUMP_WIDTH - 0.8, '#9a7350');
    for (const s of [-1, 1]) for (const z of [-0.72, 0.72]) put(box(0.12, 0.8, 0.12), '#5b4633', s * 2.4, 0.4, z);
  } else if (kind === 'hedge') {
    put(box(JUMP_WIDTH - 0.4, 0.34, 0.62), '#6b4a31', 0, 0.17, 0);
    for (let i = 0; i < 13; i++) bush(-half + 0.45 + i * (JUMP_WIDTH - 0.9) / 12, 0.55, (i % 2 ? 0.1 : -0.1), 0.36, i % 3 ? '#4f8a3f' : '#5f9c4a');
  } else if (kind === 'flowers') {
    for (const z of [-0.72, 0.72]) put(box(JUMP_WIDTH - 0.3, 0.4, 0.14), '#94683f', 0, 0.2, z);
    for (const s of [-1, 1]) put(box(0.14, 0.4, 1.5), '#7d5636', s * (half - 0.2), 0.2, 0);
    put(box(JUMP_WIDTH - 0.5, 0.3, 1.34), '#4a3526', 0, 0.17, 0);
    for (let i = 0; i < 11; i++) for (const z of [-0.38, 0, 0.38]) {
      const x = -half + 0.5 + i * (JUMP_WIDTH - 1) / 10 + (z ? 0.12 : 0);
      put(new THREE.IcosahedronGeometry(0.2, 0), '#5d9445', x, 0.42, z);
      put(new THREE.OctahedronGeometry(0.13), FLOWERS[(i + seed + Math.round(z * 3) + 5) % FLOWERS.length], x, 0.62 + ((i * 7) % 3) * 0.05, z);
    }
  } else if (kind === 'car') {
    const [paint, trim] = parkingGeometries('sedan');
    put(paint.rotateY(Math.PI / 2), ['#c43d3f', '#2f6fae', '#e0a52e'][seed % 3], 0, 0, 0); put(trim.rotateY(Math.PI / 2), null, 0, 0, 0);
    for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(0.42, 0.34, 0.5, 10), '#a5673f', s * 2.75, 0.25, 0); bush(s * 2.75, 0.66, 0, 0.42, '#5a9445'); }
  }
  else if (kind === 'boat') {                               // kumollaan oleva soutuvene: köli radan poikki
    const hull = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(half - 0.35, 0.66, 0.74);
    put(hull, ['#2f6f8f', '#b8483d'][seed % 2], 0, 0.08, 0);
    put(box(JUMP_WIDTH - 1.5, 0.09, 0.1), '#efe6d2', 0, 0.74, 0);
    for (const s of [-1, 1]) { put(new THREE.TorusGeometry(1, 0.035, 5, 24).rotateX(Math.PI / 2).scale(half - 0.33, 1, 0.76), '#efe6d2', 0, s < 0 ? 0.1 : 0.2, 0); put(box(0.5, 0.24, 1), '#80603f', s * 1.5, 0.12, 0); }
  }
  // Punainen lippu oikealla, valkoinen vasemmalla kulkusuunnassa
  for (const s of [-1, 1]) {
    put(box(0.1, 2, 0.1), '#fffaf1', s * (half + 0.12), 1, 0);
    put(box(0.5, 0.34, 0.05), s < 0 ? courseMarkColors.right : courseMarkColors.left, s * (half + 0.4), 1.82, 0);
  }
}
