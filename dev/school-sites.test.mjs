import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {SCHOOL_SITES} from '../js/school-sites.mjs';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const {Scene}=await import('three'); const {buildWorld}=await import('../js/world.js'); const {extendElevation}=await import('../js/west-map.mjs'); const {WORLD,area,pip}=await import('../js/geo.js');const {regions}=await import('../js/regions.mjs');
const read=id=>JSON.parse(gunzipSync(readFileSync(new URL('../data/regions/'+id+'.json.gz',import.meta.url))));
function outlineFor(b){return area(b.pts)>0?b.pts:b.pts.slice().reverse();}
function entranceFrame(s,poly){return poly.map((p,i)=>{const q=poly[(i+1)%poly.length],dx=q[0]-p[0],dn=q[1]-p[1],L=Math.hypot(dx,dn);if(L<2.8)return null;const t=Math.max(0,Math.min(1,((s.entry[0]-p[0])*dx+(s.entry[1]-p[1])*dn)/(L*L))),u=Math.max(1.35/L,Math.min(1-1.35/L,t));return {d:Math.hypot(p[0]+t*dx-s.entry[0],p[1]+t*dn-s.entry[1]),q:[p[0]+u*dx,p[1]+u*dn],out:[dn/L,-dx/L],tangent:[dx/L,dn/L]};}).filter(Boolean).sort((a,b)=>a.d-b.d);}
test('school configs uniquely identify real in-bounds footprints and original heights in release region packs',()=>{
 const {map}=read('base'),rows=regions.flatMap(r=>read(r.id).buildings),attrs=new Map(rows.map(([i,b])=>[i,b]));
 assert.equal(SCHOOL_SITES.length,32);assert.equal(new Set(SCHOOL_SITES.map(s=>s.id)).size,32);assert.equal(new Set(SCHOOL_SITES.map(s=>s.buildingId)).size,32);
 assert.equal(SCHOOL_SITES.filter(s=>s.entrySource==='osm'&&Number.isInteger(s.entranceNode)).length,8);
 for(const s of SCHOOL_SITES){const i=map.buildings.findIndex(b=>b.id===s.buildingId);assert.ok(i>=0,s.name);assert.equal(rows.filter(r=>r[0]===i).length,1);const b=map.buildings[i],poly=outlineFor(b);assert.equal(s.height,attrs.get(i).h,s.name+' mapped height');assert.ok(s.sourceWays.length);assert.ok(area(poly)>400);assert.ok(poly.every(([x,n])=>x>=WORLD.minX&&x<=WORLD.maxX&&n>=WORLD.minN&&n<=WORLD.maxN),s.name+' playable footprint');assert.ok(['osm','estimated-game'].includes(s.entrySource));assert.equal(s.entrySource==='osm',Number.isInteger(s.entranceNode));assert.ok(entranceFrame(s,poly)[0].d<1.4,s.name+' door along existing wall');}
 for(const id of [16189527,16190178]){assert.ok(!SCHOOL_SITES.some(s=>s.buildingId===id));assert.ok(map.buildings.find(b=>b.id===id).pts.some(p=>p[1]>WORLD.maxN));}
 assert.equal(SCHOOL_SITES.find(s=>s.id==='tahvonlahti').buildingId,985117963);assert.equal(SCHOOL_SITES.find(s=>s.id==='degero').buildingId,16292023);
});
test('each proposed in-game school door has a feasible grade, dry pedestrian path, and outside tether candidates on actual release ground',()=>{
 const {map,built,land,heights}=read('base');map.regional=true;map.built=built;map.elev=extendElevation({...JSON.parse(readFileSync(new URL('../data/elevation.json',import.meta.url))),vals:new Int16Array(Uint8Array.from(readFileSync(new URL('../data/elevation.bin',import.meta.url))).buffer)},{land,heights:new Int16Array(Uint8Array.from(Buffer.from(heights,'base64')).buffer)});
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
 const world=buildWorld(new Scene(),map,{lite:true}),sup=(x,n)=>Math.max(world.heightAt(x,n)+.05,world.roadHeightAt(x,n)+.02),at=(p,t,n)=>p.map((v,j)=>v+t[j]*n);
 for(const s of SCHOOL_SITES){const poly=outlineFor(map.buildings.find(b=>b.id===s.buildingId));let floor=-Infinity;for(let x=Math.min(...poly.map(p=>p[0]));x<=Math.max(...poly.map(p=>p[0]));x+=1.3)for(let n=Math.min(...poly.map(p=>p[1]));n<=Math.max(...poly.map(p=>p[1]));n+=1.3)if(pip(x,n,poly))floor=Math.max(floor,sup(x,n));for(const p of poly)floor=Math.max(floor,sup(...p));floor+=.14;
  const frame=entranceFrame(s,poly).find(d=>{
   if(Math.hypot(d.q[0]-s.entry[0],d.q[1]-s.entry[1])>2||Math.max(0,floor-sup(...at(d.q,d.out,3)))/3>.8)return false;
   for(let m=.8;m<=7.6;m+=.4){const p=at(d.q,d.out,m);if(!world.onLand(...p)||world.inWater(...p)||!world.walkable(...p,.35))return false;}
   for(const a of [-15,-12,-9,-6,-4,4,6,9,12,15])for(const out of [2.8,3.8,5.5]){const p=at(at(d.q,d.tangent,a),d.out,out),q=at(p,d.out,-1.45);if(pip(...p,poly)||pip(...q,poly)||!world.onLand(...p)||!world.walkable(...p,1.15)||!world.rideable(...p,1.05)||!world.walkable(...q,.35)||['asphalt','gravel'].includes(world.hoofSurface(...p)))continue;return true;}return false;
  });assert.ok(frame,s.name+' exterior approach and simulated tether location');
 }
});
