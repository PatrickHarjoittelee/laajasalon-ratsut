import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => next(s === 'three' ? new URL('../vendor/three.module.js', import.meta.url).href : s, c) });
const THREE = await import('three');
const { buildBridgeLights, lampLevel, lampSpots, LIT_BRIDGES } = await import('../js/bridge-lights.js');
const { BRIDGES } = await import('../js/bridge-footprints.mjs');
const { bridgeSections } = await import('../js/bridge-profile.mjs');
const { project } = await import('../js/geo.js');
const { TRAM_ROUTES } = await import('../js/tram-routes.mjs');
const { skyState } = await import('../js/sky.mjs');
const bridges = LIT_BRIDGES.map((name) => { const b = BRIDGES.find((x) => x.name === name); return { ...b, sections: bridgeSections(b.footprint.map(([la, lo]) => { const p = project(la, lo); return [p.x, p.n]; }), () => 1, b.peak) }; });

test('valot palavat yöllä ja auringon laskiessa, eivät päivällä', () => {
  assert.equal(lampLevel(1), 0); assert.equal(lampLevel(0), 1);
  assert.ok(lampLevel(0.45) > 0.8);
  for (let d = 0; d < 1; d += 0.05) assert.ok(lampLevel(d) >= lampLevel(d + 0.05));
  const at = (iso, day) => lampLevel(skyState(new Date(iso), day).daylight);
  assert.equal(at('2026-06-21T10:00:00Z'), 0); assert.equal(at('2026-12-21T20:00:00Z'), 1); assert.equal(at('2026-12-21T20:00:00Z', true), 0);
});
test('pylväät ovat tasavälein sillan reunoilla, varret kohti kantta ja irti ratikan reitistä', () => {
  const rails = TRAM_ROUTES.flatMap((r) => r.latLon.slice(1).map((q, i) => [project(...r.latLon[i]), project(...q)]));
  const far = (x, n) => Math.min(...rails.map(([a, b]) => { const dx = b.x - a.x, dn = b.n - a.n, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (n - a.n) * dn) / (dx * dx + dn * dn || 1))); return Math.hypot(a.x + dx * t - x, a.n + dn * t - n); }));
  for (const b of bridges) {
    const spots = lampSpots(b.sections), length = b.sections.at(-1).s - b.sections[0].s;
    assert.equal(spots.length, Math.round(length / 28) * 2);
    for (const s of spots) {
      assert.ok(Math.abs(Math.hypot(s.dx, s.dn) - 1) < 1e-6 && Object.values(s).flat().every(Number.isFinite));
      assert.ok(far(s.x, s.n) > 1.8, `${b.name}: pylväs ${far(s.x, s.n).toFixed(1)} m kiskoista`);
    }
  }
});
test('valot rakentuvat kevyesti ja hehku sammuu päivällä', () => {
  const scene = new THREE.Scene(), lights = buildBridgeLights(scene, bridges), glow = scene.getObjectByName('Siltavalojen hehku');
  assert.ok(scene.children.length <= 6);
  assert.equal(glow.visible, false); lights.setDaylight(0.1); assert.equal(glow.visible, true); lights.setDaylight(1); assert.equal(glow.visible, false);
  const empty = new THREE.Scene(); buildBridgeLights(empty, []).setDaylight(0); assert.equal(empty.children.length, 0);
});
