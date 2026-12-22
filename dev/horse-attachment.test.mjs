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
const { createHorse, BREEDS } = await import('../js/horse.js');

test('front and rear leg attachments stay in the same part of the torso through fast gaits and jumps', () => {
  for (let look = 0; look < BREEDS.length; look++) {
    const horse = createHorse({ look });
    const legs = horse.group.children.filter(x => ['Takareisi', 'Etujalan yläosa'].includes(x.name));
    assert.equal(legs.length, 4);
    const anchors = legs.map(x => x.position.clone());
    let maximumMotion = 0;
    for (const [speed, air, vy] of [[3, 0, 0], [7, 0, 0], [13, 0, 0], [17, 0, 0], [10, 1, 6], [10, 1, 0], [10, 1, -6], [0, 0, 0]]) {
      for (let frame = 0; frame < 60; frame++) {
        horse.animate(speed, 1 / 60, air, vy);
        for (const [i, leg] of legs.entries()) {
          const inTorso = leg.position.clone().sub(horse.body.position).applyQuaternion(horse.body.quaternion.clone().invert());
          assert.ok(inTorso.distanceTo(anchors[i]) < 1e-8, `breed ${look}, speed ${speed}, vertical velocity ${vy}`);
          maximumMotion = Math.max(maximumMotion, anchors[i].distanceTo(leg.position));
          if (leg.name === 'Takareisi') assert.ok(leg.getObjectByName('Kinner').rotation.x < 0);
        }
      }
    }
    assert.ok(maximumMotion > .15);
  }
});

test('the standing hind leg is set forward beneath the croup with a more open stifle', () => {
  for (let look = 0; look < BREEDS.length; look++) {
    const horse = createHorse({ look });
    const thighs = horse.group.children.filter(x => x.name === 'Takareisi');
    for (const thigh of thighs) {
      assert.ok(Math.abs(thigh.position.z + BREEDS[look].bl * .30) < 1e-8);
      const knee = thigh.getObjectByName('Takapolvi').rotation.x;
      assert.ok(knee > 1.05 && knee < 1.30);
      const shin = thigh.getObjectByName('Kinner');
      assert.ok(shin.rotation.x < 0);
    }
  }
});
