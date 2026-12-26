import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks,createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const THREE=await import('three');
const {buildWorld}=await import('../js/world.js');
const {extendElevation}=await import('../js/west-map.mjs');
const {planLcTalli}=await import('../js/lctalli.js');
const {mallInteraction}=await import('../js/saari-mall.js');
const {ridingSupport}=await import('../js/hoof-ground.mjs');
const {WEST_BUILDINGS}=await import('../js/west-landmarks.mjs');
const {project}=await import('../js/geo.js');
const {beginRecovery,nearestCare,careReady,recover}=await import('../js/traffic-contact.mjs');
const read=f=>readFileSync(new URL('../data/'+f,import.meta.url)),json=f=>JSON.parse(read(f)),pack=f=>JSON.parse(gunzipSync(read('regions/'+f+'.json.gz')));
const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const ids=['saari','hertsi','redi','kulosaari-mall'];
let built;
function worldFixture(){
 if(built)return built;
 if(process.env.MALL_REAL_CANVAS==='1'){
   const require=createRequire(import.meta.url),{createCanvas}=require('@napi-rs/canvas');
   globalThis.document={createElement:()=>createCanvas(1,1)};
 }else globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
 const {map:data,built:city,land,heights}=pack('base');
 const ints=b=>new Int16Array(Uint8Array.from(b).buffer);
 data.elev=extendElevation({...json('elevation.json'),vals:ints(read('elevation.bin'))},{land,heights:ints(Buffer.from(heights,'base64'))});
 data.regional=true;data.built=city;data.reserve=[planLcTalli(data)];data.fences=json('fences.json').fences;data.marine=json('marinas.json');
 const scene=new THREE.Scene(),world=buildWorld(scene,data,{lite:true});
 return built={scene,world,data};
}
function walkReach(world,mall,from,radius=.35,step=.75){
 const bounds=[...mall.plan.outline,[from.x,from.n],[mall.entry.x,mall.entry.n]];
 const minX=Math.min(...bounds.map(p=>p[0]))-22,maxX=Math.max(...bounds.map(p=>p[0]))+22,minN=Math.min(...bounds.map(p=>p[1]))-22,maxN=Math.max(...bounds.map(p=>p[1]))+22;
 const start=[Math.round(from.x/step),Math.round(from.n/step)], queue=[start],seen=new Set(),reached=[];
 const key=(x,n)=>x+':'+n;seen.add(key(...start));
 for(let k=0;k<queue.length;k++){
  const [x,n]=queue[k],px=x*step,pn=n*step;
  if(px<minX||px>maxX||pn<minN||pn>maxN||!world.walkable(px,pn,radius))continue;
  reached.push([px,pn]);
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+a,v=n+b,id=key(u,v);if(!seen.has(id)){seen.add(id);queue.push([u,v]);}}
 }
 return reached;
}
test('regional base builds all four shopping centres from shared footprints; real map routes and shop functionality',()=>{
 const {world,data,scene}=worldFixture();
 assert.deepEqual(world.malls.map(m=>m.id).sort(),ids.slice().sort());
 assert.equal(world.saariMall,world.malls.find(m=>m.id==='saari'));
 for(const mall of world.malls){
  const prefix=mall.name+' ';
  assert.equal(mall.shops.length,4,prefix+'all four services');
  assert.equal(mall.hitchValid,true,prefix+'validated outdoor hitch');
  const layout=mall.plan.layout;
  for(let n=-layout.length/2+.5;n<layout.length/2;n+=.5){
   const [x,y]=layout.at(0,n);assert.ok(world.walkable(x,y,.35),prefix+'unbroken central aisle '+n);
  }
  assert.equal(mall.shops.filter(s=>s.side<0).length,2);
  assert.equal(mall.shops.filter(s=>s.side>0).length,2);
  assert.ok(mall.decor.waypoints.length>=2,prefix+'entrance to aisle signage');
  for(const [x,n] of mall.decor.waypoints)assert.ok(world.walkable(x,n,.35),prefix+'wayfinding unobstructed');
  const lamp=mall.root.children.find(o=>o.isPointLight);assert.ok(lamp&&!lamp.visible,prefix+'indoor lighting starts off');
  mall.update(.016,mall.shops[0],mall.shops[0]);assert.ok(lamp.visible);
  assert.ok(Math.hypot(lamp.position.x-mall.shops[0].x,lamp.position.z+mall.shops[0].n)<.1,prefix+'light at player');
  mall.update(.016,mall.hitch,mall.hitch);assert.equal(lamp.visible,false);

  assert.equal(world.mallAt(mall.hitch.x,mall.hitch.n),null,prefix+'outside hitch');
  assert.ok(world.onLand(mall.hitch.x,mall.hitch.n)&&!world.inWater(mall.hitch.x,mall.hitch.n),prefix+'dry hitch');
  assert.ok(world.rideable(mall.hitch.x,mall.hitch.n,.9),prefix+'mount-safe hitch');
  assert.ok(world.walkable(mall.entry.x,mall.entry.n,.35),prefix+'dry door approach');
  const door=mall.plan.door;let last=null;
  for(let d=(mall.rampLen||3)+.5;d>=-3;d-=.25){
    const x=door.point[0]+door.out[0]*d,n=door.point[1]+door.out[1]*d;
    assert.ok(world.walkable(x,n,.35),prefix+'open exterior ramp '+d);
    const y=ridingSupport(world,x,n);
    if(last!==null)assert.ok(Math.abs(y-last)<.26,prefix+'smooth foot support '+d);
    last=y;
  }
  const route=walkReach(world,mall,mall.hitch);
  for(const shop of mall.shops){
   assert.equal(world.mallAt(shop.x,shop.n),mall,prefix+shop.name+' inside');
   assert.ok(world.walkable(shop.x,shop.n,.35),prefix+shop.name+' walkable');
   const [cx,cn]=shop.center;
   for(let t=0;t<=1;t+=.1){const x=shop.door.x+(cx-shop.door.x)*t,n=shop.door.n+(cn-shop.door.n)*t;
     assert.ok(world.walkable(x,n,.35),prefix+shop.name+' open doorway into store');
   }
   assert.ok(!world.rideable(shop.x,shop.n,.9),prefix+shop.name+' no horse');
   assert.ok(route.some(([x,n])=>Math.hypot(x-shop.x,n-shop.n)<1),prefix+shop.name+' connected route from hitch');
   const type=shop.id==='rider'?'equipment':shop.id==='pets'?'pets':'food';
   assert.equal(mallInteraction(mall,shop,{tiedMall:mall.id}).type,type);
   assert.equal(mallInteraction(mall,{x:cx,n:cn},{tiedMall:mall.id}).type,type);
   assert.equal(mallInteraction(mall,shop,null).type,'guide');
   assert.ok(ridingSupport(world,shop.x,shop.n)>=mall.floor,prefix+'supports rider');
  }
  assert.equal(mallInteraction(mall,mall.hitch,{...mall.hitch,tiedMall:mall.id}).type,'untie');
  assert.notEqual(mallInteraction(mall,mall.hitch,{...mall.hitch,tiedMall:'other'}).type,'untie');
  // Recovery and fast travel continue to use an exterior POI.
  const outdoor={...mall.hitch,type:'landmark',cat:'mall',shop:true,r:20,name:mall.name};
  const state={stats:{food:80,water:80,clean:80,energy:80,mood:80}};beginRecovery(state,{...mall.hitch,h:0});
  const led={...mall.hitch,leading:true},walker={x:mall.hitch.x+.5,n:mall.hitch.n},target=nearestCare([outdoor],led);
  state.recovery.walked=2.1;assert.ok(careReady(state,led,walker,target));assert.ok(recover(state,led,walker,target));
  let vertices=0,meshes=0;mall.root.traverse(o=>{if(o.isMesh){vertices+=o.geometry.attributes.position.count;meshes++;}});
  assert.ok(vertices<145000&&meshes<100,prefix+'bounded geometry '+vertices+'/'+meshes);
  console.log(mall.id,'floor',mall.floor.toFixed(2),'hitch',mall.hitch.x.toFixed(2),mall.hitch.n.toFixed(2),'shops',mall.shops.map(s=>s.id).join('/'),'vertices',vertices,'meshes',meshes);
 }
 for(const tower of WEST_BUILDINGS.filter(s=>s.kind==='tower')){
  const b=data.buildings.find(b=>b.id===tower.id);assert.ok(b);
  assert.ok(world.malls.every(m=>!m.plan.owns(b)),tower.name+' retained as mapped high-rise');
 }
 // Installing a previously unloaded west/east district must not clone
 // custom mall meshes, or replace a mall's stable ID/interaction state.
 const roots=world.malls.map(m=>m.root);
 for(const id of ['west','centre']){const group=new THREE.Group(),part=pack(id);world.addDistrict(group,part);scene.add(group);}
 assert.deepEqual(world.malls.map(m=>m.root),roots);
});
test('actual main mall action routes shopping and tether release to the specific centre; old discovery keys retained',()=>{
 const {world,data}=worldFixture(),player={x:0,n:0},calls=[];
 const code=main.slice(main.indexOf('function mallContext()'),main.indexOf('function interact()'));
 const init=new Function('world','player','mallInteraction','calls',`let foot=null,nearest=null;const homeworkGuard=()=>true;const toast=s=>calls.push(['toast',s]);const setLeading=(on)=>calls.push(['leading',on]);const showMountButton=()=>{};const riderShop=t=>calls.push(['equipment',t]);const petStore=()=>calls.push(['pets',currentMallName()]);const snackItems=()=>[];const closeMenu=()=>{};const openMenu=f=>calls.push(['food',f().title]);${code};return {act:()=>mallAction()?.run(),setFoot:f=>foot=f,get foot(){return foot}};`);
 const api=init(world,player,mallInteraction,calls);
 for(const mall of world.malls){
  Object.assign(player,mall.hitch);api.setFoot({...mall.hitch});api.act();assert.equal(api.foot.tiedMall,mall.id);
  for(const shop of mall.shops){Object.assign(player,shop);api.act();const call=calls.at(-1);assert.ok(call[1].includes(mall.name),mall.name+' local menu title');}
  const other=world.malls.find(m=>m.id!==mall.id);Object.assign(player,other.hitch);api.act();assert.equal(api.foot.tiedMall,mall.id);
  Object.assign(player,mall.hitch);api.act();assert.equal(api.foot.tiedMall,null);
 }
 const poiCode=main.slice(main.indexOf('  // The actual ground-floor mall footprints'),main.indexOf('  // Esteradat ja maastoradat'));
 const pois=[],LM={mall:{emoji:'🛍️',color:'#abcdef'},school:{emoji:'S'}};
 const place=new Function('world','data','LM','THREE','makeBeacon','addPoi','project',poiCode);
 place(world,data,LM,THREE,()=>new THREE.Group(),(type,name,x,n,g,extra)=>pois.push({type,name,x,n,...extra}),project);
 const shops=pois.filter(p=>p.shop);assert.equal(shops.length,4);
 assert.deepEqual(shops.map(p=>p.mall.id).sort(),ids.slice().sort());
 for(const l of data.landmarks.filter(l=>l.cat==='mall')){
  assert.ok(shops.some(p=>p.key===`lm|mall|${l.name}|${Math.round(l.x/25)},${Math.round(l.n/25)}`),l.name+' legacy discovery key');
 }
});
