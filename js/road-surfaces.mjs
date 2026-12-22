// OSM:n pintatieto on vapaaehtoinen. Vanha kartta toimii ilman surface-kenttää.
const tagged = new Map([
  ...['asphalt', 'concrete', 'concrete:plates', 'concrete:lanes', 'paved', 'chipseal'].map(s => [s, 'asphalt']),
  ...['paving_stones', 'sett', 'cobblestone', 'unhewn_cobblestone', 'cobblestone:flattened', 'bricks'].map(s => [s, 'pavers']),
  ...['gravel', 'fine_gravel', 'compacted', 'pebblestone'].map(s => [s, 'gravel']),
  ...['unpaved', 'ground', 'dirt', 'earth', 'sand', 'grass', 'grass_paver', 'mud', 'woodchips'].map(s => [s, 'dirt']),
]);

export function taggedRoadSurface(value) {
  return typeof value === 'string' ? tagged.get(value.trim().toLowerCase()) : undefined;
}

export function roadSurface(road) {
  return taggedRoadSurface(road.surface) || (road.kind === 'path' ? 'gravel' : 'asphalt');
}

export const TILE_LENGTH = Object.freeze({ asphalt: 9, gravel: 7, dirt: 7, pavers: 5.6 });
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const fract = (x) => x - Math.floor(x);
const rand = (x, y, seed = 0) => {
  const t = Math.imul(x + 197, 1597334677) ^ Math.imul(y + 491, 3812015801) ^ seed;
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
};

export function roadTile(surface, width, height, { asphaltEdge = true } = {}) {
  const bytes = new Uint8ClampedArray(width * height * 4);
  const base = { asphalt: [98, 102, 103], gravel: [168, 152, 126], dirt: [150, 126, 91], pavers: [145, 137, 124] }[surface];
  if (!base) throw new RangeError('Unknown road surface');
  for (let j = 0; j < height; j++) {
    const v = (j + 0.5) / height;
    const wave = Math.sin(v * 2 * Math.PI);
    for (let i = 0; i < width; i++) {
      const u = (i + 0.5) / width;
      const wobble = wave * 0.018 + Math.sin(v * 6 * Math.PI + 0.4) * 0.008;
      const edge = Math.min(u, 1 - u);
      const fine = (rand(i, j, 73) - 0.5) * 2;
      const coarse = (rand(Math.floor(i / 3), Math.floor(j / 4), 54) - 0.5) * 2;
      let val, warmth = 0;
      if (surface === 'pavers') {
        const row = Math.floor(v * 24);
        const uvx = u * 11 + (row % 2) * 0.5;
        const x = fract(uvx), y = fract(v * 24);
        const seam = smooth(0.035, 0.115, Math.min(x, 1 - x, y, 1 - y));
        const shade = (rand(Math.floor(uvx), row, 80) - 0.5) * 20;
        val = -31 + seam * (30 + shade + fine * 10) + 10 * (1 - smooth(0.018, 0.062, edge));
        if (edge < 0.022) val += 23; // vaalea noppakivirivin reunus
      } else if (surface === 'asphalt') {
        const worn = Math.sin(v * 4 * Math.PI + u * 9) * 2;
        val = fine * 10 + coarse * 8 + worn + (asphaltEdge ? (1 - smooth(0, 0.055, edge)) * 20 : 0);
      } else {
        const track = Math.max(1 - smooth(0.055, 0.137, Math.abs(u - 0.28 + wobble)), 1 - smooth(0.055, 0.137, Math.abs(u - 0.72 + wobble * 0.7)));
        const shoulder = 1 - smooth(0.005, 0.12 + wobble, edge);
        const stone = rand(Math.floor(i / 4), Math.floor(j / 5), 71);
        const pebble = stone > 0.81 ? (surface === 'gravel' ? 29 : 14) : stone < 0.14 ? -18 : 0;
        val = (surface === 'gravel' ? 14 : 9) * fine + (7 - track * 4) * coarse + pebble * (1 - track * 0.5);
        val += track * 18 - shoulder * 15 + Math.sin(v * 2 * Math.PI * 3 + u * 22) * 4;
        warmth = shoulder * 8;
      }
      const k = (j * width + i) * 4;
      bytes[k] = base[0] + val - warmth * 0.2;
      bytes[k + 1] = base[1] + val + warmth;
      bytes[k + 2] = base[2] + val - warmth * 0.48;
      bytes[k + 3] = 255;
    }
  }
  return bytes;
}
