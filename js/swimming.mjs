// Uinti: hevosen rungosta puolet jää vedenpinnan alle.
import * as THREE from 'three';

export const SWIM_SPEED = 7.5;       // m/s, sama kuin täysi ravi
export const WATER_Y = -0.25;        // vedenpinnan korkeus

// Pehmeä siirtymä rannalta veteen ja takaisin (0 = maalla, 1 = ui)
export const sinkStep = (sink = 0, inWater, dt) => sink + ((inWater ? 1 : 0) - sink) * Math.min(1, dt * 4);
export const swimY = (groundY, bodyCenter, sink = 0) => groundY + (WATER_Y - bodyCenter - groundY) * (sink < 0.001 ? 0 : sink > 0.999 ? 1 : sink);

// Vaalea väre rungon ympärillä
export function makeWake() {
  const geo = new THREE.RingGeometry(0.82, 1, 28); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Group();
  const rings = [0, 1].map(() => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#e6f3f7', transparent: true, opacity: 0, depthWrite: false }));
    m.renderOrder = 2; mesh.add(m); return m;
  });
  mesh.name = 'Uintiväre'; mesh.visible = false;
  let t = 0;
  return {
    mesh,
    update(x, n, h, sink, speed, dt) {
      mesh.visible = sink > 0.4;
      if (!mesh.visible) return;
      t += dt * (0.35 + speed * 0.06);
      mesh.position.set(x, WATER_Y + 0.03, -n); mesh.rotation.y = h;
      rings.forEach((m, i) => {
        const k = (t + i / 2) % 1;
        m.scale.set(0.6 + k * 1.3, 1, 1.3 + k * 1.5);
        m.position.z = -k * speed * 0.12;
        m.material.opacity = 0.5 * (1 - k) * sink;
      });
    },
  };
}
