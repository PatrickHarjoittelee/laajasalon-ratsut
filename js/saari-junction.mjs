import { roadSurface } from './road-surfaces.mjs';

// Opt-in visual fixture, matched by coordinates rather than road-array order.
export const SAARI_T = Object.freeze([53.9, 1013.7]);
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, s) => [a[0] * s, a[1] * s];
const length = (a) => Math.hypot(...a);
const unit = (a) => mul(a, 1 / length(a));
const left = ([x, n]) => [-n, x];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const lerp = (a, b, t) => add(a, mul(sub(b, a), t));
const near = (a, b) => length(sub(a, b)) < 0.02;

export function saariJunction(roads) {
  const arms = [], trims = new Map();
  for (const road of roads) {
    const { pts, kind, w } = road;
    const i = pts.findIndex(p => near(p, SAARI_T));
    if (i < 0) continue;
    if (roadSurface(road) !== 'asphalt' || !({ road: 1, minor: 1 })[kind]) return null;
    const pieces = [];
    for (const sign of [-1, 1]) {
      if (!pts[i + sign]) continue;
      if (!pts[i + sign * 2]) return null;
      const cut = pts[i + sign];
      const out = unit(sub(pts[i + sign * 2], cut));
      const dir = unit(sub(cut, pts[i]));
      if (![...out, ...dir].every(Number.isFinite)) return null;
      const half = w / 2;
      if (!(half > 0) || length(sub(cut, pts[i])) < half) return null;
      const side = mul(left(out), half);
      arms.push({ cut, dir, half, kind, r: sub(cut, side), l: add(cut, side) });
      pieces.push({ ...road, pts: sign === 1 ? pts.slice(i + 1) : pts.slice(0, i) });
    }
    trims.set(road, pieces);
  }
  if (trims.size !== 2 || arms.length !== 3) return null;
  arms.sort((a, b) => Math.atan2(a.dir[1], a.dir[0]) - Math.atan2(b.dir[1], b.dir[0]));
  const rim = [];
  for (let i = 0; i < arms.length; i++) {
    const a = arms[i], b = arms[(i + 1) % arms.length];
    rim.push({ p: a.r, cut: a }, { p: a.l, cut: a });
    const l = add(SAARI_T, mul(left(a.dir), a.half));
    const r = sub(SAARI_T, mul(left(b.dir), b.half));
    const den = cross(a.dir, b.dir);
    if (den < 0.15) { // nearly straight outer side of this T
      rim.push({ p: lerp(l, r, 0.5) });
      continue;
    }
    const corner = add(l, mul(a.dir, cross(sub(r, l), b.dir) / den));
    const s = lerp(corner, a.l, Math.min(0.55, 1.4 / length(sub(a.l, corner))));
    const e = lerp(corner, b.r, Math.min(0.55, 1.4 / length(sub(b.r, corner))));
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      rim.push({ p: lerp(lerp(s, corner, t), lerp(corner, e, t), t) });
    }
  }
  return { arms, rim, trims };
}

// Only outside edges receive a slope. It narrows to zero at each ribbon cut.
export function saariShoulder(rim, width = 0.30) {
  return rim.map(({ p, cut }, i) => {
    if (cut) return p;
    const prev = rim[(i + rim.length - 1) % rim.length].p, next = rim[(i + 1) % rim.length].p;
    const a = mul(left(unit(sub(p, prev))), -1), b = mul(left(unit(sub(next, p))), -1);
    const mid = unit(add(a, b));
    const d = Math.max(0.65, mid[0] * b[0] + mid[1] * b[1]);
    return add(p, mul(mid, width / d));
  });
}
