import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { SAARI_PILOT, saariTrafficRoutes, trafficPose, trafficClock } from '../js/saari-traffic-paths.mjs';

registerHooks({resolve(s,c,next){
  if(s==='three')return next(new URL('../vendor/three.module.js',import.meta.url).href,c);
  if(s.startsWith('three/addons/'))return next(new URL('../vendor/addons/'+s.slice(13),import.meta.url).href,c);
  return next(s,c);
}});
const { Scene } = await import('three');
const { createSaariTraffic } = await import('../js/saari-traffic.js');
const data=JSON.parse(fs.readFileSync(new URL('../data/laajasalo.json',import.meta.url)));
const routes=saariTrafficRoutes(data);
const d=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n);
function closest(pts,x,n){
  let dist=Infinity;
  for(let i=1;i<pts.length;i++){
    const [a,b]=[pts[i-1],pts[i]],dx=b[0]-a[0],dn=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(n-a[1])*dn)/(dx*dx+dn*dn||1)));
    dist=Math.min(dist,Math.hypot(x-a[0]-t*dx,n-a[1]-t*dn));
  }
  return dist;
}
test('real Saari road and adjacent footway selected by anchors, not brittle source indexes',()=>{
  assert.equal(routes.road.width,6.5); assert.equal(routes.foot.width,2.4);
  for(const [route,anchors] of [[routes.road,SAARI_PILOT.road],[routes.foot,SAARI_PILOT.foot]]){
    assert(route.length>120&&route.length<130);
    assert.deepEqual(route.pts[0],anchors[0]);assert.deepEqual(route.pts.at(-1),anchors.at(-1));
    const source=data.roads.find(r=>r.kind===route.kind && closest(r.pts,anchors[1][0],anchors[1][1])<.1&&closest(r.pts,anchors.at(-1)[0],anchors.at(-1)[1])<.1);
    assert(source);
    for(const [x,n] of route.pts) assert(closest(source.pts,x,n)<1.1);
  }
  const reverse=saariTrafficRoutes({roads:[...data.roads].reverse().map(r=>({...r,pts:[...r.pts].reverse()}))});
  assert.equal(reverse.road.length,routes.road.length);
  assert.deepEqual(reverse.foot.pts,routes.foot.pts);
  assert.deepEqual(saariTrafficRoutes({demo:true,roads:data.roads}),{road:null,foot:null});
  assert.deepEqual(saariTrafficRoutes({roads:[]}),{road:null,foot:null});
});
test('opposing vehicles follow right-hand lanes and stay within the mapped frontage support',()=>{
  const {road,foot}=routes;
  for(let s=2;s<road.length-2;s+=.5){
    const c=trafficPose(road,s,1,0),north=trafficPose(road,s,1,1.55),south=trafficPose(road,road.length-s,-1,1.55);
    assert(Math.abs(d(north,south)-3.10)<1e-8);
    assert(Math.abs(d(north,c)-1.55)<1e-8);
    assert(north.x>south.x);assert(north.dn>0&&south.dn<0);
    for(const p of [north,south])for(const x of [-.8,.8])for(const z of [-1.22,1.22]){
      assert(closest(road.pts,p.x+p.dx*z+p.dn*x,p.n+p.dn*z-p.dx*x)<road.width/2);
    }
  }
  for(const dir of [-1,1])for(let s=1;s<foot.length-1;s+=.5){
    const p=trafficPose(foot,s,dir,.37);
    assert(closest(foot.pts,p.x,p.n)<foot.width/2-.2);
  }
});
test('clock advances at metric speed, hides actors at pilot ends, never leaves route',()=>{
  const len=124,speed=6.6;
  assert.equal(trafficClock(len,0,speed).alpha,0);
  assert(Math.abs(trafficClock(len,2,speed).travel-13.2)<1e-8);
  assert.equal(trafficClock(len,len/speed+1,speed).alpha,0);
  assert.equal(trafficClock(len,len/speed+1,speed).travel,len);
  for(let t=0;t<100;t+=.2){
    const p=trafficClock(len,t,speed,2);
    assert(p.travel>=0&&p.travel<=len&&p.alpha>=0&&p.alpha<=1);
  }
});
test('actual actors move, use supported roads only, cull away from Saari and remain capped on mobile',()=>{
  const world={
    onLand(){return true;},
    roadHeightAt(x,n){return [routes.road,routes.foot].some(r=>closest(r.pts,x,n)<r.width/2)?3+.002*n:-Infinity;},
  };
  const scene=new Scene(), traffic=createSaariTraffic(scene,world,data);
  assert.equal(traffic.actors.filter(a=>a.car).length,4);
  for(const kind of ['bus','bike'])assert.equal(traffic.actors.filter(a=>a.kind===kind).length,2);
  assert.equal(traffic.actors.filter(a=>a.kind==='pedestrian').length,6);
  traffic.update(.05,{x:36,n:1116});
  const visible=traffic.actors.filter(a=>a.group.visible);
  assert(visible.some(a=>a.car)&&visible.some(a=>!a.car));
  const initial=visible.map(a=>[a,a.group.position.clone()]);
  for(let i=0;i<60;i++)traffic.update(.05,{x:36,n:1116});
  assert(initial.some(([a,p])=>a.car&&a.group.visible&&a.group.position.distanceTo(p)>10));
  assert(initial.some(([a,p])=>!a.car&&a.group.visible&&a.group.position.distanceTo(p)>3));
  for(const a of traffic.actors)if(a.group.visible){
    const p=a.group.position;
    assert(Math.abs(p.y-(world.roadHeightAt(p.x,-p.z)+.025))<1e-8);
    assert(p.x>15&&p.x<55&&-p.z>1050&&-p.z<1180);
    a.group.traverse(o=>{if(o.geometry)assert(o.geometry.attributes.position.array.every(Number.isFinite));});
  }
  traffic.update(.05,{x:500,n:1116});
  assert(traffic.actors.every(a=>!a.group.visible));
  const lite=createSaariTraffic(new Scene(),world,data,{lite:true});
  assert.equal(lite.actors.length,10);
  const demo=createSaariTraffic(new Scene(),world,{demo:true,roads:data.roads});
  assert.equal(demo.actors.length,0);
  const unsupported=createSaariTraffic(new Scene(),{...world,roadHeightAt:()=>-Infinity},data);
  unsupported.update(.05,{x:36,n:1116});
  assert(unsupported.actors.every(a=>!a.group.visible));
});

test('mapped pedestrian and cyclist topple, stay on the route while down and recover',async()=>{
  const {createContacts}=await import('../js/traffic-contact.mjs');
  const world={onLand:()=>true,roadHeightAt(x,n){return [routes.road,routes.foot].some(r=>closest(r.pts,x,n)<r.width/2)?3+.002*n:-Infinity;}};
  for(const kind of ['pedestrian','bike']){
    const traffic=createSaariTraffic(new Scene(),world,data,{lite:true}),viewer={x:36,n:1116};
    let actor;for(let i=0;i<200&&!actor;i++){traffic.update(.05,viewer);actor=traffic.actors.find(a=>a.kind===kind&&a.group.visible&&a.material.opacity>.5);}
    assert.ok(actor,kind);
    const p=actor.group.position.clone(),detect=createContacts();
    const h={x:p.x,n:-p.z,h:0,y:0,vy:0,ground:p.y,scale:1,speed:3};
    assert.deepEqual(detect(h,{actors:[actor]}).fines,[]);
    assert.deepEqual(detect({...h,speed:12.5},{actors:[actor]}).fines,[kind]);
    for(let i=0;i<12;i++)traffic.update(.05,viewer);
    assert.ok(Math.abs(actor.group.rotation.z)>1.3);
    assert.ok(Math.hypot(actor.group.position.x-p.x,actor.group.position.z-p.z)<1e-8);
    assert.deepEqual(detect({...h,speed:12.5},{actors:[actor]}).fines,[]);
    for(let i=0;i<40;i++)traffic.update(.05,viewer);
    assert.equal(actor.fall,null);assert.equal(actor.group.rotation.z,0);
    assert.ok(Math.hypot(actor.group.position.x-p.x,actor.group.position.z-p.z)>.15);
  }
});
