// Kruunusiltojen valot: valopylväät, kaiteen valonauha, valoläikät kannella sekä Kruunuvuorensillan pyloni ja köydet.
// Valot syttyvät auringon laskiessa. Kaikki on koristetta: ei todellisia valonlähteitä eikä törmäyksiä.
import * as THREE from 'three';

export const LIT_BRIDGES = Object.freeze(['Kruunuvuorensilta', 'Finkensilta', 'Merihaansilta']);
const GAP = 28, HEIGHT = 6.2, ARM = 1.1;       // m: pylväsväli, valaisimen korkeus ja varsi

// 0 = päivä, 1 = pimeä. day on taivaan päivänvalo (sky.mjs): auringonlaskussa noin 0,45.
export function lampLevel(day) {
  const t = Math.max(0, Math.min(1, (0.75 - day) / 0.4));
  return t * t * (3 - 2 * t);
}

export function lampSpots(sections, gap = GAP) {
  const out = [], first = sections[0].s, total = sections.at(-1).s - first, count = Math.max(1, Math.round(total / gap));
  for (let k = 0; k < count; k++) {
    const at = first + total * (k + 0.5) / count, i = sections.findIndex((p) => p.s >= at), p = sections[i], a = sections[Math.max(0, i - 1)], b = sections[Math.min(sections.length - 1, i + 1)];
    const run = Math.hypot(b.center[0] - a.center[0], b.center[1] - a.center[1]), along = [(b.center[0] - a.center[0]) / run, (b.y - a.y) / run, (b.center[1] - a.center[1]) / run];
    for (const side of ['left', 'right']) {
      const dx = (p.center[0] - p[side][0]) / (p.width / 2), dn = (p.center[1] - p[side][1]) / (p.width / 2);
      out.push({ x: p[side][0], n: p[side][1], y: p.y, dx, dn, along });
    }
  }
  return out;
}

const level = { value: 0 };                     // sama arvo kaikille valomateriaaleille

// Valo alhaalta ylös: muuttaa tavallisen materiaalin valaistuksi, varjostus ja sumu säilyvät
export function floodlit(material, kind) {
  const m = material.clone();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.lampLevel = level;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float litY;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 litP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          litP = instanceMatrix * litP;
        #endif
        litY = (modelMatrix * litP).y;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float litY;\nuniform float lampLevel;')
      .replace('#include <emissivemap_fragment>', kind === 'cable'
        ? 'totalEmissiveRadiance += vec3(1.0, 0.86, 0.62) * lampLevel * 0.26 * smoothstep(130.0, 20.0, litY);'
        : 'totalEmissiveRadiance += vec3(1.0, 0.80, 0.50) * lampLevel * (0.16 + 0.62 * exp(-max(litY - 14.0, 0.0) / 38.0) + 0.30 * smoothstep(95.0, 132.0, litY));');
  };
  m.customProgramCacheKey = () => 'sillan-valo-' + kind;
  return m;
}

function instances(scene, geometry, material, matrices, name) {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.name = name; mesh.userData.tiles = 'view'; mesh.computeBoundingSphere(); scene.add(mesh);
  return mesh;
}

export function buildBridgeLights(scene, bridges) {
  const posts = [], arms = [], heads = [], strips = [], pools = [], glows = [];
  const up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const bridge of bridges.filter((x) => LIT_BRIDGES.includes(x.name))) {
    const { sections } = bridge;
    for (const { x, n, y, dx, dn, along } of lampSpots(sections)) {
      const q = new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(dn, dx)), hx = x + dx * ARM, hn = n + dn * ARM;
      posts.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + HEIGHT / 2, -n), q, one));
      arms.push(new THREE.Matrix4().compose(new THREE.Vector3(x + dx * ARM * 0.55, y + HEIGHT, -n - dn * ARM * 0.55), q, one));
      heads.push(new THREE.Matrix4().compose(new THREE.Vector3(hx, y + HEIGHT - 0.07, -hn), q, one));
      glows.push([hx, y + HEIGHT - 0.12, -hn, 2.8]);
      // Läikkä myötäilee kannen kaltevuutta
      const fwd = new THREE.Vector3(along[0], along[1], -along[2]).normalize(), across = new THREE.Vector3(dx, 0, -dn), normal = new THREE.Vector3().crossVectors(fwd, across);
      if (normal.y < 0) { normal.negate(); fwd.negate(); }
      pools.push(new THREE.Matrix4().makeBasis(across, normal, fwd).setPosition(x + dx * 3.1, y + 0.05, -n - dn * 3.1));
    }
    for (let i = 1; i < sections.length; i++) for (const side of ['left', 'right']) {
      const p = sections[i - 1], r = sections[i];
      a.set(p[side][0], p.y + 1.2, -p[side][1]); b.set(r[side][0], r.y + 1.2, -r[side][1]);
      const dir = b.clone().sub(a), length = dir.length();
      strips.push(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()), new THREE.Vector3(0.06, length, 0.06)));
    }
    if (bridge.pylon) glows.push([bridge.pylon.x, bridge.pylon.top + 1, -bridge.pylon.n, 8, 1]);   // lentoestevalo
  }
  if (!posts.length) return { setDaylight() {} };

  const metal = new THREE.MeshLambertMaterial({ color: '#4a5560' });
  instances(scene, new THREE.BoxGeometry(0.13, HEIGHT, 0.13), metal, posts, 'Siltavalojen pylväät');
  instances(scene, new THREE.BoxGeometry(1.3, 0.09, 0.14), metal, arms, 'Siltavalojen varret');
  const lamp = new THREE.MeshBasicMaterial(), strip = new THREE.MeshBasicMaterial();
  instances(scene, new THREE.BoxGeometry(0.85, 0.07, 0.26), lamp, heads, 'Siltavalojen lamput');
  instances(scene, new THREE.BoxGeometry(1, 1, 1), strip, strips, 'Siltakaiteen valonauha');

  // Lisäävä hehku häipyy sumuun (tavallinen sumu värjäisi sen)
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true };
  const uniforms = () => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), lampLevel: level });
  const fade = `
    uniform float lampLevel;
    #include <common>
    #include <fog_pars_fragment>
    float haze() { return lampLevel * (1.0 - smoothstep(fogNear, fogFar, vFogDepth)); }`;
  const poolMat = new THREE.ShaderMaterial({ ...additive, uniforms: uniforms(), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: `varying vec2 at;
      #include <fog_pars_vertex>
      void main() { at = uv * 2.0 - 1.0; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec2 at; ${fade}
      void main() { float r = max(0.0, 1.0 - dot(at, at)); gl_FragColor = vec4(vec3(1.0, 0.80, 0.52) * r * r * 0.34 * haze(), 1.0); }` });
  const pool = instances(scene, new THREE.PlaneGeometry(6.2, 15).rotateX(-Math.PI / 2), poolMat, pools, 'Siltavalojen läikät');

  const dots = new THREE.BufferGeometry();
  dots.setAttribute('position', new THREE.Float32BufferAttribute(glows.flatMap((g) => g.slice(0, 3)), 3));
  dots.setAttribute('size', new THREE.Float32BufferAttribute(glows.map((g) => g[3]), 1));
  dots.setAttribute('red', new THREE.Float32BufferAttribute(glows.map((g) => g[4] || 0), 1));
  const view = new THREE.Vector2();
  const dotMat = new THREE.ShaderMaterial({ ...additive, uniforms: { ...uniforms(), viewHeight: { value: 800 } },
    vertexShader: `attribute float size; attribute float red; uniform float viewHeight; varying float isRed;
      #include <fog_pars_vertex>
      void main() { isRed = red; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(size * viewHeight * 0.5 * projectionMatrix[1][1] / max(1.0, -mvPosition.z), 2.0, viewHeight * 0.16);
      #include <fog_vertex>
      }`,
    fragmentShader: `varying float isRed; ${fade}
      void main() { float r = max(0.0, 1.0 - 2.0 * length(gl_PointCoord - 0.5)); vec3 c = mix(vec3(1.0, 0.84, 0.58), vec3(1.0, 0.28, 0.20), isRed);
        gl_FragColor = vec4(c * (r * r * 0.55 + pow(r, 8.0) * 0.6) * haze(), 1.0); }` });
  const points = new THREE.Points(dots, dotMat);
  points.name = 'Siltavalojen hehku';
  points.onBeforeRender = (renderer) => { dotMat.uniforms.viewHeight.value = renderer.getDrawingBufferSize(view).y; };
  scene.add(points);

  const offLamp = new THREE.Color('#dfe4e6'), onLamp = new THREE.Color('#fff0cc'), offStrip = new THREE.Color('#8f9a9c'), onStrip = new THREE.Color('#ffdb98');
  let last = -1;
  function setDaylight(day) {
    const v = lampLevel(day);
    if (Math.abs(v - last) < 0.002) return;
    last = level.value = v;
    lamp.color.lerpColors(offLamp, onLamp, v); strip.color.lerpColors(offStrip, onStrip, v);
    points.visible = poolMat.visible = v > 0;
  }
  setDaylight(1);
  return { setDaylight, pool };
}
