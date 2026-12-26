import {gunzipSync} from 'node:zlib';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {regions,district,localScale,regionLoader} from '../js/regions.mjs';
import {WORLD} from '../js/geo.js';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});

test('one region everywhere and 1 km to nearest map edge',()=>{
  for(let x=WORLD.minX;x<=WORLD.maxX;x+=50)for(let n=WORLD.minN;n<=WORLD.maxN;n+=50)
    assert.equal(regions.filter(r=>x>=r.left&&x<r.right&&n>=r.bottom&&n<r.top).length,1);
  assert.equal(district(-1226,-732).id,'west');
  assert.equal(district(-3800,826).id,'zoo');
  assert.equal(district(34,1093).id,'centre');
  assert.equal(localScale(400,800),.2);
  assert.equal(localScale(1200,800),.4);
});
test('failed loading can be retried, overlapping requests install once',async()=>{
  const active=new Set(),r=regions[0];
  let calls=0,added=0;
  const ensure=regionLoader(active,async()=>{if(!calls++)throw Error('offline');return r;},()=>{added++});
  await assert.rejects(ensure(r));assert.equal(active.size,0);
  await Promise.all([ensure(r),ensure(r)]);await ensure(r);
  assert.equal(calls,2);assert.equal(added,1);assert.ok(active.has(r.id));
});
test('real map packs partition every building and can be installed after startup',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'lc-map-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  execFileSync(process.execPath,['tools/regions.mjs',dir]);
  // Compare decoded content, independent of zlib versions on developers' machines and CI.
  for(const id of ['base',...regions.map(r=>r.id)]){
    const file=id+'.json.gz';
    const current=gunzipSync(readFileSync(join('data/regions',file)));
    const expected=gunzipSync(readFileSync(join(dir,file)));
    assert.ok(current.equals(expected),file+' poikkeaa lähteistä. Päivitä kaikki kartta-aineistot komennolla node tools/regions.mjs');
  }
  const read=id=>JSON.parse(gunzipSync(readFileSync(join(dir,id+'.json.gz'))));
  const {map,built,land,revision,heights}=read('base');
  const indices=regions.flatMap(r=>read(r.id).buildings.map(b=>b[0]));
  assert.equal(indices.length,map.buildings.length);
  assert.equal(new Set(indices).size,map.buildings.length);
  const THREE=await import('three');
  const {buildWorld}=await import('../js/world.js');
  const {extendElevation}=await import('../js/west-map.mjs');
  const {splitIntoTiles}=await import('../js/tiles.js');
  const {createFlora}=await import('../js/flora.js');
  const {planLcTalli}=await import('../js/lctalli.js');
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
  const ints=f=>new Int16Array(Uint8Array.from(readFileSync(f)).buffer);
  map.elev=extendElevation({...JSON.parse(readFileSync('data/elevation.json')),vals:ints('data/elevation.bin')},{land,heights:new Int16Array(Uint8Array.from(Buffer.from(heights,'base64')).buffer)});
  map.regional=true;map.built=built;map.reserve=[planLcTalli(map)];
  const scene=new THREE.Scene(),world=buildWorld(scene,map,{lite:true});
  assert.ok(!scene.getObjectByName('Talot'));
  assert.ok(world.saariMall);
  assert.deepEqual(world.malls.map(m=>m.id).sort(),['hertsi','kulosaari-mall','redi','saari']);
  for(const id of ['west','zoo']){
    const group=new THREE.Group(),part=read(id);
    assert.equal(part.revision,revision);
    const {buildingBatches}=await import('../js/regions.mjs');
    const batches=[...buildingBatches(part,map.buildings)];
    assert.ok(batches.every(b=>b.buildings.length<=48));
    assert.deepEqual(batches.flatMap(b=>b.buildings).sort(),part.buildings.slice().sort());
    assert.equal(batches.flatMap(b=>b.lamps).length,part.lamps.length);
    for(const batch of batches)world.addDistrict(group,batch);
    part.green=part.green.map(i=>map.green[i]);part.wood=part.wood.map(i=>map.wood[i]);
    const plants=createFlora(group,part,part.city,world.flora,{detail:{thin:300,near:80,far:200}});
    assert.ok(plants.plants.length>0);
    splitIntoTiles(group);scene.add(group);
    assert.ok(group.getObjectByName('Talot').geometry.attributes.position.count>1000);
  }
});

test('browser loader reads compressed release base and requests only selected packs',async t=>{
  const {readBase,readPack}=await import('../js/region-ui.js');
  const calls=[];
  t.mock.method(globalThis,'fetch',async url=>{
    const f=url.split('?')[0];calls.push(f);
    return new Response(readFileSync(f));
  });
  const {map,west}=await readBase();
  const part=await readPack('west');
  assert.equal(west.heights.length,390*554);
  assert.equal(part.revision,map.revision);
  assert.deepEqual(calls,['./data/regions/base.json.gz','./data/regions/west.json.gz']);
  for(const r of regions)assert.equal((await readPack(r.id)).revision,map.revision);
});

test('Laajasalontie approach starts south at 500 m, also measures corner distances',async()=>{
  const {nearbyRegions,approachLoader}=await import('../js/regions.mjs');
  const active=new Set(['centre']);
  const south=regions.find(r=>r.id==='south');
  assert.ok(!nearbyRegions(100,901,active).includes(south));
  assert.ok(nearbyRegions(100,900,active).includes(south));
  assert.ok(nearbyRegions(-750,800,active).includes(south));
  assert.ok(!nearbyRegions(-751,800,active).includes(south));
  let finish,calls=0;
  const ensure=regionLoader(active,id=>new Promise(resolve=>{calls++;finish=()=>resolve(id);}),()=>{});
  const approach=approachLoader(active,ensure,assert.fail);
  for(let n=900;n>=350;n-=5)approach(100,n,1000);
  const travel=ensure(south);
  await Promise.resolve();
  assert.equal(calls,1);
  assert.ok(!active.has('south'));
  finish();await travel;
  assert.ok(active.has('south'));
  assert.ok(!nearbyRegions(100,399,active).includes(south));
});
