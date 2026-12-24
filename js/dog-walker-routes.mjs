import { routeMeasure, trafficPose, trafficClock } from './saari-traffic-paths.mjs';
import { DOG_PARKS } from './local-landmarks.mjs';
import { WEST_DOG_PARKS } from './west-service-data.mjs';
import { TRAM_ROUTES } from './tram-routes.mjs';
import { project } from './geo.js';

const CELL=128, MIN_ROUTE=22, MAX_ROUTE=54;
const key=(x,n)=>`${Math.floor(x/CELL)},${Math.floor(n/CELL)}`;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const inPilot=(x,n)=>x>11&&x<59&&n>1045&&n<1187;
function segmentDistance(x,n,[ax,an],[bx,bn]) {
  const dx=bx-ax,dn=bn-an,t=clamp(((x-ax)*dx+(n-an)*dn)/(dx*dx+dn*dn||1),0,1);
  return Math.hypot(x-ax-t*dx,n-an-t*dn);
}
function addBounds(map,bounds,item) {
  const [x0,n0,x1,n1]=bounds;
  for(let x=Math.floor(x0/CELL);x<=Math.floor(x1/CELL);x++)for(let n=Math.floor(n0/CELL);n<=Math.floor(n1/CELL);n++) {
    const k=`${x},${n}`; if(!map.has(k))map.set(k,[]);map.get(k).push(item);
  }
}
function at(route,s) {
  const p=trafficPose(route,s,1,0);return [p.x,p.n];
}
function sliceRoute(route,a,b) {
  return routeMeasure([at(route,a),...route.pts.filter((_,i)=>route.cumulative[i]>a&&route.cumulative[i]<b),at(route,b)]);
}

// A small spatial index of mapped pedestrian routes, not invented cross-country
// shortcuts. Road clearance is based on the actual source corridor, not colour:
// paved sidewalks may be asphalt too. Long ways are broken into short local walks.
export function dogWalkIndex(data) {
  const motors=new Map(),paths=new Map(),routes=[];
  const parks=data.demo ? [] : [...DOG_PARKS,...(data.westLoaded?WEST_DOG_PARKS:[])];
  if(data.demo)return {routes,near:()=>[],roadClear:()=>false};
  const corridor=(pts,w)=>{
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i];
      addBounds(motors,[Math.min(a[0],b[0])-w,Math.min(a[1],b[1])-w,Math.max(a[0],b[0])+w,Math.max(a[1],b[1])+w],{a,b,w});
    }
  };
  for(const road of data.roads||[])if(road.kind!=='path'&&Number.isFinite(road.w))corridor(road.pts,road.w/2+.5);
  // Exclude the actual tram corridor as well, including independent track
  // segments which do not share a motor-road centreline.
  for(const route of TRAM_ROUTES) corridor(route.latLon.map(([lat,lon])=>{const p=project(lat,lon);return [p.x,p.n];}),1.85);
  for(const road of data.roads||[]) {
    if(road.kind!=='path'||road.w<1.8||road.bridge||road.tunnel)continue;
    const full=routeMeasure(road.pts||[]);
    if(full.length<MIN_ROUTE)continue;
    const count=Math.ceil(full.length/MAX_ROUTE),length=full.length/count;
    if(length<MIN_ROUTE)continue;
    for(let i=0;i<count;i++) {
      const r=sliceRoute(full,length*i,length*(i+1));
      const {x,n}=trafficPose(r,r.length/2,1,0);
      // Do not pile walkers onto the original Saari frontage's cyclists and pedestrians.
      if(inPilot(x,n))continue;
      const parkDistance=Math.min(...parks.map(p=>distance(p,{x,n})),Infinity);
      const candidate={...r,x,n,id:routes.length,parkDistance,width:road.w};
      routes.push(candidate);const k=key(x,n);if(!paths.has(k))paths.set(k,[]);paths.get(k).push(candidate);
    }
  }
  function roadClear(x,n) {
    return !inPilot(x,n)&&!(motors.get(key(x,n))||[]).some(({a,b,w})=>segmentDistance(x,n,a,b)<w);
  }
  function near(viewer,radius=185) {
    const candidates=[];
    for(let x=Math.floor((viewer.x-radius)/CELL);x<=Math.floor((viewer.x+radius)/CELL);x++)for(let n=Math.floor((viewer.n-radius)/CELL);n<=Math.floor((viewer.n+radius)/CELL);n++)
      for(const r of paths.get(`${x},${n}`)||[])if(distance(r,viewer)<=radius)candidates.push(r);
    // Park approaches get modest priority while the closest neighborhood paths still win.
    const score=r=>distance(r,viewer)-(r.parkDistance<100?22:0);
    return candidates.sort((a,b)=>score(a)-score(b)||a.id-b.id);
  }
  return {routes,near,roadClear};
}

export function dogWalkPose(route,travel,dir) {
  // The dog walks ahead, slightly to the side, rather than clipping the handler's legs
  // or using twice the sidewalk width. Both arc-length positions stay on their way.
  const limit=route.length-3;
  const s=clamp(travel,0,limit)+1;
  return {person:trafficPose(route,s,dir,0),dog:trafficPose(route,s+1.5,dir,.30)};
}
function usablePoint(world,index,p,r=.28) {
  if(!world.onLand(p.x,p.n)||world.inWater(p.x,p.n)||!world.walkable(p.x,p.n,r)||!index.roadClear(p.x,p.n))return false;
  const h=world.roadHeightAt(p.x,p.n);
  return Number.isFinite(h)&&Math.abs(h-world.heightAt(p.x,p.n))<1.1;
}
export function dogWalkPoseValid(world,index,pose) {
  const {person:p,dog:d}=pose;
  return usablePoint(world,index,p,.34)&&usablePoint(world,index,d,.32)&&
    usablePoint(world,index,{x:(p.x+d.x)/2,n:(p.n+d.n)/2},.12)&&
    Math.abs(world.roadHeightAt(p.x,p.n)-world.roadHeightAt(d.x,d.n))<.8;
}
export function validateDogWalkRoute(world,index,route,dir) {
  // The actual painted road mesh, ground mask, collision system and mapped
  // fences decide whether a path can be used. Find a continuous dry subroute.
  let best=null,start=null;
  const end=route.length-3;
  const finish=s=>{if(start!==null&&s-start>=18&&(!best||s-start>best[1]-best[0]))best=[start,s];start=null;};
  const samples=Math.ceil(end/.8);
  for(let i=0;i<=samples;i++) {
    const s=end*i/samples;
    if(dogWalkPoseValid(world,index,dogWalkPose(route,s,dir))) {if(start===null)start=s;}
    else finish(Math.max(0,s-end/samples));
  }
  finish(end);
  if(!best)return null;
  return {...route,lo:best[0],hi:best[1],dir};
}
export function dogWalkClock(route,t,speed,offset=0) {
  const c=trafficClock(route.hi-route.lo,t,speed,offset,3);
  return {travel:route.lo+c.travel,alpha:c.alpha};
}
