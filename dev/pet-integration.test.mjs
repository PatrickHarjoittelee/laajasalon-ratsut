import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const THREE=await import('three');
const {createHorse,createWalker}=await import('../js/lumi.js');
const {createPetModel}=await import('../js/pet-models.mjs');
const {fitCarriedPet}=await import('../js/pet-carrier-fit.mjs');
const {createReins}=await import('../js/horse-reins.mjs');
const {ridingSupport,stepLimit}=await import('../js/hoof-ground.mjs');
const {normalizeEquipment,buyPet,buyTack,choosePetAtHome,petProduct,collarOf,coatOf,selectPetCoat,followPet}=await import('../js/pet-state.mjs');
const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const snippet=main.slice(main.indexOf('let activePetModel=null'),main.indexOf('function refreshFullscreenButton()'));
const setup=new Function('THREE','createPetModel','createReins','petProduct','collarOf','coatOf','fitCarriedPet','followPet','ridingSupport','stepLimit','S','horse','scene','world','player',`let foot=null,homestead=null;const homeDoor=()=>homestead?'out':null,petLevel=(p,limit)=>ridingSupport(world,p.x,p.n,limit);${snippet};return {run:updateCompanion,setFoot(f){foot=f},setHome(h){homestead=h},get model(){return activePetModel},get leash(){return petRope},get homeModels(){return homePetModels}}`);

test('actual companion update follows the animated saddle, dismounts to a distinct hand leash, and stays home across reload',()=>{
 const s={coins:2000,home:{x:0,n:0},...normalizeEquipment()};assert.equal(buyPet(s,'dog:0'),'ok');buyTack(s,'blanket','forest');
 const horse=createHorse({tack:s.tack}),walker=createWalker(),scene=new THREE.Scene();scene.add(horse.group,walker.group);
 const world={walkable:()=>true,inWater:()=>false,wadeable:()=>false,heightAt:()=>0,roadHeightAt:()=>-Infinity,floorAt:()=>0};const player={x:5,n:2,h:.7};
 const rig=setup(THREE,createPetModel,createReins,petProduct,collarOf,coatOf,fitCarriedPet,followPet,ridingSupport,stepLimit,s,horse,scene,world,player);
 horse.group.position.set(5,0,-2);horse.group.rotation.y=player.h;
 for(let f=0;f<25;f++){horse.animate(12,1/60,f<12?1:0,3);rig.run(1/60);assert.ok(rig.model.group.visible);assert.ok(rig.model.group.getWorldPosition(new THREE.Vector3()).distanceTo(horse.petAnchor(new THREE.Vector3()))<.45);}
 assert.equal(selectPetCoat(s,'dog:0',1),'ok');rig.run(.05);assert.equal(rig.model.coat,1);
 horse.setRider(false);rig.setFoot({figure:walker});walker.group.position.set(player.x,0,-player.n);walker.group.rotation.y=player.h;
 for(let f=0;f<50;f++){player.n+=.07;walker.group.position.z=-player.n;walker.animate(1.6,.05,false);rig.run(.05);assert.ok(rig.leash.mesh.visible);assert.ok(Math.hypot(rig.model.group.position.x-player.x,-rig.model.group.position.z-player.n)<2.7);}
 assert.equal(horse.petAnchor(new THREE.Vector3()),null);assert.ok(rig.model.group.scale.x===1);
 rig.setHome({inside:{x:0,n:0},inHouse:()=>true});player.x=0;player.n=0;assert.equal(choosePetAtHome(s,null,true),'ok');rig.run(.05);assert.equal(rig.model,null);assert.equal(rig.leash.mesh.visible,false);assert.equal(rig.homeModels.size,1);assert.equal([...rig.homeModels.values()][0].coat,1);
 assert.equal(selectPetCoat(s,'dog:0',2),'ok');rig.run(.05);assert.equal(rig.homeModels.size,1);assert.equal([...rig.homeModels.values()][0].coat,2);
 let saved=normalizeEquipment(JSON.parse(JSON.stringify(s.tack)),JSON.parse(JSON.stringify(s.pets)));assert.equal(saved.pets.active,null);assert.equal(saved.pets.owned[0],'dog:0');assert.equal(coatOf(saved.pets,'dog:0'),2);
 rig.setHome(null);rig.run(.05);assert.equal(rig.homeModels.size,0);
 assert.equal(choosePetAtHome(s,'dog:0',true),'ok');horse.setRider(true);rig.setFoot(null);rig.run(.05);assert.ok(rig.model.group.visible);assert.equal(rig.leash.mesh.visible,false);
 horse.dispose();walker.dispose();rig.model.dispose();
});
