// Taluttaminen: hevonen kulkee löysän köyden päässä taluttajan perässä.
export const LEAD_LENGTH = 2.7;   // m hevosen keskeltä taluttajaan
export const LEAD_BREAK = 7;      // m, köysi irtoaa jos hevonen jää esteen taakse
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function leadStep(horse, leader, leaderSpeed, dt) {
  const d = Math.hypot(leader.x - horse.x, leader.n - horse.n);
  let turn = Math.atan2(leader.x - horse.x, -(leader.n - horse.n)) - horse.h;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  let want = 0, h = horse.h;
  if (d > LEAD_LENGTH) {
    h += clamp(turn, -2.8 * dt, 2.8 * dt);
    want = Math.min(6.5, (d - LEAD_LENGTH) * 2.5 + leaderSpeed * 0.9) * Math.max(0.12, Math.cos(turn));
  } else if (d < 1.7 && Math.cos(turn) > 0.7) want = -0.8;   // peruuttaa, jos taluttaja kävelee päin
  const v = horse.v + (want - horse.v) * Math.min(1, dt * 6);
  return { h, v: !want && Math.abs(v) < 0.05 ? 0 : v };
}
