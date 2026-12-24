// Locations for the expanded game area; service behavior is fictional.
// Real shops use stable OSM/City IDs; fictional horse-care stables are visibly marked as game locations.
import { pip, project, OLD_WORLD, WORLD } from './geo.js';
import { WEST_SHOPS, WEST_DOG_PARKS } from './west-service-data.mjs';
import { DOG_PARKS } from './local-landmarks.mjs';

export const WEST_STABLES = Object.freeze([
  { id: 'west-stable-mustikkamaa', name: 'Mustikkamaan pelitalli', area: 'Mustikkamaa', ...project(60.18163,24.98990) },
  { id: 'west-stable-kalasatama', name: 'Kalasataman pelitalli', area: 'Kalasatama', ...project(60.18472,24.97749) },
  { id: 'west-stable-merihaka', name: 'Merihaan pelitalli', area: 'Merihaka', ...project(60.17796,24.96237) },
]);
const sep=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n);
function* candidates({x,n},limit,step=3) {
  yield {x,n};
  for(let r=step;r<=limit;r+=step) {
    const count=Math.max(8,Math.ceil(2*Math.PI*r/step));
    for(let i=0;i<count;i++) {
      const a=i/count*Math.PI*2;
      yield {x:x+Math.cos(a)*r,n:n+Math.sin(a)*r};
    }
  }
}
function outsideParks(x,n,parks,margin=2) {
  for(const {polys} of parks) for(const poly of polys) {
    if(pip(x,n,poly)) return false;
    for(let i=0;i<poly.length;i++) {
      const [ax,an]=poly[i],[bx,bn]=poly[(i+1)%poly.length],dx=bx-ax,dn=bn-an;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(n-an)*dn)/(dx*dx+dn*dn||1)));
      if(Math.hypot(x-ax-t*dx,n-an-t*dn)<margin) return false;
    }
  }
  return true;
}
export { outsideParks };
function usable(world,p,clear=2) {
  return p.x>WORLD.minX+6 && p.x<WORLD.maxX-6 && p.n>WORLD.minN+6 && p.n<WORLD.maxN-6
    && world.onLand(p.x,p.n) && !world.inWater(p.x,p.n) && world.walkable(p.x,p.n,clear);
}
function offRoad(world,p) {
  for(const [x,n] of [[0,0],[1.3,0],[-1.3,0],[0,1.3],[0,-1.3]]) {
    if(Number.isFinite(world.roadHeightAt(p.x+x,p.n+n))) return false;
  }
  return true;
}
function levelEnough(world,p,r=2,max=.75) {
  const heights=[[0,0],[-r,0],[r,0],[0,-r],[0,r]].map(([x,n])=>world.heightAt(p.x+x,p.n+n));
  return Math.max(...heights)-Math.min(...heights)<max;
}
export function parkCareSpot(park,world,allParks=[park],occupied=[]) {
  // Put the fictional water/wash trough beside the enclosure, not inside it.
  for(const p of candidates(park,60)) {
    if(usable(world,p,2.1)&&outsideParks(p.x,p.n,allParks,2.7)&&offRoad(world,p)
        && levelEnough(world,p)&&occupied.every(o=>sep(o,p)>16)) return p;
  }
  return null;
}
export function parkCareLocations(data) {
  if(data.demo) return [];
  return [...DOG_PARKS,...(data.westLoaded ? WEST_DOG_PARKS : [])];
}
function stableSpot(stable,world,parks,occupied) {
  for(const p of candidates(stable,120,4)) {
    if(!usable(world,p,11)||!outsideParks(p.x,p.n,parks,14)||!levelEnough(world,p,7,1.3)
      ||occupied.some(o=>sep(o,p)<23)) continue;
    // The existing building and paddock are scaled to 0.72. Clear every
    // corner of that footprint from roads, dry shoreline, and obstacles.
    let fit=true;
    for(let x=-4;x<=11;x+=3) for(let n=-6;n<=6;n+=3) {
      const q={x:p.x+x,n:p.n+n};
      if(!usable(world,q,1)||Number.isFinite(world.roadHeightAt(q.x,q.n))) fit=false;
    }
    if(fit) return p;
  }
  return null;
}
export function planWestServices(data,world,existing=[]) {
  if(data.demo||!data.westLoaded) return [];
  const out=[],parkList=parkCareLocations(data);
  const taken=()=>[...existing,...out];
  for(const shop of WEST_SHOPS) {
    if(shop.x>=OLD_WORLD.minX||taken().some(p=>p.type==='kiosk'&&p.name===shop.name&&sep(p,shop)<80))continue;
    for(const p of candidates(shop,60)) {
      if(!usable(world,p,2.1)||!offRoad(world,p)||!levelEnough(world,p)
        ||taken().some(o=>sep(o,p)<21))continue;
      out.push({...shop,...p,type:'kiosk',key:'west-service|'+shop.id});break;
    }
  }
  for(const stable of WEST_STABLES) {
    const p=stableSpot(stable,world,parkList,taken());
    if(p)out.push({...stable,...p,type:'stable',key:'stable|'+stable.id});
  }
  return out;
}
