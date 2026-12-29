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

// Pyöristetään vain vapaat mutkat, ei yhteisiä karttasolmuja tai teiden päitä.
// Lyhyt tangentiaalinen Bézier-kaari leikkaa korkeintaan noin metrin alkuperäisestä keskilinjasta.
export function sharedRoadNodes(roads) {
  const count = new Map();
  for (const r of roads) for (const p of r.pts) count.set(key(p), (count.get(key(p)) || 0) + 1);
  return p => (count.get(key(p)) || 0) > 1;
}
export function roundRoadBends(pts, width, protectedNode = () => false, valid = () => true) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], la = gap(a, b), lc = gap(b, c);
    if (la < 1 || lc < 1 || protectedNode(b)) { out.push(b); continue; }
    const u = [(b[0] - a[0]) / la, (b[1] - a[1]) / la], v = [(c[0] - b[0]) / lc, (c[1] - b[1]) / lc];
    const turn = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    // Ohita lähes suorat ja U-käännökset; älä liikuta naapurisolmuja.
    if (turn < 0.13 || turn > 2.45) { out.push(b); continue; }
    const trim = Math.min(la * 0.4, lc * 0.4, width * 1.2, 5.5, 4 / Math.max(0.01, Math.sin(turn)));
    if (trim < 0.45) { out.push(b); continue; }
    const p = [b[0] - u[0] * trim, b[1] - u[1] * trim], q = [b[0] + v[0] * trim, b[1] + v[1] * trim];
    const arc = [p], steps = Math.max(4, Math.ceil(2 * trim / 0.55));
    for (let k = 1; k < steps; k++) {
      const t = k / steps, s = 1 - t;
      arc.push([s*s*p[0] + 2*s*t*b[0] + t*t*q[0], s*s*p[1] + 2*s*t*b[1] + t*t*q[1]]);
    }
    arc.push(q);
    if (arc.every(([x, n]) => valid(x, n))) out.push(...arc); else out.push(b);
  }
  out.push(pts.at(-1));
  return out;
}

// ---- Pyöreä tieverkko: jatkuvat mutkat, saumattomat pätkät, pyöristetyt päät ja kaarevat risteysten kulmat ----
const roadClass = (r) => (r.kind === 'path' ? 'p' : 'r');
const unit = (a, b) => { const l = gap(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const turnOf = (u, v) => Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
const near01 = (p) => p[0].toFixed(2) + ',' + p[1].toFixed(2);

// Samassa pisteessä päättyvistä pätkistä suorin pari jatkaa toisiaan. → [{ a, aStart, b, bStart }]
export function linkEnds(lines, limit = 1.3) {
  const nodes = new Map(), links = [];
  lines.forEach((line) => {
    if (line.pts.length < 2) return;
    for (const start of [true, false]) {
      const p = start ? line.pts[0] : line.pts.at(-1), q = start ? line.pts[1] : line.pts.at(-2), k = roadClass(line) + near01(p);
      if (!nodes.has(k)) nodes.set(k, []);
      nodes.get(k).push({ line, start, dir: unit(p, q) });
    }
  });
  for (const ends of nodes.values()) {
    const pairs = [];
    for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
      const turn = Math.PI - turnOf(ends[i].dir, ends[j].dir), same = ends[i].line.kind === ends[j].line.kind ? 0 : 0.4;
      if (turn < limit) pairs.push([turn + same, ends[i], ends[j]]);
    }
    const used = new Set();
    for (const [, a, b] of pairs.sort((x, y) => x[0] - y[0])) {
      if (used.has(a) || used.has(b)) continue;
      used.add(a); used.add(b); links.push({ a: a.line, aStart: a.start, b: b.line, bStart: b.start });
    }
  }
  return links;
}

// Kaari mutkan tilalle. Keskilinja siirtyy enintään reach metriä, joten risteävä tie osuu yhä tien pinnalle.
function bendArc(a, b, c, reach) {
  const la = gap(a, b), lc = gap(b, c);
  if (la < 0.6 || lc < 0.6) return null;
  const u = unit(a, b), v = unit(b, c), turn = turnOf(u, v);
  if (turn < 0.05 || turn > 2.6) return null;
  const trim = Math.min(la * 0.48, lc * 0.48, 2 * reach / Math.sin(turn / 2));
  if (trim < 0.3) return null;
  const p = [b[0] - u[0] * trim, b[1] - u[1] * trim], q = [b[0] + v[0] * trim, b[1] + v[1] * trim];
  const steps = 2 * Math.max(1, Math.min(6, Math.ceil(turn / 0.3)));
  return Array.from({ length: steps + 1 }, (_, k) => { const t = k / steps, s = 1 - t; return [s * s * p[0] + 2 * s * t * b[0] + t * t * q[0], s * s * p[1] + 2 * s * t * b[1] + t * t * q[1]]; });
}
export const bendReach = (w) => Math.min(1, w * 0.35);
// Palauttaa tiet samassa järjestyksessä pyöristettyinä. fixed(tie) = silta tai muu tie, johon ei kosketa.
export function smoothRoads(roads, { fixed = () => false, valid = () => true } = {}) {
  const out = roads.map((r) => ({ ...r, pts: r.pts })), ok = (arc) => arc && arc.every(([x, n]) => valid(x, n)), index = new Map(out.map((r, i) => [r, i]));
  const ends = new Map();                                // tie → { s: alun kaari, e: lopun kaari }
  for (const { a, aStart, b, bStart } of linkEnds(out)) {
    if (fixed(roads[index.get(a)]) || fixed(roads[index.get(b)])) continue;
    const at = aStart ? a.pts[0] : a.pts.at(-1), from = aStart ? a.pts[1] : a.pts.at(-2), to = bStart ? b.pts[1] : b.pts.at(-2);
    const arc = bendArc(from, at, to, bendReach(Math.min(a.w, b.w)));
    if (!ok(arc)) continue;
    const mid = (arc.length - 1) / 2, first = arc.slice(0, mid + 1), second = arc.slice(mid);
    const put = (r, start, pts) => { if (!ends.has(r)) ends.set(r, {}); ends.get(r)[start ? 's' : 'e'] = start ? pts : pts.slice().reverse(); };
    put(a, aStart, first.slice().reverse()); put(b, bStart, second);
  }
  return out.map((r, i) => {
    if (fixed(roads[i])) return roads[i];
    const { pts, w } = r, edge = ends.get(r) || {}, res = edge.s ? edge.s.slice() : [pts[0]];
    for (let k = 1; k < pts.length - 1; k++) { const arc = bendArc(pts[k - 1], pts[k], pts[k + 1], bendReach(w)); if (ok(arc)) res.push(...arc); else res.push(pts[k]); }
    if (edge.e) res.push(...edge.e); else res.push(pts.at(-1));
    return { ...r, pts: res };
  });
}

// Tihennetyt välipisteet pois suorilta (2 cm tarkkuus)
function straighten(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) { const a = out.at(-1), b = pts[i], c = pts[i + 1]; if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 0.02 * gap(a, c)) out.push(b); }
  return [...out, pts.at(-1)];
}
// Kävelytien osuus ajoradan alla jää pois: laatat eivät pilkistä ajoradan läpi. margin = kuinka syvälle reunan alle tie jatkuu.
export function hideUnderRoads(roads, margin = 0.9) {
  const cell = 24, grid = new Map();
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) {
    const [ax, an] = r.pts[i - 1], [bx, bn] = r.pts[i], h = r.w / 2, seg = [ax, an, bx, bn, h - margin];
    for (let x = Math.floor((Math.min(ax, bx) - h) / cell); x <= Math.floor((Math.max(ax, bx) + h) / cell); x++)
      for (let n = Math.floor((Math.min(an, bn) - h) / cell); n <= Math.floor((Math.max(an, bn) + h) / cell); n++) { const k = x + ':' + n; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(seg); }
  }
  const under = (x, n) => (grid.get(Math.floor(x / cell) + ':' + Math.floor(n / cell)) || []).some(([ax, an, bx, bn, reach]) => {
    const dx = bx - ax, dn = bn - an, t = Math.max(0, Math.min(1, ((x - ax) * dx + (n - an) * dn) / (dx * dx + dn * dn || 1)));
    return Math.hypot(x - ax - dx * t, n - an - dn * t) < reach;
  });
  return (path) => {
    if (!path.pts.some((p, i) => i && (under(...p) || gap(path.pts[i - 1], p) > 1.5))) return [path];
    const pts = densify(path.pts, 1.5), out = []; let run = [], cut = false;
    for (const p of pts) if (under(...p)) { cut = true; if (run.length) { run.push(p); if (run.length > 1) out.push(run); } run = []; run.last = p; } else { if (!run.length && run.last) run.push(run.last); run.push(p); }
    if (run.length > 1) out.push(run);
    return cut ? out.map((r) => ({ ...path, pts: straighten(r) })) : [path];
  };
}

// Pätkien saumat: jatkavan pätkän suunta talteen, jotta reunat osuvat yhteen. Vapaat päät saavat pyöristyksen.
export function joinLines(lines) {
  const out = lines.map((l) => ({ ...l })), free = new Map(out.map((l) => [l, new Set([true, false])]));
  for (const { a, aStart, b, bStart } of linkEnds(out)) {
    a[aStart ? 'before' : 'after'] = bStart ? b.pts[1] : b.pts.at(-2);
    b[bStart ? 'before' : 'after'] = aStart ? a.pts[1] : a.pts.at(-2);
    free.get(a).delete(aStart); free.get(b).delete(bStart);
  }
  const ends = [];
  for (const [line, set] of free) if (line.pts.length > 1 && !line.deck) for (const start of set) {
    const p = start ? line.pts[0] : line.pts.at(-1);
    ends.push({ line, p, dir: unit(start ? line.pts[1] : line.pts.at(-2), p) });
  }
  return { lines: out, ends };
}
// Reunan suunta ja leveyskerroin (viiste) kohdassa i: tie ei kapene mutkassa
export function edgeAt(pts, i, before, after) {
  const p = pts[i], a = i ? pts[i - 1] : before, b = i < pts.length - 1 ? pts[i + 1] : after;
  const u = a && gap(a, p) > 0.01 ? unit(a, p) : unit(p, b || pts[i - 1]), v = b && gap(p, b) > 0.01 ? unit(p, b) : u;
  let x = u[0] + v[0], n = u[1] + v[1]; const l = Math.hypot(x, n);
  if (l < 0.5) return { nx: -u[1], nn: u[0], k: 1 };
  x /= l; n /= l;
  return { nx: -n, nn: x, k: Math.min(1.5, 1 / Math.max(0.1, x * u[0] + n * u[1])) };
}

// Risteyksen täyttö: viuhka kulmasta ulospäin, reuna kaartuu haaralta toiselle. → [{ kind, center, rim: [[x, n]…], w }]
const CORNER = { path: 1.8, minor: 3.5, road: 5, main: 6 };
export function junctionFillets(roads, skip = () => false) {
  const nodes = new Map(), out = [];
  for (const r of roads) if (!skip(r)) r.pts.forEach((p, i) => {
    const k = roadClass(r) + key(p);
    if (!nodes.has(k)) nodes.set(k, { p, arms: [] });
    for (const step of [-1, 1]) {
      let j = i + step, len = 0; if (!r.pts[j]) continue;
      len = gap(p, r.pts[j]); while (len < 5 && r.pts[j + step]) { j += step; len = gap(p, r.pts[j]); }
      if (len > 0.5) nodes.get(k).arms.push({ dir: unit(p, r.pts[j]), len, hw: r.w / 2, road: r });
    }
  });
  for (const { p, arms } of nodes.values()) {
    if (arms.length < 3) continue;
    arms.forEach((a) => { a.t = Math.atan2(a.dir[1], a.dir[0]); }); arms.sort((a, b) => a.t - b.t);
    arms.forEach((a, i) => {
      const b = arms[(i + 1) % arms.length], open = (b.t - a.t + 2 * Math.PI) % (2 * Math.PI);
      if (open < 0.3 || open > 2.5) return;
      const sin = Math.sin(open), cos = Math.cos(open), ta = (b.hw + a.hw * cos) / sin, tb = (a.hw + b.hw * cos) / sin;
      const room = Math.min(16, a.len * 0.9 - ta, b.len * 0.9 - tb), small = a.hw < b.hw ? a : b;
      const L = Math.min(room, CORNER[small.road.kind] / Math.tan(open / 2));
      if (L < 0.35) return;
      const corner = [p[0] + a.dir[0] * ta - a.dir[1] * a.hw, p[1] + a.dir[1] * ta + a.dir[0] * a.hw];
      const s = [corner[0] + a.dir[0] * L, corner[1] + a.dir[1] * L], e = [corner[0] + b.dir[0] * L, corner[1] + b.dir[1] * L], rim = [];
      const steps = small.road.kind === 'path' ? 4 : 8;
      for (let k = 0; k <= steps; k++) { const t = k / steps, q = 1 - t; rim.push([q * q * s[0] + 2 * q * t * corner[0] + t * t * e[0], q * q * s[1] + 2 * q * t * corner[1] + t * t * e[1]]); }
      const back = unit(corner, p), deep = Math.min(1, gap(corner, p));      // alkaa vähän tien reunan alta
      out.push({ road: small.road, center: [corner[0] + back[0] * deep, corner[1] + back[1] * deep], rim });
    });
  }
  return out;
}

// Suojatiet: kohdat, joissa kävelytie jatkuu kadun yli molemmille puolille. roads ja paths pyöristettyinä.
// → [{ x, n, along: kadun suunta, step: siirtymä raidalta toiselle (1 m kadun poikki), w }]
export function crosswalks(roads, paths) {
  const cell = 30, grid = new Map(), out = [];
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i];
    for (let x = Math.floor((Math.min(a[0], b[0]) - 1) / cell); x <= Math.floor((Math.max(a[0], b[0]) + 1) / cell); x++)
      for (let n = Math.floor((Math.min(a[1], b[1]) - 1) / cell); n <= Math.floor((Math.max(a[1], b[1]) + 1) / cell); n++) { const k = x + ':' + n; if (!grid.has(k)) grid.set(k, []); grid.get(k).push({ a, b, r }); }
  }
  const visit = (p, q) => {
    const seen = new Set();
    for (let x = Math.floor(Math.min(p[0], q[0]) / cell); x <= Math.floor(Math.max(p[0], q[0]) / cell); x++) for (let n = Math.floor(Math.min(p[1], q[1]) / cell); n <= Math.floor(Math.max(p[1], q[1]) / cell); n++) for (const s of grid.get(x + ':' + n) || []) {
      if (seen.has(s)) continue;
      seen.add(s);
      const u = unit(s.a, s.b), d = unit(p, q), sin = u[0] * d[1] - u[1] * d[0];
      if (Math.abs(sin) < 0.55) continue;                // lähes kadun suuntainen kulku ei ole ylitys
      const wx = s.a[0] - p[0], wn = s.a[1] - p[1], t = (wx * u[1] - wn * u[0]) / (d[0] * u[1] - d[1] * u[0]), at = [p[0] + d[0] * t, p[1] + d[1] * t];
      const along = (at[0] - s.a[0]) * u[0] + (at[1] - s.a[1]) * u[1];
      if (t < 0 || t > gap(p, q) || along < 0 || along > gap(s.a, s.b)) continue;
      if (out.some((o) => Math.hypot(o.x - at[0], o.n - at[1]) < 4.5)) continue;   // rinnakkaiset kulkutiet: yksi suojatie
      out.push({ x: at[0], n: at[1], along: u, step: [d[0] / sin, d[1] / sin], w: s.r.w });
    }
  };
  // Kulkutien pitää jatkua kadun reunan yli molempiin suuntiin, joten mitataan 6 metrin jänne ylityksen ympäriltä.
  const chains = paths.map((p) => p.pts), joined = linkEnds(paths).map(({ a, aStart, b, bStart }) => {
    const x = aStart ? a.pts.slice(0, 8).reverse() : a.pts.slice(-8), y = bStart ? b.pts.slice(0, 8) : b.pts.slice(-8).reverse();
    return [...x, ...y.slice(1)];
  });
  for (const pts of [...chains, ...joined]) {
    const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + gap(pts[i - 1], pts[i]));
    const total = at.at(-1);
    for (let i = 1; i < pts.length; i++) if (at[i] > 2.5 && at[i - 1] < total - 2.5) {
      const from = Math.max(0, (2.5 - at[i - 1]) / (at[i] - at[i - 1] || 1)), to = Math.min(1, (total - 2.5 - at[i - 1]) / (at[i] - at[i - 1] || 1)), mix = (t) => [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
      if (to > from) visit(mix(from), mix(to));
    }
  }
  return out;
}
