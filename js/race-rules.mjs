// Small, renderer-independent rules shared by the race engine and its tests.
// Ohitettu portti tai este maksaa maastossa enemmän kuin oikaisulla voittaa. Kolautettu este (hit) on halvempi.
export const RACE_PENALTY = Object.freeze({ show: 2, xc: 10, hit: 3 });
export const XC_COUNTDOWN = 3;                          // s, lähtölaskenta maastokisassa
export const XC_GATE_COUNT = 15;

export function raceElapsed(startedAt, now) {
  return Math.max(0, (now - startedAt) / 1000);
}
export function correctedTime(kind, time, faults, hits = 0) {
  return time + faults * RACE_PENALTY[kind] + hits * RACE_PENALTY.hit;
}

// Return the lateral distance from the centre when the rider crosses the
// gate's plane in the intended direction, or null without a crossing.
export function forwardGateCrossing(from, to, gate) {
  const d0 = (from.x - gate.x) * gate.dx + (from.n - gate.n) * gate.dn;
  const d1 = (to.x - gate.x) * gate.dx + (to.n - gate.n) * gate.dn;
  if (d0 >= 0 || d1 < 0) return null;
  const t = -d0 / (d1 - d0);
  const x = from.x + (to.x - from.x) * t - gate.x;
  const n = from.n + (to.n - from.n) * t - gate.n;
  return Math.abs(x * -gate.dn + n * gate.dx);
}

// Far-away gate planes never count as a checkpoint just because they cross
// the player's path. A later legal crossing can leave earlier gates missed.
export function advanceCrossCountry(gates, finish, state, from, to) {
  if (state.finished) return state;
  for (let i = state.next; i < gates.length; i++) {
    const gate = gates[i];
    const distance = forwardGateCrossing(from, to, gate);
    if (distance == null || distance > gate.halfWidth * 2.6) continue;
    const passed = distance <= gate.halfWidth;
    // An off-course intersection may mark the current gate as missed, but
    // may not leap over intermediate gates without a genuine later crossing.
    if (!passed && i !== state.next) continue;
    return {
      ...state,
      next: i + 1,
      faults: state.faults + (i - state.next) + (passed ? 0 : 1),
      passed: state.passed + (passed ? 1 : 0),
    };
  }
  const distance = forwardGateCrossing(from, to, finish);
  // A lap must reach the far end of the course before riders can finish.
  // This permits missed final gates without allowing a shortcut at the start.
  if (state.next >= gates.length - 2 && distance != null && distance <= finish.halfWidth) {
    return { ...state, faults: state.faults + gates.length - state.next, next: gates.length, finished: true };
  }
  return state;
}
