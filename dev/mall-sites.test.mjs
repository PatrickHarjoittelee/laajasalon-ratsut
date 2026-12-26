import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {MALL_SITES} from '../js/mall-sites.mjs';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const {Scene}=await import('three');
const {buildWorld}=await import('../js/world.js');
const {extendElevation}=await import('../js/west-map.mjs');
const {area,pip,WORLD}=await import('../js/geo.js');
const {regions}=await import('../js/regions.mjs');
const read=id=>JSON.parse(gunzipSync(readFileSync(new URL('../data/regions/'+id+'.json.gz',import.meta.url))));
function outlineFor(s,map){const pts=s.outline||map.buildings.find(b=>b.id===s.partIds[0]).pts;return area(pts)>0?pts:pts.slice().reverse();}
function entranceFrame(s,poly){return poly.map((a,i)=>{const b=poly[(i+1)%poly.length],dx=b[0]-a[0],dn=b[1]-a[1],L=Math.hypot(dx,dn),t=Math.max(0,Math.min(1,((s.entry[0]-a[0])*dx+(s.entry[1]-a[1])*dn)/(L*L)));const q=[a[0]+t*dx,a[1]+t*dn];return {d:Math.hypot(q[0]-s.entry[0],q[1]-s.entry[1]),q,u:[dn/L,-dx/L],clear:Math.min(t,1-t)*L};}).sort((a,b)=>a.d-b.d)[0];}
test('new shopping wings identify actual release footprints in exactly one region, not neighboring buildings or tower bases',()=>{
 const {map}=read('base');const rows=regions.flatMap(r=>read(r.id).buildings),indices=rows.map(b=>b[0]),attrs=new Map(rows.map(([i,b])=>[i,b]));
 for(const s of MALL_SITES){
  assert.equal(s.partIds.length,1);const i=map.buildings.findIndex(b=>b.id===s.partIds[0]);assert.ok(i>=0,s.name);assert.equal(indices.filter(j=>j===i).length,1);
  const part=map.buildings[i],poly=outlineFor(s,map);assert.equal(s.height,attrs.get(i).h,s.name+' mapped height');assert.ok(Math.abs(area(poly)-Math.abs(area(part.pts)))<12,s.name+' envelope preserved');
  assert.ok(area(poly)>600);assert.ok(poly.every(([x,n])=>x>WORLD.minX&&x<WORLD.maxX&&n>WORLD.minN&&n<WORLD.maxN));
  const door=entranceFrame(s,poly);assert.ok(door.d<.5,s.name+' mapped entrance on existing wall');assert.ok(door.clear>2.4,s.name+' sufficient opening width');
  for(const id of s.excludeIds||[]){const b=map.buildings.find(b=>b.id===id);assert.ok(b);assert.ok(b.pts.some(p=>pip(...p,poly))||poly.some(p=>pip(...p,b.pts)));assert.ok(!s.partIds.includes(id));}
 }
 const redi=MALL_SITES.find(s=>s.id==='redi');assert.equal(map.buildings.filter((b,i)=>redi.excludeIds.includes(b.id)&&attrs.get(i)?.h>=60).length,5);
 const kulosaari=MALL_SITES.find(s=>s.id==='kulosaari-mall');for(const id of [-755518,-753011,-753754,-751235,-833964])assert.ok(map.buildings.some(b=>b.id===id)&&!kulosaari.partIds.includes(id));
});
test('packed real-map ground: all three mapped mall entrances have a dry, walkable and grade-compatible exterior',()=>{
 const {map,built,land,heights}=read('base');map.regional=true;map.built=built;
 map.elev=extendElevation({...JSON.parse(readFileSync(new URL('../data/elevation.json',import.meta.url))),vals:new Int16Array(Uint8Array.from(readFileSync(new URL('../data/elevation.bin',import.meta.url))).buffer)},{land,heights:new Int16Array(Uint8Array.from(Buffer.from(heights,'base64')).buffer)});
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
 const world=buildWorld(new Scene(),map,{lite:true}),support=(x,n)=>Math.max(world.heightAt(x,n)+.05,world.roadHeightAt(x,n)+.02);
 for(const s of MALL_SITES){const poly=outlineFor(s,map),door=entranceFrame(s,poly);let floor=-Infinity;for(let x=Math.min(...poly.map(p=>p[0]));x<=Math.max(...poly.map(p=>p[0]));x+=1.2)for(let n=Math.min(...poly.map(p=>p[1]));n<=Math.max(...poly.map(p=>p[1]));n+=1.2)if(pip(x,n,poly))floor=Math.max(floor,support(x,n));for(const p of poly)floor=Math.max(floor,support(...p));floor+=.14;
  for(let m=1;m<=12;m++){const p=door.q.map((v,j)=>v+door.u[j]*m);assert.ok(world.onLand(...p)&&!world.inWater(...p),s.name+' dry plaza '+m);assert.ok(world.walkable(...p,.35),s.name+' pedestrian approach '+m);}
  const outside=door.q.map((v,j)=>v+door.u[j]*3),grade=(floor-support(...outside))/3;
  assert.ok(grade<.8,s.name+' ramp grade '+grade);
 }
});
