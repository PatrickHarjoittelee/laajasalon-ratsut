// The real OSM building parts, modelled as a single game shopping floor.
// The shops' interior positions and hitch are fictional gameplay fixtures,
// not an actual floor plan or permission to bring a horse here in real life.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pip, area } from './geo.js';

export const SAARI_PART_IDS=[1079281923,1079281924];
const MAIN_DOOR=[22.78,1130.59]; // OSM node 9893730283, main entrance, level 0
const CLOSE=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.15;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n);
const xy=p=>({x:p[0],n:p[1]});
const plus=(p,u,s)=>[p[0]+u[0]*s,p[1]+u[1]*s];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const edgeDist=(p,a,b)=>{
 const dx=b[0]-a[0],dn=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dn)/(dx*dx+dn*dn||1)));
 return {d:Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dn*t),t,point:mix(a,b,t)};
};
function clean(pts){const p=pts.slice();if(p.length>2&&CLOSE(p[0],p.at(-1)))p.pop();return p;}
export function saariMallPlan(data){
 if(data.demo)return null;
 const parts=SAARI_PART_IDS.map(id=>data.buildings.find(b=>Number(b.id)===id));
 if(parts.some(b=>!b||b.pts?.length<6))return null;
 const a=clean(parts[0].pts),b=clean(parts[1].pts);
 // The source rings share the first and final vertices of their common
 // boundary (part 2 also has an extra intermediate node on that edge).
 // Join the two non-shared sides; no interior collision wall at the seam.
 let tailA=-1,tailB=-1;
 if(!CLOSE(a[0],b[0]))return null;
 for(let i=1;i<a.length;i++)for(let j=1;j<b.length;j++)if(CLOSE(a[i],b[j])){tailA=i;tailB=j;}
 if(tailA<3||tailB<3||tailA>=a.length-2||tailB>=b.length-2)return null;
 let outline=[...a.slice(tailA),a[0],...b.slice(tailB+1).reverse()];
 if(area(outline)<0)outline.reverse();
 if(Math.abs(Math.abs(area(outline))-Math.abs(area(a))-Math.abs(area(b)))>20)return null;
 const nearest=outline.map((p,i)=>({...edgeDist(MAIN_DOOR,p,outline[(i+1)%outline.length]),i})).sort((u,v)=>u.d-v.d)[0];
 if(nearest.d>1.3)return null;
 const i=nearest.i,p=outline[i],q=outline[(i+1)%outline.length],len=Math.hypot(q[0]-p[0],q[1]-p[1]);
 const tangent=[(q[0]-p[0])/len,(q[1]-p[1])/len],out=[tangent[1],-tangent[0]];
 const half=Math.min(2.15,nearest.t*len-.25,(1-nearest.t)*len-.25);
 if(half<1.6)return null;
 const door={i,point:nearest.point,tangent,out,half};
 const xs=outline.map(p=>p[0]),ns=outline.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minN=Math.min(...ns),maxN=Math.max(...ns);
 const nearby=(x,n,r=0)=>x>=minX-r&&x<=maxX+r&&n>=minN-r&&n<=maxN+r;
 const contains=(x,n)=>nearby(x,n)&&pip(x,n,outline);
 const horseBlocked=(x,n,r)=>nearby(x,n,r)&&(contains(x,n)||outline.some((p,i)=>edgeDist([x,n],p,outline[(i+1)%outline.length]).d<r));
 return {parts,outline,door,contains,horseBlocked,owns:b=>SAARI_PART_IDS.includes(Number(b.id)),seam:a.slice(0,tailA+1),a,b};
}

export const SAARI_SHOPS=Object.freeze([
 {id:'rider',name:'Ratsastustarvikkeet',x:-8,n:1135,frontN:1130,color:'#713e65'},
 {id:'pets',name:'Lemmikkikauppa',x:17,n:1120,frontN:1115,color:'#478b79'},
 {id:'kmarket',name:'K-Supermarket',x:-12,n:1104,frontN:1100,color:'#e68125'},
 {id:'smarket',name:'S-market',x:15,n:1068,frontN:1064,color:'#2884b5'},
]);

// Runtime controls are independent of graphics and use a true distance to
// the tether and storefront. No menu opens while someone is mounted.
export function mallInteraction(mall,player,foot){
 if(!mall)return null;
 const {entry,hitch,shops}=mall;
 if(mall.contains(player.x,player.n)){
  if(!foot)return {type:'guide',label:'Kauppakeskukseen vain jalan'};
  const shop=shops.find(s=>dist(s,player)<4.0);
  return shop?{type:shop.id==='rider'?'equipment':shop.id==='pets'?'pets':'food',shop,label:'Avaa '+shop.name}:null;
 }
 if(dist(player,hitch)<4.8){
  if(!foot)return {type:'guide',label:'Nouse satulasta ja kiinnitä hevonen'};
  if(foot.tiedSaari)return {type:'untie',label:'Irrota hevonen kiinnityspaikasta'};
  if(dist(foot,hitch)<4.2&&dist(foot,player)<4.5)return {type:'tie',label:'Kiinnitä hevonen'};
  return {type:'guide',label:'Taluta hevonen kiinnityspaikalle'};
 }
 if(dist(player,entry)<13)return {type:'guide',label:foot?.leading||!foot?'Kiinnitä hevonen ensin ulkona':'Kulje lasiovista sisään'};
 return null;
}

function collector(){
 const gs=[];
 return {
  add(g,color){const n=g.index?g.toNonIndexed():g.clone();g.dispose();n.deleteAttribute('uv');const c=new THREE.Color(color),cols=new Float32Array(n.attributes.position.count*3);for(let i=0;i<cols.length;i+=3){cols[i]=c.r;cols[i+1]=c.g;cols[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(cols,3));gs.push(n);},
  mesh(mat,name){if(!gs.length)return null;const m=new THREE.Mesh(mergeGeometries(gs,false),mat);m.name=name;gs.forEach(g=>g.dispose());return m;}
 };
}
function signTexture(text,color){
 const c=document.createElement('canvas');c.width=512;c.height=100;const ctx=c.getContext('2d');
 ctx.fillStyle=color;ctx.fillRect(0,0,512,100);
 ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
 // Shrink type rather than horizontally squashing long signs.
 let size=54;ctx.font='bold '+size+'px system-ui, sans-serif';
 const estimated=ctx.measureText?.(text)?.width??text.length*size*.61;
 size=Math.max(18,Math.min(size,Math.floor(size*462/Math.max(1,estimated))));
 ctx.font='bold '+size+'px system-ui, sans-serif';ctx.fillText(text,256,51,472);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
// A subtle warm terrazzo/tile pattern anchors the large interior to its
// scale without thousands of tile meshes. UVs are in world metres.
function mallFloorTexture(){
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d');ctx.fillStyle='#b9b9b1';ctx.fillRect(0,0,128,128);
 const shades=['#eeeae1','#e9e5dc','#f3eee6','#e6e3db'];
 for(let j=0;j<2;j++)for(let i=0;i<2;i++){
  const x=i*64,y=j*64;ctx.fillStyle=shades[i+j*2];ctx.fillRect(x+1,y+1,62,62);
  for(let k=0;k<34;k++){
   const u=2+(k*29+i*17+j*7)%60,v=2+(k*47+j*13)%60;
   ctx.fillStyle=k%3?'#d7d4cb':'#faf7ed';ctx.fillRect(x+u,y+v,1,1);
  }
 }
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1/3,1/3);
 return t;
}
const blockPoly=(cx,cn,w,l,heading=0)=>{
 const ux=Math.cos(heading),un=Math.sin(heading),vx=Math.sin(heading),vn=-Math.cos(heading);
 return [[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].map(([x,n])=>[cx+ux*x+vx*n,cn+un*x+vn*n]);
};
const floorGeo=(poly,y)=>{const g=new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x,n])=>new THREE.Vector2(x,n))));g.rotateX(-Math.PI/2);g.translate(0,y,0);return g;};

export function buildSaariMall(scene,world,plan,{block,foundationHigh=-Infinity,foundationEdges=null}){
 if(!plan)return null;
 const {a,b,outline,door,contains}=plan, root=new THREE.Group();root.name='Kauppakeskus Saari';scene.add(root);
 const support=(x,n)=>Math.max(world.heightAt(x,n)+.05,world.roadHeightAt(x,n)+.02);
 const xs=outline.map(p=>p[0]),ns=outline.map(p=>p[1]);
 let floor=-Infinity;
 for(let x=Math.min(...xs);x<=Math.max(...xs);x+=1.2)for(let n=Math.min(...ns);n<=Math.max(...ns);n+=1.2)if(contains(x,n))floor=Math.max(floor,support(x,n));
 for(const [x,n] of outline)floor=Math.max(floor,support(x,n));
 floor=Math.max(floor,foundationHigh+.05)+.14;
 const high=floor+6.8,low=floor+3.9;
 const OPAQUE=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
 const GLASS=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.38,depthWrite:false,shininess:85,specular:'#e7f3ff'});
 const base=new THREE.MeshLambertMaterial({color:'#dedbd0',side:THREE.DoubleSide});
 const tileMat=new THREE.MeshLambertMaterial({color:'#fffdf8',map:mallFloorTexture(),side:THREE.DoubleSide,emissive:'#191818'});
 const floorMesh=new THREE.Mesh(floorGeo(outline,floor),tileMat);floorMesh.name='Saaren kävelylattia';floorMesh.receiveShadow=true;root.add(floorMesh);
 const roofGroup=new THREE.Group();roofGroup.name='Saaren katot';root.add(roofGroup);
 const roofmat=new THREE.MeshLambertMaterial({color:'#545d66',side:THREE.DoubleSide});
 for(const [p,y] of [[a,high],[b,low]]){const m=new THREE.Mesh(floorGeo(p,y),roofmat);m.castShadow=true;m.receiveShadow=true;roofGroup.add(m);}
 // Keep the taller wing's seam closed only above the lower roof.
 const dec=collector();
 const box=(c,p,w,height,depth,y,color,h=0,solid=false)=>{
  const g=new THREE.BoxGeometry(w,height,depth);g.rotateY(h);g.translate(p[0],y,-p[1]);c.add(g,color);
  if(solid)block(blockPoly(p[0],p[1],w,depth,h));
 };
 const segment=(c,p,q,y0,y1,depth,color,solid=false)=>{
  const dx=q[0]-p[0],dn=q[1]-p[1],len=Math.hypot(dx,dn);
  if(len<.02||y1<=y0)return;
  box(c,mix(p,q,.5),len,y1-y0,depth,(y0+y1)/2,color,Math.atan2(dn,dx),solid);
 };
 // Wall batches are grouped per outward direction for camera cut-away.
 const collectors=Array.from({length:4},()=>({solid:collector(),glass:collector(),edges:[]}));
 const wallGroups=collectors.map(()=>new THREE.Group());wallGroups.forEach(g=>root.add(g));
 const direction=(u)=>Math.abs(u[0])>Math.abs(u[1])?(u[0]>0?0:1):(u[1]>0?2:3);
 const edgeTop=(p,q)=>{const m=mix(p,q,.5);return a.some((r,i)=>edgeDist(m,r,a[(i+1)%a.length]).d<.25)?high:low;};
 const sign=(text,col,x,n,y,w,h,heading=0)=>{
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:signTexture(text,col),side:THREE.DoubleSide}));
  m.name=text;m.position.set(x,y,-n);m.rotation.y=heading;root.add(m);return m;
 };
 for(let i=0;i<outline.length;i++){
  const p=outline[i],q=outline[(i+1)%outline.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<.05)continue;
  const t=[(q[0]-p[0])/L,(q[1]-p[1])/L],u=[t[1],-t[0]],wall=collectors[direction(u)],C=wall.solid,G=wall.glass,top=edgeTop(p,q);
  const at=l=>plus(p,t,l);wall.edges.push([p,q]);
  const start=i===door.i?edgeDist(door.point,p,q).t*L-door.half:null,end=start===null?null:start+door.half*2;
  const glaze=(from,to)=>{
   if(to-from<.05)return;
   let ground=Infinity;
   for(let s=from;s<=to;s+=.85)ground=Math.min(ground,world.heightAt(...at(s)));
   ground=Math.min(ground,world.heightAt(...at(to)))-.2;
   // A conservative continuous wall skirt also reaches under any exact
   // terrain-triangle crossing on this perimeter edge.
   if(foundationEdges?.[i])ground=Math.min(ground,...foundationEdges[i].map(v=>v.bottom));
   segment(C,at(from),at(to),ground,floor+.25,.32,'#a9aaa4');
   // Single matching collider spans sill-to-top; collision never changes with fade.
   const m=at((from+to)/2);
   block(blockPoly(m[0],m[1],to-from,.28,Math.atan2(t[1],t[0])));
   const windowTop=Math.min(floor+3.5,top-.38);
   segment(G,at(from),at(to),floor+.25,windowTop,.06,'#91c9df');
   segment(C,at(from),at(to),windowTop,top,.26,'#e1e3df');
   segment(C,at(from),at(to),floor+.25,floor+.35,.22,'#425463');
   segment(C,at(from),at(to),windowTop-.10,windowTop,.20,'#425463');
   const count=Math.max(1,Math.ceil((to-from)/2.8));
   for(let k=0;k<=count;k++){const x=from+(to-from)*k/count;segment(C,at(Math.max(from,x-.065)),at(Math.min(to,x+.065)),floor+.25,windowTop,.22,'#425463');}
   // Upper row of glazing set within the taller wall, with a modest band.
   if(top>floor+5.0){
    // dark accent ribs identify the two-storey wing while roof remains opaque.
    segment(C,at(from),at(to),floor+3.8,floor+4.0,.29,'#7d929b');
   }
  };
  if(start!==null){
   glaze(0,start);glaze(end,L);
   const p0=at(start),p1=at(end),dtop=floor+3.05;
   segment(C,p0,p1,dtop,top,.30,'#dbe1df');
   segment(C,p0,p1,dtop-.12,dtop,.24,'#425463');
   // Sliding leaves stand open at the jambs; nothing invisible blocks the opening.
   for(const pos of [start+.18,end-.18]){
    segment(G,at(pos-.12),at(pos+.12),floor+.06,dtop-.15,.09,'#b1dae6');
    segment(C,at(pos-.055),at(pos+.055),floor+.06,dtop-.13,.19,'#384b55');
   }
   const center=plus(door.point,u,.2),heading=Math.atan2(u[0],-u[1]);
   const s=sign('KAUPPAKESKUS SAARI','#284a5d',center[0],center[1],floor+3.53,door.half*2-.25,.53,heading);
   wallGroups[direction(u)].attach(s);
   const canopy=plus(door.point,u,.9);
   box(C,canopy,door.half*2+.8,.18,2.0,floor+3.2,'#536b75',Math.atan2(t[1],t[0]));
  } else glaze(0,L);
 }
 for(let i=1;i<plan.seam.length;i++)segment(dec,plan.seam[i-1],plan.seam[i],low,high,.24,'#dbe0de');
 for(let i=0;i<4;i++){const c=collectors[i],g=wallGroups[i];for(const m of [c.solid.mesh(OPAQUE,'Saaren julkisivu'),c.glass.mesh(GLASS,'Saaren näyteikkunat')])if(m){m.castShadow=m.material===OPAQUE;g.add(m);}}
 // Entry ramp tied to actual exterior ground/sidewalk height. No road or tram
 // geometry is moved. Its outer end is before the east traffic lane.
 const rampLen=3.0,rampHalf=door.half-.14;
 const rampPoint=(side,along)=>plus(plus(door.point,door.tangent,side),door.out,along);
 const rampY=(s,d)=>{const e=rampPoint(s,rampLen),y=Math.min(floor,support(...e)+.04);return floor+(y-floor)*d/rampLen;};
 const pos=[];for(let j=0;j<6;j++){const v=[[ -rampHalf,j*.5],[rampHalf,j*.5],[-rampHalf,(j+1)*.5],[rampHalf,(j+1)*.5]].map(([s,d])=>{const [x,n]=rampPoint(s,d);return [x,rampY(s,d),-n];});pos.push(...v[0],...v[2],...v[1],...v[1],...v[2],...v[3]);}
 const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geom.computeVertexNormals();root.add(new THREE.Mesh(geom,base));
 world.addFloor((x,n)=>{
  if(contains(x,n))return floor+.018;
  const dx=x-door.point[0],dn=n-door.point[1],s=dx*door.tangent[0]+dn*door.tangent[1],d=dx*door.out[0]+dn*door.out[1];
  return Math.abs(s)<=rampHalf&&d>=0&&d<=rampLen?rampY(s,d)+.018:-Infinity;
 });
 const entry=xy(rampPoint(0,rampLen+.6));
 const alongNorth=door.tangent[1]>0?door.tangent:door.tangent.map(v=>-v);
 let hitch=null,bar=null;
 for(const along of [8,10,12,-8,-10,-12,14,-14])for(const out of [2.8,3.3,3.8]){
  if(hitch)break;
  const p=plus(plus(door.point,alongNorth,along),door.out,out);
  const b=plus(p,door.out,-1.45);
  if(contains(...p)||contains(...b)||!world.onLand(...p)||!world.walkable(...p,1.15)||!world.rideable(...p,1.05)||!world.walkable(...b,.35))continue;
  if(['asphalt','gravel'].includes(world.hoofSurface(...p)))continue;
  hitch=xy(p);bar=xy(b);
 }
 // Fallback remains on the same plaza: no horse teleport through a wall.
 if(!hitch){const p=world.findFree(entry.x,entry.n+8,15,1.15)||entry;hitch=p;bar=p;}
 const hy=support(bar.x,bar.n),heading=Math.atan2(door.out[0],-door.out[1]);
 for(const x of [-1,1])box(dec,plus([bar.x,bar.n],alongNorth,x*1.35),.16,1.28,.16,hy+.64,'#79543d',heading);
 box(dec,[bar.x,bar.n],2.9,.13,.15,hy+1.15,'#926745',heading);
 sign('🐴 HEVOSEN KIINNITYS','#765337',bar.x,bar.n,hy+1.95,4,0.65,heading);
 const hitchRing=new THREE.Vector3(bar.x,hy+1.15,-bar.n);
 const rope=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1,6),new THREE.MeshLambertMaterial({color:'#9c3e31'}));rope.name='Saaren kiinnitysköysi';rope.visible=false;root.add(rope);
 const up=new THREE.Vector3(0,1,0),dv=new THREE.Vector3();

 // The real envelope is larger than the four playable shop counters.
 // Create a continuous fitted-out fictional interior, leaving generous
 // unobstructed walking routes between the entry and the shop triggers.
 const interior=collector(),trim=collector(),bright=collector(),solidFixtures=[];
 const fit=(x,n,w,l,margin=.4)=>blockPoly(x,n,w+margin*2,l+margin*2).every(p=>contains(...p));
 const insideBox=(c,p,w,h,l,y,color,solid=false)=>{
  if(!fit(...p,w,l))return false;
  box(c,p,w,h,l,floor+y,color,0,solid);
  if(solid)solidFixtures.push({x:p[0],n:p[1],w,l});
  return true;
 };
 const carpet=(x,n,w,l,color,y=.024)=>{
  if(fit(x,n,w,l))interior.add(floorGeo(blockPoly(x,n,w,l),floor+y),color);
 };
 // Directional floor bands: wide pedestrian corridor with narrow accent edges,
 // split into checked segments so no material extends outside the irregular wall.
 for(let n=1031;n<=1141;n+=8){
  carpet(4,n,6.6,8,'#dedfda');
  carpet(.62,n,.22,8,'#7898a3',.026);
  carpet(7.38,n,.22,8,'#7898a3',.026);
 }
 carpet(14,1130,12,4.0,'#e0e1dc');
 carpet(21.3,1130.5,2.4,3.8,'#465966',.035);
 const shops=[];
 const paints=['#d39251','#80a75e','#bd6952','#ede1b6','#547993','#b8c2c7','#a53d4d'];
 for(const spot of SAARI_SHOPS){
  const {x,n,color}=spot;
  const w=spot.id==='rider'||spot.id==='pets'?8:10,depth=7;
  const corners=blockPoly(x,n,w,depth);
  if(corners.some(p=>!contains(...p)))continue;
  const pad=new THREE.Mesh(floorGeo(corners,floor+.035),new THREE.MeshLambertMaterial({color:spot.id==='rider'?'#d9bfc4':spot.id==='pets'?'#c5dfd1':'#d4ddd9',side:THREE.DoubleSide,emissive:'#161616'}));root.add(pad);
  box(dec,[x,n+3.1],w,2.9,.22,floor+1.45,'#ebebe4',0,true);
  box(dec,[x,n+2.9],w,.42,.3,floor+2.7,color);
  box(dec,[x+w/2-.22,n],.35,2.6,6.6,floor+1.3,'#d0d5cd',0,true);
  // Real storefront silhouette: coloured columns and illuminated lintel.
  for(const side of [-1,1]){
   insideBox(trim,[x+side*(w/2-.30),n-2.95],.40,2.9,.40,1.45,color,true);
   insideBox(trim,[x+side*(w/2-.65),n-2.65],.32,.08,.28,.08,'#52616a');
  }
  insideBox(trim,[x,n-2.95],w-.22,.68,.44,2.89,color);
  insideBox(bright,[x,n-2.95],w-.55,.08,.45,2.54,'#fff1c8');
  sign(spot.name,color,x,n-3.19,floor+2.89,w-.72,.52,0);
  // Checkout with plinth, differentiated counter trim and register.
  box(dec,[x-w/2+1.0,n-1.6],1.7,1.05,1.05,floor+.53,'#777e83',0,true);
  box(trim,[x-w/2+1.0,n-1.6],1.76,.10,1.08,floor+1.08,color);
  box(dec,[x-w/2+1.1,n-1.47],.45,.32,.28,floor+1.26,'#282e33');
  box(bright,[x-w/2+1.1,n-1.62],.32,.20,.035,floor+1.30,'#a5e8ec');
  // Proper display shelving, including distinct products instead of bare boxes.
  for(let i=0;i<3;i++){
   const sx=x-2.35+i*2.35,sn=n+1.9;
   box(dec,[sx,sn+.20],1.9,1.78,.14,floor+.89,'#a8a397');
   box(dec,[sx,sn],1.9,.18,.80,floor+.09,'#79766d',0,true);
   for(const side of [-1,1])box(dec,[sx+side*.91,sn],.09,1.78,.80,floor+.89,'#b7b2a5');
   for(let j=0;j<3;j++){
    const shelf=floor+.23+j*.5;
    box(dec,[sx,sn],1.9,.07,.8,shelf,'#eee8dc');
    box(trim,[sx,sn-.41],1.9,.065,.035,shelf+.016,color);
    for(let k=0;k<4;k++){
     const px=sx-.65+k*.43,p=[px,sn-.12],y=shelf+.22,col=paints[(i+k+j)%paints.length];
     if(spot.id==='rider'){
      if(j===0){ // a pair of tall boots, toe and cuff
       for(const off of [-.068,.068]){
        box(dec,[px+off,p[1]],.115,.35,.16,shelf+.21,'#62432f');
        box(dec,[px+off,p[1]-.06],.12,.10,.27,shelf+.10,'#4d3327');
       }
      } else if(j===1){
       const g=new THREE.SphereGeometry(.16,8,6,0,Math.PI*2,0,Math.PI*.66);g.scale(1,.85,1.12);g.translate(px,shelf+.13,-p[1]);dec.add(g,['#343c43','#8a5c45','#566970'][k%3]);
       box(dec,[px,p[1]-.12],.29,.04,.16,shelf+.13,'#343c43');
      }else{
       for(let l=0;l<3;l++)box(dec,p,.32,.06,.30,shelf+.085+l*.06,l===2?col:'#d6c6b8');
      }
     }else if(spot.id==='pets'){
      if(j===0){const bowl=new THREE.CylinderGeometry(.13,.10,.085,10);bowl.translate(px,shelf+.093,-p[1]);dec.add(bowl,col);}
      else if(j===1){const ring=new THREE.TorusGeometry(.105,.025,5,12);ring.translate(px,shelf+.16,-p[1]);dec.add(ring,col);}
      else {box(dec,p,.30,.32,.24,y,col);box(trim,[px,p[1]-.12],.21,.09,.015,y,'#faf3d8');}
     }else{
      if((j+k)%3===0){ // bottles and caps
       const bottle=new THREE.CylinderGeometry(.075,.085,.29,7);bottle.translate(px,shelf+.18,-p[1]);dec.add(bottle,col);
       const cap=new THREE.CylinderGeometry(.046,.046,.045,7);cap.translate(px,shelf+.35,-p[1]);dec.add(cap,'#f1e8da');
      }else {
       box(dec,p,.29,.34,.23,y,col);
       box(trim,[px,p[1]-.118],.225,.075,.011,y+.025,'#eae5d5');
      }
     }
    }
   }
  }
  // Small centre display, out of the doorway and interaction trigger.
  const table=[x+.45,n-.25];
  insideBox(interior,table,1.45,.78,1.20,.39,'#b8a892',true);
  insideBox(trim,table,1.52,.07,1.28,.815,color);
  if(spot.id==='rider'){
   const saddle=new THREE.SphereGeometry(.4,10,6);saddle.scale(1.0,.33,.68);saddle.translate(table[0],floor+.99,-table[1]);interior.add(saddle,'#745039');
   insideBox(trim,[table[0],table[1]-.25],.70,.09,.38,.96,'#553b29');
  }else if(spot.id==='pets'){
   const bed=new THREE.SphereGeometry(.42,12,8);bed.scale(1,.32,.72);bed.translate(table[0],floor+.965,-table[1]);interior.add(bed,'#e1b5b0');
   const rim=new THREE.TorusGeometry(.37,.055,6,16);rim.rotateX(Math.PI/2);rim.scale(1,1,.75);rim.translate(table[0],floor+1.01,-table[1]);trim.add(rim,'#9b615f');
  }else{
   for(let k=0;k<5;k++){
    const g=new THREE.SphereGeometry(.13,7,5);g.translate(table[0]-.48+k*.23,floor+.99,-table[1]);interior.add(g,k%2?'#deab35':'#b95135');
   }
  }
  shops.push({...spot,x,n:spot.frontN});
 }
 // Lobby islands and places to sit in the broad vacant wings. Nothing is
 // presented as an additional interactive shop. Keep centres away from storefronts
 // and the main walking corridor; every ground-level object gets a collider.
 const clearIsland=(x,n,w,l)=>fit(x,n,w,l,1)&&SAARI_SHOPS.every(s=>Math.abs(s.x-x)>w/2+6.6||Math.abs(s.n-n)>l/2+5.4)
  &&Math.hypot(x-door.point[0],n-door.point[1])>9&&Math.abs(x-4)>w/2+4.1;
 let islands=0;
 for(const [x,n] of [[-16,1140],[-20,1121],[-20,1091],[-17,1077],[-15,1057],[-9,1036],[17,1028],[26,1042],[29,1082],[25,1107],[13,1143]]){
  if(!clearIsland(x,n,3.5,3.0))continue;
  carpet(x,n,4.0,3.65,'#d6ccc0',.037);
  insideBox(interior,[x,n],1.25,.78,1.25,.39,'#a68364',true);
  insideBox(trim,[x,n],1.35,.10,1.35,.80,'#8e7359');
  insideBox(interior,[x,n],1.11,.06,1.11,.86,'#564c3c');
  for(let k=0;k<5;k++){
   const g=new THREE.ConeGeometry(.37,.88,7);g.rotateZ((k-2)*.24);g.translate(x+Math.sin(k*2)*.26,floor+1.20+(k%2)*.16,-n+Math.cos(k*2)*.26);interior.add(g,['#3d7953','#749351','#558866'][k%3]);
  }
  for(const side of [-1,1]){
   const p=[x+side*1.25,n];
   insideBox(interior,p,.53,.45,2.15,.225,'#a18265',true);
   insideBox(trim,p,.66,.095,2.2,.475,'#745b4e');
  }
  islands++;
 }
 // Identity through wall-side showcase bays and colourful low display fixtures.
 // These are fictional decoration, not another shop menu or floor-plan claim.
 const showcases=[
  [-24,1133,'NÄYTTELY','#846c6e'],[-18,1067,'NÄYTEIKKUNAT','#6e8793'],
  [18,1019,'SAARI','#536e80'],[29,1069,'OLESKELU','#6c937c'],[15,1095,'AULA','#8c7970'],
 ];
 let displayBays=0;
 for(const [x,n,title,color] of showcases){
  if(!clearIsland(x,n,6.2,2.4))continue;
  carpet(x,n,6.2,3.8,'#e0d9ce',.037);
  insideBox(interior,[x,n+.85],6.1,2.45,.22,1.225,'#e2ddd4',true);
  insideBox(trim,[x,n+.7],6.1,.42,.25,2.27,color);
  sign(title,color,x,n+.55,floor+2.27,5.6,.37,0);
  for(let i=0;i<3;i++){
   const p=[x-2+i*2,n];
   insideBox(interior,p,1.50,.90,1.36,.45,'#b6ada2',true);
   insideBox(trim,p,1.56,.075,1.4,.93,color);
   const v=new THREE.CylinderGeometry(.24,.32,.43,10);
   v.translate(p[0],floor+1.17,-p[1]);interior.add(v,paints[(i+displayBays)%paints.length]);
  }
  displayBays++;
 }
 // Give the central arcade a recognisable structural rhythm and make the
 // otherwise empty aisle edges useful. Columns and seats stay outside the
 // 6.6 m main pedestrian band. Overhead beams keep lights visibly supported
 // even during roof cutaway.
 let arcades=0,aisleSeats=0;
 for(const n of [1038,1057,1076,1095,1114,1132]){
  if(!fit(4,n,10.05,.8))continue;
  for(const x of [-.65,8.65]){
   insideBox(interior,[x,n],.60,3.54,.60,1.77,'#d0ccc2',true);
   insideBox(trim,[x,n],.74,.19,.74,.095,'#78838a');
   insideBox(trim,[x,n],.68,.22,.68,3.42,'#567483');
  }
  insideBox(trim,[4,n],9.90,.26,.38,3.61,'#6b7f88');
  insideBox(bright,[4,n],9.24,.045,.18,3.455,'#fff6dc');
  arcades++;
  // Alternate a compact planted bench on the quiet side of every support.
  const x=arcades%2?-1.75:9.75;
  if(!fit(x,n,1.08,2.85)||SAARI_SHOPS.some(s=>Math.abs(s.x-x)<5.4&&Math.abs(s.n-n)<4.0))continue;
  insideBox(interior,[x,n],1.0,.48,2.75,.24,'#ae9277',true);
  insideBox(trim,[x,n-.57],1.10,.09,1.68,.525,'#816851');
  insideBox(interior,[x,n+.86],.86,.42,.90,.70,'#ae9277');
  insideBox(trim,[x,n+.86],.91,.08,.95,.94,'#82684b');
  for(let k=0;k<4;k++){
   const leaf=new THREE.ConeGeometry(.26,.65,7);leaf.rotateZ((k-1.5)*.24);leaf.translate(x+Math.sin(k*2)*.19,floor+1.23,-(n+.86)+Math.cos(k*2)*.19);
   interior.add(leaf,k%2?'#80a35f':'#437650');
  }
  aisleSeats++;
 }
 // Small feature boards alongside the main entrance, facing arriving guests.
 if(fit(11.9,1133.5,1.1,.65)){
  insideBox(interior,[11.9,1133.5],1.08,.12,.65,.06,'#797f80',true);
  insideBox(trim,[11.9,1133.5],.90,1.7,.18,.91,'#547481');
  sign('TERVETULOA','#365b6c',11.9,1133.39,floor+1.25,.78,.28,0);
  sign('SAARI','#365b6c',11.9,1133.61,floor+1.25,.78,.28,Math.PI);
 }
 // The central directory is readable from the main entrance but positioned
 // beside the corridor, not directly on the mapped doorway approach.
 for(const [x,n,title,col] of [[11,1138,'SAARI · LEMMIKKIKAUPPA','#365b6c'],[-3,1119,'RATSASTUSTARVIKKEET · K-SUPERMARKET','#865967'],[11,1078,'S-MARKET','#2884b5']]){
  if(!fit(x,n,2.8,.65))continue;
  insideBox(interior,[x,n],2.65,.16,.68,.08,'#a0a6a4',true);
  insideBox(trim,[x,n],2.4,1.72,.23,.96,'#526570');
  sign(title,col,x,n-.13,floor+1.43,2.15,.42,0);
  sign(title,col,x,n+.13,floor+1.43,2.15,.42,Math.PI);
 }
 for(const [collector,mat,name] of [[interior,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:'#252525'}),'Saaren aulat ja käytävät'],[trim,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:'#252525'}),'Saaren sisusteiden korostevärit'],[bright,new THREE.MeshBasicMaterial({vertexColors:true}),'Saaren myymälöiden valot']]){
  const m=collector.mesh(mat,name);if(m)root.add(m);
 }
 const fixtures=dec.mesh(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:'#222222'}),'Saaren myymälät, sisusteet ja kiinnityspaikka');if(fixtures)root.add(fixtures);
 // Recessed overhead light strips, visible from inside even with roof cut away.
 const lights=collector(),frames=collector();
 for(let n=1028;n<1149;n+=9)for(let x=-22;x<40;x+=12)if(fit(x,n,6,.45)){
  box(frames,[x,n],5.8,.12,.43,floor+3.58,'#687782');
  box(lights,[x,n],5.6,.07,.34,floor+3.49,'#fff3d4');
 }
 const ceiling=frames.mesh(OPAQUE,'Saaren valaisinkiskot');if(ceiling)root.add(ceiling);
 const light=lights.mesh(new THREE.MeshBasicMaterial({vertexColors:true}),'Saaren sisävalaistus');if(light)root.add(light);
 return {root,contains,entry,hitch:{...hitch,h:Math.atan2(bar.x-hitch.x,-(bar.n-hitch.n))},bar,floor,shops,plan,decor:{islands,displayBays,arcades,aisleSeats,solidFixtures},
  update(dt,p,eye=p,ring=null){
   const t=Array.from({length:13},(_,i)=>({x:p.x+(eye.x-p.x)*i/12,n:p.n+(eye.n-p.n)*i/12}));
   const hidden=t.some(v=>contains(v.x,v.n));roofGroup.visible=!hidden;
   // Hide only the facade nearest the eye when the camera is outside the room.
   for(let i=0;i<4;i++){const g=wallGroups[i];g.visible=!(hidden&&contains(p.x,p.n)&&!contains(eye.x,eye.n)&&collectors[i].edges.some(([a,b])=>t.some(v=>edgeDist([v.x,v.n],a,b).d<1.15)));}
   rope.visible=!!ring;
   if(ring){dv.subVectors(ring,hitchRing);rope.position.copy(hitchRing).addScaledVector(dv,.5);rope.scale.y=Math.max(.02,dv.length());rope.quaternion.setFromUnitVectors(up,dv.normalize());}
  }};
}
