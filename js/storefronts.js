// Ruokakaupan julkisivu oikean rakennuksen kadunpuoleiseen seinään: lasiovet, portti oven ympärillä ja kyltti sen yläpuolella.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHAINS, chainOf, drawPlaque } from './groceries.mjs';

const textures = new Map();
function plaqueMaterial(id) {
  if (!textures.has(id)) {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
    drawPlaque(canvas.getContext('2d'), CHAINS[id], 256, 64, 512, 128);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    textures.set(id, new THREE.MeshBasicMaterial({ map, transparent: true }));
  }
  return textures.get(id);
}
export function makePlaque(name, w) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), plaqueMaterial(chainOf(name)));
  m.name = 'Kaupan kyltti'; return m;
}

const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
// Etupuoli on paikallinen +z, seinän pinta z = 0 ja maa y = 0
export function makeStorefront(name, half, sink = 0.6) {
  const chain = CHAINS[chainOf(name)], geos = [], color = new THREE.Color(), group = new THREE.Group();
  const box = (x, y, z, w, h, d, col) => {
    const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); color.set(col);
    const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([color.r, color.g, color.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); geos.push(g);
  };
  const w = half * 2;
  box(0, (2.95 - sink) / 2, 0.04, w, 2.95 + sink, 0.12, '#e9e7df');                               // seinälevy
  const side = half - 1.15;
  if (side > 0.7) for (const s of [-1, 1]) {                                                       // näyteikkunat
    const x = s * (1.15 + side / 2);
    box(x, 1.45, 0.11, side - 0.2, 1.75, 0.06, '#3c4a54'); box(x, 1.45, 0.13, side - 0.32, 1.62, 0.06, '#a9d3e2');
    box(x, 0.86, 0.17, side - 0.36, 0.34, 0.06, '#7eae45'); box(x, 1.14, 0.17, side - 0.5, 0.2, 0.05, '#e08a3c');
  }
  for (const s of [-1, 1]) { box(s * 0.4, 1.1, 0.12, 0.76, 2.2, 0.06, '#2f3a42'); box(s * 0.4, 1.12, 0.14, 0.64, 2.0, 0.06, '#bfe3ee'); box(s * 0.1, 1.05, 0.19, 0.04, 0.5, 0.04, '#dfe5e8'); }
  for (const s of [-1, 1]) box(s * 1.0, (2.45 - sink) / 2, 0.24, 0.24, 2.45 + sink, 0.48, chain.back);   // portti
  box(0, 2.5, 0.27, 2.24, 0.24, 0.54, chain.back); box(0, 2.36, 0.27, 1.76, 0.05, 0.5, '#fff6d8');
  box(0, 0.02 - sink / 2, 0.55, 2.0, 0.08 + sink, 0.9, '#8f8b83');                                  // kynnys
  const mesh = new THREE.Mesh(mergeGeometries(geos), paint); geos.forEach((g) => g.dispose());
  mesh.name = 'Kaupan julkisivu'; mesh.castShadow = false; mesh.receiveShadow = true; group.add(mesh);
  const signW = Math.min(3.6, Math.max(2.9, w - 0.2)), sign = makePlaque(name, signW);
  const back = new THREE.Mesh(new THREE.BoxGeometry(signW - 0.12, signW / 4 - 0.1, 0.2), new THREE.MeshLambertMaterial({ color: chain.back }));
  back.position.set(0, 2.66 + signW / 8, 0.42); sign.position.set(0, 2.66 + signW / 8, 0.53); group.add(back, sign);
  return group;
}

// Asettaa julkisivun seinään; korkeus oven edustan maanpinnan mukaan
export function placeStorefront(scene, world, site) {
  const [x, n] = site.door, [ox, on] = site.out, ground = [];
  for (const s of [-1, 0, 1]) { const px = x + ox * 0.6 - on * s, pn = n + on * 0.6 + ox * s; ground.push(Math.max(world.heightAt(px, pn), world.roadHeightAt(px, pn))); }
  const y = Math.max(...ground), g = makeStorefront(site.name, site.half, 0.6 + y - Math.min(...ground));
  g.name = site.name; g.position.set(x + ox * 0.02, y, -(n + on * 0.02)); g.rotation.y = Math.atan2(ox, -on);
  scene.add(g); return g;
}

// Kauppakeskuksen ruokakaupat: kyltit rinnakkain pääoven yläpuolelle
export function placeMallSigns(scene, mall, names) {
  const { point, out } = mall.plan.door, w = 2.6, gap = 0.25, group = new THREE.Group(), total = names.length * (w + gap) - gap;
  names.forEach((name, i) => {
    const m = makePlaque(name, w), back = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, w / 4 - 0.08, 0.16), new THREE.MeshLambertMaterial({ color: CHAINS[chainOf(name)].back }));
    m.position.set(i * (w + gap) - total / 2 + w / 2, 0, 0.1); back.position.set(m.position.x, 0, 0); group.add(m, back);
  });
  group.name = 'Kauppakeskuksen kaupat'; group.position.set(point[0] + out[0] * 0.45, mall.floor + 4.25, -(point[1] + out[1] * 0.45)); group.rotation.y = Math.atan2(out[0], -out[1]);
  scene.add(group); return group;
}
