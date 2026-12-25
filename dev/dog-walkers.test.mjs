import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {dogWalkIndex,dogWalkPose,dogWalkPoseValid,validateDogWalkRoute} from '../js/dog-walker-routes.mjs';
import { DOG_PARKS } from '../js/local-landmarks.mjs';
import { createContacts } from '../js/traffic-contact.mjs';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const {Scene,Vector3}=await import('three');
const {createDogWalkers}=await import('../js/dog-walkers.js');
const fixture={roads:[{kind:'path',w:2.4,pts:[[0,0],[0,52]]},{kind:'path',w:2.4,pts:[[50,0],[50,52]]},{kind:'path',w:2.4,pts:[[100,0],[100,52]]},{kind:'path',w:2.4,pts:[[150,0],[150,52]]},{kind:'path',w:2.4,pts:[[200,0],[200,52]]},{kind:'path',w:2.4,pts:[[250,0],[250,52]]},{kind:'path',w:2.4,pts:[[300,0],[300,52]]},{kind:'road',w:6.5,pts:[[20,-50],[20,90]]}]};
const world={onLand:()=>true,inWater:()=>false,walkable:()=>true,heightAt:()=>2,roadHeightAt:(x,n)=>Math.abs(x-Math.round(x/50)*50)<=1.2&&n>=0&&n<=52?2.12:-Infinity};
test('mapped local routes cover original dog parks, not just Saari pilot',()=>{
  const data=JSON.parse(fs.readFileSync(new URL('../data/laajasalo.json',import.meta.url)));
  const index=dogWalkIndex(data);assert(index.routes.length>700);
  for(const p of DOG_PARKS)assert(index.near(p,220).length>0,p.name);
  for(const r of index.routes)assert(r.length>=21.99&&r.length<=54.01&&r.width>=1.8);
  assert.equal(dogWalkIndex({...data,demo:true}).routes.length,0);
});
test('route candidates avoid motor corridors; a fence splits a mapped sidewalk into a safe continuous run',()=>{
  const ix=dogWalkIndex(fixture),r=ix.near({x:0,n:20})[0];
  assert(!ix.roadClear(20,20));assert(ix.roadClear(0,20));
  const fenced={...world,walkable:(x,n)=>n<26||n>32};
  const route=validateDogWalkRoute(fenced,ix,r,1);assert(route);
  for(let t=route.lo;t<=route.hi;t+=.2)assert(dogWalkPoseValid(fenced,ix,dogWalkPose(route,t,route.dir)));
  assert.equal(validateDogWalkRoute({...world,inWater:()=>true},ix,r,1),null);
  assert.equal(validateDogWalkRoute({...world,roadHeightAt:()=>-Infinity},ix,r,1),null);
});
test('mobile dog walking models move on supported paths, leash stays attached, cull away and only handler incurs one contact fine',()=>{
  const scene=new Scene(),walkers=createDogWalkers(scene,world,fixture,{lite:true}),viewer={x:100,n:20};
  assert.equal(walkers.actors.length,4);walkers.update(.05,viewer);
  assert.equal(walkers.actors.filter(a=>a.group.visible).length,4);
  const a=walkers.actors.find(a=>a.group.visible),start=a.group.position.clone(),dogStart=a.dog.position.clone();
  for(let j=0;j<20;j++)walkers.update(.05,viewer);
  assert(a.group.position.distanceTo(start)>.8);assert(a.dog.position.distanceTo(dogStart)>.8);
  for(const actor of walkers.actors)if(actor.group.visible){
    const p=actor.group.position,d=actor.dog.position;assert(actor.kind==='pedestrian');assert(actor.leash.visible);assert(actor.leash.scale.y>1&&actor.leash.scale.y<2.8);
    assert(Math.abs(p.y-(world.roadHeightAt(p.x,-p.z)+.025))<1e-8);assert(Math.abs(d.y-(world.roadHeightAt(d.x,-d.z)+.025))<1e-8);
    for(const obj of [actor.group,actor.dog,actor.leash])obj.traverse(o=>{if(o.geometry)assert(o.geometry.attributes.position.array.every(Number.isFinite));});
    actor.leash.updateMatrixWorld(true);const ends=[new Vector3(0,-.5,0),new Vector3(0,.5,0)].map(p=>actor.leash.localToWorld(p));
    assert(ends.some(q=>q.distanceTo(p)<1.4));assert(ends.some(q=>q.distanceTo(d)<1.4));
  }
  const detect=createContacts();const pos=a.group.position;const h={x:pos.x,n:-pos.z,h:a.group.rotation.y,scale:1,ground:pos.y,y:0,vy:0,speed:7.5};
  assert.deepEqual(detect(h,walkers,null).fines,['pedestrian']);assert.deepEqual(detect(h,walkers,null).fines,[]);
  assert.ok(a.fall);const fallenPos=a.group.position.clone(),dogPosition=a.dog.position.clone();
  for(let j=0;j<12;j++)walkers.update(.05,viewer);
  assert.ok(Math.abs(a.group.rotation.z)>1.3);assert.ok(Math.abs(a.group.position.x-fallenPos.x)<1e-8);
  assert.ok(a.dog.position.distanceTo(dogPosition)<1e-8);assert.equal(a.dog.rotation.z,0);
  assert.ok(a.leash.visible&&a.leash.scale.y>0&&a.leash.scale.y<3.2);
  for(let j=0;j<35;j++)walkers.update(.05,viewer);
  assert.equal(a.fall,null);assert.equal(a.group.rotation.z,0);
  walkers.update(.05,{x:9999,n:9999});assert(walkers.actors.every(a=>!a.group.visible&&!a.dog.visible&&!a.leash.visible));
  assert.equal(createDogWalkers(new Scene(),world,{demo:true,roads:fixture.roads}).actors.length,0);
});
