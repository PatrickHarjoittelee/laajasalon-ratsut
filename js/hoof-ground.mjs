const CELL = 18;
const key = (i, j) => i + ':' + j;
const cross = (x, y, ax, ay, bx, by) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);

// Index the drawn triangles once; runtime checks only the cell below the horse.
export function makeHoofGround(fallback) {
  const cells = new Map(), zones = [];
  function addMesh(position, index, surface, priority) {
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
      const ax = position[a], an = -position[a + 2], bx = position[b], bn = -position[b + 2], cx = position[c], cn = -position[c + 2];
      if (Math.abs(cross(cx, cn, ax, an, bx, bn)) < 1e-8) continue;
      const entry = [ax, an, bx, bn, cx, cn, surface, priority];
      const i0 = Math.floor(Math.min(ax, bx, cx) / CELL), i1 = Math.floor(Math.max(ax, bx, cx) / CELL);
      const j0 = Math.floor(Math.min(an, bn, cn) / CELL), j1 = Math.floor(Math.max(an, bn, cn) / CELL);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = key(i, j);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(entry);
      }
    }
  }
  function at(x, n) {
    for (let i = zones.length - 1; i >= 0; i--) {
      const [x0, n0, x1, n1, surface] = zones[i];
      if (x >= x0 && x <= x1 && n >= n0 && n <= n1) return surface;
    }
    const items = cells.get(key(Math.floor(x / CELL), Math.floor(n / CELL))) || [];
    let surface, priority = -Infinity;
    for (const [ax, an, bx, bn, cx, cn, material, layer] of items) {
      if (layer < priority) continue;
      const a = cross(x, n, ax, an, bx, bn), b = cross(x, n, bx, bn, cx, cn), c = cross(x, n, cx, cn, ax, an);
      if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)) { surface = material; priority = layer; }
    }
    return surface ?? fallback(x, n);
  }
  return { addMesh, at, addZone: (...zone) => zones.push(zone) };
}
