// Stansvikin rantaralli: tallin kulmalta hiekkarannalle, matalikkoa niemen kärkeen, polkuja tenniskentälle ja takaisin
// kärkeen, itärannan matalikkoa venevajalle. Maali on venevajan laiturilla, jolle hypätään vedestä.
import { smoothRoute } from './xc-course.mjs';

export const SHORE_RALLY = Object.freeze({
  // Pelin koordinaatit [x, n]. Rantaosuudet kulkevat noin 3 m vesirajasta, missä vesi on alle puoli metriä syvää.
  points: [
    [-1150, -774.5], [-1170, -774.5], [-1190, -774.5], [-1208, -774.5], [-1221, -776.5], [-1229, -784], [-1228, -795], [-1218, -804.5],
    [-1206, -812.5], [-1194, -820.5], [-1180, -826], [-1166, -825.5], [-1152, -824], [-1140, -832], [-1138, -846], [-1143, -859],
    [-1151, -871], [-1156, -882], [-1153.1, -892.5], [-1147.4, -902.9], [-1140.3, -915], [-1130.4, -928.1], [-1117.4, -940.2], [-1102.7, -949.6],
    [-1088.4, -957.3], [-1074.6, -965.5], [-1061.1, -974.9], [-1048.8, -985.9], [-1038.2, -997.8], [-1027.9, -1009.1], [-1016.9, -1019.6], [-1006, -1029.6],
    [-995.9, -1038.3], [-986.5, -1045.1], [-977, -1044], [-974, -1036], [-979, -1026], [-988, -1014], [-998, -1000], [-1009, -985],
    [-1019, -968], [-1031, -953], [-1044, -938], [-1055, -926], [-1060, -912], [-1057, -898], [-1059, -882], [-1069, -863],
    [-1079, -846], [-1090, -828], [-1101, -810], [-1109, -794], [-1112, -778], [-1112, -762], [-1112, -745], [-1109, -733],
    [-1102, -725], [-1093, -723], [-1084, -728], [-1079, -740], [-1077, -758], [-1075, -775], [-1068, -794], [-1062, -814],
    [-1055, -831], [-1043, -848], [-1033, -864], [-1026, -882], [-1019, -902], [-1011, -920], [-1002, -937], [-995, -954],
    [-987, -972], [-980, -989], [-972, -1006], [-968, -1019], [-962, -1028], [-955, -1028.5], [-950, -1021], [-954.9, -1008.8],
    [-959.5, -990.5], [-964.7, -971.4], [-970.4, -951.6], [-976.7, -931.5], [-983.6, -911.4], [-991, -891.5], [-998.9, -871.7], [-1008, -851.9],
    [-1018.2, -831.9], [-1028.1, -811.5], [-1037.6, -790.9], [-1046.1, -770.5], [-1052.5, -750.5], [-1057.1, -731.2], [-1060.3, -712.8], [-1063, -695.2],
    [-1061.5, -680], [-1061, -671], [-1061, -663.4], [-1061, -650], [-1062, -640],
  ],
  // [tyyppi, x, n] kulkujärjestyksessä: gate = portti, muut esteitä (xc-course.mjs)
  marks: [
    ['gate', -1196, -774.5], ['boat', -1204, -813.5], ['gate', -1166, -825.5], ['log', -1141, -853],
    ['gate', -1150, -902], ['gate', -1118, -940], ['gate', -1075, -966], ['gate', -1028, -1009], ['gate', -977, -1044],
    ['log', -1003, -993], ['pile', -1037, -946], ['gate', -1059, -905], ['hedge', -1074, -855], ['log', -1095, -820],
    ['gate', -1093, -723], ['flowers', -1076, -767], ['log', -1059, -822], ['pile', -1029, -874], ['log', -1007, -928],
    ['gate', -962, -1028], ['gate', -960, -988], ['gate', -970, -951], ['gate', -991, -891], ['gate', -1018, -831], ['gate', -1046, -770], ['gate', -1060, -712],
    ['pier', -1061, -667.4],
  ],
  finish: [-1061, -663.4],
  finishHalf: 5,
});
// Reitti, portit ja esteet samassa muodossa kuin planCourse (xc-course.mjs)
export function planShoreRally(rally = SHORE_RALLY) {
  const route = smoothRoute(rally.points);
  const frame = (i) => { const a = route[Math.max(0, i - 2)], b = route[Math.min(route.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.n - a.n) || 1; return { ...route[i], dx: (b.x - a.x) / l, dn: (b.n - a.n) / l, at: i }; };
  let from = 0;
  // Reitti käy kahdesti samoilla seuduilla: kohta haetaan aina edellisen merkin jälkeen, enintään 200 m päästä
  const next = (x, n) => {
    let best = from;
    for (let i = from; i < Math.min(route.length, from + 200); i++) if (Math.hypot(route[i].x - x, route[i].n - n) < Math.hypot(route[best].x - x, route[best].n - n)) best = i;
    from = best + 1;
    return frame(best);
  };
  const items = rally.marks.map(([kind, x, n], k) => ({ ...next(x, n), type: kind === 'gate' ? 'gate' : 'jump', kind: kind === 'gate' ? null : kind, idx: k + 1 }));
  const end = next(...rally.finish), s = route[0];
  return { route, items, finish: { ...end, type: 'gate', idx: 0 }, start: { x: s.x, n: s.n, h: Math.atan2(route[8].x - s.x, -(route[8].n - s.n)) }, length: end.at };
}

// Hypyn korkeus maasta, kun maa hyppää äkisti (laiturin reuna): ratsun todellinen korkeus säilyy.
// Tavalliset rinteet (alle metri metrillä) seuraavat maata kuten ennenkin.
export function heldHeight(y, before, now, moved) {
  const jump = now - before;
  return Number.isFinite(jump) && Math.abs(jump) > 0.2 + Math.min(moved, 0.4) && Math.abs(jump) < 2 ? Math.max(0, y - jump) : y;
}
