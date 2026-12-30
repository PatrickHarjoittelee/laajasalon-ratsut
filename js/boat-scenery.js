// Fictional scenery, not positions of actual vessels. Dock slots use mapped
// pier edges; all hull footprints and cruising routes stay in free sea.
import { SHOALS } from './shallows.mjs';
import * as THREE from 'three';
import { pip, WORLD } from './geo.js';
import { WATER_Y } from './swimming.mjs';

export const MOORING_LIMIT=520, SEA_BOAT_LIMIT=84;
const TAU=2*Math.PI;
const palette=['#a13430','#385c7e','#e7e5d6','#347b75','#fafafa','#4b555f','#d9a64c','#203c4b'];
const hash=(n)=>{n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;};
const random=(n)=>hash(n)/4294967296;
const within=(x,n)=>x>WORLD.minX&&x<WORLD.maxX&&n>WORLD.minN&&n<WORLD.maxN;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n);
function boatStyle(seed,larger=false){
 const kind=['open','cabin','sail','cabin'][seed%4],f=random(seed+47);
 const len=(kind==='open'?3.7:kind==='sail'?5.8:5.0)+f*(larger?3:1.55);
 const beam=len*(kind==='sail'?.32:.37);
 return {kind,len,beam,color:palette[hash(seed+9)%palette.length]};
}
// Conservative full rectangular hull footprint, sampled at sub-metre
// intervals. Bow/stern are slightly asymmetric in the actual mesh.
export function hullSamples(boat,margin=.13,spacing=.8){
 const c=Math.cos(boat.h),s=Math.sin(boat.h),w=boat.beam*.52+margin,a=-boat.len*.48-margin,b=boat.len*.58+margin;
 const nx=Math.ceil(2*w/spacing),nz=Math.ceil((b-a)/spacing),pts=[];
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
  const u=-w+2*w*i/nx,v=a+(b-a)*j/nz;
  pts.push([boat.x+c*u+s*v,boat.n+s*u-c*v]);
 }
 return pts;
}
export function clearHull(boat,free,margin=.13,spacing=.8){return hullSamples(boat,margin,spacing).every(([x,n])=>free(x,n));}
// Conservative circular broad-phase avoids touching neighbouring models.
const radius=b=>Math.hypot(b.len*.58,b.beam*.52);
export function createMoorings(outlines,data,free){
 const harborPolys=data.marinas.filter(m=>m.pts);
 const candidates=new Map();
 for(const {p,poly} of outlines){
  if(p.kind!=='pier')continue;
  const ed=p.area?poly.concat([poly[0]]):p.pts;
  for(let i=1;i<ed.length;i++){
   const A=ed[i-1],B=ed[i],L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<5)continue;
   const dx=(B[0]-A[0])/L,dn=(B[1]-A[1])/L;
   for(let t=2.7;t<L-1.6;t+=6.5)for(const sign of [-1,1]){
    const seed=hash(p.id+71*i+Math.round(t*10)+sign),type=boatStyle(seed),long=type.len;
    if(t<long*.49+.2||L-t<long*.59+.2)continue;
    const offset=(p.area?0:p.w/2)+type.beam*.52+.52;
    const x=A[0]+dx*t-dn*offset*sign,n=A[1]+dn*t+dx*offset*sign;
    const h=Math.atan2(dx,-dn);
    const harbor=harborPolys.find(m=>pip(x,n,m.pts));
    // Public marina boundary is not always mapped; use actual pier location
    // but no more than two fictional vessels per standalone pier.
    const key=harbor?.id||'pier:'+p.id;
    const b={...type,x,n,h,pier:p.id,harbor:harbor?.id||null,seed};
    if(!within(x,n)||!clearHull(b,free))continue;
    if(!candidates.has(key))candidates.set(key,[]);
    candidates.get(key).push(b);
   }
  }
 }
 // Round-robin across harbours and standalone docks instead of filling the
 // first large marina at the expense of the rest of the world.
 const groups=[...candidates.values()].sort((a,b)=>a[0].seed-b[0].seed);
 for(const a of groups)a.sort((b,c)=>b.seed-c.seed);
 const boats=[],counts=new Map();
 for(let t=0;t<40&&boats.length<MOORING_LIMIT;t++){
  for(const a of groups){
   if(t>=a.length)continue;
   const b=a[t],key=b.harbor||'pier:'+b.pier,c=counts.get(key)||0;
   if(c>=(b.harbor?32:2))continue;
   if(boats.some(q=>distance(q,b)<radius(q)+radius(b)+.35))continue;
   boats.push(b);counts.set(key,c+1);
   if(boats.length>=MOORING_LIMIT)break;
  }
 }
 return boats;
}
// Sea routes are small elliptical loops, independently seeded in broad map
// cells. Validate the entire swept hull before creating a moving model.
// Routes do not pass over bridge decks, marina decks or land.
export function routePose(route,t){
 const a=route.phase+t*route.omega,ca=Math.cos(a),sa=Math.sin(a),c=Math.cos(route.yaw),s=Math.sin(route.yaw);
 const u=route.long*ca,v=route.short*sa,dx=-route.long*sa,dn=route.short*ca;
 const x=route.x+c*u-s*v,n=route.n+s*u+c*v;
 return {...route.style,x,n,h:Math.atan2(c*dx-s*dn,-(s*dx+c*dn))};
}
export function routeClear(route,free,{fast=false}={}){
 const len=TAU*Math.max(route.long,route.short),count=Math.ceil(len/(fast?2:1.5)),period=TAU/route.omega;
 // Check larger-than-hull margin to cover motion between sampled frames.
 // Runtime uses a 2m mesh of probes, below the 3m sea mask resolution;
 // the actual-map regression checks the accepted routes at 0.8m spacing.
 for(let i=0;i<count;i++)if(!clearHull(routePose(route,period*i/count),free,fast?2.1:1.8,fast?1.8:.8))return false;
 return true;
}
export function createSeaRoutes(free,moored){
 const grid=365,spots=[];
 for(let i=0,x=WORLD.minX+grid/2;x<WORLD.maxX-grid/2;i++,x+=grid){
  for(let j=0,n=WORLD.minN+grid/2;n<WORLD.maxN-grid/2;j++,n+=grid){
   const seed=hash(i*9187+j*2411+11),cx=x+(random(seed+4)-.5)*85,cn=n+(random(seed+5)-.5)*85;
   if(!free(cx,cn))continue;
   // Prefer navigable water within sight of a shore. In broad open water
   // use every other cell, retaining boats across the wider sea too.
   const coast=[0,1,2,3,4,5,6,7].some(k=>!free(cx+Math.cos(k*TAU/8)*320,cn+Math.sin(k*TAU/8)*320));
   if(!coast&&seed%3!==0)continue;
   spots.push({x:cx,n:cn,seed,score:random(seed+3)+(coast?1:0)});
  }
 }
 spots.sort((a,b)=>b.score-a.score);
 const routes=[];
 for(const spot of spots){
  const {x,n,seed}=spot,yaw=random(seed+2)*TAU,style=boatStyle(seed,true);
  const phase=random(seed+7)*TAU;
  for(const scale of [1,.72,.48]){
   const long=(40+random(seed+8)*35)*scale,short=(23+random(seed+9)*18)*scale;
   const speed=style.kind==='sail'?3.2:4.5;
   const route={x,n,style,long,short,phase,yaw,omega:speed/Math.sqrt((long*long+short*short)/2)};
   // Broad-phase rejects routes within range of another moving boat/dock,
   // so the scenery cannot run boats into one another.
   if(routes.some(r=>distance(r,route)<r.long+long+14))continue;
   if(moored.some(b=>distance(b,route)<long+radius(b)+7))continue;
   if(!routeClear(route,free,{fast:true}))continue;
   routes.push(route);break;
  }
  if(routes.length>=SEA_BOAT_LIMIT)break;
 }
 return routes;
}
function hullGeometry(){
 const top=[[-.48,-.48],[.48,-.48],[.52,.08],[.31,.37],[0,.58],[-.31,.37],[-.52,.08]], vertices=[],indices=[];
 for(const [x,z] of top)vertices.push(x,.23,z,x*.76,-.22,z*.86);
 for(let i=0;i<top.length;i++){const a=i*2,b=((i+1)%top.length)*2;indices.push(a,a+1,b,b,a+1,b+1);}
 for(let i=1;i<top.length-1;i++)indices.push(0,(i+1)*2,i*2);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
function sailGeometry(){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,-1,0,1,0],3));g.computeVertexNormals();return g;
}
const part=(mesh,xyz,scale,color)=>({mesh,xyz,scale,color});
// Common hull, cabin, dark windshield, benches and sails. Moored sailboats
// have bare masts; moving sailboats carry a visible triangular sail.
function parts(b,underway){
 const {len:L,beam:B,kind}=b,arr=[
  part('hull',[0,.12,0],[B,1.35,L],b.color),
  part('box',[0,.43,0],[B*.74,.08,L*.61],'#e9e9df'),
 ];
 if(kind==='cabin'){
  arr.push(part('box',[0,.76,-L*.04],[B*.73,.6,L*.34],'#f4f3ea'),
   part('box',[0,.97,L*.12],[B*.62,.24,.065],'#476177'),
   part('box',[B*.373,.88,-L*.04],[.045,.24,L*.22],'#486675'),
   part('box',[-B*.373,.88,-L*.04],[.045,.24,L*.22],'#486675'),
   part('box',[0,1.12,-L*.04],[B*.77,.10,L*.36],'#d9dfdc'));
 } else if(kind==='sail'){
  const H=L*.83;
  arr.push(part('box',[0,.6,-L*.10],[B*.45,.24,L*.24],'#dad9ce'),
   part('box',[0,.43+H*.5,L*.04],[.065,H,.065],'#878b8c'),
   part('box',[0,1.0,-L*.13],[.065,.065,L*.38],'#b4b1a4'));
  if(underway)arr.push(part('sail',[0,1.08,L*.04],[1,H-.7,L*.42],'#fff4d8'));
 } else {
  arr.push(part('box',[0,.59,L*.13],[B*.66,.23,.27],'#b49a7e'),
   part('box',[0,.59,-L*.20],[B*.66,.23,.27],'#b49a7e'),
   part('box',[0,.54,-L*.49],[B*.25,.55,.32],'#3e4547'));
 }
 return arr;
}
export function buildBoatScenery(scene,outlines,data,world,hoofGround){
 const free=(x,n)=>within(x,n)&&!SHOALS.some(s=>Math.hypot(x-s.x,n-s.n)<s.r)&&world.inSea(x,n)&&!Number.isFinite(hoofGround.heightAt(x,n));
 const boats=createMoorings(outlines,data,free);
 const routes=(data.piers.length||data.marinas.length)?createSeaRoutes(free,boats):[];
 if(!boats.length&&!routes.length)return {boats,routes,update:()=>{}};
 const geometry={hull:hullGeometry(),box:new THREE.BoxGeometry(1,1,1),sail:sailGeometry()};
 const white=new THREE.MeshLambertMaterial({color:'#fff',side:THREE.DoubleSide});
 const batches={hull:[],box:[],sail:[]};
 for(const b of boats)for(const p of parts(b,false))batches[p.mesh].push({boat:b,...p});
 const dummy=new THREE.Object3D(),color=new THREE.Color();
 for(const [kind,list] of Object.entries(batches)){
  if(!list.length)continue;
  const mesh=new THREE.InstancedMesh(geometry[kind],white,list.length);
  for(let i=0;i<list.length;i++){
   const {boat:b,xyz,scale,color:c}=list[i],cos=Math.cos(b.h),sin=Math.sin(b.h);
   dummy.position.set(b.x+xyz[0]*cos+xyz[2]*sin,WATER_Y+xyz[1],-b.n-xyz[0]*sin+xyz[2]*cos);
   dummy.rotation.set(0,b.h,0);dummy.scale.set(...scale);dummy.updateMatrix();
   mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,color.set(c));
  }
  mesh.name='Satamien veneet: '+kind;mesh.userData.tiles='near';mesh.computeBoundingSphere();scene.add(mesh);
 }
 const mats=new Map(),getMat=c=>{if(!mats.has(c))mats.set(c,new THREE.MeshLambertMaterial({color:c,side:THREE.DoubleSide}));return mats.get(c);};
 const actors=routes.map(route=>{
  const group=new THREE.Group();group.name='Merellä liikkuva vene';group.visible=false;
  for(const p of parts(route.style,true)){
   const m=new THREE.Mesh(geometry[p.mesh],getMat(p.color));m.position.set(...p.xyz);m.scale.set(...p.scale);group.add(m);
  }
  scene.add(group);return {route,group};
 });
 // Keep runtime draw calls bounded. Static moorings use existing spatial
 // tiles; moving craft are sorted by viewer distance and only nearby craft
 // are visible (six on low detail, eight normal, twelve high).
 let time=0;
 function update(dt,viewer,reach=900){
  time+=Math.max(0,dt||0);
  const max=reach<=520?6:reach<=900?8:12;
  const ranked=actors.map(a=>[a,Math.hypot(a.route.x-viewer.x,a.route.n-viewer.n)]).sort((a,b)=>a[1]-b[1]);
  ranked.forEach(([a,d],i)=>{
   const {group,route}=a;
   group.visible=i<max&&d<reach+route.long;
   if(!group.visible)return;
   const p=routePose(route,time);
   group.position.set(p.x,WATER_Y+.045*Math.sin(time*1.6+route.phase),-p.n);
   group.rotation.y=p.h;
  });
 }
 return {boats,routes,actors,update};
}
