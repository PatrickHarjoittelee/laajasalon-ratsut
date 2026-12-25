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

test('distinct collision cues work before hoof download, reuse buffers and respect mute', async () => {
  const starts=[],recording={name:'existing hoof recording'},fetched=[];
  const oldFetch=globalThis.fetch;
  class Node {
    connect(node) {return node;}
    start(...args){starts.push({buffer:this.buffer,args,rate:this.playbackRate?.value});}
  }
  class Parameter {
    value=0;
    setTargetAtTime(){}
  }
  class Audio {
    state='running';currentTime=1;sampleRate=100;
    createGain(){return Object.assign(new Node(),{gain:new Parameter()});}
    createDynamicsCompressor(){return Object.assign(new Node(),{threshold:new Parameter()});}
    createBuffer(_,len){const data=new Float32Array(len);return {getChannelData:()=>data};}
    createBufferSource(){return Object.assign(new Node(),{playbackRate:new Parameter()});}
    createBiquadFilter(){return Object.assign(new Node(),{frequency:new Parameter(),Q:new Parameter()});}
    async decodeAudioData(){return recording;}
  }
  let finishLoad;
  try {
    globalThis.fetch=path=>{fetched.push(path);return new Promise(done=>{finishLoad=done;});};
    const game=createGameAudio(Audio,()=>.5);
    game.setSettings({musicOn:false});
    assert.equal(game.impact(),false);
    await game.unlock();
    assert.equal(game.impact('person'),true);
    assert.deepEqual(fetched,['assets/kaviot.wav']);
    assert.equal(game.impact('vehicle'),true);
    assert.equal(starts.length,2);
    const [person,vehicle]=starts.map(s=>s.buffer.getChannelData(0));
    assert.equal(person.length,16800);
    assert.equal(vehicle.length,21600);
    for(const cue of [person,vehicle]){
      assert.ok(cue.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
      assert.ok(Math.abs(cue[0])<.001&&Math.abs(cue.at(-1))<.001);
      assert.ok(cue.slice(0,1200).some(x=>Math.abs(x)>.2));
    }
    assert.ok(person.slice(6000,10000).some(x=>Math.abs(x)>.2),'voiced glide follows the thump');
    finishLoad({ok:true,arrayBuffer:async()=>new ArrayBuffer(0)});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(game.impact('person'),true);
    assert.equal(starts[2].buffer,starts[0].buffer);
    for(const kind of ['person','vehicle']){
      game.setSettings({musicOn:false,effectsOn:false});
      assert.equal(game.impact(kind),false);
      game.setSettings({musicOn:false,effects:0});
      assert.equal(game.impact(kind),false);
      game.setSettings({musicOn:false,effects:1});game.setVisible(false);
      assert.equal(game.impact(kind),false);
      game.setVisible(true);
    }
    assert.equal(starts.length,3);
  } finally {globalThis.fetch=oldFetch;}
});
