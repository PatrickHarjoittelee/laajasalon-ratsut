// Kilparadan "punainen lanka": maahan piirretty reitti lähdöstä maaliin, nuolet näyttävät suunnan.
import * as THREE from 'three';

const LINE_W = 0.4, LIFT = 0.17, STEP = 1, ARROW_EVERY = 9;

const lineClear = (p, q, open) => {
  const k = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.n - p.n) / 0.5));
  for (let i = 1; i < k; i++) if (!open(p.x + (q.x - p.x) * i / k, p.n + (q.n - p.n) * i / k)) return false;
  return true;
};

// Lyhin kierros esteiden ympäri metrin ruudukossa (A*). Palauttaa välipisteet; tyhjä, jos suora käy tai kiertoa ei löydy.
export function detour(p, q, open, margin = 35) {
  if (lineClear(p, q, open)) return [];
  const x0 = Math.min(p.x, q.x) - margin, n0 = Math.min(p.n, q.n) - margin;
  const W = Math.ceil(Math.abs(p.x - q.x) + 2 * margin), H = Math.ceil(Math.abs(p.n - q.n) + 2 * margin);
  const cell = (a) => Math.round(a.n - n0) * W + Math.round(a.x - x0);
  const at = (k) => ({ x: x0 + k % W, n: n0 + Math.floor(k / W) });
  const from = cell(p), to = cell(q), goal = at(to);
  const cost = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), state = new Int8Array(W * H);
  const buckets = [];
  const push = (k, f) => { (buckets[Math.floor(f * 2)] ??= []).push(k); };
  cost[from] = 0; push(from, 0);
  for (let b = 0; b < buckets.length; b++) {
    while (buckets[b]?.length) {
      const k = buckets[b].pop();
      if (state[k] === 2) continue;
      state[k] = 2;
      if (k === to) {
        const cells = [q];
        for (let c = prev[k]; c > -1 && c !== from; c = prev[c]) cells.push(at(c));
        cells.push(p); cells.reverse();
        const out = [];                       // vain tarpeelliset kulmat
        for (let i = 0; i < cells.length - 1;) {
          let j = cells.length - 1;
          while (j > i + 1 && !lineClear(cells[i], cells[j], open)) j--;
          if (j < cells.length - 1) out.push(cells[j]);
          i = j;
        }
        return out;
      }
      const i = k % W, j = Math.floor(k / W);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = i + di, c = j + dj, m = c * W + a;
        if (a < 0 || c < 0 || a >= W || c >= H || state[m] === 2) continue;
        const g = cost[k] + Math.hypot(di, dj), w = at(m);
        if (g >= cost[m] || (m !== to && !open(w.x, w.n))) continue;
        cost[m] = g; prev[m] = k;
        push(m, Math.max(b / 2, g + Math.hypot(w.x - goal.x, w.n - goal.n)));
      }
    }
  }
  return [];
}

// Reitin pisteet lähdöstä alkaen. Esteet ylitetään kohtisuoraan, joten lanka suoristuu niiden kohdalla.
// passable(x, n) kertoo, mistä hevonen mahtuu; talot ja muut esteet kierretään.
export function raceRoute(start, items, finish = null, passable = () => true) {
  const fences = items.filter((it) => it.type === 'fence' && it.w).map((it) => ({ x: it.x, n: it.n, ax: Math.cos(it.ang), an: Math.sin(it.ang), half: it.w / 2 }));
  const open = (x, n) => passable(x, n) && !fences.some((f) => {
    const dx = x - f.x, dn = n - f.n, u = Math.max(-f.half, Math.min(f.half, dx * f.ax + dn * f.an));
    return Math.hypot(dx - f.ax * u, dn - f.an * u) < 1.2;
  });
  const knots = [{ x: start.x, n: start.n }];
  const goTo = (p) => { if (fences.length) knots.push(...detour(knots.at(-1), p, open)); knots.push(p); };
  items.forEach((it, i) => {
    if (it.type !== 'fence') { goTo({ x: it.x, n: it.n }); return; }
    const from = i ? items[i - 1] : start, to = items[i + 1] || it;
    let dx = -Math.sin(it.ang), dn = Math.cos(it.ang);
    const approach = Math.hypot(it.x - from.x, it.n - from.n) || 1, leave = Math.hypot(to.x - it.x, to.n - it.n) || 1;
    const side = ((it.x - from.x) * dx + (it.n - from.n) * dn) / approach + 0.5 * ((to.x - it.x) * dx + (to.n - it.n) * dn) / leave;
    if (side < 0) { dx = -dx; dn = -dn; }
    const beside = (sign) => {
      const run = [3, 2.4, 1.8].find((r) => open(it.x + dx * r * sign, it.n + dn * r * sign)) ?? 1.5;
      return { x: it.x + dx * run * sign, n: it.n + dn * run * sign };
    };
    goTo(beside(-1)); knots.push({ x: it.x, n: it.n }, beside(1));
  });
  if (finish) goTo({ x: finish.x, n: finish.n });
  const curve = new THREE.CatmullRomCurve3(knots.map((p) => new THREE.Vector3(p.x, 0, p.n)), false, 'centripetal');
  curve.arcLengthDivisions = knots.length * 40;
  return curve.getSpacedPoints(Math.max(2, Math.ceil(curve.getLength() / STEP))).map((p) => ({ x: p.x, n: p.z }));
}

export function makeRaceLine(route, heightAt) {
  const pos = [], idx = [];
  const put = (x, n, up = 0) => { pos.push(x, heightAt(x, n) + LIFT + up, -n); return pos.length / 3 - 1; };
  route.forEach((p, i) => {
    const a = route[Math.max(0, i - 1)], b = route[Math.min(route.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.n - a.n) || 1, dx = (b.x - a.x) / l, dn = (b.n - a.n) / l, w = LINE_W / 2;
    const k = put(p.x - dn * w, p.n + dx * w); put(p.x + dn * w, p.n - dx * w);
    if (i) idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
    if (i && i % ARROW_EVERY === 0) {
      const t = put(p.x + dx * 0.95, p.n + dn * 0.95, 0.01), u = put(p.x - dn * 0.62 - dx * 0.3, p.n + dx * 0.62 - dn * 0.3, 0.01), v = put(p.x + dn * 0.62 - dx * 0.3, p.n - dx * 0.62 - dn * 0.3, 0.01);
      idx.push(u, v, t);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#e02b2b', emissive: '#5a0a0a', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -14 }));
  mesh.name = 'Punainen lanka'; mesh.receiveShadow = true;
  return mesh;
}
