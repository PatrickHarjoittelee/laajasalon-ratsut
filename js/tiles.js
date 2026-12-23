// Jakaa koko saaren kokoiset kappaleet ruutuihin, jotta näkymän ulkopuoliset osat jäävät piirtämättä.
// Merkintä maailmaa rakennettaessa: mesh.userData.tiles = 'view' (rajaus näkymän mukaan) tai 'near' (lisäksi piiloon sumurajan takana).
import * as THREE from 'three';

export function splitIntoTiles(scene, size = 500) {
  const hidden = [], meshes = [];
  scene.traverse((o) => { if (o.isMesh && o.userData.tiles) meshes.push(o); });
  for (const mesh of meshes) {
    const groups = new Map(), geo = mesh.geometry, pos = geo.attributes.position;
    const into = (x, z) => { const k = Math.floor(x / size) + ':' + Math.floor(z / size); if (!groups.has(k)) groups.set(k, []); return groups.get(k); };
    if (mesh.isInstancedMesh) {
      const m = mesh.instanceMatrix.array;
      for (let i = 0; i < mesh.count; i++) into(m[i * 16 + 12], m[i * 16 + 14]).push(i);
    } else {
      const count = geo.index ? geo.index.count : pos.count;
      for (let i = 0; i < count; i += 3) {
        const [a, b, c] = geo.index ? [geo.index.getX(i), geo.index.getX(i + 1), geo.index.getX(i + 2)] : [i, i + 1, i + 2];
        into((pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3).push(a, b, c);
      }
    }
    for (const [k, list] of groups) {
      let part;
      if (mesh.isInstancedMesh) {
        part = new THREE.InstancedMesh(geo, mesh.material, list.length);
        const m = new THREE.Matrix4(), c = new THREE.Color();
        list.forEach((i, at) => { mesh.getMatrixAt(i, m); part.setMatrixAt(at, m); if (mesh.instanceColor) { mesh.getColorAt(i, c); part.setColorAt(at, c); } });
        part.computeBoundingSphere();
      } else {
        const g = new THREE.BufferGeometry();
        for (const name of Object.keys(geo.attributes)) g.setAttribute(name, geo.attributes[name]);   // samat kärjet, oma osoitelista
        g.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1));
        const box = new THREE.Box3(), v = new THREE.Vector3();
        for (const i of list) box.expandByPoint(v.fromBufferAttribute(pos, i));
        g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
        part = new THREE.Mesh(g, mesh.material);
      }
      part.name = mesh.name; part.castShadow = mesh.castShadow; part.receiveShadow = mesh.receiveShadow; part.renderOrder = mesh.renderOrder;
      part.position.copy(mesh.position);
      mesh.parent.add(part);
      if (mesh.userData.tiles === 'near') { const [i, j] = k.split(':').map(Number); hidden.push({ part, x: (i + 0.5) * size, z: (j + 0.5) * size }); }
    }
    mesh.parent.remove(mesh);
  }
  return {
    update(x, n, reach) { for (const t of hidden) t.part.visible = Math.hypot(t.x - x, t.z + n) < reach + size; },
  };
}
