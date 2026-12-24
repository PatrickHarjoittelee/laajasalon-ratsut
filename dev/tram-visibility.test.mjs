import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const THREE=await import('three');
const {buildWorld}=await import('../js/world.js');
const {createTrams}=await import('../js/trams.js');
const {splitIntoTiles}=await import('../js/tiles.js');
const {planLcTalli}=await import('../js/lctalli.js');
const {readWestMap,appendWest,extendElevation}=await import('../js/west-map.mjs');
// Same CPU scene builder as the playable real map; no browser/GPU required.
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
const read=f=>JSON.parse(readFileSync(new URL('../data/'+f,import.meta.url)));
test('every drawn rail is above the real road/terrain including near Saari; tiling preserves it',async()=>{
 const west=await readWestMap(f=>Promise.resolve(read('west/'+f)));
 const data=appendWest(read('laajasalo.json'),west), e=read('elevation.json'), bytes=readFileSync(new URL('../data/elevation.bin',import.meta.url));
 data.elev=extendElevation({...e,vals:new Int16Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))},west);
 data.built=read('rakennettu.json');data.reserve=[planLcTalli(data)];
 data.fences=read('fences.json').fences;data.marine=read('marinas.json');
 const scene=new THREE.Scene(),world=buildWorld(scene,data,{lite:true});
 const trams=createTrams(scene,world,true);
 assert.equal(trams.tracks.length,4);assert.equal(trams.vehicles.length,4);
 const rail=scene.children.find(o=>o.name==='Raitiokiskot');
 const groove=scene.children.find(o=>o.name==='Raitiokiskojen urat');
 assert.ok(rail&&groove);assert.ok(rail.material.color.getHex()!==groove.material.color.getHex());
 const p=rail.geometry.attributes.position; const faces=p.count/3;
 let nearSaari=0,min=Infinity;
 for(let i=0;i<p.count;i+=3){
   // Test actual triangle centers and vertices against the same indexed
   // support surface used for hooves, including sloping road edges.
   const v=[0,1,2].map(k=>[p.getX(i+k),-p.getZ(i+k),p.getY(i+k)]);
   const center=v[0].map((x,k)=>(x+v[1][k]+v[2][k])/3);
   for(const [x,n,y] of [center,...v]) {
     const floor=Math.max(world.heightAt(x,n),world.roadHeightAt(x,n));
     const clearance=y-floor;min=Math.min(min,clearance);
     assert.ok(clearance>=.04,`rail hidden at ${x.toFixed(1)},${n.toFixed(1)}: ${clearance.toFixed(3)}m`);
   }
   if(Math.hypot(center[0]-9.8,center[1]-1091.6)<200)nearSaari++;
 }
 assert.ok(nearSaari>200);assert.ok(min>=.04);
 splitIntoTiles(scene);
 const tiles=scene.children.filter(o=>o.name==='Raitiokiskot');
 assert.ok(tiles.length>1);assert.equal(tiles.reduce((v,t)=>v+t.geometry.index.count/3,0),faces);
 assert.ok(scene.children.some(o=>o.name==='Raitiokiskojen urat'));
});
