import test from 'node:test';
import assert from 'node:assert/strict';
import { coastalLevel, createGameAudio, soundSettings, seaDistance, hoofContacts } from '../js/game-audio.mjs';

test('independent volumes and mute choices survive legacy saves', () => {
  assert.deepEqual(soundSettings(), { music: .48, effects: .72, musicOn: true, effectsOn: true });
  assert.deepEqual(soundSettings({ music: 0, effects: 2, musicOn: false }), { music: 0, effects: 1, musicOn: false, effectsOn: true });
  assert.equal(soundSettings({ effects: NaN }).effects, .72);
});
test('coastal fade respects distance and ignores inland ponds', () => {
  const sea = (x) => x > 100;
  assert.equal(seaDistance(0, 0, sea), Infinity);
  assert.equal(seaDistance(65, 0, sea), 38);
  assert.equal(coastalLevel(10), 1);
  assert.equal(coastalLevel(Infinity), 0);
  assert.ok(coastalLevel(38) > coastalLevel(76));
});
test('hoof contact follows stance, silence in the air or stopped, one landing', () => {
  assert.deepEqual(hoofContacts(0b0111, 0b0100, false, false, true), { count: 2, landing: false });
  assert.deepEqual(hoofContacts(0b0111, 0, false, false, false), { count: 0, landing: false });
  assert.deepEqual(hoofContacts(0b0111, 0, false, true, true), { count: 0, landing: false });
  assert.deepEqual(hoofContacts(0b0111, 0, true, false, true), { count: 0, landing: true });
});
test('soundless browsers can play and changing audio settings does not allocate audio', async () => {
  assert.equal(await createGameAudio(null).unlock(), false);
  class Audio { constructor() { throw new Error('must not start if muted'); } }
  const game = createGameAudio(Audio);
  game.setSettings({ musicOn: false, effectsOn: false });
  assert.equal(await game.unlock(), false);
  game.sample(.02, () => { throw new Error('no shore lookups if muted'); }, 5, {count: 1});
});
