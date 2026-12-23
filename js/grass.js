// Ruohotupsut vain hevosen ympärillä. Sama joukko tupsuja kiertää mukana: kun tupsu jää taakse, se siirtyy eteen.
// Paikka riippuu vain maailman ruudusta, joten sama kohta näyttää aina samalta.
import * as THREE from 'three';

const wrap = (v, size) => v - size * Math.floor(v / size);
// Tupsun paikka: lähin ruudun size välein toistuva kopio keskipisteestä katsoen
export const nearest = (offset, center, size) => center - size / 2 + wrap(offset - center + size / 2, size);

function tuftGeometry(blades = 8) {
  const pos = [], tip = [];
  for (let i = 0; i < blades; i++) {
    const a = i * 2.4, r = 0.05 + 0.2 * Math.sqrt(i / blades), x = Math.cos(a) * r, z = Math.sin(a) * r;
    const f = a * 1.7, w = 0.035, dx = Math.cos(f) * w, dz = Math.sin(f) * w, h = 0.26 + 0.14 * ((i * 7) % 5) / 4, lean = 0.1;
    pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean); tip.push(0, 0, 1);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));   // valo kuten maassa
  g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
  return g;
}

export function createGrass(scene, ground, detail) {
  const uniforms = { uRider: { value: new THREE.Vector3() }, uTime: { value: 0 }, uRadius: { value: 1 } };
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tip; attribute vec4 place; attribute vec3 root; attribute vec3 top; uniform vec3 uRider; uniform float uTime, uRadius; varying vec3 vGrass;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `
        vec2 away = place.xz - uRider.xz; float far = length(away);
        float size = place.w * (1.0 - smoothstep(0.62 * uRadius, 0.97 * uRadius, far));
        float turn = fract(place.x * 0.37 + place.z * 0.73) * 6.283; float tc = cos(turn), ts = sin(turn);
        vec3 transformed = vec3(position.x * tc - position.z * ts, position.y, position.x * ts + position.z * tc) * size;
        float bend = tip * size;
        transformed.xz += bend * 0.07 * vec2(sin(uTime * 1.7 + place.x * 0.6), cos(uTime * 1.3 + place.z * 0.5));
        float push = 1.0 - smoothstep(0.35, 1.3, far);                         // ruoho taipuu hevosen alta
        transformed.xz += bend * push * 0.35 * away / max(far, 0.05); transformed.y *= 1.0 - 0.65 * push;
        transformed += place.xyz; vGrass = mix(root, top, tip);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrass;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vGrass;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  let mesh = null, size = 0, count = 0, offsets, place, root, top, tileX, tileN;
  const c = new THREE.Color(), t = new THREE.Color();

  function setDetail(next) {
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); mesh = null; }
    count = next.tufts;
    if (!count) return;
    size = next.grass * 2; uniforms.uRadius.value = next.grass;
    offsets = new Float32Array(count * 3); tileX = new Int32Array(count).fill(1e9); tileN = new Int32Array(count).fill(1e9);
    let seed = 91; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) { offsets[i * 3] = rnd() * size; offsets[i * 3 + 1] = rnd() * size; offsets[i * 3 + 2] = rnd(); }
    const g = tuftGeometry();
    place = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
    root = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    top = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('place', place); g.setAttribute('root', root); g.setAttribute('top', top); g.instanceCount = count;
    mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = 'Ruoho';
    scene.add(mesh);
  }
  setDetail(detail);

  function update(rider, time) {
    if (!mesh) return;
    uniforms.uRider.value.set(rider.x, 0, -rider.n); uniforms.uTime.value = time % 1000;
    let moved = false;
    for (let i = 0; i < count; i++) {
      const x = nearest(offsets[i * 3], rider.x, size), n = nearest(offsets[i * 3 + 1], rider.n, size);
      const tx = Math.round((x - offsets[i * 3]) / size), tn = Math.round((n - offsets[i * 3 + 1]) / size);
      if (tx === tileX[i] && tn === tileN[i]) continue;
      tileX[i] = tx; tileN[i] = tn; moved = true;
      const rgb = ground.grassAt(x, n), v = offsets[i * 3 + 2];
      place.setXYZW(i, x, ground.heightAt(x, n), -n, rgb ? 0.75 + v * 0.6 : 0);
      if (!rgb) continue;
      c.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);
      root.setXYZ(i, c.r * 0.72, c.g * 0.78, c.b * 0.7);
      // Joka kahdeskymmenes tupsu kukkii
      if (v * 1000 % 20 < 1) t.set(v < 0.4 ? '#fffbe8' : v < 0.7 ? '#f7dc5a' : '#c9a6ee'); else t.setRGB(c.r * (1.12 + v * 0.3), c.g * (1.12 + v * 0.16), c.b * 1.05);
      top.setXYZ(i, t.r, t.g, t.b);
    }
    if (moved) place.needsUpdate = root.needsUpdate = top.needsUpdate = true;
  }
  return { update, setDetail, refresh: () => { tileX?.fill(1e9); }, get count() { return count; }, get mesh() { return mesh; } };
}
