import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
import { vehicleMode, VEHICLES } from '../js/vehicle-mode.mjs';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const { createVehicleMount } = await import('../js/vehicle-mount.js');
const { BREEDS, encodeLook } = await import('../js/horse.js');
const { Vector3, Box3 } = await import('three');
const { normalizeWardrobe } = await import('../js/rider.mjs');
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('only known explicit URL choices select a vehicle; ordinary and invite URLs stay ordinary',()=>{
  for(const id of Object.keys(VEHICLES))assert.equal(vehicleMode('?ajoneuvo='+id),id);
  for(const q of ['', '?tili=1', '?demo=1','?ajoneuvo=horse','?ajoneuvo=__proto__','?ajoneuvo=bmx&ajoneuvo=ebike'])assert.equal(vehicleMode(q),null);
  assert.equal(vehicleMode('?demo=1&ajoneuvo=bmx'),'bmx');
});
test('all vehicle models implement the current mount API with stable wheel spin, rider and pet anchor',()=>{
  for(const id of Object.keys(VEHICLES))for(const [breed,B] of BREEDS.entries()){
    for(const body of ['girl','boy']){
      const opts={look:encodeLook({breed,face:0,socks:0,mane:0,pat:0,body:0}),riderLook:normalizeWardrobe({body}).look,tack:{saddlebag:true}};
      const h=createVehicleMount(id,opts);
      assert.equal(h.group.scale.x,B.scale,'existing collision scale preserved');
      assert.equal(h.breed,B.name);assert.equal(h.vehicle,id);
      const rider=h.group.getObjectByName('Ajaja');assert.ok(rider.visible);
      const wheel=h.group.getObjectByName('Etupyörä'),rear=h.group.getObjectByName('Takapyörä');
      assert.ok(wheel&&rear);
      h.group.position.set(13,2,7);h.group.rotation.y=.4;
      for(const [speed,air,vy] of [[0,0,0],[4,0,0],[19,0,0],[12,1,6],[12,1,-6],[-2,0,0]]){
        for(let i=0;i<5;i++)h.animate(speed,.05,air,vy,(x,z)=>z*.02);
        h.group.updateMatrixWorld(true);
        assert.ok(h.leadRing(new Vector3()).toArray().every(Number.isFinite));
        assert.ok(h.petAnchor(new Vector3()).toArray().every(Number.isFinite));
        const bound=new Box3().setFromObject(h.group,true);
        assert.ok([...bound.min.toArray(),...bound.max.toArray()].every(Number.isFinite));
      }
      assert.notEqual(wheel.rotation.x,0);assert.equal(wheel.rotation.x,rear.rotation.x);
      h.setRider(false);assert.equal(rider.visible,false);assert.equal(h.petCarrier(),null);
      h.setRider(true);assert.equal(rider.visible,true);assert.ok(h.petCarrier());
      h.setTack({saddlebag:false});assert.equal(h.petCarrier(),null);
      h.dispose();
    }
  }
});
test('the LC Ride launcher starts the exact original main game and no independent simulation',()=>{
  const launcher=read('ajo/index.html'),main=read('js/main.js');
  for(const id of Object.keys(VEHICLES))assert.match(launcher,new RegExp('href="\\.\\.\\/\\?ajoneuvo='+id+'"'));
  assert.doesNotMatch(launcher,/<script\b|<canvas\b/);
  assert.match(main,/const SAVE_KEY = 'laajasalon-ratsut-v1'/);
  assert.match(main,/const traits = \(\) => traitsOf\(decodeLook\(S.look\).breed\)/);
  assert.match(main,/horse = ownMount\(\{ coat: S.coat, look: S.look, riderLook: S.rider, tack: S.tack, gear: gearOf\(\) \}\)/);
  assert.match(main,/const ownMount = options => rideVehicle \? createVehicleMount\(rideVehicle, options\) : createHorse\(options\)/);
  assert.match(main,/\$\('#tGallop'\)\.addEventListener\('pointerdown', \(\) => cycleGait\(\)\)/);
  execFileSync(process.execPath,['--check',fileURLToPath(new URL('../js/vehicle-mount.js',import.meta.url))]);
});
