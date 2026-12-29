// Ratsastajan kokemus: yksi yhteinen taso 1–10. Pisteet eivät koskaan vähene, eikä niitä voi ostaa.
export const LEVELS_XP = Object.freeze([0, 40, 120, 250, 440, 700, 1050, 1500, 2100, 3000]);
export const MAX_LEVEL = LEVELS_XP.length;
export const TITLES = Object.freeze(['Ensikertalainen', 'Tallilainen', 'Ravaaja', 'Laukkaaja', 'Esteratsastaja',
  'Maastoratsastaja', 'Kisaratsastaja', 'Rannikkoratsastaja', 'Kisamestari', 'Saariston mestari']);

// Jokainen taso avaa jotain näkyvää. Arvojen järjestys on osa verkkomuotoa (gear-signal.mjs): uudet vain loppuun.
export const GEAR_SLOTS = Object.freeze({
  outer: ['none', 'vest', 'quilt', 'show', 'master'], whip: ['none', 'black'], gloves: ['none', 'white'],
  legs: ['none', 'boots', 'wraps'], ears: ['none', 'navy'], rosette: ['none', 'gold'],
});
const item = (level, slot, value, icon, label) => Object.freeze({ level, slot, value, icon, label });
export const UNLOCKS = Object.freeze([
  item(2, 'legs', 'boots', '🐎', 'Valkoiset jalkasuojat'), item(3, 'whip', 'black', '🪄', 'Raippa'),
  item(4, 'outer', 'vest', '🦺', 'Turvaliivi'), item(5, 'gloves', 'white', '🧤', 'Valkoiset hanskat'),
  item(6, 'outer', 'quilt', '🧥', 'Vihreä tikkitakki'), item(7, 'ears', 'navy', '🐴', 'Hevosen korvahuppu'),
  item(8, 'legs', 'wraps', '🎗️', 'Punaiset pintelit'), item(9, 'outer', 'show', '🤵', 'Musta kisatakki'),
  item(10, 'outer', 'master', '👑', 'Mestarin punainen takki'), item(10, 'rosette', 'gold', '🏵️', 'Kultaruusuke suitsiin'),
]);

export const XP = Object.freeze({ answer: 1, subject: 10, quest: 35, place: 15, shoe: 3, race: 25, record: 10, care: 5, ride: 1, friend: 15 });
export const RIDE_METRES = 100;                          // yksi piste sadasta metristä
export const DAILY_CAP = Object.freeze({ race: 100, care: 30, ride: 30, friend: 30 });

const whole = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
export const levelOf = (xp) => LEVELS_XP.findLastIndex((need) => whole(xp?.total) >= need) + 1;
export const titleOf = (level) => TITLES[level - 1];
export function levelProgress(xp) {
  const level = levelOf(xp), from = LEVELS_XP[level - 1], to = LEVELS_XP[level];
  return { level, total: whole(xp?.total), next: to ?? null, share: to ? (whole(xp?.total) - from) / (to - from) : 1 };
}

// Ennen tasoja pelatusta saa hyvityksen siitä, mitä tallennuksessa on.
export function earnedBefore(S) {
  const done = Object.values(S?.quests?.progress || {}).filter((s) => s === 'done').length;
  return done * XP.quest + (S?.found?.length || 0) * XP.place + (S?.shoes?.length || 0) * XP.shoe
    + Object.keys(S?.quests?.best || {}).length * XP.record;
}
export function normalizeXp(raw, S) {
  if (!raw || typeof raw !== 'object') return { total: earnedBefore(S), day: '', used: {}, metres: 0 };
  const used = Object.fromEntries(Object.keys(DAILY_CAP).map((k) => [k, whole(raw.used?.[k])]));
  return { total: whole(raw.total), day: typeof raw.day === 'string' ? raw.day : '', used, metres: Math.min(RIDE_METRES, whole(raw.metres)) };
}
// Palauttaa saadut pisteet ja mahdollisen uuden tason. kind = päiväkaton nimi tai null.
export function addXp(xp, amount, day, kind = null) {
  if (day > xp.day) { xp.day = day; xp.used = {}; }      // kellon siirto taaksepäin ei avaa kattoa uudelleen
  let gain = whole(amount);
  if (kind) { gain = Math.max(0, Math.min(gain, DAILY_CAP[kind] - (xp.used[kind] || 0))); xp.used[kind] = (xp.used[kind] || 0) + gain; }
  const before = levelOf(xp);
  xp.total += gain;
  const level = levelOf(xp);
  return { gain, level: level > before ? level : null, unlocked: UNLOCKS.filter((u) => u.level > before && u.level <= level) };
}
export function addMetres(xp, metres, day) {
  xp.metres += Math.max(0, metres || 0);
  const points = Math.floor(xp.metres / RIDE_METRES);
  if (!points) return null;
  xp.metres -= points * RIDE_METRES;
  return addXp(xp, points * XP.ride, day, 'ride');
}

const cleanGear = (raw, allowed) => Object.fromEntries(Object.keys(GEAR_SLOTS).map((slot) => [slot, allowed(slot, raw?.[slot]) ? raw[slot] : 'none']));
export const normalizeGear = (raw) => cleanGear(raw, (slot, v) => GEAR_SLOTS[slot].includes(v));
export const ownGear = (raw, level) => cleanGear(raw, (slot, v) => UNLOCKS.some((u) => u.slot === slot && u.value === v && u.level <= level));

// Taito 0…1. Kokenut saa hevosesta enemmän irti, mutta rodun oma huippunopeus on aina katto.
export const skillOf = (level) => (Math.max(1, Math.min(MAX_LEVEL, level)) - 1) / (MAX_LEVEL - 1);
export const speedReach = (level) => 0.92 + 0.08 * skillOf(level);
export const energyThrift = (level) => 1 - 0.1 * skillOf(level);
export const turnBoost = (level) => 1 + 0.12 * skillOf(level);
