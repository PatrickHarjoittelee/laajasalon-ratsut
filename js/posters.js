// Mainosplakaatit kauppojen ja kioskien edessä. Kuva piirretään vasta, kun pelaaja tulee lähelle.
import * as THREE from 'three';
import { drawPoster } from './campaigns.mjs';

const W = 1.3, H = 1.95, NEAR = 130, FAR = 220;
const board = new THREE.BoxGeometry(W + .14, H + .14, .1), leg = new THREE.BoxGeometry(.09, .95, .09), face = new THREE.PlaneGeometry(W, H);
const wood = new THREE.MeshLambertMaterial({ color: '#4b3a2c' });

export function createPosters(scene, lookOf) {
  const list = [];
  const hide = (p) => { if (!p.mesh) return; p.mesh.material.map.dispose(); p.mesh.material.dispose(); p.group.remove(p.mesh); p.mesh = null; };
  const show = (p) => {
    const canvas = document.createElement('canvas'); canvas.width = 384; canvas.height = 576;
    drawPoster(canvas.getContext('2d'), 384, 576, lookOf(p.store));
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    p.mesh = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map })); p.mesh.position.set(0, H / 2 + .45, .06); p.group.add(p.mesh);
  };
  let wait = 0;
  return {
    list,
    // (x, y, z) = maanpinta maailman koordinaateissa, turn = suunta johon plakaatti katsoo
    add(store, x, y, z, turn, lift = 0) {
      const group = new THREE.Group(), back = new THREE.Mesh(board, wood); group.name = 'Mainosplakaatti';
      back.position.y = H / 2 + .45; group.add(back);
      if (!lift) for (const s of [-1, 1]) { const l = new THREE.Mesh(leg, wood); l.position.set(s * W * .4, 0, 0); group.add(l); }
      group.position.set(x, y + lift, z); group.rotation.y = turn; group.visible = false; scene.add(group);
      list.push({ store, group, mesh: null });
    },
    update(dt, x, z) {
      if ((wait -= dt) > 0) return; wait = .5;
      for (const p of list) {
        const d = Math.hypot(p.group.position.x - x, p.group.position.z - z);
        p.group.visible = d < FAR;
        if (d < NEAR && !p.mesh) { show(p); return; }        // yksi kuva kerrallaan
        if (d > FAR) hide(p);
      }
    },
    refresh() { list.forEach(hide); wait = 0; },
  };
}
