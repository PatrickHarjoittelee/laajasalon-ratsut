import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { project, unproject, WORLD, OLD_WORLD } from '../js/geo.js';
import { GRID,OLD_GRID,decodeLegacyGrid,decodeGrid } from '../js/built.mjs';
import { readWestMap,appendWest,extendElevation } from '../js/west-map.mjs';
const read=f=>JSON.parse(readFileSync(new URL('../data/'+f,import.meta.url)));
const west=await readWestMap(f=>Promise.resolve(read('west/'+f)));
const east=read('laajasalo.json');
const elev=read('elevation.json'),raw=readFileSync(new URL('../data/elevation.bin',import.meta.url));
elev.vals=new Int16Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
test('expanded bounds preserve origin, exact east grid and every old encoded sample',()=>{
 assert.equal(WORLD.minX,OLD_WORLD.minX-3900);assert.deepEqual(project(60.1695,25.0515),{x:0,n:0});
 assert.equal(GRID.w-OLD_GRID.w,1300);
 const old=decodeGrid(elev.land,OLD_GRID.w*OLD_GRID.h),newLand=decodeLegacyGrid(elev.land,west.land);
 for(let j=0;j<GRID.h;j++) assert.deepEqual(newLand.subarray(j*GRID.w+1300,(j+1)*GRID.w),old.subarray(j*OLD_GRID.w,(j+1)*OLD_GRID.w));
 const extended=extendElevation(elev,west);
 assert.equal(extended.minX,elev.minX-3900);assert.equal(extended.w,elev.w+390);
 for(let j=0;j<elev.h;j++)assert.deepEqual(extended.vals.subarray(j*extended.w+390,(j+1)*extended.w),elev.vals.subarray(j*elev.w,(j+1)*elev.w));
});
test('new geographic data has real land at Merihaka, Kalasatama, Korkeasaari and Kulosaari; open sea stays wet',()=>{
 const l=decodeLegacyGrid(elev.land,west.land);
 const at=(lat,lon)=>{const {x,n}=project(lat,lon),i=Math.floor((x-GRID.minX)/3),j=Math.floor((GRID.maxN-n)/3);return l[j*GRID.w+i];};
 for(const [lat,lon] of [[60.1819,24.9578],[60.1874,24.9788],[60.1745,24.9848],[60.1855,25.008],[60.1812,24.9905]])assert.equal(at(lat,lon),1);
 assert.equal(at(60.1737,24.973),0);
 assert.ok(west.map.roads.length>10000&&west.map.buildings.length>3000);
 assert.ok(west.map.roads.some(r=>r.bridge===true));assert.ok(west.heights.some(v=>v>100));
});
test('append-only geometry retains original records and supports missing chunks as an error',async()=>{
 const both=appendWest(east,west);
 assert.equal(both.roads.length,east.roads.length+west.map.roads.length);
 assert.equal(both.roads[3],east.roads[3]);assert.equal(appendWest(both,west),both);
 assert.equal(appendWest({demo:true},west).westLoaded,undefined);
 await assert.rejects(readWestMap(f=>f.includes('height')?Promise.reject(Error('missing')):Promise.resolve(read('west/'+f))));
});
test('expanded real world builds, finds playable land and preserves collision geometry',async()=>{
 const {registerHooks}=await import('node:module');
 registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
 const THREE=await import('three'),{buildWorld}=await import('../js/world.js');
 const {planLcTalli}=await import('../js/lctalli.js');
 const {makeZooVisit}=await import('../js/zoo-visit.mjs');
 const {WEST_BUILDINGS,westBuilding}=await import('../js/west-landmarks.mjs');
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
 const data=appendWest(east,west);data.elev=extendElevation(elev,west);data.reserve=[planLcTalli(data)];data.built=read('rakennettu.json');data.fences=read('fences.json').fences;data.marine=read('marinas.json');
 const scene=new THREE.Scene(),world=buildWorld(scene,data,{lite:true});
 for(const [lat,lon] of [[60.1819,24.9578],[60.1874,24.9788],[60.1745,24.9848],[60.1855,25.008]]){
  const {x,n}=project(lat,lon);assert.ok(world.onLand(x,n));const free=world.findFree(x,n,120,.5);
  assert.ok(free&&world.walkable(free.x,free.n,.5));assert.ok(world.heightAt(free.x,free.n)>=0.05);
 }
 // All actual window/door bands remain above the terrain. Test every
 // façade triangle's vertices and centre in the rendered geometry, which
 // includes the mesh's existing 5 cm vertical offset.
 const {OPENINGS}=await import('../js/built.mjs');
 const houses=scene.children.find(o=>o.name==='Talot');
 assert.ok(houses);
 const hp=houses.geometry.attributes.position, hf=houses.geometry.attributes.facade;
 let facadeFaces=0,minClearance=Infinity;
 for(let i=0;i<hp.count;i+=3) {
   if(hf.getX(i)%OPENINGS.length===0)continue;
   facadeFaces++;
   let x=0,n=0,y=0;
   for(let j=i;j<i+3;j++){
     const px=hp.getX(j),pn=-hp.getZ(j),py=hp.getY(j)+houses.position.y;
     minClearance=Math.min(minClearance,py-world.heightAt(px,pn));
     x+=px/3;n+=pn/3;y+=py/3;
   }
   minClearance=Math.min(minClearance,y-world.heightAt(x,n));
 }
 assert.ok(facadeFaces>20000);
 assert.ok(minClearance>.20,'window/door band buried by terrain: '+minClearance);
 const sea=project(60.1737,24.973);assert.ok(world.isSea(sea.x,sea.n));assert.ok(!world.walkable(sea.x,sea.n));
 const saari=project(60.1793,25.0514);assert.ok(world.findFree(saari.x,saari.n));
 // On the combined actual map, find a connected lane from end to end of
 // every named deck. This includes the central safety barrier, not merely
 // a disconnected sequence of collision-free points on the centerline.
 assert.equal(world.namedBridges.bridges.length,8);
 assert.ok(world.namedBridges.bridges.some(b=>b.name==='Merihaansilta'&&b.osmWay===1284482620));
 const valid=(x,n)=>Number.isFinite(world.roadHeightAt(x,n))&&!world.inWater(x,n)&&world.walkable(x,n,.35)&&world.rideable(x,n,.9,{y:0,speed:5,from:[x,n]});
 const lanes=[.15,.25,.35,.45,.55,.65,.75,.85];
 const candidate=(p,t)=>[p.left[0]+(p.right[0]-p.left[0])*t,p.left[1]+(p.right[1]-p.left[1])*t];
 for(const b of world.namedBridges.bridges){
   const ss=b.sections;
   let reach=lanes.map(t=>candidate(ss[0],t)).filter(([x,n])=>valid(x,n));
   assert.ok(reach.some(([x,n])=>world.findFree(x,n,20,.9)),b.name+' start');
   for(let i=1;i<ss.length;i++){
     const next=lanes.map(t=>candidate(ss[i],t)).filter(([x,n])=>valid(x,n)).filter(q=>reach.some(p=>{
       const count=Math.max(1,Math.ceil(Math.hypot(p[0]-q[0],p[1]-q[1])/.5));
       for(let j=0;j<=count;j++)if(!valid(p[0]+(q[0]-p[0])*j/count,p[1]+(q[1]-p[1])*j/count))return false;
       return true;
     }));
     assert.ok(next.length,b.name+' disconnected deck at '+i);reach=next;
     assert.ok(world.namedBridges.blocked(...ss[i].left,.9)&&world.namedBridges.blocked(...ss[i].right,.9),b.name+' guards');
   }
   assert.ok(reach.some(([x,n])=>world.findFree(x,n,20,.9)),b.name+' end');
 }
 // Verify both Merihaansilta approaches are actually connected, not only
 // near dry ground across the 3m raster shoreline. The western approach
 // previously stopped several metres short of land.
 const meri=world.namedBridges.bridges.find(b=>b.name==='Merihaansilta');
 for(const end of [meri.sections[0],meri.sections.at(-1)]){
   const [x0,n0]=end.center, q=[[0,0]], seen=new Set(['0,0']);
   let connected=false;
   for(let j=0;j<q.length&&!connected;j++){
     const [a,b]=q[j],x=x0+a*.5,n=n0+b*.5;
     if(!valid(x,n)){
       // Off-deck asphalt is not required on the dry, walkable approach.
       if(!(world.onLand(x,n)&&!world.inWater(x,n)&&world.walkable(x,n,.35)&&world.rideable(x,n,.9,{y:0,speed:5,from:[x,n]})))continue;
     }
     if(world.onLand(x,n)&&Math.hypot(a,b)>6){connected=true;break;}
     for(const [i,k] of [[a+1,b],[a-1,b],[a,b+1],[a,b-1]]){
       if(Math.hypot(i,k)>45||seen.has(i+','+k))continue;
       q.push([i,k]);seen.add(i+','+k);
     }
   }
   assert.ok(connected,'Merihaansilta connected dry approach');
 }
 // The marine layer must be part of the actual combined world, not just
 // labels or decorative floating meshes. Check both rendered triangle
 // support and height against the terrain throughout the entire layer.
 assert.equal(world.marine.outlines.filter(d=>d.p.kind==='pier').length,602);
 assert.equal(world.marine.outlines.filter(d=>d.p.kind==='breakwater').length,59);
 const names=world.marine.labels.map(m=>m.name);
 for(const name of ['Hevossalmen venesatama','Sarvastonvalkama','Yliskylän venesatama','Laivalahden venesatama','Mustikkamaan venesatama','Katajanokan venesatama'])assert.ok(names.includes(name),name);
 let wetFaces=0,wetWalkable=0;
 for(const {pos,idx} of world.marine.outlines)for(let i=0;i<idx.length;i+=3){
   const v=[0,1,2].map(j=>pos.slice(idx[i+j]*3,idx[i+j]*3+3));
   const [x,y,z]=v[0].map((a,j)=>(a+v[1][j]+v[2][j])/3),n=-z;
   assert.ok(world.roadHeightAt(x,n)>=y-1e-4);
   assert.ok(y>=world.heightAt(x,n)-.015,'pier above terrain');
   if(world.isSea(x,n)){wetFaces++;assert.equal(world.inWater(x,n),false,'pier supports on-water movement');if(world.walkable(x,n,.35))wetWalkable++;}
 }
 assert.ok(wetFaces>5000&&wetWalkable>1000);
 assert.ok(world.marine.boats.length>100&&world.marine.boats.length<=520);
 for(const b of world.marine.boats){assert.ok(world.isSea(b.x,b.n));assert.equal(world.inWater(b.x,b.n),true);}
 // The release uses the same scene builder for decorative boats. Their
 // footprints must remain sea with no support underneath, including routes.
 const {hullSamples,routeClear,routePose}=await import('../js/boat-scenery.js');
 const free=(x,n)=>world.isSea(x,n)&&world.inWater(x,n);
 for(const b of world.marine.boats)assert.ok(hullSamples(b).every(([x,n])=>free(x,n)));
 assert.ok(world.marine.routes.length>=10&&world.marine.routes.length<=84);
 for(const route of world.marine.routes)assert.ok(routeClear(route,free),'a cruising route crossed land or a deck');
 const {route,group}=world.marine.actors[0];
 world.marine.update(1,route,520);
 assert.ok(group.visible);
 assert.ok(world.marine.actors.filter(a=>a.group.visible).length<=6);
 const before=group.position.clone();world.marine.update(1,route,520);
 assert.ok(before.distanceTo(group.position)>0.1);
 const now=routePose(route,2);
 assert.ok(Math.hypot(group.position.x-now.x,group.position.z+now.n)<1e-6);
 world.marine.update(0,{x:1e6,n:1e6},520);assert.ok(world.marine.actors.every(a=>!a.group.visible));
 const finke=world.namedBridges.bridges.find(b=>b.name==='Finkensilta');
 const middle=finke.sections[Math.floor(finke.sections.length/2)];
 assert.ok(world.isSea(...middle.center)&&!world.inWater(...middle.center),'Finkensilta deck crosses water, not solid ground');
 const z=makeZooVisit(world);assert.ok(z&&world.walkable(z.gate.x,z.gate.n,.35),'actual zoo ticket entry is reachable');
 const matches=WEST_BUILDINGS.filter(s=>data.buildings.some(b=>westBuilding(b)?.id===s.id));
 assert.equal(matches.length,WEST_BUILDINGS.length);

});
