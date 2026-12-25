import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const THREE=await import('three');
const {buildWorld}=await import('../js/world.js');
const {planLcTalli}=await import('../js/lctalli.js');
const {readWestMap,appendWest,extendElevation}=await import('../js/west-map.mjs');
// Same CPU scene builder as the playable real map; no browser/GPU required.
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
const read=f=>JSON.parse(readFileSync(new URL('../data/'+f,import.meta.url)));
test('zoo patrols, windows and returns are reachable from the ticket booth',async()=>{
 const west=await readWestMap(f=>Promise.resolve(read('west/'+f)));
 const data=appendWest(read('laajasalo.json'),west), e=read('elevation.json'), bytes=readFileSync(new URL('../data/elevation.bin',import.meta.url));
 data.elev=extendElevation({...e,vals:new Int16Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))},west);
 data.built=read('rakennettu.json');data.reserve=[planLcTalli(data)];
 data.fences=read('fences.json').fences;data.marine=read('marinas.json');
 const scene=new THREE.Scene(),world=buildWorld(scene,data,{lite:true});
const zoo=(await import('../js/zoo-visit.mjs')).makeZooVisit(world);
const {createZoo}=await import('../js/zoo.js');
const {routes,home,houses}=await import('../js/monkeys.mjs');
const state={coins:0}, actor=new THREE.Group();
actor.name='Ratsastaja';
const animals=createZoo(scene,world,zoo,state,()=>new THREE.Group());
// Flood the island on a 2 m grid after adding the enclosures.
const seen=new Set(), q=[[Math.round(zoo.gate.x),Math.round(zoo.gate.n)]];
for(const [x,n] of q){
 for(const [a,b] of [[x+2,n],[x-2,n],[x,n+2],[x,n-2]]){
   const k=a+','+b;
   if(seen.has(k)||a< -4000||a> -3400||b<360||b>840)continue;
   seen.add(k);
   if(world.walkable(a,b,1.08)&&!world.inWater(a,b))q.push([a,b]);
 }
}
const reachable=new Set(q.map(p=>p.join(',')));
for(const [x,n] of houses){
  assert.ok([-6,6].some(d=>[-2,0,2].some(a=>reachable.has([x+a,n+d].join(',')))),[x,n].join(','));
  assert.ok(!world.walkable(x,n,.35));
}
assert.ok(world.walkable(home.x,home.n,.35));
assert.equal(animals.action({x:routes[0][0],n:routes[0][1]}),null);
state.korkeasaariTicket=true;
for(const [x,n] of routes){
  for(let d=-10;d<=10;d++){
    if(d%2===0)assert.ok(reachable.has([x+d,n].join(',')),[x+d,n].join(','));
    assert.ok(zoo.contains(x+d,n)&&world.walkable(x+d,n,.4));
  }
  const p={x,n};
  animals.update(.01,p,actor);
  const target=animals.target(p);
  assert.equal(target.n,n);
  assert.ok(animals.action(target).run());
  animals.update(.01,home,actor);
  assert.equal(actor.children.length,1);
  assert.ok(animals.action(home).run());
}
animals.update(.01,home,actor);
assert.equal(actor.children.length,0);
assert.equal(state.coins,1500);
assert.equal(animals.target(home),null);
});
