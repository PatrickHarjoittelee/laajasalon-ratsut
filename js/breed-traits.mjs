// Rotujen ominaisuudet samassa järjestyksessä kuin BREEDS (horse.js).
// kmh: rodulle ominainen huippunopeus laukassa. Lähteistä pyöristetty; suomenhevonen ja vuonohevonen ovat arvioita.
// stomach (1–5): ruokavarasto vatsassa kuin akun koko, 10 kWh pykälältä
// use (1–5): energian kulutus, 400 Wh/km pykälältä (1 = vähäruokaisin). Varasto ja kulutus ovat pelitasapainoa.
const T = (kmh, stomach, use) => Object.freeze({ kmh, stomach, use });
export const TRAITS = Object.freeze([
  T(50, 4, 2),                                           // Suomenhevonen: sitkeä yleishevonen
  T(35, 1, 1),                                           // Shetlanninponi: pieni vatsa, pieni kulutus
  T(48, 3, 1),                                           // Islanninhevonen: pisin toimintamatka
  T(65, 2, 1),                                           // Arabianhevonen: kestävä matkaratsu
  T(70, 2, 5),                                           // Englannintäysiverinen: nopein ja kuluttavin
  T(45, 5, 4),                                           // Friisiläinen: iso vatsa, raskas liikkuja
  T(42, 4, 2),                                           // Vuonohevonen: vankka
  T(56, 3, 3),                                           // Puoliverinen: tasapainoinen
]);
// Same abstract game units as horses, not real motor/battery specifications.
// Speed vs range: scooter is economical, BMX balanced, e-bike fastest but thirstier.
export const VEHICLE_TRAITS = Object.freeze({
  scooter: T(45, 2, 1),
  bmx: T(50, 3, 2),
  ebike: T(60, 4, 3),
});
export const traitsOf = (breed) => (Object.hasOwn(VEHICLE_TRAITS, breed) ? VEHICLE_TRAITS[breed] : TRAITS[breed]) || TRAITS[0];
export const topKmh = (t) => t.kmh;
export const speedGrade = (t) => 1 + [38, 46, 52, 60].filter((limit) => t.kmh > limit).length;   // 1–5
export const stomachKwh = (t) => t.stomach * 10;
export const useWh = (t) => t.use * 400;
// Vauhti säätelee ruoan kulutusta: hiljaa ratsastaen sama vatsallinen riittää pidemmälle
export const GAIT_USE = Object.freeze({ walk: 0.5, trot: 0.7, canter: 1, gallop: 1.5 });
export const rangeKm = (t, gait = 'canter') => stomachKwh(t) * 1000 / (useWh(t) * GAIT_USE[gait]);

// Askellajien nopeudet (m/s): kävely, ravi, laukka, kiitolaukka
export const gaitSpeeds = (t) => { const top = topKmh(t) / 3.6; return [3, top * 0.45, top * 0.72, top]; };
const GAITS = ['walk', 'trot', 'canter', 'gallop'];
export function gaitAt(speed, t) {
  const v = Math.abs(speed), s = gaitSpeeds(t);
  return GAITS[s.findIndex((x, i) => i === 3 || v < (x + s[i + 1]) / 2)];
}

// Ruokamittari (0–100 % vatsan koosta): kuluu matkasta ja hitaasti levossakin
const IDLE_KW = 3;                                       // 30 kWh:n vatsasta kuluu levossa 10 % tunnissa
export const foodAfter = (food, dt, metres, t, gait = 'canter') => food - (metres / 1000 * useWh(t) * GAIT_USE[gait] / 1000 + IDLE_KW * dt / 3600) / stomachKwh(t) * 100;
// Annos on kilowattitunteina sama kaikille, joten isoon vatsaan sitä mahtuu enemmän (30 kWh:n vatsassa pct %)
export const mealPercent = (pct, t) => Math.round(pct * 30 / stomachKwh(t));

// Tavoiteaika lasketaan rodun huippunopeudesta, jotta palkinto on kaikilla roduilla yhtä saavutettava
const round5 = (s) => Math.round(s / 5) * 5;
// reach = ratsastajan taidon osuus kiitolaukan huipusta (experience.mjs)
export function raceTarget(quest, course, t, reach = 1) {
  if (!quest) return undefined;
  const [, , canter, top] = gaitSpeeds(t);
  return round5(course.trail ? course.length / Math.min(canter, course.targetPace) * 1.25 + 8 : course.long ? course.length / (top * reach) * (course.shore ? 1.22 : 1.15) + (course.shore ? 8 : 5) : quest.target * Math.max(1, 12.5 / canter));
}

const scale = (n) => '●'.repeat(n) + '○'.repeat(5 - n);
export const traitRows = (t, vehicle = false) => [
  ['Huippunopeus', scale(speedGrade(t)), `${topKmh(t)} km/h`],
  [vehicle ? 'Akun kapasiteetti (peli)' : 'Ruokavarasto', scale(t.stomach), `${stomachKwh(t)} kWh`],
  ['Energian kulutus', scale(t.use), `${useWh(t).toLocaleString('fi-FI')} Wh/km`],
  [vehicle ? 'Matka normaalivauhdilla' : 'Matka ravissa', '', `noin ${Math.round(rangeKm(t, 'trot'))} km`],
  [vehicle ? 'Matka Boost-tilassa' : 'Matka kiitolaukassa', '', `noin ${Math.round(rangeKm(t, 'gallop'))} km`],
];
