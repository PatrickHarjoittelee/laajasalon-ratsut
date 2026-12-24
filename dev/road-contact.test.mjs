import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
import { horseGroundPose, makeHoofGround, ridingSupport } from '../js/hoof-ground.mjs';

registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return next(new URL('../vendor/three.module.js', import.meta.url).href, context);
  if (specifier.startsWith('three/addons/')) return next(new URL('../vendor/' + specifier.slice(6), import.meta.url).href, context);
  return next(specifier, context);
}});

const THREE = await import('three');
const { buildWorld } = await import('../js/world.js');
const { parse } = await import('../js/geo.js');
const { makeDemo } = await import('../js/demo.js');
const { createHorse } = await import('../js/horse.js');

globalThis.document = {
  createElement: () => ({ getContext: () => new Proxy({}, { get: (_, k) => k === 'getImageData'
    ? () => ({ data: new Uint8ClampedArray(0) }) : () => {} }) }),
};

test('riding support samples the actual raised crossing triangles, not the sound category or the terrain below', () => {
  const idx = [0, 1, 2, 1, 3, 2];
  const ramp = [0, 0, 0, 0, 0, -4, 4, 4, 0, 4, 4, -4];
  const index = makeHoofGround(() => 'grass');
  index.addMesh(ramp, idx, 'asphalt', 9, .13);
  index.addMesh(ramp, idx, 'gravel', 6, .35);
  index.addZone(0, 0, 4, 4, 'dirt');
  assert.equal(index.at(2, 2), 'dirt');
  assert.ok(Math.abs(index.heightAt(2, 2) - 2.35) < 1e-8);
  assert.equal(index.heightAt(4.01, 2), -Infinity);
  const world = { heightAt: () => .5, roadHeightAt: index.heightAt };
  assert.equal(ridingSupport(world, 4.01, 2), .55);
  const pose = horseGroundPose(world, 2, 2, Math.PI / 2, .5);
  assert.ok(Math.abs(pose.at(0, 1) - 1) < 1e-8);
  assert.ok(Math.abs(pose.at(1, 0)) < 1e-8);
});

const realMap = () => {
  const data = JSON.parse(readFileSync(new URL('../data/laajasalo.json', import.meta.url), 'utf8'));
  const elevation = JSON.parse(readFileSync(new URL('../data/elevation.json', import.meta.url), 'utf8'));
  const bytes = readFileSync(new URL('../data/elevation.bin', import.meta.url));
  data.elev = { ...elevation, vals: new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)) };
  return data;
};

for (const [label, map, x, n] of [
  ['Jollas real-map uphill asphalt', realMap, 696.2, -534.3],
  ['demo asphalt', () => { const { main, coast } = makeDemo(); return { ...parse(main, coast), demo: true }; }, -20, -63],
]) {
  test(label + ': a planted hoof clears the visible road', () => {
    const scene = new THREE.Scene();
    const world = buildWorld(scene, map());
    if (label.startsWith('Jollas')) {
      const poles = scene.children.find(m => m.name === 'Ajotien valaisinpylväät');
      const walkers = scene.children.find(m => m.name === 'Kävelytien valaisimet');
      assert.ok(poles?.count > 20 && walkers?.count > 20);
      assert.equal(scene.children.find(m => m.name === 'Ajotien LED-linssit').count, poles.count);
      poles.geometry.computeBoundingBox();
      assert.ok(poles.geometry.boundingBox.max.y > 8);
    }
    assert.equal(world.hoofSurface(x, n), 'asphalt');
    const road = scene.children.filter(g => g.name.includes('Tie:') && g.name.includes('asphalt'));
    scene.updateMatrixWorld(true);
    function renderedRoadAt(x, n) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 100, -n), new THREE.Vector3(0, -1, 0));
      return ray.intersectObjects(road, false)[0]?.point.y;
    }
    const horse = createHorse();
    const hooves = [];
    horse.group.traverse(g => { if (g.name === 'Kavio') hooves.push(g); });
    const soles = () => hooves.map(g => g.localToWorld(new THREE.Vector3(0, -.145, .01)));
    const roadGap = p => renderedRoadAt(p.x, -p.z) - p.y;
    horse.group.position.set(x, world.heightAt(x, n) + .05, -n);
    horse.group.updateMatrixWorld(true);
    assert.ok(Math.max(...soles().map(roadGap)) > .07, 'old terrain-only placement must reproduce sinking');

    const pose = horseGroundPose(world, x, n, 0, horse.group.scale.x);
    horse.group.position.y = pose.y;
    horse.animate(0, .016, 0, 0, pose.at);
    horse.group.updateMatrixWorld(true);
    for (const p of soles()) {
      assert.ok(Math.abs(world.roadHeightAt(p.x, -p.z) - renderedRoadAt(p.x, -p.z)) < 1e-6);
      const gap = roadGap(p);
      assert.ok(gap <= 0 && gap > -.24, `standing hoof distance to rendered asphalt: ${gap}`);
    }

    for (let frame = 0; frame < 60; frame++) {
      const lifted = horse.animate(7, 1 / 60, 0, 0, pose.at);
      horse.group.updateMatrixWorld(true);
      for (const [i, p] of soles().entries()) {
        if (lifted & 1 << i) continue;
        assert.ok(p.y + .006 >= world.roadHeightAt(p.x, -p.z), 'trotting hoof intersects the road');
      }
    }
  });
}
