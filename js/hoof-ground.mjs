const CELL = 18;
const key = (i, j) => i + ':' + j;
const cross = (x, y, ax, ay, bx, by) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
const EPS = 1e-8;

function triangleHeight(x, n, [ax, an, bx, bn, cx, cn, , , ay, by, cy, area]) {
  const b = cross(x, n, cx, cn, ax, an) / area;
  if (b < -EPS) return -Infinity;
  const c = cross(x, n, ax, an, bx, bn) / area;
  const a = 1 - b - c;
  return a < -EPS || c < -EPS ? -Infinity : a * ay + b * by + c * cy;
}

export function ridingSupport(world, x, n) {
  // The rider model already had fifty millimetres of clearance on terrain.
  // On raised roadway meshes use their actual top, not that underlying terrain.
  // Oman kodin ja kotitallin lattiat ovat maan yläpuolella.
  return Math.max(world.heightAt(x, n) + .05, world.roadHeightAt(x, n) + .018, world.floorAt?.(x, n) ?? -Infinity);
}

export function horseGroundPose(world, x, n, heading, scale) {
  const y = ridingSupport(world, x, n);
  const c = Math.cos(heading) * scale, s = Math.sin(heading) * scale;
  return { y, at: (localX, localZ) =>
    (ridingSupport(world, x + localX * c + localZ * s, n + localX * s - localZ * c) - y) / scale };
}

// Index the drawn triangles once; runtime checks only the cell below the horse.
export function makeHoofGround(fallback) {
  const cells = new Map(), zones = [];
  function addMesh(position, index, surface, priority, offsetY = 0) {
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
      const ax = position[a], an = -position[a + 2], bx = position[b], bn = -position[b + 2], cx = position[c], cn = -position[c + 2];
      const area = cross(cx, cn, ax, an, bx, bn);
      if (Math.abs(area) < EPS) continue;
      const entry = [ax, an, bx, bn, cx, cn, surface, priority, position[a + 1] + offsetY, position[b + 1] + offsetY, position[c + 1] + offsetY, area];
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
  function heightAt(x, n) {
    const items = cells.get(key(Math.floor(x / CELL), Math.floor(n / CELL)));
    let height = -Infinity;
    if (items) for (const tri of items) height = Math.max(height, triangleHeight(x, n, tri));
    return height;
  }
  return { addMesh, at, heightAt, addZone: (...zone) => zones.push(zone) };
}
