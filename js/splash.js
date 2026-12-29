// Roiskeet: pisarat, vesiverho ja vaahtorenkaat kavioiden ja askelten jäljiltä. Kiinteä määrä hiukkasia, ei uusia olioita ajon aikana.
import * as THREE from 'three';
import { WATER_Y } from './swimming.mjs';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function createSplashes({ drops = 1800, rings = 40, random = Math.random } = {}) {
  const group = new THREE.Group(); group.name = 'Roiskeet';
  const place = new Float32Array(drops * 3), look = new Float32Array(drops * 2), speed = new Float32Array(drops * 3), life = new Float32Array(drops), span = new Float32Array(drops), size = new Float32Array(drops), sheet = new Uint8Array(drops);
  const uniforms = { height: { value: 800 }, daylight: { value: 1 } };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(place, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('look', new THREE.BufferAttribute(look, 2).setUsage(THREE.DynamicDrawUsage));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 look; uniform float height; varying float vAlpha; varying float vSoft;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = look.x > 0.0 ? clamp(look.x * projectionMatrix[1][1] * height * 0.5 / max(0.2, -mv.z), 1.5, 190.0) : 0.0;
        vAlpha = look.y; vSoft = step(0.12, look.x); }`,
    fragmentShader: `uniform float daylight; varying float vAlpha; varying float vSoft;
      void main() { if (vAlpha <= 0.0) discard; vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0;
        float grain = 0.72 + 0.28 * sin(q.x * 31.0 + sin(q.y * 23.0) * 2.0) * sin(q.y * 29.0);
        float a = mix(1.0 - smoothstep(0.55, 1.0, r), pow(max(0.0, 1.0 - r), 1.4) * grain, vSoft) * vAlpha;
        gl_FragColor = vec4(vec3(0.90, 0.96, 0.98) * mix(0.30, 1.0, daylight), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  points.name = 'Pisarat'; points.frustumCulled = false; points.renderOrder = 4;
  const buffer = new THREE.Vector2();
  points.onBeforeRender = (renderer) => { uniforms.height.value = renderer.getDrawingBufferSize(buffer).y; };
  group.add(points);

  const ringGeo = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  ringGeo.setIndex(plane.index); ringGeo.setAttribute('position', plane.attributes.position); ringGeo.setAttribute('uv', plane.attributes.uv);
  const spot = new Float32Array(rings * 4), age = new Float32Array(rings).fill(9), wide = new Float32Array(rings);
  ringGeo.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 4).setUsage(THREE.DynamicDrawUsage)); ringGeo.instanceCount = rings;
  const foam = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 spot; varying vec2 vUv; varying float vAlpha; varying float seed;
      void main() { seed = fract(spot.x * 3.7 + spot.y * 5.3); vUv = uv * 2.0 - 1.0; vAlpha = spot.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * spot.z + spot.x, ${(WATER_Y + 0.02).toFixed(3)}, position.z * spot.z + spot.y, 1.0); }`,
    fragmentShader: `uniform float daylight; varying vec2 vUv; varying float vAlpha; varying float seed;
      void main() { float r = length(vUv), k = atan(vUv.y, vUv.x), turn = seed * 6.28,
          edge = 0.84 + 0.030 * sin(k * 3.0 + turn) + 0.022 * sin(k * 7.0 - turn * 2.0) + 0.016 * sin(k * 17.0 + turn);
        float lace = 0.55 + 0.45 * sin(vUv.x * 19.0 + sin(vUv.y * 13.0 + turn) * 2.2) * sin(vUv.y * 17.0 + turn);
        float a = (smoothstep(edge - 0.30, edge, r) * (1.0 - smoothstep(edge, edge + 0.13, r)) * (0.35 + 0.45 * lace) + 0.62 * lace * (1.0 - smoothstep(0.10, edge, r))) * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(0.90, 0.96, 0.98) * mix(0.30, 1.0, daylight), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  foam.name = 'Vaahto'; foam.frustumCulled = false; foam.renderOrder = 2; group.add(foam);
  group.visible = false;

  let next = 0, nextRing = 0, alive = 0;
  function drop(x, n, vx, vy, vn, s, t, soft) {
    const i = next; next = (next + 1) % drops;
    place.set([x, WATER_Y + 0.03, -n], i * 3); speed.set([vx, vy, -vn], i * 3);
    size[i] = s; life[i] = span[i] = t; sheet[i] = soft;
  }
  // power 0–1. forward: liikkeen suunta ja nopeus (m/s), josta osa tarttuu veteen
  function hit(x, n, h, forward, power) {
    const p = clamp(power); if (p <= 0) return;
    const sin = Math.sin(h), cos = Math.cos(h), spread = () => random() * 2 - 1;
    const throwDrop = (vs, up, along, s, t, soft) => {
      const side = spread() * vs, f = forward * along + spread() * vs * 0.55;
      drop(x + spread() * 0.09, n + spread() * 0.09, sin * f + cos * side, up, -cos * f + sin * side, s, t, soft);
    };
    for (let i = Math.round(8 + p * 62); i--;) throwDrop(0.7 + p * 2.3, (0.8 + p * 4.0) * (0.35 + random() * 0.65), 0.18 + random() * 0.38, 0.014 + random() * random() * 0.045, 0.9 + random() * 0.3, 0);
    for (let i = Math.round(1 + p * 15); i--;) throwDrop(0.4 + p * 1.5, (0.6 + p * 3.3) * (0.35 + random() * 0.65), 0.2 + random() * 0.3, 0.18 + p * (0.24 + random() * 0.34), 0.38 + p * 0.3, 1);
    const r = nextRing; nextRing = (nextRing + 1) % rings; spot[r * 4] = x; spot[r * 4 + 1] = -n; age[r] = 0; wide[r] = 0.35 + p * 0.95;
    group.visible = true; alive = 1.6;
  }
  function update(dt, daylight = 1) {
    if (!group.visible) return;
    uniforms.daylight.value = daylight;
    if ((alive -= dt) <= 0) group.visible = false;
    for (let i = 0; i < drops; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      const k = i * 3, drag = 1 - Math.min(0.9, dt * (sheet[i] ? 2.4 : 0.5));
      speed[k] *= drag; speed[k + 2] *= drag; speed[k + 1] -= 9.8 * dt;
      place[k] += speed[k] * dt; place[k + 1] += speed[k + 1] * dt; place[k + 2] += speed[k + 2] * dt;
      if (place[k + 1] < WATER_Y - 0.02 || life[i] <= 0) { life[i] = 0; look[i * 2] = look[i * 2 + 1] = 0; continue; }
      const left = life[i] / span[i];
      look[i * 2] = size[i] * (sheet[i] ? 1.7 - left * 0.9 : 1); look[i * 2 + 1] = sheet[i] ? 0.8 * Math.min(1, left * 1.6) : 0.9 * Math.min(1, left * 4);
    }
    for (let r = 0; r < rings; r++) {
      if (age[r] > 1.3) { spot[r * 4 + 3] = 0; continue; }
      age[r] += dt; const t = Math.min(1, age[r] / 1.3);
      spot[r * 4 + 2] = wide[r] * (0.3 + 0.9 * Math.sqrt(t)); spot[r * 4 + 3] = 0.6 * (1 - t);
    }
    geo.attributes.position.needsUpdate = geo.attributes.look.needsUpdate = ringGeo.attributes.spot.needsUpdate = true;
  }
  return { group, hit, update, get active() { return life.reduce((s, l) => s + (l > 0), 0); } };
}

// Kahlaavan hevosen kaviot: isku roiskauttaa eteen ja sivuille, nousu heittää kevyen suihkun.
export function hoofSplashes(splashes, horse, previousMask, mask, { x, n, h, v }, depthAt) {
  const speed = Math.abs(v), landed = previousMask & ~mask, raised = mask & ~previousMask;
  if (!(landed | raised) || speed < 0.3) return 0;
  let hits = 0;
  for (let i = 0; i < 4; i++) {
    const down = landed >> i & 1, up = raised >> i & 1;
    if (!down && !up) continue;
    const [side, ahead] = horse.hoofSpot(i), px = x + Math.cos(h) * side + Math.sin(h) * ahead, pn = n + Math.sin(h) * side - Math.cos(h) * ahead;
    const depth = depthAt(px, pn);
    if (depth < 0.02) continue;
    const power = clamp(0.10 + speed / 15) * clamp(0.35 + depth * 4) * (down ? 1 : 0.45);
    splashes.hit(px, pn, h, v, power); hits += down;
  }
  return hits;
}
