// Run after refreshing map sources. Keep roads, shoreline, terrain and
// collision footprints shared so POI positions and saved quest IDs stay stable.
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {regions,district} from '../js/regions.mjs';
import {readWestMap,appendWest} from '../js/west-map.mjs';
import {matchHouses} from '../js/built.mjs';
const read=f=>JSON.parse(readFileSync('data/'+f));
const west=await readWestMap(f=>read('west/'+f));
const map=appendWest(read('laajasalo.json'),west);
const city=read('vihrea.json'),built=read('rakennettu.json');
const houses=matchHouses(map.buildings,built.houses);
delete built.houses;
const packs=Object.fromEntries(regions.map(({id})=>[id,{id,buildings:[],lamps:[],trees:[],green:[],wood:[],city:{beds:[],trees:[]}}]));
function pack([x,n]){
  return packs[district(x,n)?.id || 'west'];
}
map.buildings=map.buildings.map(({pts,id,mh,...meta},i)=>{
  pack(pts[0]).buildings.push([i,meta,houses.get(map.buildings[i])]);
  return {pts,id,mh};
});
for(const k of ['trees','lamps']){
  for(const p of map[k])pack(p)[k].push(p);
  map[k]=[];
}
for(const p of city.trees)pack(p).city.trees.push(p);
for(const b of city.beds)pack(b.pts[0]).city.beds.push(b);
// Terrain polygons are shared. Only send indices for planting.
map.green.forEach((g,i)=>pack(g.pts[0]).green.push(i));
map.wood.forEach((w,i)=>pack(w[0]).wood.push(i));
const revision=createHash('sha256').update(JSON.stringify([map,packs])).digest('hex').slice(0,16);
const dir=process.argv[2]||'data/regions';
mkdirSync(dir,{recursive:true});
for(const [id,p] of Object.entries(packs)){
  writeFileSync(dir+'/'+id+'.json.gz',gzipSync(JSON.stringify({...p,revision}),{level:9}));
  console.log(id,p.buildings.length);
}
const heights=Buffer.from(west.heights.buffer).toString('base64');
writeFileSync(dir+'/base.json.gz',gzipSync(JSON.stringify({map,built,land:west.land,heights,revision}),{level:9}));
