import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { parkingData,lotCandidates,parkingFootprint,planParking } from '../js/parking-plan.mjs';
import { pip } from '../js/geo.js';
const raw=JSON.parse(readFileSync(new URL('../data/parking.json',import.meta.url)));
test('mapped OSM parking uses real in-map areas and explicit sides; lot candidate footprint fits',()=>{
 const {lots,streets}=parkingData(raw);
 assert.equal(lots.length,raw.lots.length);assert.equal(streets.length,raw.streets.length);
 assert.ok(lots.length>600&&streets.length>500);
 assert.ok(lots.some(p=>p[2].some(q=>q[0]>-1200))&&streets.some(p=>p[2].some(q=>q[0]<-2400)));
 for(const lot of lots)for(const p of lotCandidates(lot))assert.ok(parkingFootprint(p).every(q=>pip(...q,lot[2])),`lot ${lot[0]}`);
 assert.equal(parkingData({v:2,lots:raw.lots}).lots.length,0);
});
const lot=[12345,0,[[100,100],[150,100],[150,120],[100,120]]];
const street=[12346,2,[[200,70],[200,140]]];
const fixtures={v:1,lots:[lot],streets:[street]};
const world={onLand:()=>true,inWater:()=>false,walkable:()=>true,roadHeightAt:()=>-Infinity,heightAt:()=>.1,hoofSurface:()=> 'grass',flora:{free:()=>true,grassAt:()=>[150,160,20]}};
const data={roads:[{pts:[[200,70],[200,140]],w:6.5,kind:'road'}],trees:[[108,101]],reserve:[]};
test('parking spots avoid road, land/water/obstacles, trees and neighboring cars; curb side obeys tag',()=>{
 const a=planParking(world,data,fixtures),b=planParking(world,data,fixtures);
 assert.deepEqual(a.spots,b.spots);
 assert.ok(a.spots.some(p=>p.source==='lot'));
 assert.ok(a.spots.some(p=>p.source==='street'));
 for(const p of a.spots){
   assert.ok(a.covers(p.x,p.n));
   if(p.source==='street')assert.ok(parkingFootprint(p).every(([x])=>x>203.25),JSON.stringify(p));
 }
 const blocked={...world,onLand:()=>false};assert.equal(planParking(blocked,data,fixtures).spots.length,0);
 const flooded={...world,inWater:()=>true};assert.equal(planParking(flooded,data,fixtures).spots.length,0);
 const path={...data,roads:[...data.roads,{pts:[[204.85,70],[204.85,140]],w:2,kind:'path'}]};
 assert.ok(planParking(world,path,fixtures).spots.every(p=>p.source!=='street'));
 const slope={...world,heightAt:(x,n)=>x+n};
 assert.equal(planParking(slope,data,fixtures).spots.length,0);
 const obstacle={...world,walkable:()=>false};
 assert.equal(planParking(obstacle,data,fixtures).spots.length,0);
 assert.equal(planParking(world,{...data,demo:true},fixtures).spots.length,0);
});
test('parked car models use bounded instances, tile culling and grass clearance',async()=>{
 registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
 const THREE=await import('three'),{createParkedCars}=await import('../js/parked-cars.js'),{splitIntoTiles}=await import('../js/tiles.js');
 const w={...world,flora:{...world.flora}},scene=new THREE.Scene();
 const plan=createParkedCars(scene,w,data,fixtures,{lite:true});
 assert.ok(plan.spots.length);
 const instanceMeshes=scene.children.filter(m=>m.isInstancedMesh);
 assert.equal(instanceMeshes.reduce((n,m)=>n+m.count,0),plan.spots.length*2);
 assert.ok(instanceMeshes.length<=4&&instanceMeshes.every(m=>m.userData.tiles==='near'&&m.geometry.index.count<2400));
 for(const p of plan.spots){assert.equal(w.flora.grassAt(p.x,p.n),null);assert.equal(w.flora.free(p.x,p.n),false);}
 assert.ok(w.flora.free(0,0));assert.ok(w.flora.grassAt(0,0));
 const tiles=splitIntoTiles(scene);tiles.update(100000,100000,100);
 assert.ok(scene.children.every(m=>!m.visible));
});
