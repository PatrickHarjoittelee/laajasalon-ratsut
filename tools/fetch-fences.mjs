// Helsingin kaupungin yleisten alueiden rekisteri, CC BY 4.0.
// Aitojen sijainti ja materiaaliluokka; korkeudet ovat pelin mallinnusarvioita.
import { writeFile } from 'node:fs/promises';
import { OLD_BBOX as BBOX, project } from '../js/geo.js';
const endpoint = 'https://kartta.hel.fi/ws/geoserver/avoindata/wfs';
const q = new URLSearchParams({service:'WFS',version:'2.0.0',request:'GetFeature',typeNames:'avoindata:YLRE_Katu_ja_viherosat_eiliikenne_viiva',srsName:'EPSG:4326',outputFormat:'application/json',bbox:`${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e},urn:ogc:def:crs:EPSG:4326`});
const r = await fetch(endpoint + '?' + q, {signal:AbortSignal.timeout(90000)});
if (!r.ok) throw Error(`Aidat: HTTP ${r.status}`);
const { features } = await r.json();
const types = new Set(['Aidat','Verkkoaita','Meluaita','Kaiteet']);
const fences = [];
for (const {geometry, properties:p} of features || []) {
  if (!types.has(p.alatyyppi)) continue;
  for (const points of geometry?.type === 'MultiLineString' ? geometry.coordinates : geometry?.type === 'LineString' ? [geometry.coordinates] : []) {
    const pts = points.map(([lon,lat]) => { const {x,n} = project(lat,lon); return [Math.round(x*10)/10,Math.round(n*10)/10]; });
    if (pts.length >= 2) fences.push({id:p.osan_id,type:p.alatyyppi,material:p.materiaali||'',pts});
  }
}
if(fences.length < 100) throw Error('Aitadata vajaa, vanha tiedosto jää voimaan');
await writeFile(new URL('../data/fences.json',import.meta.url),JSON.stringify({v:1,source:'Helsingin kaupunki, yleisten alueiden rekisteri (YLRE), CC BY 4.0',fences}));
console.log(`Aitoja ja kaiteita ${fences.length}`);
