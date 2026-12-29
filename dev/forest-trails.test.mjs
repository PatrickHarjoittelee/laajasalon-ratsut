import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { gameWorld } from '../tools/peli-maailma.mjs';
import { FOREST_TRAILS, markTrailRoads, openGolf, onGolfRock, GOLF_ROCK, golfRockHeight } from '../js/forest-trails.mjs';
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
    for(const p of c.route){now+=1000/c.targetPace;races.update(0,p);if(result)break;}
    assert.ok(result,c.name+' never finished: '+JSON.stringify(c.state));
    assert.equal(result.faults,0,c.name);assert.equal(result.passed,15);
    const q=raceQuest(c.id),saved=normalizeQuests();
    for(const t of TRAITS) assert.ok(raceTarget(q,c,t)>c.length/Math.min(gaitSpeeds(t)[2],c.targetPace));
    assert.ok(recordQuestRace(saved,c.id,result.total,raceTarget(q,c,TRAITS[4])).reward>0);
    assert.equal(normalizeQuests(saved).best[c.id],result.total);
    assert.equal(c.group.visible,false);
    const supported=c.route.filter(p=>Number.isFinite(world.roadHeightAt(p.x,p.n))).length;
    assert.ok(supported/c.route.length>.97,c.name+' road support '+supported);
  }
});
test('bark overrides are aligned with original map roads and do not alter unrelated roads',()=>{
  const marked=markTrailRoads(data.roads);
  const selected=marked.filter((r,i)=>r!==data.roads[i]);
  assert.equal(selected.length,3);
  for(const r of selected){assert.ok(r.forestTrail);assert.equal(r.kind,'path');}
  assert.deepEqual(selected.map(r=>[r.surface,r.pts.length]).sort((a,b)=>a[1]-b[1]),[['wood',2],['woodchips',114],['woodchips',150]]);
  // Karttapäivitys saa muuttaa teiden järjestystä
  assert.equal(markTrailRoads([...data.roads].reverse()).filter(r=>r.forestTrail).length,3);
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

test('Aittasaari has spruce around the golf course and in both wooded islands, with dry clear fairways and a central rock rise',()=>{
  const trail=FOREST_TRAILS.find(t=>t.id==='aittasaari'),part=pack('south');
  const planting={trailForestRegion:'south',trees:part.trees,green:part.green.map(i=>data.green[i]),wood:part.wood.map(i=>data.wood[i])};
  const c=races.list.find(r=>r.id===trail.id),clearings=c.route.filter((_,i)=>!(i%3)).map(p=>[p.x,p.n,3.2]);
  const plants=planFlora(planting,part.city,{free,clearings});
  const trees=plants.filter(([x,n,k])=>k<4&&x>530&&x<920&&n>-280&&n<60);
  for(const w of trail.forest.slice(1)){
    const local=trees.filter(([x,n])=>pip(x,n,w.poly)&&!openGolf(x,n)&&!onGolfRock(x,n));
    console.log('golf woods', local.length, 'spruce',local.filter(t=>t[2]===SPRUCE).length);
    assert.ok(local.length>=8);
    assert.ok(local.filter(t=>t[2]===SPRUCE).length/local.length>.65);
  }
  // Check four sides independently, excluding the existing northern forest.
  for(const [name,side] of [['west',(x,n)=>x<620&&n<0],['south',(x,n)=>n<-130],['east',(x,n)=>x>825&&n<40],['north',(x,n)=>n>15&&x<825]]){
    const spruces=trees.filter(([x,n,k])=>side(x,n)&&k===SPRUCE&&!openGolf(x,n));
    console.log(name,spruces.length);
    assert.ok(spruces.length>20,name+' '+spruces.length);
  }
  assert.equal(trees.filter(([x,n,k])=>k===SPRUCE&&openGolf(x,n)).length,0);
  assert.equal(trees.filter(([x,n,k])=>k===SPRUCE&&onGolfRock(x,n)).length,0);
  const height=world.heightAt(...GOLF_ROCK.centre), surrounding=world.heightAt(716,-23);
  console.log('central rock',height,'surrounding',surrounding,'rise',height-surrounding);
  assert.ok(height-surrounding>=8&&height-surrounding<=12);
  assert.equal(golfRockHeight(716,-23,2,4),2);
  assert.ok(world.walkable(...GOLF_ROCK.centre,.2));
  for(const h of trail.golf.layout)assert.ok(world.onLand(...h.green)&&world.walkable(...h.green,.25));
});
