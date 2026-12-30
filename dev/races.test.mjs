import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceCrossCountry, correctedTime, forwardGateCrossing, raceElapsed, XC_GATE_COUNT } from '../js/race-rules.mjs';

// Resolve the game's browser import map against the same vendored Three.js.
registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return next(new URL('../vendor/three.module.js', import.meta.url).href, context);
  if (specifier.startsWith('three/addons/')) return next(new URL('../vendor/' + specifier.slice(6), import.meta.url).href, context);
  return next(specifier, context);
}});
const THREE = await import('three');
const { buildWorld } = await import('../js/world.js');
const { parse } = await import('../js/geo.js');
const { makeDemo } = await import('../js/demo.js');
const { createCourses } = await import('../js/courses.js');

// Canvas textures are not rendered in these tests. Physical terrain and
// collision still use the real buildWorld() logic and map geometry.
globalThis.document = {
  createElement: () => ({ getContext: () => new Proxy({}, { get: (_, k) => k === 'getImageData'
    ? () => ({ data: new Uint8ClampedArray(0) }) : () => {} }) }),
};

const gate = (x) => ({ x, n: 0, dx: 1, dn: 0, halfWidth: 3 });
const crossing = (x, n = 0) => [{ x: x - 1, n }, { x: x + 1, n }];
const initial = () => ({ next: 0, faults: 0, passed: 0, finished: false });

test('only forward crossings through the posts count; crossing between frames is detected', () => {
  const g = gate(10), [a, b] = crossing(10);
  assert.equal(forwardGateCrossing(a, b, g), 0);
  assert.equal(forwardGateCrossing(b, a, g), null);
  assert.equal(forwardGateCrossing({ x: 10, n: 0 }, b, g), null);
  assert.equal(forwardGateCrossing(...crossing(10, 4), g), 4);
});

test('each missed checkpoint is charged once; out-of-order bypasses are not free', () => {
  const gates = [gate(10), gate(20), gate(30), gate(40)], finish = gate(50);
  let s = initial();
  assert.equal(advanceCrossCountry(gates, finish, s, ...crossing(10, 80)), s);
  s = advanceCrossCountry(gates, finish, s, ...crossing(10, 4));
  assert.deepEqual(s, { ...initial(), next: 1, faults: 1 });
  s = advanceCrossCountry(gates, finish, s, ...crossing(30));
  assert.deepEqual(s, { ...initial(), next: 3, faults: 2, passed: 1 });
  s = advanceCrossCountry(gates, finish, s, ...crossing(40));
  s = advanceCrossCountry(gates, finish, s, ...crossing(50));
  assert.equal(s.finished, true);
  assert.equal(s.faults, 2);
  assert.equal(correctedTime('xc', 34, s.faults), 54);
  assert.equal(correctedTime('xc', 34, s.faults, 3), 63);
  assert.equal(advanceCrossCountry(gates, finish, s, ...crossing(50)), s);
});

test('finish cannot be crossed right after starting and counts unpassed final gates', () => {
  const gates = [gate(10), gate(20), gate(30), gate(40)], finish = gate(50);
  assert.equal(advanceCrossCountry(gates, finish, initial(), ...crossing(50)).finished, false);
  const s = { ...initial(), next: 2, passed: 2 };
  assert.deepEqual(advanceCrossCountry(gates, finish, s, ...crossing(50)),
    { ...s, next: 4, faults: 2, finished: true });
});

test('a rider can bypass every gate and the result includes 15 missed gates', () => {
  const gates = Array.from({ length: 15 }, (_, i) => gate((i + 1) * 10));
  const finish = gate(160);
  const state = gates.reduce((s, p) => advanceCrossCountry(gates, finish, s, ...crossing(p.x, 4)), initial());
  const done = advanceCrossCountry(gates, finish, state, ...crossing(160));
  assert.equal(done.finished, true);
  assert.equal(done.faults, 15);
  assert.equal(done.passed, 0);
  assert.equal(correctedTime('xc', 50, done.faults), 200);
});

test('raw time is based on the race clock; every fallen rail adds two seconds', () => {
  assert.equal(raceElapsed(3000, 17000), 14);
  assert.equal(correctedTime('show', 14, 3), 20);
});

const scenes = {
  demo: () => { const { main, coast } = makeDemo(); return { ...parse(main, coast), demo: true }; },
  map: () => {
    const data = JSON.parse(readFileSync(new URL('../data/laajasalo.json', import.meta.url), 'utf8'));
    const meta = JSON.parse(readFileSync(new URL('../data/elevation.json', import.meta.url), 'utf8'));
    const buffer = readFileSync(new URL('../data/elevation.bin', import.meta.url));
    data.elev = { ...meta, vals: new Int16Array(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)) };
    data.fences = JSON.parse(readFileSync(new URL('../data/fences.json', import.meta.url), 'utf8')).fences;
    return data;
  },
};

for (const [mode, load] of Object.entries(scenes)) {
  test(`all courses build in ${mode}; both cross-country paths can be ridden`, () => {
    let time = 0, result;
    const scene = new THREE.Scene();
    const data = load();
    const world = buildWorld(scene, data);
    const races = createCourses(scene, world, data, { makeLabel: () => new THREE.Object3D(), toast: () => {}, onFinish: (r) => { result = r; }, now: () => time });
    assert.equal(races.list.filter(c=>!c.trail).length, mode === 'map' ? 5 : 4);   // rantaralli vain oikealla kartalla
    for (const c of races.list) {
      const start = c.gate.getObjectByName('LÄHTÖ');
      const finish = c.group.getObjectByName('MAALI');
      assert.ok(start && finish);
      const strip = c.group.getObjectByName('Ruutulippuviiva');
      assert.ok(strip && strip.geometry.getAttribute('color').count > 0);
      assert.notEqual(start.material.map, finish.material.map);
      const end = c.finish || c.items.at(-1);
      const width = c.finish ? end.halfWidth : end.w / 2 + 0.94;
      assert.equal(finish.parent.position.x, end.x);
      assert.equal(finish.parent.position.z, -end.n);
      finish.geometry.computeBoundingBox();
      assert.ok(Math.abs(finish.geometry.boundingBox.max.x - width) < 1e-5);
      if (c.finish) {
        const axis = finish.parent.rotation.y;
        assert.ok(Math.abs(Math.cos(axis) * end.dx + Math.sin(axis) * end.dn) < 1e-5);
      } else {
        assert.equal(finish.parent.rotation.y, end.ang);
        assert.ok(finish.position.y > end.h + 3);
      }
    }
    for (const c of races.list.filter((r) => r.kind === 'xc' && !r.trail)) {
      assert.equal(!!c.long, mode === 'map');
      if (!c.long) assert.equal(c.items.length, XC_GATE_COUNT);
      assert.deepEqual(c.items.map((g) => g.idx), c.items.map((_, i) => i + 1));
      assert.equal(c.group.visible || c.line.visible, false);
      assert.ok(world.walkable(c.start.x, c.start.n));
      races.start(c);
      assert.ok(c.group.visible && c.line.visible && races.waiting);
      time += 3000;
      assert.ok(!races.waiting);
      let prev = c.start;
      result = undefined;
      // Ride each geometric segment in small increments, through each gate,
      // and then a few metres beyond the finish.
      for (const p of [...(c.long ? c.route.slice(0, c.length - 4) : c.items), c.finish, { x: c.finish.x + c.finish.dx * 4, n: c.finish.n + c.finish.dn * 4 }]) {
        const steps = Math.ceil(Math.hypot(p.x - prev.x, p.n - prev.n));
        for (let i = 1; i <= steps && races.active; i++) {
          const point = { x: prev.x + (p.x - prev.x) * i / steps, n: prev.n + (p.n - prev.n) * i / steps };
          assert.ok(c.shore ? world.rideable(point.x, point.n) : world.walkable(point.x, point.n), `${c.name}: point is not rideable ${JSON.stringify(point)}`);
          time += 140;
          races.update(0.001, point);
        }
        prev = p;
      }
      assert.equal(c.group.visible || c.line.visible, false);
      assert.equal(result?.passed, c.items.length, `${c.name} should complete; ${JSON.stringify(c.state)}`);
      assert.equal(result.faults, 0);
      assert.equal(result.penalty, 10);
      assert.equal(result.total, result.time);
    }

    const show = races.list.find((c) => c.kind === 'show');
    races.start(show);
    const f = show.fences[0];
    const rail = f.rails.at(-1), original = rail.position.clone();
    const stripes = rail.geometry.getAttribute('color');
    assert.equal(new Set(stripes.array).size > 3, true);
    const hit = () => races.collide(f.x + Math.sin(f.ang) * 2, f.n - Math.cos(f.ang) * 2, f.x - Math.sin(f.ang) * 2, f.n + Math.cos(f.ang) * 2, 0);
    assert.ok(hit()?.hit);
    assert.ok(hit()?.hit);
    assert.equal(f.down, true);
    assert.ok(rail.position.y < original.y);
    assert.equal(show.state.faults, 1);
    time += 2400;
    races.update(0.001, show.start);
    assert.equal(show.state.t, 2.4);
    assert.match(races.hud(show.start), /\+2 s/);
    races.start(show);
    assert.equal(f.down, false);
    assert.deepEqual(rail.position, original);
    assert.equal(show.state.faults, 0);
  });
}

test('LC practice finish is at the final fence and does not add a timed checkpoint', () => {
  const extraDefs = [{
    id: 'lc-test', color: '#4a8de8', center: { x: 0, n: 0 }, start: { x: 0, n: 0, h: 0 },
    fixed: [{ x: 0, n: -6, ang: 0, h: 0.8, w: 4 }],
  }];
  let result;
  const races = createCourses(new THREE.Scene(), { walkable: () => true, heightAt: () => 0 },
    { demo: true }, { extraDefs, makeLabel: () => new THREE.Object3D(), toast() {}, onFinish: r => { result = r; } });
  const practice = races.list.find(c => c.id === 'lc-test');
  assert.ok(practice.gate.getObjectByName('LÄHTÖ'));
  assert.equal(practice.group.getObjectByName('MAALI').parent.position.z, 6);
  races.start(practice);
  races.collide(0, -5, 0, -7, 1.2);
  races.update(0.01, { x: 0, n: -7 });
  assert.equal(result.passed, 1);
  assert.equal(result.faults, 0);
});
