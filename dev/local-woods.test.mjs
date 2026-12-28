import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { gameWorld } from '../tools/peli-maailma.mjs';
import { LOCAL_WOODS } from '../js/local-woods.mjs';
import { pip } from '../js/geo.js';
import { district } from '../js/regions.mjs';
const real=process.env.TRAIL_REAL_CANVAS==='1';
if(real){const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');globalThis.document={createElement:()=>createCanvas(1,1)};}
const {world,data}=await gameWorld();
const protectedKinds=new Set(['wetland','meadow','grassland','grass','pitch','playground','beach','allotments','farmland','construction','industrial','retail','commercial','garden','residential','cemetery','brownfield']);
const openAreas=data.green.filter(g=>protectedKinds.has(g.kind)).map(g=>{const xs=g.pts.map(p=>p[0]),ns=g.pts.map(p=>p[1]);return {...g,minX:Math.min(...xs),maxX:Math.max(...xs),minN:Math.min(...ns),maxN:Math.max(...ns)};});
const {planFlora,localTreeSpecies,PINE,SPRUCE,BIRCH,LEAF}=await import('../js/flora.js');
const free=real?world.flora.free:(x,n,r=0)=>world.onLand(x,n)&&world.walkable(x,n,Math.max(.2,r))&&
  [[x,n],[x+r,n],[x-r,n],[x,n+r],[x,n-r]].every(([px,pn])=>!Number.isFinite(world.roadHeightAt(px,pn)));
const pack=id=>JSON.parse(gunzipSync(readFileSync('data/regions/'+id+'.json.gz')));
const localFree=(x,n)=>world.walkable(x,n,.25);
const all=[];
const hidden=[];
for(const id of ['park','west','south','centre']){
  const p=pack(id);
  const input={trailForestRegion:id,trees:p.trees,green:p.green.map(i=>data.green[i]),sharedGreen:data.green,wood:p.wood.map(i=>data.wood[i])};
  const clearings=[[-1226,-732,14],[-1563.4,1128.3,11],...data.reserve.map(r=>[r.cx??-1226,r.cn??-732,14])];
  const plants=planFlora(input,p.city,{free,localFree,clearings});
  const without=planFlora({...input,trailForestRegion:null},p.city,{free,localFree,clearings});
  const keys=new Set(without.map(q=>q.join(',')));
  all.push(...plants.filter(q=>q[2]<4&&district(q[0],q[1])?.id===id&&LOCAL_WOODS.some(w=>pip(q[0],q[1],w.poly))&&!keys.has(q.join(','))));
  for(const q of plants)if(q[2]<4&&district(q[0],q[1])?.id!==id&&LOCAL_WOODS.some(w=>pip(q[0],q[1],w.poly))&&!keys.has(q.join(',')))hidden.push(q);
}
test('new trees fall on dry, road-free game ground in their correct streamed district',()=>{
  assert.equal(hidden.length,0);
  assert.ok(all.length>1500,all.length);
  for(const [x,n] of all){assert.ok(free(x,n,1.8),'tree '+[x,n]);assert.ok(world.walkable(x,n,.25),'tree within obstacle '+[x,n]);assert.ok(!openAreas.some(g=>x>=g.minX&&x<=g.maxX&&n>=g.minN&&n<=g.maxN&&pip(x,n,g.pts)),'protected area '+[x,n]);}
});
test('photo-guided woodlands include dense conifers, shoreline birches and a sparse Pyysaari',()=>{
  for(const [name,filter,species,min,ratio] of [
    ['Tullisaari',w=>w.name.startsWith('Tullisaar'),[PINE],500,.75],
    ['Kaitalahti',w=>w.name.startsWith('Kaitalahti')||w.name.includes('Hopeakaivosten'),[PINE,SPRUCE],400,.85],
    ['Stansvik',w=>w.name.startsWith('Stansvik'),[PINE],400,.75],
    ['Jollaksentien koivikko',w=>w.dominant==='birch',[BIRCH],20,.72],
    ['Jollaksen itämetsä',w=>w.name==='Jollaksen itäinen rantametsä',[PINE,SPRUCE],100,.85],
    ['Pyysaari',w=>w.name==='Pyysaari',[PINE],3,1],
    ['Yliskylä',w=>w.name.startsWith('Yliskyl'),[PINE],500,.63],
    ['Vartiosaari',w=>w.name.startsWith('Vartiosa'),[PINE,SPRUCE],4000,.86],
    ['Tammisalo',w=>w.name==='Tammisalo',[BIRCH,LEAF],200,.83],
    ['Herttoniemen kartanonpuisto',w=>w.name==='Herttoniemen kartanonpuisto',[BIRCH,LEAF],30,.80],
    ['Puuskaniemi',w=>w.name.startsWith('Puuskaniemi')||w.name.startsWith('Puuskaniemen'),[PINE],500,.75],
    ['Perä-Jollas',w=>w.name.startsWith('Perä-Joll'),[PINE],500,.75],
    ['Santahamina',w=>w.name==='Santahamina',[PINE],3000,.75]
  ]){
    const areas=LOCAL_WOODS.filter(filter),trees=all.filter(([x,n])=>areas.some(w=>pip(x,n,w.poly)));
    const expected=trees.filter(t=>species.includes(t[2]));
    console.log(name,trees.length,expected.length);
    assert.ok(trees.length>=min,name+' '+trees.length);
    assert.ok(expected.length/trees.length>=ratio,name+' species '+expected.length+'/'+trees.length);
    if(name==='Pyysaari')assert.ok(trees.length<=9,name+' '+trees.length);
  }
  assert.ok(localTreeSpecies('mixed',.2)===SPRUCE&&localTreeSpecies('mixed',.7)===PINE);
});
