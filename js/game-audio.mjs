import { IMPACT_RATE, impactSamples } from './impact-sound.mjs';
import { hoofStrike, STRIKE_VARIANTS, HOOF_FILE, HOOF_SLOT, HOOF_SLOTS, HOOF_SURFACE } from './hoof-sound.mjs';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function soundSettings(saved) {
  const volume = (v, fallback) => typeof v === 'number' && Number.isFinite(v) ? clamp(v) : fallback;
  return { music: volume(saved?.music, .48), effects: volume(saved?.effects, .72), musicOn: saved?.musicOn !== false, effectsOn: saved?.effectsOn !== false };
}
export function coastalLevel(distance) {
  const t = clamp((95 - distance) / 80);
  return t * t * (3 - 2 * t);
}
// Probe the mapped sea (not inland ponds) in eight directions, only periodically.
const bearings = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
export function seaDistance(x, n, isSea) {
  for (const radius of [10, 22, 38, 58, 76, 96]) {
    if (bearings.some(([dx, dn]) => isSea(x + dx * radius, n + dn * radius))) return radius;
  }
  return Infinity;
}
export function hoofContacts(previousMask, footMask, wasAirborne, airborne, moving) {
  if (airborne) return { count: 0, landing: false };
  if (wasAirborne) return { count: 0, landing: true };
  const landingFeet = moving ? previousMask & ~footMask & 15 : 0;
  let count = 0;
  for (let i = 0; i < 4; i++) count += (landingFeet >> i) & 1;
  return { count, landing: false };
}

export const HOOF_RELEASE_SECONDS = .012;
const melody = [
  [0, 67, .30], [.30, 72, .35], [.64, 76, .27], [.93, 79, .46],
  [1.50, 77, .23], [1.75, 74, .29], [2.05, 72, .68],
  [0, 48, .70, .31], [.74, 55, .50, .25], [1.46, 53, .42, .27], [2.04, 48, .64, .30],
];

export function createGameAudio(Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext, random = Math.random) {
  let ctx, musicBus, fx, hoofBus, hoofActive = false, surf, lfo, noise, surfSource, compressor;
  let settings = soundSettings();
  let introPlayed = false, environmentT = 0, birdT = 2.8, gullT = 2.2, coast = 0;
  let busy, visible = true;
  const gainTo = (node, value, smooth = .04) => node.gain.setTargetAtTime(value, ctx.currentTime, smooth);
  function levels() {
    if (!ctx) return;
    gainTo(musicBus, visible && settings.musicOn ? settings.music : 0);
    gainTo(fx, visible && settings.effectsOn ? settings.effects : 0);
  }
  function init() {
    ctx = new Audio();
    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(compressor);
    fx = ctx.createGain(); fx.gain.value = 0; fx.connect(compressor);
    hoofBus = ctx.createGain(); hoofBus.gain.value = 0; hoofBus.connect(fx);
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
    levels();
    void loadHooves();
  }
  function tone(bus, t, length, start, end, peak, type = 'sine', attack = .025, drift = 0) {
    const o = ctx.createOscillator(), envelope = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(start, t);
    if (drift) o.frequency.exponentialRampToValueAtTime(drift, t + length * .43);
    o.frequency.exponentialRampToValueAtTime(end, t + length);
    envelope.gain.setValueAtTime(.0001, t);
    envelope.gain.exponentialRampToValueAtTime(peak, t + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, t + length);
    o.connect(envelope).connect(bus);
    o.start(t); o.stop(t + length + .01);
  }
  function intro() {
    if (introPlayed || !settings.musicOn || settings.music === 0 || !visible) return;
    introPlayed = true;
    const start = ctx.currentTime + .075;
    for (const [offset, note, duration, mix = 1] of melody) {
      const hz = 440 * 2 ** ((note - 69) / 12);
      tone(musicBus, start + offset, duration + .20, hz, hz * .998, .17 * mix, 'triangle', .016);
      if (mix === 1) tone(musicBus, start + offset, .16, hz * 2, hz * 2, .025, 'sine', .009);
    }
  }
  async function unlock() {
    if (!Audio || !visible || ((!settings.musicOn || !settings.music) && (!settings.effectsOn || !settings.effects))) return false;
    if (busy) return busy;
    try {
      if (!ctx) init();
      if (ctx.state === 'running') { intro(); return true; }
      // resume() is called synchronously inside a real click/touch/key handler.
      busy = ctx.resume().then(() => { if (ctx.state === 'running') intro(); return ctx.state === 'running'; }).catch(() => false).finally(() => { busy = null; });
      return busy;
    } catch { return false; }
  }
  function surfOn() {
    const source = ctx.createBufferSource(), low = ctx.createBiquadFilter(), high = ctx.createBiquadFilter();
    const swells = ctx.createGain(), depth = ctx.createGain();
    surf = ctx.createGain(); surf.gain.value = 0;
    source.buffer = noise; source.loop = true; surfSource = source;
    low.type = 'lowpass'; low.frequency.value = 960; low.Q.value = .52;
    high.type = 'highpass'; high.frequency.value = 110; high.Q.value = .55;
    swells.gain.value = .60; depth.gain.value = .34;
    lfo = ctx.createOscillator(); lfo.frequency.value = .19; lfo.connect(depth).connect(swells.gain);
    source.connect(low).connect(high).connect(swells).connect(surf).connect(fx);
    source.start(); lfo.start();
  }
  function surfOff() {
    if (!surf) return;
    gainTo(surf, 0, .22);
    const stop = ctx.currentTime + 1.15;
    surfSource.stop(stop); lfo.stop(stop); surf = null;
  }
  let quietSurfT = 0;
  function setHooves(active) {
    if (!hoofBus || hoofActive === active) return;
    hoofActive = active;
    const t = ctx.currentTime;
    hoofBus.gain.cancelScheduledValues(t);
    hoofBus.gain.setValueAtTime(active ? 1 : hoofBus.gain.value, t);
    if (!active) hoofBus.gain.linearRampToValueAtTime(0, t + HOOF_RELEASE_SECONDS);
  }
  // Aidot iskut haetaan vasta, kun äänet ovat käytössä
  let recording = null;
  async function loadHooves() {
    if (!ctx.decodeAudioData || !globalThis.fetch) return;
    try {
      const res = await fetch(HOOF_FILE);
      if (res.ok) recording = await ctx.decodeAudioData(await res.arrayBuffer());
    } catch { /* laskettu isku jää käyttöön */ }
  }
  let slot = 0, beat = 0;
  function recordedHoof(t, level, landing, surface, bus) {
    const m = HOOF_SURFACE[surface] ?? HOOF_SURFACE.grass;
    beat = (beat + 1) % 3;                               // tallenteen iskut samassa järjestyksessä kuin aidossa askeleessa
    slot = beat * (HOOF_SLOTS / 3) + Math.floor(random() * (HOOF_SLOTS / 3));
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
    source.buffer = recording;
    source.playbackRate.value = m.rate * (.95 + random() * .1) * (landing ? .85 : 1);
    filter.type = 'lowpass'; filter.frequency.value = m.cut; filter.Q.value = .5;
    g.gain.value = level * m.gain;
    source.connect(filter).connect(g).connect(bus);
    source.start(t, slot * HOOF_SLOT, HOOF_SLOT);
  }
  // Kopse: valmiiksi laskettu isku alustan mukaan, ei kohinaa rytmissä (kuulosti virvelirummulta)
  const strikes = new Map();
  let lastStrike = -1, lastVariant = 0;
  function strike(surface, variant) {
    const id = surface + variant;
    if (!strikes.has(id)) {
      const data = hoofStrike(surface, variant, ctx.sampleRate), buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buffer.getChannelData(0).set(data);
      strikes.set(id, buffer);
    }
    return strikes.get(id);
  }
  // Loiskahdus: pehmeä kohinapurkaus, jonka sävy laskee. Vauhti tekee siitä kirkkaamman ja pidemmän.
  function splash(t, power, bus) {
    for (const [delay, from, to, length, level] of [[0, 1500 + power * 1500, 420, .16 + power * .16, .34], [.03, 4200, 2300, .10 + power * .22, .10]]) {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain(), start = t + delay;
      source.buffer = noise; source.playbackRate.value = .85 + random() * .3;
      filter.type = 'bandpass'; filter.Q.value = .7;
      filter.frequency.setValueAtTime(from, start); filter.frequency.exponentialRampToValueAtTime(to, start + length);
      g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(level * (.35 + power * .65), start + .012); g.gain.exponentialRampToValueAtTime(.001, start + length);
      source.connect(filter).connect(g).connect(bus);
      source.start(start, random() * 2); source.stop(start + length + .02);
    }
  }
  function hoof(t, count, landing, speed, surface) {
    if (surface === 'water') { splash(t, landing ? 1 : clamp(.15 + speed / 15), fx); return; }
    // Nopeassa askelsarjassa ensimmäinen isku painottuu ja muut jäävät kevyemmiksi
    const accent = t - lastStrike < .11 ? .6 : 1, bus = landing ? fx : hoofBus;
    lastStrike = t;
    const level = (landing ? .62 : (.32 + .06 * clamp(speed / 20)) * accent) * (.86 + random() * .28);
    if (recording) {
      recordedHoof(t, level, landing, surface, bus);
      // Ravissa kaksi jalkaa osuu maahan lähes yhtä aikaa
      if (count > 1 || landing) recordedHoof(t + .014 + random() * .016, level * .6, landing, surface, bus);
      return;
    }
    lastVariant = (lastVariant + 1 + Math.floor(random() * (STRIKE_VARIANTS - 1))) % STRIKE_VARIANTS;   // ei samaa kahdesti peräkkäin
    const source = ctx.createBufferSource(), g = ctx.createGain();
    source.buffer = strike(surface, lastVariant);
    source.playbackRate.value = (.95 + random() * .1) * (landing ? .82 : 1);
    g.gain.value = level;
    source.connect(g).connect(bus);
    source.start(t);
  }
  function bird(t) {
    const pitch = 1640 + random() * 760, repeats = 2 + Math.floor(random() * 3);
    for (let i = 0; i < repeats; i++) {
      const p = pitch * (.92 + random() * .26);
      tone(fx, t + i * .135, .12 + random() * .065, p, p * .91, .095, 'sine', .019, p * 1.32);
    }
  }
  function gull(t, level) {
    const p = 530 + random() * 140;
    for (let j = 0; j < 2; j++) {
      const start = t + j * .34, pitch = p * (1 - j * .10);
      tone(fx, start, .32, pitch, pitch * .73, .12 * level, 'triangle', .048, pitch * 1.37);
      tone(fx, start + .013, .26, pitch * 2.0, pitch * 1.41, .033 * level, 'sine', .035, pitch * 2.6);
    }
  }
  const impacts = new Map();
  return {
    unlock,
    impact(kind='person') {
      if (!visible || ctx?.state !== 'running' || !settings.effectsOn || !settings.effects) return false;
      if (!impacts.has(kind)) {
        const samples=impactSamples(kind);
        const buffer=ctx.createBuffer(1,samples.length,IMPACT_RATE);
        buffer.getChannelData(0).set(samples);
        impacts.set(kind,buffer);
      }
      const source=ctx.createBufferSource(), gain=ctx.createGain();
      source.buffer=impacts.get(kind);
      source.playbackRate.value=.94+.12*random();
      gain.gain.value=kind==='vehicle'?.74:.93;
      source.connect(gain).connect(fx);
      source.start(ctx.currentTime+.005);
      return true;
    },
    setSettings(value) { settings = soundSettings(value); levels(); if (!settings.effectsOn || !settings.effects) setHooves(false); },
    setVisible(value) { visible = value; levels(); if (!value) { setHooves(false); surfOff(); } environmentT = 0; },
    sample(dt, distanceToSea, speed, contact, surface = () => 'grass', moving = speed > .4) {
      if (!visible || ctx?.state !== 'running') return;
      if (!settings.effectsOn || !settings.effects) { surfOff(); environmentT = 0; return; }
      const t = ctx.currentTime + .005;
      setHooves(moving);
      if ((moving && contact.count) || contact.landing) hoof(t, contact.count, contact.landing, speed, surface());
      environmentT -= dt;
      if (environmentT <= 0) {
        environmentT = .27;
        coast = coastalLevel(distanceToSea());
        if (coast > 0) {
          quietSurfT = 0;
          if (!surf) surfOn();
          gainTo(surf, coast * .36, .44);
        } else if (surf) {
          gainTo(surf, 0, .44);
          quietSurfT += .27;
          if (quietSurfT > 2) surfOff();
        }
      }
      birdT -= dt;
      if (birdT <= 0) { bird(t); birdT = 7 + random() * 13; }
      if (coast > .15) {
        gullT -= dt;
        if (gullT <= 0) { gull(t, coast); gullT = 10 + random() * 14; }
      }
    },
  };
}
