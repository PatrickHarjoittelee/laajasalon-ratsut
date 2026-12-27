import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
import { fenceStyle, fenceSegments, makeFenceIndex } from '../js/map-fences.mjs';
import { DOG_PARKS } from '../js/local-landmarks.mjs';
import { GROCERY_SITES } from '../js/grocery-sites.mjs';
registerHooks({resolve(specifier, context, next) {
  if(specifier==='three') return next(new URL('../vendor/three.module.js',import.meta.url).href,context);
  if(specifier.startsWith('three/addons/')) return next(new URL('../vendor/'+specifier.slice(6),import.meta.url).href,context);
  return next(specifier,context);
}});
const THREE = await import('three');
const { buildMapFences } = await import('../js/map-fences-render.js');
const { buildWorld } = await import('../js/world.js');
const { createTrams } = await import('../js/trams.js');
const { sampleTrack } = await import('../js/tram-track.mjs');
const { planLcTalli } = await import('../js/lctalli.js');
globalThis.document = {createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
const wood={id:1,type:'Aidat',material:'Puu',pts:[[0,-5],[0,5]]};
const mesh={id:2,type:'Verkkoaita',pts:[[3,-5],[3,5]]};
test('matalan aidan ylitys vaatii laukkaa ja riittävää hyppykorkeutta',()=>{
  const ix=makeFenceIndex(fenceSegments([wood,mesh]));
  assert.equal(ix.blocked(0,0,.9),true);
  assert.equal(ix.blocked(0,0,.9,{y:1.2,speed:3}),true);
  assert.equal(ix.blocked(0,0,.9,{y:.7,speed:12}),true);
  assert.equal(ix.blocked(0,0,.9,{y:1.1,speed:12}),false);
  assert.equal(ix.blocked(3,0,.9,{y:2,speed:24}),true);
  assert.equal(ix.blocked(.8,0,.9,{from:[.5,0]}),false,'landing may retreat on same side');
  assert.equal(ix.blocked(-.8,0,.9,{from:[.5,0]}),true,'landing may not cross below fence');
  assert.equal(ix.blocked(0,7,.9),false,'ends remain open');
  assert.equal(fenceStyle({type:'Kaiteet',material:'Puu'}).jumpable,false);
});
test('city data covers all known dog enclosures; fence geometry follows same indexed sections',()=>{
 const data=JSON.parse(readFileSync(new URL('../data/fences.json',import.meta.url),'utf8'));
 assert.ok(data.fences.length>=500);
 for(const park of DOG_PARKS) for(const poly of park.polys){
  const xs=poly.map(p=>p[0]),ns=poly.map(p=>p[1]);
  assert.ok(data.fences.some(f=>fenceStyle(f).mode==='mesh'&&f.pts.some(([x,n])=>x>=Math.min(...xs)-5&&x<=Math.max(...xs)+5&&n>=Math.min(...ns)-5&&n<=Math.max(...ns)+5)),park.name);
 }
 const scene=new THREE.Scene();const built=buildMapFences(scene,[wood,mesh],{heightAt:(x,n)=>n*.1,onLand:()=>true,inReserve:()=>false});
 const visual=scene.getObjectByName('Kartan aidat ja kaiteet');assert.ok(visual?.isInstancedMesh&&visual.count>0);
 assert.equal(built.blocked(0,0,.8),true);assert.ok(built.segments.length>2);
});
test('real-world fencing collides at actual low fence, riding jump may pass',()=>{
 const data=JSON.parse(readFileSync(new URL('../data/laajasalo.json',import.meta.url),'utf8'));
 const meta=JSON.parse(readFileSync(new URL('../data/elevation.json',import.meta.url),'utf8'));
 const bytes=readFileSync(new URL('../data/elevation.bin',import.meta.url));
 data.elev={...meta,vals:new Int16Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))};
 data.fences=JSON.parse(readFileSync(new URL('../data/fences.json',import.meta.url),'utf8')).fences;
 data.built=JSON.parse(readFileSync(new URL('../data/rakennettu.json',import.meta.url),'utf8'));
 data.reserve=[planLcTalli(data)];
 const scene=new THREE.Scene();const w=buildWorld(scene,data);
 assert.ok(w.mapFences.segments.length>3000);
 const f=w.mapFences.segments.find(s=>s.jumpable&&w.rideableTerrain((s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2,.9)&&!w.mapFences.blocked((s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2,.9,{speed:12,y:1.2}));assert.ok(f);
 const x=(f.a[0]+f.b[0])/2,n=(f.a[1]+f.b[1])/2;
 assert.equal(w.rideable(x,n,.9),false);assert.equal(w.rideable(x,n,.9,{y:1.2,speed:12}),true);
 for(const p of DOG_PARKS) assert.ok(w.findFree(p.x,p.n,24,2.5),p.name+' has a reachable marker');
 for(const p of GROCERY_SITES) if(p.stop && Math.hypot(p.x,p.n)<3200) assert.ok(w.walkable(...p.stop,1.2),p.name+' has a reachable shop door');
 const trams=createTrams(scene,w,true);
 assert.equal(trams.vehicles.length,4);assert.ok(scene.getObjectByName('Raitiokiskot'));
 const v=trams.vehicles[0], pos=sampleTrack(v.track,v.d);trams.update(0,pos);
 assert.ok(v.root.visible);const old=v.parts[2].position.clone();trams.update(.05,pos);
 assert.ok(old.distanceTo(v.parts[2].position)>.05);
 assert.ok(v.parts.every(p=>[p.position.x,p.position.y,p.position.z].every(Number.isFinite)));

});
