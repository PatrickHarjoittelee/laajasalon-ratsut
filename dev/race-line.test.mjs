import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({ resolve(specifier, context, next) {
  return specifier === 'three' ? next(new URL('../vendor/three.module.js', import.meta.url).href, context) : next(specifier, context);
}});
const { raceRoute, makeRaceLine } = await import('../js/race-line.mjs');
const near = (route, p) => Math.min(...route.map((q) => Math.hypot(q.x - p.x, q.n - p.n)));

test('lanka kulkee lähdöstä jokaisen portin kautta maaliin', () => {
  const start = { x: 0, n: 0 }, gates = [{ type: 'gate', x: 20, n: 4 }, { type: 'gate', x: 40, n: -6 }], finish = { x: 60, n: 0 };
  const route = raceRoute(start, gates, finish);
  for (const p of [start, ...gates, finish]) assert.ok(near(route, p) < 0.6);
});
test('este ylitetään kohtisuoraan kulkusuuntaan', () => {
  const fence = { type: 'fence', x: 0, n: 20, ang: 0 };
  const route = raceRoute({ x: 0, n: 0 }, [fence, { type: 'fence', x: 15, n: 20, ang: Math.PI }]);
  const i = route.findIndex((p) => p.n >= 20);
  assert.ok(Math.abs(route[i + 1].x - route[i - 1].x) < 0.3 && route[i + 1].n > route[i - 1].n);
});
test('lanka seuraa maanpintaa', () => {
  const height = (x, n) => 0.1 * x + 0.05 * n, pos = makeRaceLine(raceRoute({ x: 0, n: 0 }, [{ type: 'gate', x: 30, n: 10 }]), height).geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) { const d = pos.getY(i) - height(pos.getX(i), -pos.getZ(i)); assert.ok(d > 0.1 && d < 0.25); }
});
test('lanka kiertää talon', () => {
  const passable = (x, n) => !(x > 8 && x < 22 && n > -12 && n < 9);
  const route = raceRoute({ x: 0, n: 0 }, [{ type: 'fence', x: 35, n: 0, ang: Math.PI / 2, w: 4 }], null, passable);
  for (const p of route) assert.ok(!(p.x > 9 && p.x < 21 && p.n > -11 && p.n < 8), `${p.x},${p.n}`);
});
test('samaa estettä ei ylitetä paluumatkalla toiseen kertaan', () => {
  const f = { type: 'fence', x: 20, n: 0, ang: Math.PI / 2, w: 4 };
  const route = raceRoute({ x: 0, n: 0 }, [f, { type: 'fence', x: 0, n: 8, ang: Math.PI / 2, w: 4 }]);
  let n = 0;
  for (let i = 1; i < route.length; i++) if ((route[i].x - 20) * (route[i - 1].x - 20) <= 0 && Math.abs(route[i].n) < 2) n++;
  assert.equal(n, 1);
});
