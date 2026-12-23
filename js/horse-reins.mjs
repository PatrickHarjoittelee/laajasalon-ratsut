import * as THREE from 'three';

const segments = 10;
const stride = (segments + 1) * 4;

// Both leather reins share one dynamic mesh. Endpoints are supplied in the
// torso's coordinates; every frame reuses the same buffers.
// The same strand, thicker and slacker, is the lead rope (world coordinates).
export function createReins({ color = '#432c21', half = .004, tall = .007, sag = 1 } = {}) {
  const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  const pos = new THREE.BufferAttribute(new Float32Array(stride * 2 * 3), 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  const indices = [];
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < 4; j++) {
        const a = side * stride + i * 4 + j, b = a - j + (j + 1) % 4;
        indices.push(a, b, a + 4, b, b + 4, a + 4);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', pos);
  geo.setIndex(indices);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.7, 0), 2.8);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'Ohjakset';

  function update(side, hand, bit) {
    const sign = side ? 1 : -1;
    const c1x = hand.x * .72 + bit.x * .28 + sign * .15;
    const c2x = hand.x * .29 + bit.x * .71 + sign * .13;
    const c1y = hand.y * .72 + bit.y * .28 - .07 * sag;
    const c2y = hand.y * .29 + bit.y * .71 - .085 * sag;
    const c1z = hand.z * .72 + bit.z * .28, c2z = hand.z * .29 + bit.z * .71;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, u = 1 - t, a = u*u*u, b = 3*u*u*t, c = 3*u*t*t, d = t*t*t;
      const x = a*hand.x + b*c1x + c*c2x + d*bit.x;
      const y = a*hand.y + b*c1y + c*c2y + d*bit.y;
      const z = a*hand.z + b*c1z + c*c2z + d*bit.z;
      const dx = u*u*(c1x-hand.x) + 2*u*t*(c2x-c1x) + t*t*(bit.x-c2x);
      const dz = u*u*(c1z-hand.z) + 2*u*t*(c2z-c1z) + t*t*(bit.z-c2z);
      const gap = Math.hypot(dx, dz) || 1;
      const ox = half * dz / gap, oz = -half * dx / gap;
      const j = side * stride + i * 4;
      pos.setXYZ(j, x-ox, y-tall, z-oz);
      pos.setXYZ(j+1, x+ox, y-tall, z+oz);
      pos.setXYZ(j+2, x+ox, y+tall, z+oz);
      pos.setXYZ(j+3, x-ox, y+tall, z-oz);
    }
    pos.needsUpdate = true;
  }
  return { mesh, update };
}
