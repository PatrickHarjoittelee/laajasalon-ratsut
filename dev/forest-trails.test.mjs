import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { gameWorld } from '../tools/peli-maailma.mjs';
import { FOREST_TRAILS, markTrailRoads } from '../js/forest-trails.mjs';
import { pip } from '../js/geo.js';
import { district } from '../js/regions.mjs';
import { raceQuest, recordQuestRace, normalizeQuests } from '../js/quests.mjs';
import { raceTarget,TRAITS,gaitSpeeds } from '../js/breed-traits.mjs';
const realCanvas=process.env.TRAIL_REAL_CANVAS==='1';
if(realCanvas){const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');globalThis.document={createElement:()=>createCanvas(1,1)};}
const { THREE,scene,world,data }=await gameWorld();
// The portable fixture's Canvas is intentionally blue everywhere. Test
// actual land, collisions and road support independently of that stub;
// optional local raster run checks the production flora.free predicate.
const free=realCanvas?world.flora.free:(x,n,r=0)=>world.onLand(x,n)&&world.walkable(x,n,Math.max(.2,r))&&
  [[x,n],[x+r,n],[x-r,n],[x,n+r],[x,n-r]].every(([px,pn])=>!Number.isFinite(world.roadHeightAt(px,pn)));
const {createCourses}=await import('../js/courses.js');
const {planFlora,PINE,SPRUCE}=await import('../js/flora.js');
const pack=id=>JSON.parse(gunzipSync(readFileSync('data/regions/'+id+'.json.gz')));
let now=0,result;
const races=createCourses(scene,world,data,{makeLabel:()=>new THREE.Object3D(),toast(){},onFinish:r=>result=r,now:()=>now});

test('both mapped trail routes build in the regional gameplay world and pay rewards after a full lap',()=>{
  for(const trail of FOREST_TRAILS){
    const c=races.list.find(r=>r.id===trail.id);
    assert.ok(c?.trail && c.long,trail.name);
    assert.equal(c.items.length,15);assert.equal(c.fences.length,0);
    assert.ok(c.length>600&&c.length<2150,c.name+' '+c.length);
    assert.ok(world.walkable(c.start.x,c.start.n,.9));
    for(const p of c.route)assert.ok(world.onLand(p.x,p.n)&&world.walkable(p.x,p.n,.9),c.name+' '+JSON.stringify(p));
    for(const p of [...c.items,c.finish])for(const s of [-1,1])assert.ok(world.walkable(p.x-s*p.dn*p.halfWidth,p.n+s*p.dx*p.halfWidth,.2));
    assert.ok(races.start(c)); now+=3000;
    result=null;
    for(const p of c.route){now+=1000/c.speedCap;races.update(0,p);if(result)break;}
    assert.ok(result,c.name+' never finished: '+JSON.stringify(c.state));
    assert.equal(result.faults,0,c.name);assert.equal(result.passed,15);
    const q=raceQuest(c.id),saved=normalizeQuests();
    for(const t of TRAITS) assert.ok(raceTarget(q,c,t)>c.length/Math.min(gaitSpeeds(t)[2],c.speedCap));
    assert.ok(recordQuestRace(saved,c.id,result.total,raceTarget(q,c,TRAITS[4])).reward>0);
    assert.equal(normalizeQuests(saved).best[c.id],result.total);
    assert.equal(c.group.visible,false);
    const supported=c.route.filter(p=>Number.isFinite(world.roadHeightAt(p.x,p.n))).length;
    assert.ok(supported/c.route.length>.97,c.name+' road support '+supported);
  }
});
test('bark overrides are aligned with original map roads and do not alter unrelated roads',()=>{
  const marked=markTrailRoads(data.roads);
  const selected=new Set(FOREST_TRAILS.flatMap(t=>t.roadIndices));
  for(let i=0;i<marked.length;i++){
    if(selected.has(i)){assert.ok(marked[i].forestTrail,'road '+i);assert.ok(['woodchips','wood'].includes(marked[i].surface));}
    else assert.equal(marked[i],data.roads[i]);
  }
});
test('locally dominant conifer forests populate legal dry land without blocking the trail, for streamed regions too',()=>{
  for(const trail of FOREST_TRAILS){
    const id=trail.district, part=pack(id);
    const planting={trailForestRegion:id,trees:part.trees,green:part.green.map(i=>data.green[i]),wood:part.wood.map(i=>data.wood[i])};
    const c=races.list.find(r=>r.id===trail.id),clearings=c.route.filter((_,i)=>!(i%3)).map(p=>[p.x,p.n,3.2]);
    const plants=planFlora(planting,part.city,{free,clearings});
    const conifers=plants.filter(([x,n,k])=>k<4&&trail.forest.some(w=>pip(x,n,w.poly)));
    assert.ok(conifers.length>100,trail.id+' count '+conifers.length);
    const dominant=trail.forest[0].dominant==='pine'?PINE:SPRUCE;
    assert.ok(conifers.filter(p=>p[2]===dominant).length>conifers.length*.68);
    for(const [x,n] of conifers){assert.equal(district(x,n)?.id,id);assert.ok(free(x,n,0));}
  }
});
