import * as THREE from 'three';
import { QUESTS } from './quests.mjs';

const preferred = {
  beach: ['Laajasalon uimaranta', 'Demouimaranta'],
  stable: ['Pohjoistalli', 'Demotalli', 'Keskustalli', 'Rantatalli'],
  church: ['Laajasalon kirkko', 'Demokirkko'],
  school: ['Laajasalon peruskoulu', 'Demokoulu', 'Tahvonlahden ala-aste'],
  marina: ['Sarvastonvalkama', 'Hevossalmen venesatama', 'Demovenesatama'],
  mall: ['Kauppakeskus Saari', 'Demokauppakeskus'],
  kiosk: ['Playa Rantakiska', 'Rantakioski', 'Demokioski Keskusta'],
};
const directions = ['pohjoiseen', 'koilliseen', 'itään', 'kaakkoon', 'etelään', 'lounaaseen', 'länteen', 'luoteeseen'];

export function questBearing(anchor, point) {
  const x = point.x - anchor.x, n = point.n - anchor.n;
  return { distance: Math.round(Math.hypot(x, n) / 5) * 5, direction: directions[(Math.round(Math.atan2(x, n) / (Math.PI / 4)) + 8) % 8] };
}

export function placeQuestItems(pois, world) {
  const landmark = (cat) => pois.find((p) => p.cat === cat);
  const preferredPoi = (role) => preferred[role].map((name) => pois.find((p) => p.name === name)).find(Boolean);
  const fallback = pois.find((p) => p.type === 'stable') || pois[0];
  const anchors = {
    beach: preferredPoi('beach') || landmark('beach') || fallback,
    stable: preferredPoi('stable') || fallback,
    church: preferredPoi('church') || landmark('church') || fallback,
    school: preferredPoi('school') || landmark('school') || fallback,
    marina: preferredPoi('marina') || landmark('marina') || fallback,
    mall: preferredPoi('mall') || landmark('mall') || fallback,
    kiosk: preferredPoi('kiosk') || pois.find((p) => p.type === 'kiosk') || fallback,
    show: pois.find((p) => p.course?.id === 'poikkilaakso') || pois.find((p) => p.course?.kind === 'show') || fallback,
    woods: pois.find((p) => p.course?.id === 'tullisaari') || pois.find((p) => p.course?.kind === 'xc') || fallback,
  };
  const spots = new Map();
  for (const q of QUESTS) {
    if (q.kind === 'race') continue;
    const anchor = anchors[q.anchor];
    if (!anchor) continue;
    const [dx, dn] = q.offset;
    const candidates = [[dx, dn], [-dn, dx], [dn, -dx], [-dx, -dn], [dx * 1.65, dn * 1.65]];
    let spot = null;
    // Keep the clue close to its named landmark and away from deep water, walls and other items.
    for (const [ox, on] of candidates) {
      const p = world.findFree(anchor.x + ox, anchor.n + on, 26, 2);
      if (!p || Math.hypot(p.x - anchor.x, p.n - anchor.n) < 14) continue;
      if ([...spots.values()].some((s) => Math.hypot(p.x - s.x, p.n - s.n) < 8)) continue;
      if (!world.walkable(p.x, p.n, 2)) continue;
      spot = p; break;
    }
    spot ||= world.findFree(anchor.x + dx, anchor.n + dn, 65, 1.5) || anchor;
    const recipient = q.deliver ? anchors[q.deliver] : null;
    spots.set(q.id, { ...spot, anchor, recipient });
  }
  return spots;
}

export function makeQuestPickup(scene, makeLabel) {
  const root = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: '#ffc95e', emissive: '#553919' });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), mat);
  root.add(gem);
  const circle = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.57, 20), new THREE.MeshBasicMaterial({
    color: '#ffcf81', side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false,
  }));
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = -0.74;
  root.add(circle);
  root.visible = false;
  scene.add(root);
  let title = null;
  let previous = null;
  return {
    update(q, spot, distance, world, player, dt) {
      root.visible = !!q && !!spot && distance < 38;
      if (!root.visible) return;
      if (q.id !== previous) {
        if (title) { title.material.map?.dispose(); title.material.dispose(); root.remove(title); }
        title = makeLabel(q.icon, { accent: q.color });
        title.scale.set(1.7, 0.55, 1);
        title.position.y = 0.65;
        root.add(title);
        mat.color.set(q.color);
        previous = q.id;
      }
      root.position.set(spot.x, world.heightAt(spot.x, spot.n) + 0.82, -spot.n);
      gem.rotation.y += dt * 1.85;
      gem.position.y = Math.sin(gem.rotation.y * 1.6) * 0.10;
    },
  };
}

export function makeQuestCharm(q) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: q.color, emissive: q.color, emissiveIntensity: 0.18 });
  for (const side of [-1, 1]) {
    const charm = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), mat);
    charm.position.set(side * 0.51, 1.76, 0.16);
    charm.scale.set(0.8, 1.35, 0.8);
    g.add(charm);
  }
  return g;
}
