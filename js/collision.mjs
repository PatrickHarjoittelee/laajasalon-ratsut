// Törmäykset rakennusten ja veden todellisiin ääriviivoihin (ei ruudukkoon), jotta väli seinään on joka talolla sama.
const BIN = 16; // m, hakuruudun koko

const inside = (x, n, p) => {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > n) !== (p[j][1] > n) && x < ((p[j][0] - p[i][0]) * (n - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit;
  }
  return hit;
};
const near = (x, n, p, r) => {
  const r2 = r * r;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const ax = p[j][0], an = p[j][1], dx = p[i][0] - ax, dn = p[i][1] - an, l2 = dx * dx + dn * dn;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (n - an) * dn) / l2)) : 0;
    const ex = x - ax - dx * t, en = n - an - dn * t;
    if (ex * ex + en * en < r2) return true;
  }
  return false;
};

export function createColliders() {
  const bins = new Map();
  const key = (i, j) => i * 100003 + j;
  const add = (o) => {
    for (let i = Math.floor(o.x0 / BIN); i <= Math.floor(o.x1 / BIN); i++) {
      for (let j = Math.floor(o.n0 / BIN); j <= Math.floor(o.n1 / BIN); j++) {
        const k = key(i, j), list = bins.get(k);
        if (list) list.push(o); else bins.set(k, [o]);
      }
    }
  };
  return {
    addPolygon(pts) {
      if (pts.length < 3) return;
      let x0 = Infinity, n0 = Infinity, x1 = -Infinity, n1 = -Infinity;
      for (const [x, n] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); n0 = Math.min(n0, n); n1 = Math.max(n1, n); }
      add({ pts, x0, n0, x1, n1 });
    },
    addCircle(x, n, rad) { add({ x, n, rad, x0: x - rad, n0: n - rad, x1: x + rad, n1: n + rad }); },
    // Osuuko r-säteinen ympyrä johonkin esteeseen
    hits(x, n, r) {
      for (let i = Math.floor((x - r) / BIN); i <= Math.floor((x + r) / BIN); i++) {
        for (let j = Math.floor((n - r) / BIN); j <= Math.floor((n + r) / BIN); j++) {
          for (const o of bins.get(key(i, j)) || []) {
            if (x + r < o.x0 || x - r > o.x1 || n + r < o.n0 || n - r > o.n1) continue;
            if (o.pts ? inside(x, n, o.pts) || near(x, n, o.pts, r) : Math.hypot(x - o.x, n - o.n) < o.rad + r) return true;
          }
        }
      }
      return false;
    },
  };
}

// Askel, joka liukuu seinää pitkin: kokeillaan yhä jyrkempiä sivusuuntia. Palauttaa null, jos mikään ei onnistu.
const SLIDE = [0, 15, 30, 45, 60, 75].map((d) => (d * Math.PI) / 180);
export function slideStep(free, x, n, dx, dn) {
  for (const a of SLIDE) {
    const c = Math.cos(a), s = Math.sin(a);
    for (const side of a ? [1, -1] : [1]) {
      const px = x + (dx * c - dn * s * side) * c, pn = n + (dn * c + dx * s * side) * c;
      if (free(px, pn)) return { x: px, n: pn, along: c };
    }
  }
  return null;
}
