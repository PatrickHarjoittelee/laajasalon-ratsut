// Local test frontage on the EAST side of Kauppakeskus Saari.
// These are source-map anchors, not fabricated lanes: the routes are extracted
// from the actual road/footway polylines, with no route if the map no longer matches.
import { roundRoadBends, sharedRoadNodes, junctions, nearIndex } from './road-shape.mjs';
export const SAARI_PILOT = Object.freeze({
  x:36,n:1116,radius:180,
  road:[[50.3,1056.1],[48.4,1070.4],[34.8,1131.4],[24.7,1177]],
  foot:[[42.6,1053],[41.6,1068.8],[27.9,1129.8],[17.5,1175.3]],
});
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function routeMeasure(pts) {
  const clean=[];
  for(const p of pts) if(Number.isFinite(p?.[0])&&Number.isFinite(p?.[1])&&(!clean.length||distance(p,clean.at(-1))>.001)) clean.push(p);
  const cumulative=[0];
  for(let i=1;i<clean.length;i++) cumulative.push(cumulative[i-1]+distance(clean[i],clean[i-1]));
  return {pts:clean,cumulative,length:cumulative.at(-1)};
}
function nearest(route,want) {
  let best={d:Infinity,s:0};
  for(let i=1;i<route.pts.length;i++) {
    const a=route.pts[i-1],b=route.pts[i],dx=b[0]-a[0],dn=b[1]-a[1],l=Math.hypot(dx,dn);
    const t=clamp(((want[0]-a[0])*dx+(want[1]-a[1])*dn)/(l*l),0,1);
    const p=[a[0]+t*dx,a[1]+t*dn],d=distance(p,want);
    if(d<best.d) best={d,s:route.cumulative[i-1]+l*t,p};
  }
  return best;
}
function rawAt(route,s) {
  s=clamp(s,0,route.length);
  let i=1;
  while(i<route.pts.length-1 && s>route.cumulative[i])i++;
  const a=route.pts[i-1],b=route.pts[i],len=route.cumulative[i]-route.cumulative[i-1];
  const t=(s-route.cumulative[i-1])/len;
  return {x:a[0]+(b[0]-a[0])*t,n:a[1]+(b[1]-a[1])*t};
}
function extract(roads,kind,anchors,world) {
  // Avoid accidentally selecting a short crossing or a parallel lane.
  // Match every anchor in order against one mapped polyline, independent of
  // its source index or direction. Curvature mirrors the shared road renderer.
  const protectedNode=sharedRoadNodes(roads), crossing=nearIndex(junctions(roads.filter(r=>r.kind!=='path')));
  let best=null, score=Infinity;
  for(const r of roads) {
    if(r.kind!==kind||!Number.isFinite(r.w)||r.pts?.length<2)continue;
    if(!r.pts.some(p=>distance(p,anchors[1])<70))continue;
    const points=roundRoadBends(r.pts,r.w,p=>protectedNode(p)||crossing(p[0],p[1],6),
      (x,n)=>!world || world.onLand(x,n));
    const measured=routeMeasure(points);
    if(measured.pts.length<2)continue;
    const marks=anchors.map(a=>nearest(measured,a));
    if(marks.some(p=>p.d>4))continue;
    const increasing=marks.every((p,i)=>!i||p.s>marks[i-1].s);
    const decreasing=marks.every((p,i)=>!i||p.s<marks[i-1].s);
    if(!increasing&&!decreasing)continue;
    const start=marks[0],end=marks.at(-1),length=Math.abs(start.s-end.s);
    if(length<95||length>160)continue;
    const low=Math.min(start.s,end.s),high=Math.max(start.s,end.s);
    let slice=[increasing?start.p:end.p,...measured.pts.filter((_,i)=>measured.cumulative[i]>low&&measured.cumulative[i]<high),increasing?end.p:start.p];
    if(!increasing)slice.reverse();
    const route=routeMeasure(slice);
    const error=marks.reduce((s,p)=>s+p.d,0);
    if(error<score){score=error;best={...route,kind,width:r.w};}
  }
  return best;
}
export function saariTrafficRoutes(data,world=null) {
  if(data.demo||!Array.isArray(data.roads))return {road:null,foot:null};
  return {road:extract(data.roads,'road',SAARI_PILOT.road,world),foot:extract(data.roads,'path',SAARI_PILOT.foot,world)};
}
// Metric arc-length movement. Direction +1 heads north, direction -1 south.
// Positive right-hand offset is always on the right of that direction.
export function trafficPose(route,travel,dir,rightOffset) {
  const s=dir===1?travel:route.length-travel;
  const p=rawAt(route,s),a=rawAt(route,s-2),b=rawAt(route,s+2);
  const l=Math.hypot(b.x-a.x,b.n-a.n)||1;
  const dx=(b.x-a.x)/l*dir,dn=(b.n-a.n)/l*dir;
  return {x:p.x+dn*rightOffset,n:p.n-dx*rightOffset,dx,dn,heading:Math.atan2(dx,-dn)};
}
// Actors cross local pilot boundaries using a soft fade, with a short offstage
// interval before they reappear at the opposite boundary in the same lane.
export function trafficClock(routeLen,time,speed,offset=0,gap=4) {
  const cycle=routeLen/speed+gap;
  const t=((time+offset)%cycle+cycle)%cycle;
  const travel=t*speed;
  if(travel>=routeLen)return {travel:routeLen,alpha:0};
  return {travel,alpha:clamp(Math.min(travel,routeLen-travel)/Math.min(5,routeLen/5),0,1)};
}

// Extra traffic uses only broad carriageways. Keep the existing Saari
// frontage separate and split long runs at bends too tight for a bus.
export function districtRoads(data,world){
  const paths=[];
  for(const r of data.roads){
    if(r.kind!=='road'||r.w<6.5||r.pts.length<2)continue;
    const line=routeMeasure(r.pts);
    if(line.length<145||nearest(line,[SAARI_PILOT.x,SAARI_PILOT.n]).d<12)continue;
    let start=0;
    for(let i=1;i<line.pts.length;i++){
      const a=line.pts[i-1],b=line.pts[i],c=line.pts[i+1];
      if(c && (b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])>.86*distance(a,b)*distance(b,c))continue;
      if(line.cumulative[i]-line.cumulative[start]>=145){
        const pts=roundRoadBends(line.pts.slice(start,i+1),r.w,()=>false,(x,n)=>world.onLand(x,n));
        const path=routeMeasure(pts);
        path.samples=[];
        for(let d=0;d<path.length;d+=40)path.samples.push(rawAt(path,d));
        path.samples.push(rawAt(path,path.length));
        paths.push(path);
      }
      start=i;
    }
  }
  return paths;
}
