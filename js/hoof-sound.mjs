// Aidot kavioniskut: assets/kaviot.wav (tools/kaviot.py). Kolme laukan iskua, kustakin neljä versiota.
export const HOOF_FILE = 'assets/kaviot.wav', HOOF_SLOT = .14, HOOF_SLOTS = 12;
// Pehmeä alusta vaimentaa: matalampi toistonopeus ja yläraja (Hz), voimakkuus tasattu
export const HOOF_SURFACE = Object.freeze({
  asphalt: { rate: 1, cut: 5200, gain: 1 },
  pavers: { rate: .94, cut: 4600, gain: 1 },
  gravel: { rate: .86, cut: 3200, gain: 1.1 },
  dirt: { rate: .72, cut: 1300, gain: 1.45 },
  grass: { rate: .66, cut: 950, gain: 1.6 },
});

// Varalla, kunnes tallenne on ladattu: kavion isku laskettuna näytteeksi. Kopse on nopeasti vaimenevia puumaisia resonansseja (kavio ja alusta)
// ja kaksi kosketusta: ensin kanta, heti perään varvas. Hälyä on vain vähän ja pehmeänä.
export const STRIKE_VARIANTS = 5;
// modes: [taajuus Hz, voimakkuus, vaimeneminen s]; grit: hälyn määrä, yläraja Hz ja kesto s; toe: varpaan viive s
export const HOOF_TIMBRE = Object.freeze({
  asphalt: { modes: [[165, .40, .034], [610, .62, .020], [1020, .40, .013], [1690, .14, .007]], grit: [.05, 1500, .008], toe: .024 },
  pavers: { modes: [[155, .42, .036], [530, .64, .022], [890, .38, .014], [1480, .13, .008]], grit: [.07, 1400, .010], toe: .026 },
  gravel: { modes: [[140, .60, .038], [330, .42, .022], [610, .16, .012]], grit: [.20, 1700, .030], toe: .030 },
  dirt: { modes: [[118, .70, .046], [225, .52, .032], [390, .20, .016]], grit: [.10, 620, .022], toe: .032 },
  grass: { modes: [[105, .66, .046], [195, .52, .032], [330, .18, .016]], grit: [.09, 480, .026], toe: .034 },
});

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function hoofStrike(surface, variant, rate) {
  const m = HOOF_TIMBRE[surface] ?? HOOF_TIMBRE.grass;
  const random = seeded(variant * 977 + surface.length * 131 + 7);
  const out = new Float32Array(Math.ceil(rate * .26));
  const hit = (at, level, tune) => {
    const start = Math.round(at * rate), attack = .0016;
    const modes = m.modes.map(([f, a, d]) => [f * tune * (.96 + random() * .08), a * (.8 + random() * .4), d]);
    const [amount, cut, length] = m.grit, smooth = 1 - Math.exp(-2 * Math.PI * cut / rate);
    let low = 0, low2 = 0;
    for (let i = start; i < out.length; i++) {
      const t = (i - start) / rate, rise = Math.min(1, t / attack);
      let v = 0;
      for (const [f, a, d] of modes) v += a * Math.exp(-t / d) * Math.sin(2 * Math.PI * f * t);
      low += ((random() * 2 - 1) - low) * smooth; low2 += (low - low2) * smooth;
      out[i] += level * rise * (v + amount * 3 * low2 * Math.exp(-t / length));
    }
  };
  hit(0, 1, 1);
  hit(m.toe * (.85 + random() * .3), .42 + random() * .16, 1.09);
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const fade = Math.round(rate * .03);
  for (let i = 0; i < out.length; i++) out[i] *= (i > out.length - fade ? (out.length - i) / fade : 1) / peak;
  return out;
}
