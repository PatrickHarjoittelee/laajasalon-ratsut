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

export function roadTile(surface, width, height) {
  const bytes = new Uint8ClampedArray(width * height * 4);
  const base = { asphalt: [112, 115, 116], joint: [108, 112, 114], lane: [106, 110, 113], street: [112, 115, 117], walk: [134, 136, 135], red: [158, 92, 76], gravel: [145, 137, 122], dust: [214, 196, 160], dirt: [139, 112, 78], sand: [222, 200, 146], bark: [122, 82, 54], pavers: [160, 152, 140], sett: [132, 130, 128], wood: [158, 124, 84] }[surface];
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
        val = fine * 6 + coarse * 4 + (1 - smooth(0.02, 0.05, edge)) * 30;
      } else if (surface === 'dust') {                    // kivituhka: tasainen ja vaalea, reuna sekoittuu ruohoon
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
        const track = Math.max(1 - smooth(0.055, 0.137, Math.abs(u - 0.28 + wobble)), 1 - smooth(0.055, 0.137, Math.abs(u - 0.72 + wobble * 0.7)));
        const shoulder = 1 - smooth(0.005, 0.12 + wobble, edge);
        // Epäsäännöllinen, varjostettu murske: ei neliskulmaisia kohinablokkeja.
        let aggregate = 0;
        if (surface === 'gravel') {
          const gx = u * 35, gy = v * 83, ix = Math.floor(gx), iy = Math.floor(gy);
          let best = Infinity, tone = 0, rx = 0, ry = 0;
          for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
            const cx = ix + ox, cy = iy + oy, wy = ((cy % 83) + 83) % 83;
            const tx = gx - cx - (0.17 + rand(cx, wy, 911) * 0.66), ty = gy - cy - (0.17 + rand(cx, wy, 731) * 0.66);
            const d = Math.hypot(tx * (0.85 + rand(cx, wy, 97) * 0.5), ty);
            if (d < best) { best = d; tone = rand(cx, wy, 67); rx = tx; ry = ty; }
          }
          const mask = 1 - smooth(0.29, 0.49, best);
          aggregate = mask * (9 + tone * 33 - (rx + ry) * 28) - (1 - mask) * 9;
        }
        const stone = rand(Math.floor(i / 4), Math.floor(j / 5), 71);
        const pebble = surface === 'gravel' ? aggregate : stone > 0.81 ? 14 : stone < 0.14 ? -18 : 0;
        val = (surface === 'gravel' ? 14 : 9) * fine + (7 - track * 4) * coarse + pebble * (1 - track * 0.5);
        val += track * 18 - shoulder * 15 + Math.sin(v * 2 * Math.PI * 3 + u * 22) * (surface === 'gravel' ? 1.5 : 4);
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
