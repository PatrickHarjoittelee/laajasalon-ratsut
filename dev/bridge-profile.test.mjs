import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bridgeSections,bridgeTriangles,sideGuards} from '../js/bridge-profile.mjs';
import {makeHoofGround} from '../js/hoof-ground.mjs';
import {createColliders,slideStep} from '../js/collision.mjs';
import {BRIDGES} from '../js/bridge-footprints.mjs';
test('all seven actual bridge footprint records contain sources and model styles',()=>{
 assert.equal(BRIDGES.length,7);
 assert.equal(BRIDGES.find(b=>b.name==='Kruunuvuorensilta').style,'cable');
 assert.equal(BRIDGES.find(b=>b.name==='Isoisänsilta').style,'arch');
 assert.ok(BRIDGES.every(b=>b.osmWay&&b.footprint.length>=4));
});
test('continuous indexed deck and both side guards permit lengthwise motion but stop lateral exit',()=>{
 const s=bridgeSections([[0,-5],[250,-5],[250,5],[0,5]],()=>1,9,3);
 const tris=bridgeTriangles(s),g=makeHoofGround(()=> 'grass');
 g.addMesh(tris.position,tris.index,'asphalt',30);
 const c=createColliders();for(const p of sideGuards(s))c.addPolygon(p);
 const free=(x,n)=>Number.isFinite(g.heightAt(x,n))&&!c.hits(x,n,.75);
 for(let x=10;x<237;x+=1){
  assert.ok(free(x,0));
  const result=slideStep(free,x,0,.7,0);assert.ok(result&&result.x>x);
 }
 assert.equal(g.heightAt(125,12),-Infinity);
 assert.ok(g.heightAt(125,0)>8.8);
 assert.ok(c.hits(125,4.8,.75));
 assert.ok(c.hits(125,-4.8,.75));
 assert.ok(!c.hits(125,0,.75));
 assert.ok(!c.hits(-5,0,.75));
 assert.ok(!c.hits(255,0,.75));
});
test('each real footprint has continuous center support and guard lines on both sides',()=>{
 const lonScale=111320*Math.cos(60.1695*Math.PI/180);
 for(const b of BRIDGES){
  const poly=b.footprint.map(([lat,lon])=>[(lon-25.0515)*lonScale,(lat-60.1695)*110574]);
  const s=bridgeSections(poly,()=>1,b.peak),tris=bridgeTriangles(s),g=makeHoofGround(()=> 'grass'),colliders=createColliders();
  assert.ok(s.length>10,b.name);
  g.addMesh(tris.position,tris.index,'asphalt',30);
  for(const quad of sideGuards(s))colliders.addPolygon(quad);
  for(let i=2;i<s.length-2;i++){
   const p=s[i],h=g.heightAt(...p.center);
   assert.ok(Number.isFinite(h)&&Math.abs(h-p.y)<.01,b.name+' deck height');
   assert.ok(colliders.hits(...p.left,.3),b.name+' left guard');
   assert.ok(colliders.hits(...p.right,.3),b.name+' right guard');
  }
 }
});
