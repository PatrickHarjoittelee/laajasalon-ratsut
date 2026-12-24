// Hakee Helsingin kaupungin avoimesta datasta
//   data/vihrea.json: puurekisterin puut ja viheralueiden istutukset
//   data/rakennettu.json: rakennusten tyyppi, julkisivu, kerrokset ja vuosi sekä teiden, polkujen ja kenttien pinnat
// Käyttö: node tools/fetch-hel.mjs      (välityspalvelimen takana: NODE_USE_ENV_PROXY=1 node tools/fetch-hel.mjs)
// Aineistot: Helsingin kaupungin puurekisteri, rakennukset ja yleisten alueiden rekisteri, Helsingin kaupunki, CC BY 4.0
import { writeFileSync } from 'node:fs';
import { OLD_BBOX as BBOX, project, area, pip } from '../js/geo.js';
import { OLD_GRID as GRID, SURFACES, TYPES, encodeGrid } from '../js/built.mjs';

const WFS = 'https://kartta.hel.fi/ws/geoserver/avoindata/wfs';
async function layer(name, minimum) {
  const q = new URLSearchParams({ service: 'WFS', version: '2.0.0', request: 'GetFeature', typeNames: 'avoindata:' + name, srsName: 'EPSG:4326', outputFormat: 'application/json',
    bbox: `${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e},urn:ogc:def:crs:EPSG::4326` });
  const r = await fetch(WFS + '?' + q, { signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  const { features } = await r.json();
  if (!(features?.length >= minimum)) throw new Error(`${name}: vain ${features?.length} kohdetta, vanha tiedosto jää voimaan`);
  return features;
}
const r1 = (v) => Math.round(v * 10) / 10;
const local = ([lon, lat]) => { const p = project(lat, lon); return [r1(p.x), r1(p.n)]; };

// Lajit pelin puumalleina: 0 kuusi, 1 mänty, 2 koivu, 3 lehtipuu, 4 pieni lehtipuu
const GENUS = { Picea: 0, Abies: 0, Pseudotsuga: 0, Tsuga: 0, Thuja: 0, Juniperus: 0, TunnistamatonHAVU: 0, Pinus: 1, Larix: 1, Betula: 2,
  Sorbus: 4, Prunus: 4, Malus: 4, Crataegus: 4, Euonymus: 4, Cornus: 4, Syringa: 4, Amelanchier: 4, Magnolia: 4, Pyrus: 4, Enkianthus: 4 };
const SIZE = ['0 - 10 cm', '10 - 20 cm', '20 - 30 cm', '30 - 50 cm', '50 - 70 cm', '70 cm -'];
const BED = { 'Pensasryhmät/massaistutukset': 'pensas', 'Pensasaidanne (vapaasti kasv.)': 'pensas', 'Pensasaita (leikattu)': 'pensas', 'Dynaaminen istutusalue': 'pensas',
  Perennat: 'kukka', 'Kesäkukkaryhmät': 'kukka', 'Ryhmäruusut': 'kukka' };

const [trees, green, street, houses] = await Promise.all([layer('Puurekisteri_piste', 1000), layer('YLRE_Viherosat_alue', 1000), layer('YLRE_Katuosat_alue', 1000), layer('Rakennukset_alue_rekisteritiedot', 1000)]);
const out = { v: 1, source: 'Helsingin kaupunki: puurekisteri ja yleisten alueiden rekisteri, CC BY 4.0', trees: [], beds: [] };
for (const { geometry, properties: p } of trees) {
  const size = SIZE.indexOf(p.kokoluokka);
  if (geometry?.type === 'Point') out.trees.push([...local(geometry.coordinates), GENUS[p.suku] ?? 3, size < 0 ? 2 : size]);
}
for (const { geometry, properties: p } of green) {
  const kind = BED[p.alatyyppi];
  if (!kind || !geometry) continue;
  for (const [ring] of geometry.type === 'MultiPolygon' ? geometry.coordinates : [geometry.coordinates]) {
    const pts = ring.slice(0, -1).map(local);
    if (pts.length > 2 && Math.abs(area(pts)) > 1) out.beds.push({ kind, pts });
  }
}
writeFileSync(new URL('../data/vihrea.json', import.meta.url), JSON.stringify(out));
console.log(`puita ${out.trees.length}, istutuksia ${out.beds.length}`);

// ---- Rakennukset: yksi piste rakennuksen sisältä, peli etsii sitä vastaavan OSM-rakennuksen ----
const TYPE = { 'Vapaa-ajan rakennus': 'mokki', Sauna: 'mokki', Pukusuoja: 'mokki', Vaja: 'vaja', Varastorakennus: 'vaja', Talousrakennus: 'vaja', 'Käymälä': 'vaja', 'Muu rakennus': 'vaja',
  Autotalli: 'autotalli', Muuntamo: 'tekniikka', Pumppaamo: 'tekniikka', 'Lämpökeskus': 'tekniikka', Huoltorakennus: 'tekniikka', Parakki: 'tekniikka',
  Opetusrakennus: 'koulu', 'Päiväkoti': 'koulu', Liikerakennus: 'kauppa', 'Kauppa tai kioski': 'kauppa', Huoltoasema: 'kauppa', 'Asuin- ja liikerakennus': 'kivijalka',
  Toimistorakennus: 'toimisto', Palvelutalo: 'toimisto', Sairaala: 'toimisto', Paikoitustalo: 'halli', Tehdas: 'halli', Halli: 'halli', Pienteollisuusrakennus: 'halli', Kirkko: 'kirkko' };
const rings = (g) => (g?.type === 'MultiPolygon' ? g.coordinates : g?.type === 'Polygon' ? [g.coordinates] : []).map((p) => p.map((ring) => ring.slice(0, -1).map(local)));
function inside(pts) {
  let x = 0, n = 0; for (const q of pts) { x += q[0] / pts.length; n += q[1] / pts.length; }
  if (pip(x, n, pts)) return [r1(x), r1(n)];
  for (let i = 0; i < pts.length; i++) for (let j = i + 2; j < pts.length; j++) {
    const mx = (pts[i][0] + pts[j][0]) / 2, mn = (pts[i][1] + pts[j][1]) / 2;
    if (pip(mx, mn, pts)) return [r1(mx), r1(mn)];
  }
  return null;
}
const built = { v: 1, source: 'Helsingin kaupunki: rakennukset ja yleisten alueiden rekisteri, CC BY 4.0', houses: [], surfaces: {} };
for (const { geometry, properties: p } of houses) {
  const pts = rings(geometry)[0]?.[0], at = pts?.length > 2 && inside(pts);
  if (!at || p.tyyppi === 'Räystäs (stereo)') continue;
  const size = Math.round(Math.abs(area(pts))), floors = Math.min(20, p.i_kerrlkm || 0), use = p.c_kayttark || '';
  let type = TYPE[p.tyyppi];
  if (p.tyyppi === 'Asuinrakennus') type = /^02/.test(use) ? 'rivi' : /^03/.test(use) ? 'kerros' : use === '041' ? 'mokki' : /^01/.test(use) ? 'omakoti' : floors > 2 ? 'kerros' : 'omakoti';
  if (type === 'vaja' && size > 250) type = 'halli';
  // Julkisivu: 1 betoni, 2 tiili, 3 metalli, 4 kivi, 5 puu, 6 lasi, 7 muu (rappaus). Puuttuva arvioidaan kantavasta rakenteesta (1 betoni, 2 tiili, 3 teräs, 4 puu).
  const facade = +p.c_julkisivu || ({ 1: type === 'kerros' ? 1 : 7, 2: 2, 3: 3, 4: 5 })[p.c_rakeaine] || 0;
  built.houses.push([...at, TYPES.indexOf(type ?? 'omakoti'), facade, floors, +(p.c_valmpvm || '').slice(0, 4) || 0, size]);
}

// ---- Pinnat: 3 m ruudukko kolmessa kerroksessa ----
const SURFACE = [[/pururata|kuorikate/i, 'bark'], [/väri|maalattu/i, 'red'], [/asfaltti|valettu|Novostone/i, 'asphalt'], [/betoni|laatta|nurmikivi|reikäkivi|liuske/i, 'pavers'], [/kivillä vahvistettu nurmi|^istutusalue - nurmi/i, 'grass'],
  [/tekonurmi/i, 'turf'], [/noppa|nupu|kenttäkivi|graniitti|luonnonkivi/i, 'sett'], [/kivituhka/i, 'dust'], [/sora|murske|sepeli/i, 'gravel'], [/hiekka/i, 'sand'], [/^puu$/i, 'wood'], [/metsänpohja/i, 'dirt']];
const AREA = { Pelikenttä: 1, Leikkikenttä: 1, Koiranulkoilualue: 1, Hiekkaranta: 1, Aukiot: 1, Pysäköintialue: 1 };
const grids = { drive: new Uint8Array(GRID.w * GRID.h), foot: new Uint8Array(GRID.w * GRID.h), field: new Uint8Array(GRID.w * GRID.h) };
for (const { geometry, properties: p } of [...green, ...street]) {
  const group = p.paatyyppi, kind = p.alatyyppi || '';
  const grid = AREA[kind] ? 'field' : group === 'Ajorata' || /^Ajorata/.test(kind) ? 'drive' : group === 'Kevyt liikenne' || group === 'Silta' ? 'foot' : null;
  if (!grid || /tonttiliittymä|koroke/i.test(kind)) continue;
  const name = SURFACE.find(([re]) => re.test(p.materiaali || ''))?.[1] ?? (kind === 'Polku' ? 'dirt' : kind === 'Hiekkaranta' ? 'sand' : null);
  if (!name) continue;
  const code = SURFACES.indexOf(name);
  for (const [outer, ...holes] of rings(geometry)) {
    const mark = (x, n) => { const i = Math.floor((x - GRID.minX) / GRID.step), j = Math.floor((GRID.maxN - n) / GRID.step); if (i >= 0 && j >= 0 && i < GRID.w && j < GRID.h) grids[grid][j * GRID.w + i] = code; };
    let x0 = 1e9, x1 = -1e9, n0 = 1e9, n1 = -1e9;
    for (const [x, n] of outer) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); n0 = Math.min(n0, n); n1 = Math.max(n1, n); }
    const first = (v, o) => o + (Math.ceil((v - o) / GRID.step - 0.5) + 0.5) * GRID.step;
    for (let x = first(x0, GRID.minX); x <= x1; x += GRID.step) for (let n = first(n0, GRID.maxN); n <= n1; n += GRID.step) if (pip(x, n, outer) && !holes.some((h) => pip(x, n, h))) mark(x, n);
    // Kapeat väylät: myös reunaviivan ruudut
    if (grid !== 'field') outer.forEach((a, i) => { const b = outer[(i + 1) % outer.length], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5) || 1; for (let t = 0; t < k; t++) mark(a[0] + (b[0] - a[0]) * t / k, a[1] + (b[1] - a[1]) * t / k); });
  }
}
for (const [name, cells] of Object.entries(grids)) built.surfaces[name] = encodeGrid(cells);
writeFileSync(new URL('../data/rakennettu.json', import.meta.url), JSON.stringify(built));
console.log(`rakennuksia ${built.houses.length}, pintaruutuja ${Object.entries(grids).map(([k, c]) => `${k} ${c.reduce((t, v) => t + (v > 0), 0)}`).join(', ')}`);
