// Pehmeä ohjaus: suoraan menon vyöhyke, loiva alku ja iskunvaimentimen tapainen viive.
const STRAIGHT = 0.14, CONE = 0.2, CURVE = 1.6;

// Kosketussauvan sivuliike (−1…1) ohjaukseksi. Eteen työnnettäessä peukalo saa olla noin 15° vinossa.
export function stickSteer(x, y = 0) {
  const free = STRAIGHT + CONE * Math.min(1, Math.abs(y)) * 0.65, push = (Math.min(1, Math.abs(x)) - free) / (1 - free);
  return push > 0 ? Math.sign(x) * push ** CURVE : 0;
}

// Suurin kääntymisnopeus (rad/s)
export const walkTurn = (speed) => 1.7 - Math.min(0.5, Math.abs(speed) * 0.12);
export const rideTurn = (speed) => (2 - Math.min(1.1, Math.abs(speed) / 12)) * (Math.abs(speed) > 0.3 ? 1 : 0.7);
export const DAMPING = { walk: 0.2, ride: 0.11 };         // s

// Kääntyminen kiihtyy ja hidastuu tasaisesti ilman ylilyöntiä. Tulos ei riipu ruudunpäivityksestä.
export function turnDamper() {
  let rate = 0;
  return {
    get rate() { return rate; },
    reset() { rate = 0; },
    step(target, dt, time) {
      const tau = target * rate < 0 || Math.abs(target) < Math.abs(rate) ? time * 0.6 : time;   // irrotus tottelee nopeammin
      const left = rate - target, keep = Math.exp(-dt / tau);
      rate = target + left * keep;
      if (!target && Math.abs(rate) < 0.002) rate = 0;
      return target * dt + left * tau * (1 - keep);        // kulman muutos (rad)
    },
  };
}
