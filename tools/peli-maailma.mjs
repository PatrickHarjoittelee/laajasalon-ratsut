// Rakentaa Nodessa saman maailman kuin peli: pohjakartta, korkeudet, merialue ja kaikki kartta-alueet.
// Maaston väritekstuuria ei piirretä, joten maaksi lasketaan vain kaupungin korkeusmallin maa-alue (varovaisempi kuin peli).
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
const root = new URL('../', import.meta.url);
registerHooks({ resolve: (s, c, next) => next(s === 'three' ? new URL('vendor/three.module.js', root).href : s.startsWith('three/addons/') ? new URL('vendor/addons/' + s.slice(13), root).href : s, c) });
const seaPixels = (w, h) => { const px = new Uint8ClampedArray(w * h * 4); for (let i = 2; i < px.length; i += 4) px[i] = 255; return px; };
const context = () => new Proxy({}, { get: (_, k) => k === 'getImageData' ? (x, y, w, h) => ({ data: seaPixels(w, h) }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}, set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: context }) };

export async function gameWorld() {
  const THREE = await import('three');
  const { buildWorld } = await import('../js/world.js');
  const { extendElevation } = await import('../js/west-map.mjs');
  const { planLcTalli } = await import('../js/lctalli.js');
  const { regions } = await import('../js/regions.mjs');
  const file = (f) => readFileSync(new URL(f, root));
  const pack = (id) => JSON.parse(gunzipSync(file(`data/regions/${id}.json.gz`)));
  const ints = (b) => new Int16Array(Uint8Array.from(b).buffer);
  const { map, built, land, heights } = pack('base');
  const data = { ...map, regional: true, built };
  data.elev = extendElevation({ ...JSON.parse(file('data/elevation.json')), vals: ints(file('data/elevation.bin')) }, { land, heights: ints(Buffer.from(heights, 'base64')) });
  data.trees = [];
  data.fences = JSON.parse(file('data/fences.json')).fences;
  data.marine = JSON.parse(file('data/marinas.json'));
  data.reserve = [planLcTalli(data)];
  const scene = new THREE.Scene(), world = buildWorld(scene, data, { lite: true });
  for (const r of regions) world.addDistrict(new THREE.Group(), pack(r.id));
  return { THREE, scene, world, data, regions };
}
