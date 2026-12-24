// Teiden muoto ilman piirtämistä: siltojen kannet veden yli ja kaistaviivojen katkot risteyksissä.
const STEP = 4;                       // m, tihennysväli
const key = (p) => p[0].toFixed(1) + ',' + p[1].toFixed(1);
const gap = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export function densify(pts, step = STEP) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i], k = Math.max(1, Math.ceil(gap(p, q) / step));
    for (let j = 1; j <= k; j++) out.push([p[0] + ((q[0] - p[0]) * j) / k, p[1] + ((q[1] - p[1]) * j) / k]);
  }
  return out;
}

// Tien kohta veden yllä saa kannen, joka kulkee suoraan penkereeltä toiselle. Korkeusmallissa siltoja ei ole.
// Palauttaa Map(tie → [[x0, n0, y0, x1, n1, y1], …]).
export function bridgeDecks(roads, heightAt, overWater) {
  const wetEnds = new Map(), wet = new Map(), decks = new Map(), used = new Set();
  for (const r of roads) {
    if (r.pts.length < 2 || !densify(r.pts).some((p) => overWater(p[0], p[1]))) continue;
    wet.set(r, true);
    for (const p of [r.pts[0], r.pts.at(-1)]) if (overWater(p[0], p[1])) { const k = r.kind + key(p); if (!wetEnds.has(k)) wetEnds.set(k, []); wetEnds.get(k).push(r); }
  }
  for (const first of wet.keys()) {
    if (used.has(first)) continue;
    used.add(first);
    let chain = first.pts.map((p) => [p[0], p[1], first]);
    // silta voi olla monessa pätkässä: jatketaan kunnes molemmat päät ovat maalla
    for (let turn = 0; turn < 2; turn++) {
      for (;;) {
        const end = chain.at(-1);
        const next = overWater(end[0], end[1]) && (wetEnds.get(first.kind + key(end)) || []).find((r) => !used.has(r));
        if (!next) break;
        used.add(next);
        const pts = key(next.pts[0]) === key(end) ? next.pts : next.pts.slice().reverse();
        chain.push(...pts.slice(1).map((p) => [p[0], p[1], next]));
      }
      chain.reverse();
    }
    const pts = densify(chain), wetAt = pts.map((p) => overWater(p[0], p[1])), h = pts.map((p) => heightAt(p[0], p[1]));
    // jyrkkä penger veden vieressä kuuluu sillan alle, tavallinen mäki ei
    const climb = (i, d) => { let run = 0; while (pts[i + d] && !wetAt[i + d] && run < 40) { const L = gap(pts[i], pts[i + d]) || 0.01; if ((h[i + d] - h[i]) / L < 0.12) break; run += L; i += d; } return i; };
    const segs = [];
    for (let i = 0; i < pts.length; i++) {
      if (!wetAt[i]) continue;
      let j = i; while (wetAt[j + 1]) j++;
      const a = climb(Math.max(0, i - 1), -1), b = climb(Math.min(pts.length - 1, j + 1), 1);
      const ya = wetAt[a] ? null : h[a], yb = wetAt[b] ? null : h[b], y0 = ya ?? yb ?? 0.3, y1 = yb ?? ya ?? 0.3;
      let total = 0; for (let k = a; k < b; k++) total += gap(pts[k], pts[k + 1]);
      for (let k = a, s = 0; k < b; k++) { const L = gap(pts[k], pts[k + 1]), at = (d) => y0 + ((y1 - y0) * d) / (total || 1); segs.push([pts[k][0], pts[k][1], at(s), pts[k + 1][0], pts[k + 1][1], at(s + L)]); s += L; }
      i = j;
    }
    for (const r of new Set(chain.map((p) => p[2]))) decks.set(r, segs);
  }
  return decks;
}
export function deckAt(segs, x, n) {
  let best = -Infinity, near = 1.2;
  for (const [ax, an, ay, bx, bn, by] of segs || []) {
    const dx = bx - ax, dn = bn - an, t = Math.max(0, Math.min(1, ((x - ax) * dx + (n - an) * dn) / (dx * dx + dn * dn || 1))), d = Math.hypot(x - ax - dx * t, n - an - dn * t);
    if (d < near) { near = d; best = ay + (by - ay) * t; }
  }
  return best;
}

// Risteykset: kohdat, joissa kohtaa vähintään kolme ajotien haaraa
export function junctions(roads) {
  const arms = new Map();
  for (const r of roads) r.pts.forEach((p, i) => { const k = key(p), v = arms.get(k) || [p, 0]; v[1] += i && i < r.pts.length - 1 ? 2 : 1; arms.set(k, v); });
  return [...arms.values()].filter((v) => v[1] > 2).map((v) => v[0]);
}
// Pilkkoo tien niin, että risteyksen kohta (reach m) jää ilman viivoja: { ...tie, plain: true }
export function splitAtJunctions(road, near, reach = 7) {
  const pts = densify(road.pts, 3), out = [];
  for (let i = 1; i < pts.length; i++) {
    const plain = near((pts[i][0] + pts[i - 1][0]) / 2, (pts[i][1] + pts[i - 1][1]) / 2, reach), last = out.at(-1);
    if (last && last.plain === plain) last.pts.push(pts[i]); else out.push({ ...road, plain, pts: [pts[i - 1], pts[i]] });
  }
  return out;
}
export function nearIndex(points, cell = 20) {
  const grid = new Map();
  for (const p of points) { const k = Math.floor(p[0] / cell) + ':' + Math.floor(p[1] / cell); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
  return (x, n, r) => {
    for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++) for (let j = Math.floor((n - r) / cell); j <= Math.floor((n + r) / cell); j++) for (const p of grid.get(i + ':' + j) || []) if (Math.hypot(p[0] - x, p[1] - n) < r) return true;
    return false;
  };
}
