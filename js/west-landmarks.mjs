// Helsinki's building registry footprints, converted into the game's existing projection.
// SRV's published tower top elevations are metres above sea level, not building heights.
// The facades are original stylised approximations, never duplicate building footprints.
import { project, centroid } from './geo.js';
export const WEST_BUILDINGS = Object.freeze([
  { id: -794099, name: 'Majakka', lat: 60.187571, lon: 24.979805, top: 134, floors: 35, color: '#e8e5e0', kind: 'tower', pattern: 'maj' },
  { id: -876802, name: 'Loisto', lat: 60.187272, lon: 24.980878, top: 124, floors: 32, color: '#dededb', kind: 'tower', pattern: 'loi' },
  { id: -876083, name: 'Lumo One', lat: 60.187660, lon: 24.978777, top: 120, floors: 31, color: '#e3e1db', kind: 'tower', pattern: 'lum' },
  { id: -878119, name: 'Visio', lat: 60.186801, lon: 24.977783, top: 98, floors: 24, color: '#cccfcf', kind: 'tower', pattern: 'vis' },
  { id: -879858, name: 'Horisontti', lat: 60.187657, lon: 24.978106, top: 111, floors: 26, color: '#b3c3cf', kind: 'tower', pattern: 'office' },
  { id: -872803, name: 'REDI', lat: 60.186844, lon: 24.978831, color: '#b6b9b8', kind: 'mall' },
  { id: -741726, name: 'Amazonia-talo', lat: 60.1755133, lon: 24.9826815, color: '#b7bda8', kind: 'zoo', pattern: 'tropical' },
  { id: -745413, name: 'Africasia-talo', lat: 60.1755704, lon: 24.9836145, color: '#c6b89a', kind: 'zoo', pattern: 'tropical' },
  { id: -757550, name: 'Borealia-talo', lat: 60.1760143, lon: 24.9847572, color: '#c5c4ba', kind: 'zoo', pattern: 'house' },
  { id: -762682, name: 'Apinalinna', lat: 60.1740040, lon: 24.9860380, color: '#bdb3a3', kind: 'zoo', pattern: 'house' },
  { id: -747835, name: 'Ravintola Pukki', lat: 60.1746359, lon: 24.9839068, color: '#e8cf96', kind: 'zoo', pattern: 'villa' },
]);
const byId = new Map(WEST_BUILDINGS.map(s => [s.id, s]));
export function westBuilding(b) {
  const spec = byId.get(b.id);
  if (!spec || !b.pts?.length) return null;
  const {x,n} = centroid(b.pts);
  const p = project(spec.lat,spec.lon);
  return Math.hypot(x-p.x,n-p.n) < 120 ? spec : null;
}
export function westStyle(b, base, ground) {
  const s = westBuilding(b);
  if (!s) return base;
  if (s.kind === 'tower') return { ...base, west: s.pattern, type: s.pattern === 'office' ? 'toimisto' : 'kerros', year: 2020, h: Math.max(12,s.top-ground), floors: s.floors, color: s.color, wall: 'betoni', roof: 'flat', roofColor: '#56636b' };
  if (s.kind === 'mall') return { ...base, west: 'mall', type: 'kauppa', h: b.h, color:s.color, wall:'betoni', roof:'flat', roofColor:'#737d80' };
  if (s.pattern === 'villa') return { ...base, west: 'villa', type: 'omakoti', year: 1884, h: b.h, floors: 2, color:s.color, wall:'puu', roof:'gabled', slope:0.65, roofColor:'#6e4a39' };
  return { ...base, west: s.pattern, type:'koulu', h: b.h, color:s.color, wall:'rappaus', roof:'flat', roofColor:'#626d61' };
}
export function westWallCells(style, count, {front = false} = {}) {
  const p=style.west;
  if (!p || p==='villa' || p==='house') return null;
  const row=f=>Array.from({length:count},(_,i)=>f(i));
  const types={maj:['lasiseina','parveke','lasiseina','levea'],loi:['parveke','parveke','lasiseina','levea'],lum:['lasiseina','levea','lasiseina','parveke'],vis:['lasiseina','levea','levea'],office:['lasiseina'],mall:['nayteikkuna','umpi','lasiseina'],tropical:['lasiseina','lasiseina','umpi']};
  const cells=types[p];
  if (!cells) return null;
  return { ground:row(i=>front&&i===Math.floor(count/2)&&p!=='office'?'ovi':cells[i%cells.length]), upper:row(i=>cells[i%cells.length]) };
}
// A static cartographic annotation, deliberately outside quest/fast-travel POIs.
const cache=new WeakMap();
export function westLandmarkLabels(data) {
  if (!data || data.demo) return [];
  if (cache.has(data)) return cache.get(data);
  const matched=(data.buildings||[]).map(westBuilding).filter(Boolean);
  const label=(name,lat,lon,overview=false)=>({name,...project(lat,lon),overview});
  const result=matched.map(s=>label(s.name,s.lat,s.lon));
  if (matched.some(s=>s.kind==='tower')) result.push(label('Kalasatama',60.1875,24.9794,true));
  if (matched.some(s=>s.kind==='zoo')) result.push(label('Korkeasaari',60.175,24.984,true), label('Kissalaakso',60.1739560,24.9806496), label('Ravintola Karhu',60.1744139,24.9887279));
  if (data.westLoaded) result.push(label('Merihaka',60.1819,24.9578,true), label('Kulosaari',60.1855,25.008,true), label('Mustikkamaa',60.1812,24.9905,true));
  cache.set(data,result);
  return result;
}
