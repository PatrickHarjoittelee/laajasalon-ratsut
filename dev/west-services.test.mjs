import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { WORLD, OLD_WORLD } from '../js/geo.js';
import { WEST_SHOPS, WEST_DOG_PARKS, westParkFences } from '../js/west-service-data.mjs';
import { WEST_STABLES, planWestServices, parkCareLocations, parkCareSpot, outsideParks } from '../js/west-services.mjs';
import { DOG_PARKS } from '../js/local-landmarks.mjs';
import { parkCareOptions } from '../js/kiosk-care.mjs';
import { fenceStyle } from '../js/map-fences.mjs';

const westData={westLoaded:true};

test('sparse real shop selection spans all new destinations, IDs and park polygons are unique',()=>{
  assert.equal(WEST_SHOPS.length,28);
  assert.equal(new Set(WEST_SHOPS.map(s=>s.id)).size,WEST_SHOPS.length);
  for(const s of WEST_SHOPS){
    assert.ok(s.x<OLD_WORLD.minX && s.x>WORLD.minX && s.n>WORLD.minN && s.n<WORLD.maxN,s.name);
    assert.ok(/^(osm:(node|way):\d+|hel:\d+)$/.test(s.id));
  }
  for(const area of ['Kulosaari','Mustikkamaa','Korkeasaari','Nihti','Kalasatama','Verkkosaari','Merihaka'])
    assert.ok(WEST_SHOPS.some(s=>s.area===area),area);
  assert.equal(new Set(WEST_DOG_PARKS.flatMap(p=>p.osm)).size,12);
  for(const p of WEST_DOG_PARKS) {
    assert.ok(p.hel&&p.name.includes('koira-aitaus'));
    assert.ok(p.polys.every(poly=>poly.length>=3));
    assert.ok(p.x<OLD_WORLD.minX && p.x>WORLD.minX);
  }
  const combined=parkCareLocations(westData);
  assert.equal(combined.length,DOG_PARKS.length+WEST_DOG_PARKS.length);
  assert.deepEqual(combined.slice(0,DOG_PARKS.length),DOG_PARKS);
  assert.equal(new Set(combined.map(p=>p.osm[0])).size,combined.length);
  assert.equal(WEST_STABLES.length,3);
  assert.ok(WEST_STABLES.every(s=>s.name.includes('pelitalli')));
  assert.deepEqual(planWestServices({demo:true},null),[]);
  assert.deepEqual(planWestServices({},null),[]);
  assert.deepEqual(parkCareLocations({demo:true}),[]);
  assert.deepEqual(parkCareLocations({}),DOG_PARKS);
});

test('park care restores water and cleanliness for free and saves, without mood or economy changes',()=>{
  const state={coins:17,stats:{water:20,clean:15,mood:40}};
  let saves=0,huds=0;
  const items=parkCareOptions({
    addStat:(k,n)=>state.stats[k]=Math.min(100,state.stats[k]+n),
    toast:()=>{},save:()=>saves++,refreshHud:()=>huds++,
  });
  assert.equal(items.length,2);
  assert.equal(items.every(i=>i.cost===undefined),true);
  items[0].run();items[1].run();
  assert.equal(state.stats.water,80);assert.equal(state.stats.clean,50);
  items[0].run();items[1].run();items[1].run();
  assert.deepEqual(state,{coins:17,stats:{water:100,clean:100,mood:40}});
  assert.equal(saves,5);assert.equal(huds,5);
});

test('new dog-park boundaries are nonjumpable wire fences with actual pedestrian gate gaps',()=>{
  const f=westParkFences(westData);
  assert.ok(f.length>40);
  assert.ok(f.every(p=>fenceStyle(p).jumpable===false&&p.type==='Verkkoaita'));
  const allGatePoints=WEST_DOG_PARKS.flatMap(p=>p.gates);
  assert.ok(allGatePoints.length>=8);
  for(const g of allGatePoints) {
    const closest=Math.min(...f.flatMap(p=>p.pts.map(q=>Math.hypot(q[0]-g[0],q[1]-g[1]))));
    assert.ok(closest>=.15,'gate opening preserved');
  }
  assert.deepEqual(westParkFences({demo:true}),[]);
  assert.deepEqual(westParkFences({}),[]);
});

test('combined real map places service signs, three stables and all park wash stops on safe dry land',async()=>{
  registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
  const THREE=await import('three'),{buildWorld}=await import('../js/world.js');
  const {readWestMap,appendWest,extendElevation}=await import('../js/west-map.mjs');
  const {planLcTalli}=await import('../js/lctalli.js');
  const {makeParkCareStop,makeServiceSign}=await import('../js/landmark-models.js');
  const {makeZooVisit}=await import('../js/zoo-visit.mjs');
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
  const read=f=>JSON.parse(readFileSync(new URL('../data/'+f,import.meta.url)));
  const west=await readWestMap(f=>Promise.resolve(read('west/'+f)));
  const data=appendWest(read('laajasalo.json'),west);
  const elev=read('elevation.json'),raw=readFileSync(new URL('../data/elevation.bin',import.meta.url));
  elev.vals=new Int16Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
  data.elev=extendElevation(elev,west);data.reserve=[planLcTalli(data)];data.built=read('rakennettu.json');data.fences=read('fences.json').fences;data.marine=read('marinas.json');
  const world=buildWorld(new THREE.Scene(),data,{lite:true});
  const parks=parkCareLocations(data),known=[];
  const safe=p=>world.onLand(p.x,p.n)&&!world.inWater(p.x,p.n)&&world.walkable(p.x,p.n,1)&&world.rideable(p.x,p.n,.9);
  for(const p of parks){
    const f=parkCareSpot(p,world,parks,known);
    assert.ok(f,p.name); assert.ok(safe(f),p.name+' dry and playable');
    assert.ok(outsideParks(f.x,f.n,parks,2.7),p.name+' outside');
    assert.ok(Math.hypot(f.x-p.x,f.n-p.n)<=60.001,p.name+' near actual park');
    known.push({...p,...f,type:'landmark'});
  }
  const services=planWestServices(data,world,known);
  assert.equal(services.filter(p=>p.type==='kiosk').length,WEST_SHOPS.length);
  assert.equal(services.filter(p=>p.type==='stable').length,3);
  assert.equal(new Set(services.map(p=>p.key)).size,services.length);
  for(const p of services){
    assert.ok(safe(p),p.name+' dry, walkable and rideable');
    const anchor=[...WEST_SHOPS,...WEST_STABLES].find(s=>s.id===p.id);
    assert.ok(Math.hypot(anchor.x-p.x,anchor.n-p.n)<=(p.type==='stable'?120:60)+.001,p.name+' near anchor');
    assert.ok(services.every(q=>q===p||Math.hypot(q.x-p.x,q.n-p.n)>=20.99));
  }
  const zoo=makeZooVisit(world);assert.ok(zoo);
  for(const p of services.filter(p=>p.area==='Korkeasaari')) {
    assert.ok(zoo.contains(p.x,p.n),p.name+' inside ticket zone');
    assert.equal(zoo.travelDestination(p,{}),zoo.gate);
  }
  const duplicate=services.find(p=>p.name==='Alepa Kulosaari');
  const notDuplicated=planWestServices(data,world,[...known,duplicate]);
  assert.ok(!notDuplicated.some(p=>p.id===duplicate.id));
  for(const model of [makeParkCareStop(),makeServiceSign()]) {
    const box=new THREE.Box3().setFromObject(model);
    assert.ok(box.getSize(new THREE.Vector3()).length()>0);
    assert.ok(box.max.y<2.3 && box.min.y>=-1e-6);
  }
});
