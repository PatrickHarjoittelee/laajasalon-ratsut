import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';

registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return next(new URL('../vendor/three.module.js', import.meta.url).href, context);
  if (specifier.startsWith('three/addons/')) {
    return next(new URL('../vendor/addons/' + specifier.slice('three/addons/'.length), import.meta.url).href, context);
  }
  return next(specifier, context);
}});
const { createHorse, BREEDS, encodeLook, decodeLook } = await import('../js/horse.js');

test('existing breed IDs remain stable and all breeds fit the saved and multiplayer look encoding', () => {
  assert.deepEqual(BREEDS.map(b => b.name), [
    'Suomenhevonen', 'Shetlanninponi', 'Islanninhevonen',
    'Arabianhevonen', 'Englannintäysiverinen', 'Friisiläinen', 'Vuonohevonen', 'Puoliverinen',
  ]);
  assert.ok(BREEDS.length <= 8);
  for (const [breed, b] of BREEDS.entries()) {
    const appearance = { breed, face: 3, socks: 2, body: 3, mane: 5, pat: 2 };
    const encoded = encodeLook(appearance);
    assert.ok(encoded >= 0 && encoded < 16384);
    assert.deepEqual(decodeLook(encoded), appearance);
    assert.equal(createHorse({ look: encoded, coat: '#e6c27a' }).breed, b.name);
  }
});

test('the Friesian keeps a flowing mane and four feathered fetlocks independent of coat', () => {
  const breed = BREEDS.findIndex(b => b.name === 'Friisiläinen');
  const look = encodeLook({ breed, face: 0, socks: 0, body: 0, mane: 1, pat: 0 });
  for (const coat of ['#1d1b1b', '#a8582a']) {
    const horse = createHorse({ look, coat });
    const main = horse.body.getObjectByName('Pitkä harja');
    assert.ok(main?.isMesh);
    main.geometry.computeBoundingBox();
    assert.ok(main.geometry.boundingBox.max.x - main.geometry.boundingBox.min.x > .55);
    const feathers = [];
    horse.group.traverse(o => { if (o.name === 'Vuohiskarvat') feathers.push(o); });
    assert.equal(feathers.length, 4);
    for (const mesh of feathers) {
      assert.ok(mesh.isMesh && mesh.parent.getObjectByName('Kavio'));
      mesh.geometry.computeBoundingBox();
      assert.ok(mesh.geometry.boundingBox.max.y - mesh.geometry.boundingBox.min.y > .14);
    }
  }
});
