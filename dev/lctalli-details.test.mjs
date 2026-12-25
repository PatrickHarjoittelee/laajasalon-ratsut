import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const {Scene,Sprite,Vector3}=await import('three');
const {buildLcTalli,planLcTalli}=await import('../js/lctalli.js');
const j=name=>JSON.parse(readFileSync(new URL('../data/'+name,import.meta.url)));
test('detailed LC stable and arena retain existing doors, arena routes and compact faded mesh groups',()=>{
 const data=j('laajasalo.json');
 const elev=j('elevation.json'),raw=readFileSync(new URL('../data/elevation.bin',import.meta.url));
 elev.vals=new Int16Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));data.elev=elev;
 const site=planLcTalli(data);data.reserve=[site];
 const scene=new Scene(),solid=[],zones=[];
 const lc=buildLcTalli(scene,{heightAt:()=>8,onLand:()=>false,addBlockers:s=>solid.push(...s),addHoofZone:(...a)=>zones.push(a)},data,{makeLabel:()=>new Sprite()});
 const O={x:site.cx-1,n:site.cn+5},p=(x,n)=>({x:O.x+x,n:O.n+n});
 const clear=(x,n,r=.75)=>{const a=p(x,n);return solid.every(([x0,n0,x1,n1])=>a.x+r<x0||a.x-r>x1||a.n+r<n0||a.n-r>n1);};
 for(let n=2.5;n<=15.3;n+=.25)assert.ok(clear(-26,n),'stable gate/corridor '+n);
 for(let n=-2;n<=13;n+=.25)assert.ok(clear(18,n),'manege entrance '+n);
 for(let n=-10;n<=0;n+=.25)assert.ok(clear(-19,n),'outdoor arena gate '+n);
 assert.equal(zones.length,3);assert.equal(lc.courseDefs.length,2);
 for(const d of lc.courseDefs){assert.ok(clear(d.start.x-O.x,d.start.n-O.n)); for(const f of d.fixed)assert.ok(clear(f.x-O.x,f.n-O.n));}
 const sides=scene.children.filter(o=>o.name==='Seinä'),roofs=scene.children.filter(o=>o.name==='Katto');
 assert.equal(sides.length,8);assert.equal(roofs.length,2);
 let total=0;
 for(const mesh of [...sides,...roofs]){
  const pos=mesh.geometry.attributes.position;total+=pos.count;
  assert.ok(pos.count>500,'detail included in each fading mesh');
  assert.ok(pos.array.every(Number.isFinite));
  assert.ok(mesh.geometry.attributes.color.count===pos.count);
 }
 assert.ok(total<60000,'walls and roof stay within lightweight geometry budget');
 // Actual geometry of the doorway decoration stays out of the open center
 // below the original lintel; no mesh lies in the clearance cylinder.
 for(const [axis,x,n,low] of [['stable',-26,8,2.3],['hall',18,2,4.0]]){
   for(const mesh of sides) {
     const a=mesh.geometry.attributes.position;
     for(let i=0;i<a.count;i++) {
       const v=new Vector3().fromBufferAttribute(a,i);
       assert.ok(!(Math.abs(v.x-(O.x+x))<1.6&&Math.abs(-v.z-(O.n+n))<.8&&v.y<8+low),axis+' open doorway');
     }
   }
 }
 lc.update(1,p(-26,12),p(-26,5)); assert.equal(roofs[0].visible,false);
 assert.equal(sides[3].visible,false);
 lc.update(1,p(18,10),p(18,0)); assert.equal(roofs[1].visible,false);
 assert.equal(sides[4].visible,false);
 lc.update(1,p(0,-50),p(0,-55));assert.ok([...roofs,...sides].every(o=>o.visible));
});
