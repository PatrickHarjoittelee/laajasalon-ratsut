import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s,c);}});
const {createMoorings,clearHull,routePose,routeClear,buildBoatScenery}=await import('../js/boat-scenery.js');
const THREE=await import('three');

test('mapped piers supply varied, deterministic, separated moorings only in free water',()=>{
 const pier={kind:'pier',id:101,w:2,pts:[[0,0],[0,180]],area:false};
 const outline={p:pier,poly:[[-1,0],[1,0],[1,180],[-1,180]]};
 const marina={id:'w100',pts:[[-40,-10],[40,-10],[40,200],[-40,200]]};
 // Land east of the pier, deck in the middle, and a cross-deck on west side.
 const free=(x,n)=>x< -1&&!(n>80&&n<90);
 const boats=createMoorings([outline],{marinas:[marina]},free);
 assert.ok(boats.length>=8&&boats.length<=32);
 assert.deepEqual(boats,createMoorings([outline],{marinas:[marina]},free));
 assert.ok(new Set(boats.map(b=>b.kind)).size>=2);
 for(const b of boats){
  assert.equal(b.harbor,marina.id);
  assert.ok(clearHull(b,free));
  for(const other of boats)if(other!==b)assert.ok(Math.hypot(b.x-other.x,b.n-other.n)>Math.hypot(b.len*.58,b.beam*.52)+Math.hypot(other.len*.58,other.beam*.52));
 }
 const standalone=createMoorings([outline],{marinas:[]},free);
 assert.ok(standalone.length>0&&standalone.length<=2);
});
test('open sea route rejects a narrow crossing deck and keeps boat heading tangent',()=>{
 const style={kind:'sail',beam:2,len:6,color:'#fff'};
 const route={x:0,n:0,style,long:55,short:25,yaw:0,phase:0,omega:.1};
 assert.ok(routeClear(route,()=>true));
 const clear=(x,n)=>!(Math.abs(x)<.8&&Math.abs(n)<40);
 assert.equal(routeClear(route,clear),false);
 assert.equal(routeClear(route,clear,{fast:true}),false);
 const p=routePose(route,1),q=routePose(route,1.0001);
 const vx=q.x-p.x,vn=q.n-p.n;
 assert.ok((vx*Math.sin(p.h)-vn*Math.cos(p.h))/Math.hypot(vx,vn)>.999);
});
test('demo / unavailable marina data does not generate arbitrary boat scenery',()=>{
 const scene=new THREE.Scene();
 const result=buildBoatScenery(scene,[],{piers:[],marinas:[]},{inSea:()=>true},{heightAt:()=>-Infinity});
 assert.deepEqual(result.boats,[]);
 assert.deepEqual(result.routes,[]);
 assert.doesNotThrow(()=>result.update(1,{x:0,n:0},520));
 assert.equal(scene.children.length,0);
});
