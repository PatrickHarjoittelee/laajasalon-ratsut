// Kokemuksella avatut varusteet: ratsastajan takit ja liivi, hanskat, raippa sekä hevosen suojat, huppu ja ruusuke.
import * as T from 'three';

export const COATS = Object.freeze({ quilt: { color: '#3d6b52', trim: '#2a4637' }, show: { color: '#1e2230', trim: '#d9b45a' }, master: { color: '#a92334', trim: '#e2b64c' } });
export const VEST = '#2c3442', GLOVE = '#f1efe6';

// Pitkähihainen takki korvaa paidan, liivi puetaan sen päälle.
export function dressForGear(look, colors, gear) {
  const coat = COATS[gear?.outer];
  if (coat) { look.shirtStyle = 'classic'; look.shirtPattern = 'plain'; colors.shirt = coat.color; }
  return coat;
}
const PUFF = { vest: 1.17, quilt: 1.15, show: 1.07, master: 1.07 };
// Vartalon pinta (y noin 1,74–2,21): väri ja paksuus. Hihat värjää paidan väri.
export function coatSurface(outer, v, p, c) {
  const puff = PUFF[outer]; if (!puff) return;
  const fade = Math.min(1, Math.max(0, (2.2 - v.y) / .05));
  p.x *= 1 + (puff - 1) * fade; p.z = .01 + (v.z - .01) * (1 + (puff - 1) * fade);
  if (outer === 'vest') { c.set(VEST); if (Math.abs((v.y * 14) % 1 - .5) < .1) c.multiplyScalar(.72); }
  if (outer === 'quilt' && Math.abs((v.y * 12) % 1 - .5) < .13) c.multiplyScalar(.7);
}
export function coatDetails(P, outer, frontZ, sw) {
  const puff = PUFF[outer]; if (!puff) return;
  const z = (y) => .01 + (frontZ(y) - .01) * puff + .009, nb = { belly: false }, trim = COATS[outer]?.trim ?? '#e9682c';
  const collar = new T.TorusGeometry(.079, outer === 'quilt' ? .021 : .014, 7, 22);
  collar.rotateX(Math.PI / 2); collar.scale(sw, 1.25, .98);
  P.G(collar, outer === 'master' ? '#16181f' : outer === 'quilt' ? trim : outer === 'show' ? '#10131c' : VEST, 0, 2.2, .02);
  if (outer === 'vest') {
    for (const y of [2.09, 1.94, 1.84]) P.E(.052 * sw, .012, .012, trim, 0, y, z(y) - .003, nb);
    P.E(.008, .16, .009, '#c9ced6', 0, 1.98, z(1.98) - .001, nb);
    return;
  }
  if (outer === 'quilt') { P.E(.008, .185, .009, '#d8c48c', 0, 1.99, z(1.99) - .001, nb); return; }
  // Kisatakit: valkoinen kaulus, napit ja takahelma
  P.E(.036, .052, .016, '#fbf8ef', 0, 2.155, z(2.155) - .004, nb);
  for (const y of [2.075, 2.005, 1.935, 1.865]) for (const x of outer === 'master' ? [-.034, .034] : [0]) P.S(.0105, trim, x, y, z(y) + .001);
  if (outer === 'master') for (const y of [2.04, 1.97, 1.9]) P.E(.052, .0055, .008, trim, 0, y, z(y) - .002, nb);
  const tails = new T.CylinderGeometry(.158 * sw, .215 * sw, .19, 22, 3, true, Math.PI * .56, Math.PI * .88);
  const lining = tails.clone(); lining.setIndex([...tails.index.array].reverse()); lining.scale(.985, 1, .985);
  P.G(tails, COATS[outer].color, 0, 1.735, 0); P.G(lining, '#2a2027', 0, 1.735, 0);
}
export function whipMesh(material, length = .62) {
  const g = new T.Group(), part = (geo, color, y) => {
    const arr = [], c = new T.Color(color); for (let i = geo.attributes.position.count; i--;) arr.push(c.r, c.g, c.b);
    geo.setAttribute('color', new T.Float32BufferAttribute(arr, 3)); const m = new T.Mesh(geo, material); m.position.y = y; m.castShadow = true; g.add(m);
  };
  part(new T.CylinderGeometry(.014, .012, .15, 8), '#7a3b22', .02);
  part(new T.CylinderGeometry(.008, .0045, length, 7), '#15171c', -.05 - length / 2);
  part(new T.BoxGeometry(.03, .06, .007), '#a92334', -.07 - length);
  part(new T.SphereGeometry(.017, 9, 7), '#d9b45a', .1);
  g.name = 'Raippa';
  return g;
}

// Jalkasuojat ja pintelit: putki säären oman muodon ympärille, kiinni säären luussa. points = hevosen pintapisteet.
const TOP = .5, LOW = .26, RINGS = 25, SIDES = 18;
const shapes = new Map();
function legShape(points, sx, bz) {
  const key = sx + '|' + bz;
  if (shapes.has(key)) return shapes.get(key);
  const mine = points.filter((v) => v.y > LOW - .05 && v.y < TOP + .05 && v.x * sx > .05 && Math.abs(v.z - bz) < .2 && v.mat <= 7);
  const cx = mine.reduce((a, v) => a + v.x, 0) / mine.length, cz = mine.reduce((a, v) => a + v.z, 0) / mine.length, rings = [];
  for (let i = 0; i <= RINGS; i++) {
    const y = LOW + (TOP - LOW) * i / RINGS, near = mine.filter((v) => Math.abs(v.y - y) < .045);
    rings.push(Array.from({ length: SIDES }, (_, k) => {
      const a = k / SIDES * Math.PI * 2, r = Math.max(.03, ...near.map((v) => (v.x - cx) * Math.sin(a) + (v.z - cz) * Math.cos(a)));
      return [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r, cx, cz];
    }));
  }
  shapes.set(key, rings);
  return rings;
}
export function legGear(kind, points, sx, bone, width, material) {
  const pos = [], col = [], idx = [], c = new T.Color(), wraps = kind === 'wraps';
  legShape(points, sx, bone.z).forEach((ring, i) => {
    const edge = i === 0 || i === RINGS, t = i / RINGS;
    for (let k = 0; k <= SIDES; k++) {
      const [x, y, z, cx, cz] = ring[k % SIDES], r = Math.hypot(x - cx, z - cz) || 1, out = edge ? .002 : wraps ? .008 : .013;
      const turn = (t * 5 + k / SIDES) % 1;
      if (wraps) c.set('#b3243a').multiplyScalar(turn < .18 ? .6 : 1);
      else c.set(edge || Math.abs(t - .22) < .05 || Math.abs(t - .78) < .05 ? '#8b95a5' : '#f4f3ee');
      const px = x + (x - cx) / r * out;
      pos.push(sx * .169 + (px - sx * .169) * width - bone.x, y - bone.y, z + (z - cz) / r * out - bone.z); col.push(c.r, c.g, c.b);
      if (i && k) { const a = i * (SIDES + 1) + k, b = a - SIDES - 1; idx.push(b - 1, b, a, b - 1, a, a - 1); }
    }
  });
  const geo = new T.BufferGeometry(); geo.setIndex(idx);
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, material); mesh.name = 'Jalkasuoja'; mesh.castShadow = true;
  return mesh;
}
export function rosetteMesh(material) {
  const g = new T.Group();
  const part = (geo, color, x, y, z, paint) => {
    const arr = [], c = new T.Color(), q = geo.attributes.position;
    for (let i = 0; i < q.count; i++) { c.set(color); paint?.(c, q, i); arr.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new T.Float32BufferAttribute(arr, 3)); const m = new T.Mesh(geo, material); m.position.set(x, y, z); g.add(m);
  };
  const turn = (geo) => geo.rotateZ(Math.PI / 2);        // litteä puoli sivulle (x)
  part(turn(new T.CylinderGeometry(.052, .058, .014, 14)), '#e2b64c', 0, 0, 0, (c, q, i) => { if (Math.abs((Math.atan2(q.getY(i), q.getZ(i)) / .4488 + 20) % 2 - 1) < .5) c.multiplyScalar(.72); });
  part(turn(new T.CylinderGeometry(.029, .029, .022, 14)), '#fff3cf', 0, 0, 0);
  for (const s of [-1, 1]) { const b = new T.BoxGeometry(.007, .12, .026); b.rotateX(s * .22); part(b, '#c8952f', 0, -.095, s * .02); }
  g.name = 'Kultaruusuke';
  return g;
}
