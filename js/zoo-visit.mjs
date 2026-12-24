import { pip, project } from './geo.js';

export const ZOO_TICKET_PRICE = 15;

// Pelin portti on Paanun julkisella aukiolla. Sisäalue rajaa pelin
// nähtävyydet, ei oikeaa eläintarhaa. Julkinen läpikulku jää auki.
const PLAZA = project(60.1769741, 24.9828819);
const VISIT = project(60.17640, 24.98284);
const AREA = [
  [60.17665, 24.9788], [60.17665, 24.9838], [60.17652, 24.9854],
  [60.17629, 24.9868], [60.17598, 24.9880], [60.17587, 24.9893],
  [60.17587, 24.9924], [60.1720, 24.9924], [60.1720, 24.9780],
].map(([lat, lon]) => { const { x, n } = project(lat, lon); return [x, n]; });
const x0 = Math.min(...AREA.map(p => p[0])), x1 = Math.max(...AREA.map(p => p[0]));
const n0 = Math.min(...AREA.map(p => p[1])), n1 = Math.max(...AREA.map(p => p[1]));
const SWIM_NEAR = 42;

const hasTicket = (state) => state.korkeasaariTicket === true;
export function buyZooTicket(state) {
  if (hasTicket(state)) return 'owned';
  if (!Number.isFinite(state.coins) || state.coins < ZOO_TICKET_PRICE) return 'short';
  state.coins -= ZOO_TICKET_PRICE;
  state.korkeasaariTicket = true;
  return 'bought';
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.n - b.n);
function areaDistance(x, n) {
  if (pip(x, n, AREA)) return 0;
  let d = Infinity;
  for (let i = 0; i < AREA.length; i++) {
    const [ax, an] = AREA[i], [bx, bn] = AREA[(i + 1) % AREA.length];
    const dx = bx - ax, dn = bn - an;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (n - an) * dn) / (dx * dx + dn * dn)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, n - an - t * dn));
  }
  return d;
}

export function makeZooVisit(world) {
  const contains = (x, n) => x >= x0 && x <= x1 && n >= n0 && n <= n1 && pip(x, n, AREA) && world.onLand(x, n);
  let gate = null;
  for (const [dx, dn] of [[0, 0], [8, 0], [-8, 0], [0, 8], [16, 5], [-16, 5]]) {
    const p = world.findFree(PLAZA.x + dx, PLAZA.n + dn, 24, 1.5);
    if (p && !contains(p.x, p.n)) { gate = p; break; }
  }
  if (!gate) return null;
  const visitLand = world.findFree(VISIT.x, VISIT.n, 36, 1.5);
  if (!visitLand || !contains(visitLand.x, visitLand.n)) return null;

  let swimPermit = false, swimEntered = false;
  function clearSwimVisit() { swimPermit = swimEntered = false; }
  function landsFromSea(from, x, n, swimming) {
    return swimming && world.isSea(from.x, from.n) && world.onLand(x, n)
      && !world.isSea(x, n) && areaDistance(x, n) <= SWIM_NEAR;
  }

  return {
    gate, contains,
    boothNear: (p) => distance(p, gate) <= 16,
    boundaryNear: (p) => world.onLand(p.x, p.n) && !contains(p.x, p.n) && areaDistance(p.x, p.n) <= 14,
    hasAccess: (state) => hasTicket(state) || swimPermit,
    allows(from, x, n, state, swimming = false) {
      return !contains(x, n) || contains(from.x, from.n) || hasTicket(state) || swimPermit
        || landsFromSea(from, x, n, swimming);
    },
    moved(from, to, swimming = false) {
      const wasInside = contains(from.x, from.n), inside = contains(to.x, to.n);
      if (swimPermit && ((swimEntered && wasInside && !inside) || areaDistance(to.x, to.n) > 85)) {
        clearSwimVisit();
        return;
      }
      if (!swimPermit && landsFromSea(from, to.x, to.n, swimming)) swimPermit = true;
      if (inside && swimPermit) swimEntered = true;
    },
    travelDestination(to, state) {
      clearSwimVisit();
      return !hasTicket(state) && contains(to.x, to.n) ? gate : to;
    },
  };
}
