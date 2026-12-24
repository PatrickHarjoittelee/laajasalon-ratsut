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
  return shop?{type:shop.id==='rider'?'equipment':'food',shop,label:'Avaa '+shop.name}:null;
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
 ctx.fillStyle=color;ctx.fillRect(0,0,512,100);ctx.fillStyle='#fff';ctx.font='bold 54px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,51,488);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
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
 const floorMesh=new THREE.Mesh(floorGeo(outline,floor),base);floorMesh.name='Saaren kävelylattia';floorMesh.receiveShadow=true;root.add(floorMesh);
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
  m.position.set(x,y,-n);m.rotation.y=heading;root.add(m);return m;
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
   const s=sign('KAUPPAKESKUS SAARI','#284a5d',center[0],center[1],floor+4.25,8.2,1.05,heading);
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

 // Distinct shops open directly onto central corridor; shelves and checkout
 // counters are also collision geometry, so the player walks around them.
 const shops=[];
 for(const spot of SAARI_SHOPS){
  const {x,n,color}=spot;
  const w=spot.id==='rider'?8:10,depth=7;
  const corners=blockPoly(x,n,w,depth);
  if(corners.some(p=>!contains(...p)))continue;
  // Shop is a floor display and rear wall, without closed door barriers.
  const pad=new THREE.Mesh(floorGeo(corners,floor+.025),new THREE.MeshLambertMaterial({color:spot.id==='rider'?'#b9a2a3':'#d4ddd9',side:THREE.DoubleSide}));root.add(pad);
  box(dec,[x,n+3.1],w,2.9,.22,floor+1.45,'#ebebe4',0,true);
  box(dec,[x,n+2.9],w,.42,.3,floor+2.7,color);
  box(dec,[x+w/2-.22,n],.35,2.6,6.6,floor+1.3,'#d0d5cd',0,true);
  sign(spot.name,color,x,n-2.95,floor+2.85,w-.4,.85,0);
  // Counter away from aisle centre and a row of shelves with coloured products.
  box(dec,[x-w/2+1.0,n-1.6],1.7,1.05,1.05,floor+.53,'#777e83',0,true);
  box(dec,[x-w/2+1.1,n-1.47],.45,.32,.28,floor+1.19,'#282e33');
  const paints=['#d39251','#80a75e','#bd6952','#ede1b6','#547993'];
  for(let i=0;i<3;i++){
   const sx=x-2.4+i*2.35,sn=n+1.9;
   box(dec,[sx,sn],1.9,1.65,.46,floor+.825,'#9b9387',0,true);
   for(let j=0;j<3;j++)for(let k=0;k<4;k++){
    const p=[sx-.66+k*.44,sn-.29],y=floor+.31+j*.48;
    if(spot.id==='rider'){
     if(j===0)box(dec,p,.30,.34,.33,y,'#623d28');
     else if(j===1){const g=new THREE.SphereGeometry(.19,8,5);g.scale(1,.7,1.1);g.translate(p[0],y,-p[1]);dec.add(g,'#343c43');}
     else box(dec,p,.32,.22,.21,y,paints[(i+k+j)%paints.length]);
    } else box(dec,p,.29,.34,.22,y,paints[(i+k+j)%paints.length]);
   }
  }
  shops.push({...spot,x,n:spot.frontN});
 }
 const fixtures=dec.mesh(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:'#222222'}),'Saaren myymälät, sisusteet ja kiinnityspaikka');if(fixtures)root.add(fixtures);
 // Recessed overhead light strips, visible from inside even with roof cut away.
 const lights=collector();for(let n=1042;n<1144;n+=11)for(let x=-15;x<34;x+=17)if(contains(x,n))box(lights,[x,n],4.6,.09,.38,floor+3.55,'#fff6d8');
 const light=lights.mesh(new THREE.MeshBasicMaterial({vertexColors:true}),'Saaren sisävalaistus');if(light)root.add(light);
 return {root,contains,entry,hitch:{...hitch,h:Math.atan2(bar.x-hitch.x,-(bar.n-hitch.n))},bar,floor,shops,plan,
  update(dt,p,eye=p,ring=null){
   const t=Array.from({length:13},(_,i)=>({x:p.x+(eye.x-p.x)*i/12,n:p.n+(eye.n-p.n)*i/12}));
   const hidden=t.some(v=>contains(v.x,v.n));roofGroup.visible=!hidden;
   // Hide only the facade nearest the eye when the camera is outside the room.
   for(let i=0;i<4;i++){const g=wallGroups[i];g.visible=!(hidden&&contains(p.x,p.n)&&!contains(eye.x,eye.n)&&collectors[i].edges.some(([a,b])=>t.some(v=>edgeDist([v.x,v.n],a,b).d<1.15)));}
   rope.visible=!!ring;
   if(ring){dv.subVectors(ring,hitchRing);rope.position.copy(hitchRing).addScaledVector(dv,.5);rope.scale.y=Math.max(.02,dv.length());rope.quaternion.setFromUnitVectors(up,dv.normalize());}
  }};
}
