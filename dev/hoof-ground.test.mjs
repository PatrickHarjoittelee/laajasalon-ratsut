import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHoofGround } from '../js/hoof-ground.mjs';
import { createGameAudio, HOOF_TIMBRE, HOOF_RELEASE_SECONDS } from '../js/game-audio.mjs';

const rectangle = (x0, n0, x1, n1) => [x0, 0, -n0, x0, 0, -n1, x1, 0, -n0, x1, 0, -n1];
test('footsteps follow exact road edges and the drawn top layer, with sand arenas and natural ground', () => {
  const ground = makeHoofGround((x) => x > 40 ? 'dirt' : 'grass');
  const indices = [0, 1, 2, 1, 3, 2];
  ground.addMesh(rectangle(-23, -3, 38, 3), indices, 'asphalt', 7);
  ground.addMesh(rectangle(14, -2, 17, 7), indices, 'gravel', 9);
  ground.addZone(-16, -12, -9, -5, 'dirt');
  assert.equal(ground.at(-20, 2.95), 'asphalt');
  assert.equal(ground.at(-20, 3.05), 'grass');
  assert.equal(ground.at(16, 0), 'gravel');
  assert.equal(ground.at(37.99, -2), 'asphalt');
  assert.equal(ground.at(38.01, -2), 'grass');
  assert.equal(ground.at(-10, -7), 'dirt');
  assert.equal(ground.at(41, 0), 'dirt');
});

test('road timbre rings higher than sand or grass and gravel gets more grit', () => {
  assert.ok(HOOF_TIMBRE.asphalt.pitch > HOOF_TIMBRE.dirt.pitch);
  assert.ok(HOOF_TIMBRE.asphalt.ring > HOOF_TIMBRE.grass.ring * 5);
  assert.ok(HOOF_TIMBRE.gravel.noise > HOOF_TIMBRE.asphalt.noise);
  assert.ok(HOOF_TIMBRE.dirt.pitch > HOOF_TIMBRE.grass.pitch);
});
test('releasing movement immediately fades only the hoof bus, with no new strikes until motion resumes', async () => {
  const events = [];
  class Node {
    connect(node) { return node; }
    start() { events.push(['start']); }
    stop() {}
  }
  class Parameter {
    value = 0;
    setTargetAtTime() {}
    cancelScheduledValues() {}
    setValueAtTime(value) { this.value = value; }
    exponentialRampToValueAtTime() {}
    linearRampToValueAtTime(value, t) { events.push(['fade', value, t]); }
  }
  class Audio {
    state = 'running'; currentTime = 3; sampleRate = 100;
    createGain() { return Object.assign(new Node(), { gain: new Parameter() }); }
    createDynamicsCompressor() { return Object.assign(new Node(), { threshold: new Parameter() }); }
    createBuffer() { return { getChannelData: () => new Float32Array(10) }; }
    createBufferSource() { return new Node(); }
    createOscillator() { return Object.assign(new Node(), { frequency: new Parameter() }); }
    createBiquadFilter() { return Object.assign(new Node(), { frequency: new Parameter(), Q: new Parameter() }); }
  }
  const game = createGameAudio(Audio, () => .5);
  game.setSettings({ musicOn: false });
  await game.unlock();
  let surfaces = 0;
  const coast = () => Infinity, surface = () => { surfaces++; return 'asphalt'; };
  const contact = { count: 1, landing: false };
  game.sample(.02, coast, 4, contact, surface, true);
  assert.equal(surfaces, 1);
  assert.equal(events.filter(x => x[0] === 'start').length, 3);
  events.length = 0;
  game.sample(.02, coast, 3, contact, surface, false);
  assert.deepEqual(events, [['fade', 0, 3 + HOOF_RELEASE_SECONDS]]);
  game.sample(.02, coast, 0, { count: 0, landing: true }, surface, false);
  assert.equal(events.filter(x => x[0] === 'start').length, 3);
  assert.equal(surfaces, 2);
});
