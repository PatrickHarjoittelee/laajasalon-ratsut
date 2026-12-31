import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const THREE=await import('three');
const {BMX_SITES,planBmxPark,createBmxParks}=await import('../js/bmx-parks.mjs');
const {makeHoofGround,ridingSupport,trackedGroundPose}=await import('../js/hoof-ground.mjs');
function ground(){
  const support=makeHoofGround(()=> 'grass');
  return {onLand:()=>true,walkable:()=>true,heightAt:()=>2,groundAt:()=>2,
    roadHeightAt:support.heightAt,hoofSurface:support.at,
    addRideSurface:(p,i,s)=>support.addMesh(p,i,s,100)};
}
test('both free-practice parks build closed rideable rollers and banked corners without a physics fork',()=>{
  const world=ground(),scene=new THREE.Scene();
  const parks=createBmxParks(scene,world,{},[]);
  assert.equal(parks.length,2);
  assert.equal(scene.children.length,2);
  for(const [i,p] of parks.entries()){
    const s=BMX_SITES[i];
    assert.ok(p.rows.length>100);
    assert.ok(Math.max(...p.rows.map(r=>r.roll))>s.roller*.94);
    assert.ok(Math.max(...p.rows.map(r=>r.bank))>s.bank*.94);
    const player={h:0};
    for(const [j,row] of p.rows.entries()){
      const next=p.rows[(j+1)%p.rows.length];
      assert.ok(Math.hypot(next.x-row.x,next.n-row.n)<.6);
      player.x=row.x;player.n=row.n;
      const pose=trackedGroundPose(world,player,1);
      assert.ok(Math.abs(pose.y-(2+.055+.018+row.roll))<.003);
      assert.ok(Number.isFinite(pose.at(0,.5)));
      assert.equal(world.hoofSurface(row.x,row.n),'dirt');
      assert.ok(Math.abs(row.roll-next.roll)<.46);
    }
    const bank=p.rows.reduce((a,b)=>a.bank>b.bank?a:b);
    const bx=bank.x+bank.ox*p.width,bn=bank.n+bank.on*p.width;
    assert.ok(ridingSupport(world,bx,bn)>2+s.bank*.9);
    assert.ok(p.clearings.length>10);
    assert.equal(world.roadHeightAt(p.entry.x,p.entry.n),-Infinity,'arrival is just outside track');
  }
  assert.ok(parks[1].roller>parks[0].roller);
  assert.deepEqual(createBmxParks(scene,world,{demo:true}),[]);
});
test('placement never overlays mapped protected areas or roads, and does not search beyond 35 metres',()=>{
  const s=BMX_SITES[0],world=ground();
  const blocked={green:[{kind:'pitch',pts:[[s.x-100,s.n-100],[s.x+100,s.n-100],[s.x+100,s.n+100],[s.x-100,s.n+100]]}]};
  assert.equal(planBmxPark(s,blocked,world),null);
  const road={roads:[{pts:[[s.x-4,s.n-100],[s.x-4,s.n+100]],w:7}]};
  const p=planBmxPark(s,road,world);
  assert.ok(p);
  assert.ok(Math.hypot(s.x-p.x,s.n-p.n)<=35.001);
  assert.ok(p.rows.every(r=>Math.abs(r.x-(s.x-4))>5));
});
// CI runs this against the real, full world, including elevation and road/fence support.
const real=existsSync(new URL('../data/laajasalo.json',import.meta.url));
test('both parks fit the actual world outside sports pitches, paths and fences',{skip:!real},async()=>{
  const {playWorld}=await import('./play-world.mjs');
  const {world,data}=await playWorld();
  const parks=createBmxParks(new THREE.Scene(),world,data);
  assert.equal(parks.length,2,'both physical parks must exist on the real map');
  for(const p of parks){
    assert.ok(world.walkable(p.entry.x,p.entry.n,.9));
    assert.ok(p.rows.every(r=>Number.isFinite(world.roadHeightAt(r.x,r.n))));
    const s=BMX_SITES.find(s=>s.id===p.id);
    assert.ok(Math.hypot(p.x-s.x,p.n-s.n)<=35.001);
  }
});
