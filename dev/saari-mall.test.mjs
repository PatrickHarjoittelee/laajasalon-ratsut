import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const {Scene,Vector3}=await import('three');
const {saariMallPlan,mallInteraction}=await import('../js/saari-mall.js');
const {buildWorld}=await import('../js/world.js');
const {readWestMap,appendWest,extendElevation}=await import('../js/west-map.mjs');
const {planLcTalli}=await import('../js/lctalli.js');
const {area}=await import('../js/geo.js');
const {ridingSupport}=await import('../js/hoof-ground.mjs');
const j=name=>JSON.parse(readFileSync(new URL('../data/'+name,import.meta.url)));
test('Saari joins only the two actual source polygons and retains the mapped east main entrance',()=>{
 const d=j('laajasalo.json'),p=saariMallPlan(d);assert.ok(p);
 assert.equal(p.parts.length,2);assert.ok(Math.abs(Math.abs(area(p.outline))-p.parts.reduce((s,b)=>s+Math.abs(area(b.pts)),0))<20);
 assert.ok(Math.hypot(p.door.point[0]-22.78,p.door.point[1]-1130.59)<.1);
 assert.ok(p.door.half>1.8);
 assert.equal(saariMallPlan({...d,demo:true}),null);
 assert.equal(saariMallPlan({...d,buildings:d.buildings.filter(b=>b.id!==1079281924)}),null);
});

test('actual mall world: one exterior hitch, physically accessible doors/four stores, dry ramp and horse exclusion',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
 const west=await readWestMap(f=>Promise.resolve(j('west/'+f))),data=appendWest(j('laajasalo.json'),west);
 const elev=j('elevation.json'),raw=readFileSync(new URL('../data/elevation.bin',import.meta.url));
 elev.vals=new Int16Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
 data.elev=extendElevation(elev,west);data.reserve=[planLcTalli(data)];data.built=j('rakennettu.json');data.fences=j('fences.json').fences;data.marine=j('marinas.json');
 const scene=new Scene(),world=buildWorld(scene,data,{lite:true}),mall=world.saariMall;
 assert.ok(mall);assert.equal(mall.shops.length,4);assert.ok(mall.floor>8&&mall.floor<10);
 assert.ok(world.walkable(mall.hitch.x,mall.hitch.n,.35));assert.ok(world.rideable(mall.hitch.x,mall.hitch.n,.9));assert.ok(world.onLand(mall.hitch.x,mall.hitch.n)&&!world.inWater(mall.hitch.x,mall.hitch.n));
 const {plan}=mall,{point,out,tangent}=plan.door;let last=null;
 // Physical sign must stay inside the main entrance's span and lintel.
 const title=mall.root.getObjectByName('KAUPPAKESKUS SAARI');
 assert.ok(title.geometry.parameters.width<plan.door.half*2);
 assert.ok(title.geometry.parameters.height<.56);
 assert.ok(title.position.y+title.geometry.parameters.height/2<mall.floor+3.9);
 const tile=mall.root.getObjectByName('Saaren kävelylattia');
 assert.ok(tile.material.map&&tile.material.map.repeat.x>0);
 assert.ok(mall.root.getObjectByName('Saaren sisävalaistus'));
 // Decorative furniture fits within the real envelope and cannot be walked
 // through. Budget stays small enough for a single mall on a phone.
 assert.ok(mall.decor.islands>=8&&mall.decor.displayBays>=4);
 assert.ok(mall.decor.arcades>=5&&mall.decor.aisleSeats>=4);
 for(const f of mall.decor.solidFixtures){
  assert.ok(mall.contains(f.x,f.n));
  assert.ok(!world.walkable(f.x,f.n,.35),'solid visible indoor fixture '+f.x+' '+f.n);
 }
 let vertices=0,meshes=0;
 mall.root.traverse(o=>{if(o.isMesh){vertices+=o.geometry.attributes.position.count;meshes++;}});
 assert.ok(vertices<74000&&meshes<52,'mall geometry budget');
 const {layout}=mall.plan;
 for(let t=-layout.length/2+.5;t<=layout.length/2-.5;t+=.5){
  const [x,n]=layout.at(0,t);
  assert.ok(mall.contains(x,n),'centre walkway inside '+n);
  assert.ok(world.walkable(x,n,.35),'centre walkway clear '+n);
 }
 assert.ok(mall.hitchValid);
 for(const shop of mall.shops){
  const local=layout.shops.find(s=>s.id===shop.id),start=layout.at(0,local.along),end=local.center;
  for(let t=0;t<=1.001;t+=.04){const x=start[0]+(end[0]-start[0])*t,n=start[1]+(end[1]-start[1])*t;assert.ok(world.walkable(x,n,.35),shop.name+' aisle door approach '+t);}
  assert.ok(Math.hypot(shop.door.x-start[0],shop.door.n-start[1])<layout.half+.01);
  assert.equal(mallInteraction(mall,{x:local.center[0],n:local.center[1]},{tiedMall:mall.id}).shop.id,shop.id);
 }

 for(let a=4;a>=-5;a-=.25){
  const x=point[0]+out[0]*a,n=point[1]+out[1]*a,y=ridingSupport(world,x,n);
  assert.ok(world.walkable(x,n,.35),'door path '+a);
  if(a<.8) assert.ok(!world.rideable(x,n,.9),'no horse entry');
  if(last!=null)assert.ok(Math.abs(last-y)<.2,'ramp rise '+a);
  last=y;
 }
 // Solid glass facade remains a collision wall beside the open doorway.
 const side=[point[0]+tangent[0]*3,point[1]+tangent[1]*3];assert.ok(!world.walkable(...side,.35));
 const findRoute=(from,to,r=.35)=>{
  const step=.75,cells=[[Math.round(from.x/step),Math.round(from.n/step)]],seen=new Set();
  for(let i=0;i<cells.length;i++){
   const [x,n]=cells[i],px=x*step,pn=n*step,k=x+':'+n;
   if(seen.has(k))continue;seen.add(k);
   if(px<-35||px>49||pn<1005||pn>1165||!world.walkable(px,pn,r))continue;
   if(Math.hypot(px-to.x,pn-to.n)<.95)return true;
   for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(!seen.has((x+a)+':'+(n+b)))cells.push([x+a,n+b]);
  }
  return false;
 };
 for(const shop of mall.shops){
  assert.ok(mall.contains(shop.x,shop.n));assert.ok(!world.rideable(shop.x,shop.n,.9));
  assert.ok(findRoute(mall.hitch,shop),shop.name+' walk from tether');
  assert.equal(mallInteraction(mall,shop,{tiedSaari:true}).type,shop.id==='rider'?'equipment':shop.id==='pets'?'pets':'food');
  assert.equal(mallInteraction(mall,shop,null).type,'guide');
  assert.ok(!mall.contains(...Object.values(world.findFree(shop.x,shop.n,100,.35))));
 }
 // The original external shop POI remains an exact mounted arrival and
 // full recovery endpoint, not one of the horse-forbidden interior stalls.
 const {beginRecovery,nearestCare,careReady,recover}=await import('../js/traffic-contact.mjs');
 const road={x:30,n:1137};
 assert.ok(world.walkable(road.x,road.n,.9));
 assert.ok(findRoute(road,mall.hitch,.9),'horse can be led from the Saari road to outdoor care');
 const outdoor={...mall.hitch,type:'landmark',cat:'mall',shop:true,r:20,name:'Kauppakeskus Saari'};
 assert.ok(!mall.contains(outdoor.x,outdoor.n)&&world.rideable(outdoor.x,outdoor.n,.9));
 const state={stats:{food:80,water:80,clean:80,energy:80,mood:80}};
 beginRecovery(state,{...road,h:0});
 const led={...mall.hitch,leading:true},walker={x:mall.hitch.x+.5,n:mall.hitch.n},target=nearestCare([outdoor],led);
 assert.equal(target.place,outdoor);assert.equal(careReady(state,led,walker,target),false);
 state.recovery.walked=2.1;assert.ok(careReady(state,led,walker,target));assert.ok(recover(state,led,walker,target));
 assert.ok(Object.values(state.stats).every(v=>v===100));
 const foot={...mall.hitch,tiedSaari:false};
 assert.equal(mallInteraction(mall,mall.hitch,null).type,'guide');
 assert.equal(mallInteraction(mall,mall.hitch,foot).type,'tie');
 assert.equal(mallInteraction(mall,mall.hitch,{...foot,tiedSaari:true}).type,'untie');
 assert.equal(mallInteraction(mall,mall.entry,{tiedSaari:true}).type,'guide');
 const roof=mall.root.getObjectByName('Saaren katot'),rope=mall.root.getObjectByName('Saaren kiinnitysköysi');
 const s=mall.shops[0];mall.update(.1,s,s,new Vector3(mall.hitch.x,mall.floor+1,-mall.hitch.n));assert.equal(roof.visible,false);assert.equal(rope.visible,true);assert.equal(mall.root.getObjectByName('Saaren aktiivinen sisävalo').visible,true);
 mall.update(.1,{x:200,n:1200},{x:200,n:1200});assert.equal(roof.visible,true);assert.equal(rope.visible,false);assert.equal(mall.root.getObjectByName('Saaren aktiivinen sisävalo').visible,false);
});
