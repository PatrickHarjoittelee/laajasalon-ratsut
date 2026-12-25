import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const THREE=await import('three');
const {buildLcPaddocks,planPaddocks}=await import('../js/lc-paddocks.js');
const site={cx:0,cn:0,hx:46,hn:32};
function fixture(data={}) {
  const blockers=[],scene=new THREE.Scene();
  const world={
    onLand:()=>true,inWater:()=>false,walkable:(x,n,r=1.2)=>!blockers.some(f=>x+r>f[0]&&x-r<f[2]&&n+r>f[1]&&n-r<f[3]),
    heightAt:(x,n)=>4+.015*x+.02*n,
    flora:{free:()=>true,grassAt:()=>[70,150,55]},addBlockers:b=>blockers.push(...b)
  };
  return {scene,world,data:{roads:[],trees:[],wood:[],...data},blockers};
}
test('three separate fenced paddocks, spaced and varied untacked horses, open entrances',()=>{
  const {scene,world,data}=fixture();
  const result=buildLcPaddocks(scene,world,data,site);
  assert.equal(result.pens.length,3);assert.equal(result.horses.length,5);
  assert.equal(new Set(result.horses.map(h=>h.horse.breed)).size,5);
  for(const p of result.pens) {
    const {x,n,dx,dn}=p.gate;
    for(let d=-3;d<=3;d+=.25)assert.ok(world.walkable(x+dx*d,n+dn*d,.9));
    assert.ok(!world.walkable(p.x1,(p.n0+p.n1)/2,.9));
    const inhabitants=result.horses.filter(h=>h.x>p.x0&&h.x<p.x1&&h.n>p.n0&&h.n<p.n1);
    assert.equal(inhabitants.length,p.count);
    for(const h of inhabitants){
      assert.ok(h.x-p.x0>=4&&p.x1-h.x>=4&&h.n-p.n0>=4&&p.n1-h.n>=4);
      assert.equal(h.horse.group.position.y,world.heightAt(h.x,h.n));
      assert.ok(!h.horse.group.children.some(o=>o.name==='Rider'));
      assert.ok(!world.walkable(h.x,h.n,.9));
      assert.ok(Number.isFinite(h.ground(.2,.3)));
    }
  }
  const mesh=scene.children.find(o=>o.name==='LC Talli – ulkotarhat');
  assert.ok(mesh.isInstancedMesh&&mesh.count<650);
  assert.ok(result.horses.some(h=>h.horse.action==='Laidunnus'));
  assert.ok(result.horses.some(h=>h.horse.action==='Lepo'));
  result.update(.1,{x:0,n:0});assert.ok(result.horses.every(h=>h.horse.group.visible));
  result.update(.1,{x:500,n:0});assert.ok(result.horses.every(h=>!h.horse.group.visible));
});
test('a crossing path or water or mapped trees rejects only the affected paddock; no reserve or terrain mutation',()=>{
  const {world,data}=fixture({roads:[{w:2,kind:'path',pts:[[-20,-51],[30,-51]]}]});
  assert.equal(planPaddocks(world,data,site).length,2);
  const wet=fixture();wet.world.inWater=(x,n)=>x>50&&n<0;
  assert.equal(planPaddocks(wet.world,wet.data,site).length,2);
  const tree=fixture({trees:[[-42,-50]]});
  assert.equal(planPaddocks(tree.world,tree.data,site).length,2);
  assert.deepEqual(planPaddocks(world,{demo:true},site),[]);
});
