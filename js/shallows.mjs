// Matalikko: rannasta syvenevä vesi, jossa ihminen kahlaa ja hevonen ravaa, laukkaa ja kiitolaukkaa.
import * as THREE from 'three';
import { WATER_Y } from './swimming.mjs';

export const WADE_WIDTH = 7.5;         // m rantaviivasta, tällä matkalla vesi syvenee tasaisesti
export const WADE_DEPTH = 0.5;       // syvyys matalikon ulkoreunalla (m)
export const SWIM_DEPTH = 0.56;      // tätä syvemmällä hevonen ui
const DEEPEST = 1.6;
// Hiekkasärkkä venevajan laiturin molemmin puolin: hevonen pääsee laukassa laiturille. r = tasainen osa, edge = reunan luiska.
export const SHOALS = Object.freeze([{ x: -1061, n: -668, r: 13, edge: 14, depth: 0.34 }]);

// Syvyys (m), kun rantaviivaan on d metriä
export const depthFromShore = (d) => d <= 0 ? 0 : d <= WADE_WIDTH ? WADE_DEPTH * d / WADE_WIDTH : Math.min(DEEPEST, WADE_DEPTH + (d - WADE_WIDTH) * 0.36);

// pixels: vesimaski (R = vesi, G = etäisyys maasta, 255 = 30 m). Maaruudun keskellä pohja on maaston korkeudella,
// joten ranta laskeutuu veteen ilman pykälää. Sama pinta piirretään ja kannattelee kavioita.
export function makeShallows({ width, height, pixels, minX, maxN, step, groundAt, waterY = WATER_Y, shoals = [] }) {
  const px = (i) => minX + (i + 0.5) * step, pn = (j) => maxN - (j + 0.5) * step;
  const wet = (i, j) => i < 0 || j < 0 || i >= width || j >= height || pixels[2 * (j * width + i)] > 127;
  const rough = (i, j) => i < 0 || j < 0 || i >= width || j >= height ? 30 : pixels[2 * (j * width + i) + 1] * 30 / 255 - step / 2;
  // Ruudukon portaat tasoitetaan, jotta vesiraja kaartaa eikä kulje sahalaitaa
  const smooth = new Map(), W5 = [1, 4, 6, 4, 1];
  const toShore = (i, j) => {
    const k = (j + 4) * (width + 8) + i + 4;
    let d = smooth.get(k);
    if (d === undefined) {
      d = 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) d += rough(i + a, j + b) * W5[a + 2] * W5[b + 2] / 256;
      if (smooth.size > 400000) smooth.clear();
      smooth.set(k, d);
    }
    return d;
  };
  // Matala ranta jatkuu loivana vesirajan yli, jyrkkä penger laskee veteen omasta korkeudestaan
  const shoreLevel = (i, j) => { const y = groundAt(px(i), pn(j)); return y > waterY + 0.6 ? y : Math.min(y, waterY - 0.067 * Math.min(-0.3, toShore(i, j))); };
  // Hiekkasärkät: syvyys jää särkällä annettuun lukemaan ja kasvaa sen reunalla takaisin rannan mukaiseksi
  const shoaled = (depth, x, n) => {
    for (const s of shoals) {
      const k = 1 - Math.max(0, Math.min(1, (Math.hypot(x - s.x, n - s.n) - s.r) / s.edge));
      if (k > 0 && depth > s.depth) depth += (s.depth - depth) * k * k * (3 - 2 * k);
    }
    return depth;
  };
  const bed = (i, j) => wet(i, j) ? waterY - (toShore(i, j) > 0 ? shoaled(depthFromShore(toShore(i, j)), px(i), pn(j)) : 0.067 * toShore(i, j)) : shoreLevel(i, j);
  const cell = (x, n) => {
    const fx = (x - minX) / step - 0.5, fy = (maxN - n) / step - 0.5, i = Math.floor(fx), j = Math.floor(fy);
    return [i, j, fx - i, fy - j];
  };
  const wetness = (i, j, ax, ay) => (wet(i, j) * (1 - ax) + wet(i + 1, j) * ax) * (1 - ay) + (wet(i, j + 1) * (1 - ax) + wet(i + 1, j + 1) * ax) * ay;
  const surface = (i, j, ax, ay) => {
    const b = bed(i + 1, j), c = bed(i, j + 1);
    if (ax + ay <= 1) { const a = bed(i, j); return a + ax * (b - a) + ay * (c - a); }
    const d = bed(i + 1, j + 1);
    return d + (1 - ax) * (c - d) + (1 - ay) * (b - d);
  };
  // Näkyvä maanpinta: vedessä pohja, maalla maasto, rantaviivalla pehmeä vaihto
  function heightAt(x, n) {
    const [i, j, ax, ay] = cell(x, n), w = wetness(i, j, ax, ay);
    if (w <= 0) return groundAt(x, n);
    const y = surface(i, j, ax, ay);
    return w >= 0.5 ? y : groundAt(x, n) + (y - groundAt(x, n)) * w * 2;
  }
  function build(map) {
    const pos = [], col = [], uv = [], idx = [], seen = new Map();
    const c = new THREE.Color(), sand = new THREE.Color('#d8c69a'), damp = new THREE.Color('#b9a57a'), deep = new THREE.Color('#5f8f88');
    const vertex = (i, j) => {
      const k = j * width + i;
      if (seen.has(k)) return seen.get(k);
      const at = pos.length / 3, y = bed(i, j) - (wet(i, j) ? 0 : 0.02), under = waterY - y;
      pos.push(px(i), y, -pn(j)); uv.push(px(i) * 0.19, pn(j) * 0.19);
      c.copy(sand).lerp(damp, Math.max(0, Math.min(1, 1 + under * 4))).lerp(deep, Math.max(0, Math.min(1, under / 1.4)));
      col.push(c.r, c.g, c.b);
      seen.set(k, at);
      return at;
    };
    for (let j = 0; j < height - 1; j++) for (let i = 0; i < width - 1; i++) {
      const k = j * width + i;
      if (!(pixels[2 * k] || pixels[2 * k + 2] || pixels[2 * (k + width)] || pixels[2 * (k + width) + 2])) continue;
      if (Math.min(toShore(i, j), toShore(i + 1, j), toShore(i, j + 1), toShore(i + 1, j + 1)) > WADE_WIDTH + 5 && !shoals.some((s) => Math.hypot(px(i) - s.x, pn(j) - s.n) < s.r + s.edge)) continue;
      const a = vertex(i, j), b = vertex(i + 1, j), d = vertex(i, j + 1), e = vertex(i + 1, j + 1);
      idx.push(a, d, b, b, d, e);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, ...(map && { map }) }));
    mesh.name = 'Matalikon pohja'; mesh.receiveShadow = true; mesh.userData.tiles = 'near';
    return mesh;
  }
  return { heightAt, build, wet: (x, n) => { const [i, j, ax, ay] = cell(x, n); return wetness(i, j, ax, ay) >= 0.5; } };
}
