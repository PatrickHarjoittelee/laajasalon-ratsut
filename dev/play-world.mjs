// Koko pelimaailma ilman piirtoa (testit ja työkalut). Vaatii, että 'three' ohjautuu vendor-kansioon.
import { readFileSync } from 'node:fs';
export async function playWorld() {
  const THREE = await import('three'), { buildWorld } = await import('../js/world.js'), { readWestMap, appendWest, extendElevation } = await import('../js/west-map.mjs'), { planLcTalli } = await import('../js/lctalli.js');
  globalThis.document ||= { createElement: () => ({ getContext: () => new Proxy({}, { get: (_, k) => (k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(0) }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}) }) }) };
  const read = (f) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
  const west = await readWestMap((f) => Promise.resolve(read('west/' + f))), data = appendWest(read('laajasalo.json'), west);
  const elev = read('elevation.json'), raw = readFileSync(new URL('../data/elevation.bin', import.meta.url));
  elev.vals = new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  Object.assign(data, { elev: extendElevation(elev, west), reserve: [planLcTalli(data)], built: read('rakennettu.json'), fences: read('fences.json').fences, marine: read('marinas.json') });
  return { THREE, data, world: buildWorld(new THREE.Scene(), data, { lite: true }) };
}
