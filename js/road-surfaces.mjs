// OSM:n pintatieto on vapaaehtoinen. Vanha kartta toimii ilman surface-kenttää.
const tagged = new Map([
  ...['asphalt', 'concrete', 'concrete:plates', 'concrete:lanes', 'paved', 'chipseal'].map(s => [s, 'asphalt']),
  ...['paving_stones', 'bricks', 'grass_paver'].map(s => [s, 'pavers']),
  ...['sett', 'cobblestone', 'unhewn_cobblestone', 'cobblestone:flattened'].map(s => [s, 'sett']),
  ...['sand', 'woodchips', 'wood'].map((s, i) => [s, ['sand', 'bark', 'wood'][i]]),
  ...['gravel', 'fine_gravel', 'compacted', 'pebblestone'].map(s => [s, 'gravel']),
  ...['unpaved', 'ground', 'dirt', 'earth', 'grass', 'mud'].map(s => [s, 'dirt']),
]);

export function taggedRoadSurface(value) {
  return typeof value === 'string' ? tagged.get(value.trim().toLowerCase()) : undefined;
}

export function roadSurface(road) {
  if (road.city && HOOF_SOUND[road.surface]) return road.surface;          // kaupungin mitattu pinta
  return taggedRoadSurface(road.surface) || (road.kind === 'path' ? road.wild ? 'dirt' : 'gravel' : 'asphalt');
}
// Mille alustalle kavio kuulostaa
export const HOOF_SOUND = Object.freeze({ asphalt: 'asphalt', red: 'asphalt', pavers: 'pavers', sett: 'pavers', wood: 'pavers', gravel: 'gravel', dust: 'gravel', dirt: 'dirt', sand: 'dirt', bark: 'dirt' });
// Kuviointi: teillä ja kaduilla kaistaviivat (ei pihateillä eikä risteyksissä), kävelytien asfaltti vaaleampi ja sileämpi kuin ajoradan
export const roadStyle = (kind, surface) => (surface === 'asphalt' && kind === 'main' ? 'lane' : surface === 'asphalt' && kind === 'road' ? 'street' : surface === 'asphalt' && kind === 'path' ? 'walk' : surface);

export const TILE_LENGTH = Object.freeze({ asphalt: 9, joint: 9, lane: 12, street: 9, walk: 6, red: 6, gravel: 7, dust: 8, dirt: 7, sand: 6, bark: 5, pavers: 5.6, sett: 3.2, wood: 4 });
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

// Pehmeä satunnaiskuvio, jatkuu saumatta kuvan ylä- ja alareunan yli
const soft = (u, v, nx, ny, seed) => {
  const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), a = smooth(0, 1, x - i), b = smooth(0, 1, y - j);
  const at = (p, q) => { let t = Math.imul(p + 197, 374761393) ^ Math.imul(q % ny + 491, 668265263) ^ Math.imul(seed, 144665); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
};

export function roadTile(surface, width, height) {
  const bytes = new Uint8ClampedArray(width * height * 4);
  const base = { asphalt: [112, 115, 116], joint: [108, 112, 114], lane: [106, 110, 113], street: [112, 115, 117], walk: [134, 136, 135], red: [158, 92, 76], gravel: [210, 192, 156], dust: [214, 196, 160], dirt: [139, 112, 78], sand: [222, 200, 146], bark: [122, 82, 54], pavers: [160, 152, 140], sett: [132, 130, 128], wood: [158, 124, 84] }[surface];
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
      } else if (surface === 'sett') {                    // noppakivi: pienet pyöreähköt kivet
        const row = Math.floor(v * 32), ux = u * 24 + (row % 2) * 0.5, x = fract(ux) - 0.5, y = fract(v * 32) - 0.5;
        const stone = 1 - smooth(0.36, 0.52, Math.hypot(x, y));
        val = -38 + stone * (44 + (rand(Math.floor(ux), row, 33) - 0.5) * 34) + fine * 7;
      } else if (surface === 'wood') {                    // laituri tai pitkospuu: poikittaiset lankut
        const plank = Math.floor(v * 20), y = fract(v * 20);
        val = (rand(plank, 3, 12) - 0.5) * 26 + Math.sin(u * 40 + plank * 5) * 4 + fine * 5 - (1 - smooth(0.02, 0.1, Math.min(y, 1 - y))) * 46;
      } else if (surface === 'lane' || surface === 'street') {
        val = fine * 8 + coarse * 3;
        if (Math.abs(u - 0.5) < (surface === 'lane' ? 0.011 : 0.013) && v > 0.3 && v < 0.62) val += 128;       // keskiviivan katko
        if (Math.abs(edge - 0.05) < 0.007) val += 105;                          // reunaviiva
      } else if (surface === 'walk' || surface === 'red') {
        val = fine * 6 + coarse * 4 + (1 - smooth(0.02, 0.05, edge)) * 9;
      } else if (surface === 'dust' || surface === 'gravel') { // kivituhka ja sora: tasainen ja vaalea ilman ajouria, reuna sekoittuu ruohoon
        val = fine * 8 + coarse * 5 + Math.sin(v * 4 * Math.PI + u * 7) * 3 - (1 - smooth(0.0, 0.1 + wobble, edge)) * 34;
        warmth = (1 - smooth(0.0, 0.1 + wobble, edge)) * 14;
      } else if (surface === 'sand') {
        val = fine * 7 + Math.sin(v * 24 * Math.PI + Math.sin(u * 9) * 2) * 5 + coarse * 4 - (1 - smooth(0, 0.09 + wobble, edge)) * 22;
      } else if (surface === 'bark') {
        const chip = rand(Math.floor(i / 4 + j / 7), Math.floor(j / 3), 19);
        val = (chip - 0.5) * 62 + fine * 12;
      } else if (surface === 'joint') {                   // risteys: ei vaaleita reunoja, jotta pätkien saumat eivät näy
        val = fine * 8 + coarse * 3;
      } else if (surface === 'asphalt') {
        const worn = Math.sin(v * 4 * Math.PI + u * 9) * 2;
        val = fine * 8 + coarse * 3 + worn + (1 - smooth(0, 0.055, edge)) * 20;
      } else {
        // metsäpolku: pehmeitä kosteampia ja kuivempia laikkuja ilman ajouria, reuna haalistuu ruohoon
        const shoulder = 1 - smooth(0, 0.13 + wobble + (soft(u, v, 9, 14, 21) - 0.5) * 0.09, edge);
        const pebble = smooth(0.78, 0.95, soft(u, v, 48, 110, 71)) * 12;
        val = (soft(u, v, 3, 4, 11) - 0.5) * 15 + (soft(u, v, 8, 11, 37) - 0.5) * 12 + (soft(u, v, 26, 34, 54) - 0.5) * 9 + pebble + fine * 5 + 5 - shoulder * 14;
        warmth = shoulder * 26;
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
