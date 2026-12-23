// Hakee Helsingin kaupungin avoimen datan kasvillisuuden: puurekisteri ja viheralueiden istutukset -> data/vihrea.json
// Käyttö: node tools/fetch-hel.mjs      (välityspalvelimen takana: NODE_USE_ENV_PROXY=1 node tools/fetch-hel.mjs)
// Aineistot: Helsingin kaupungin puurekisteri ja yleisten alueiden rekisteri, Helsingin kaupunki, CC BY 4.0
import { writeFileSync } from 'node:fs';
import { BBOX, project, area } from '../js/geo.js';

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

const [trees, green] = await Promise.all([layer('Puurekisteri_piste', 1000), layer('YLRE_Viherosat_alue', 1000)]);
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
