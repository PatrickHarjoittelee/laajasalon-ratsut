// Maassa oleva kavio ei saa liukua: hevosen askel ja eteneminen kulkevat samaa vauhtia.
import test from 'node:test'; import assert from 'node:assert/strict'; import { registerHooks } from 'node:module';
registerHooks({ resolve: (id, context, next) => next(id === 'three' ? new URL('../vendor/three.module.js', import.meta.url).href : id.startsWith('three/addons/') ? new URL('../vendor/addons/' + id.slice(13), import.meta.url).href : id, context) });
const { Vector3 } = await import('three');
const { createHorse, createWalker, BREEDS, encodeLook } = await import('../js/lumi.js');
const { gaitSpeeds, traitsOf } = await import('../js/breed-traits.mjs');
const { strideAt } = await import('../js/horse-stride.mjs');
const look = (breed) => encodeLook({ breed, face: 0, socks: 0, body: 0, mane: 0 });

test('kavio pysyy maassa paikallaan joka rodulla ja askellajilla', () => {
  for (const breed of BREEDS.keys()) {
    const horse = createHorse({ look: look(breed), withRider: false }), ankles = [];
    horse.group.traverse((o) => { if (/^[FH]-?12$/.test(o.name)) ankles.push(o); });
    for (const speed of [1.2, ...gaitSpeeds(traitsOf(breed)), 2]) {
      const dt = 1 / 480, p = new Vector3(), was = []; let slip = 0, count = 0;
      for (let i = 0; i < 960; i++) {
        horse.group.position.z += speed * dt; horse.animate(speed, dt); horse.group.updateMatrixWorld(true);
        ankles.forEach((ankle, k) => {
          ankle.getWorldPosition(p);
          const level = p.y / (horse.group.scale.y * horse.group.children[0].scale.y), q = was[k];
          if (i > 400 && q && level < .1955 && q.level < .1955) { slip += Math.abs(p.z - q.z) / dt; count++; }
          was[k] = { z: p.z, level };
        });
      }
      assert.ok(count > 60, `${BREEDS[breed].name} ${speed}: maakosketuksia ${count}`);
      assert.ok(slip / count < speed * .09, `${BREEDS[breed].name} ${speed.toFixed(1)} m/s liukuu ${(slip / count).toFixed(2)} m/s`);
    }
    horse.dispose();
  }
});

test('askel pitenee ja maakosketus lyhenee vauhdin kasvaessa', () => {
  let last = null;
  for (const v of [9, 12, 16, 20]) {
    const s = strideAt('Kiitolaukka', v); assert.ok(Math.abs(s.reach * s.tempo / s.duty - v) < 1e-9); assert.ok(s.tempo < 2.7);
    if (last) assert.ok(v / s.tempo > last.length && s.duty < last.duty);
    last = { length: v / s.tempo, duty: s.duty };
  }
});

test('jokainen jalka kuuluu askelluksessa myös hitaalla ruudunpäivityksellä', () => {
  const horse = createHorse({ look: look(4), withRider: false }), speed = gaitSpeeds(traitsOf(4))[3];
  const steps = [0, 0, 0, 0]; let before = 0;
  for (let i = 0; i < 90; i++) { const mask = horse.animate(speed, 1 / 15); if (i >= 15) for (let k = 0; k < 4; k++) if (!(mask & 1 << k)) steps[k]++; before = mask; }
  const strides = strideAt('Kiitolaukka', speed / 1.07).tempo * 5;
  for (const n of steps) assert.ok(n > strides * .8, `${n} / ${strides}`);
});

test('kävelijän kyynärpää koukistuu juostessa enemmän kuin kävellessä', () => {
  const bend = (speed) => { const w = createWalker({ look: look(7) }); let sum = 0; for (let i = 0; i < 120; i++) { w.animate(speed, 1 / 60); sum -= w.group.getObjectByName('Kyynärvarsi').rotation.x; } return sum / 120; };
  assert.ok(bend(0) < .15); assert.ok(bend(1.5) > .15 && bend(1.5) < .5); assert.ok(bend(5) > .8);
});
