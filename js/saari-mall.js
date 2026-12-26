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
 return finishPlan({id:'saari',name:'Kauppakeskus Saari',parts,outline,entry:MAIN_DOOR,seam:a.slice(0,tailA+1),a,b});
}

// An OSM envelope supplies the real walls and entrance; the shared floor
// is a fictional single public shopping level at every location.
export function mallPlan(data,config){
 if(data.demo||!config)return null;
 if(config.id==='saari')return saariMallPlan(data);
 const parts=(config.partIds||[]).map(id=>data.buildings.find(b=>Number(b.id)===Number(id)));
 if(!parts.length||parts.some(b=>!b||b.pts?.length<3))return null;
 const outline=clean(config.outline||parts[0].pts);
 if(area(outline)<0)outline.reverse();
 const exclusions=(config.excludeIds||[]).map(id=>data.buildings.find(b=>Number(b.id)===Number(id))?.pts).filter(Boolean);
 return finishPlan({...config,parts,outline,entry:config.entry,seam:[],a:outline,b:null,exclusions});
}
function finishPlan(config){
 const {id,name,parts,outline,entry,a,b,seam}=config;
 if(!entry||outline.length<3)return null;
 const nearest=outline.map((p,i)=>({...edgeDist(entry,p,outline[(i+1)%outline.length]),i})).sort((u,v)=>u.d-v.d)[0];
 if(nearest.d>2.0)return null;
 const i=nearest.i,p=outline[i],q=outline[(i+1)%outline.length],len=Math.hypot(q[0]-p[0],q[1]-p[1]);
 const tangent=[(q[0]-p[0])/len,(q[1]-p[1])/len],out=[tangent[1],-tangent[0]];
 const half=Math.min(2.15,nearest.t*len-.25,(1-nearest.t)*len-.25);
 if(half<1.6)return null;
 const door={i,point:nearest.point,tangent,out,half};
 const xs=outline.map(p=>p[0]),ns=outline.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minN=Math.min(...ns),maxN=Math.max(...ns);
 const nearby=(x,n,r=0)=>x>=minX-r&&x<=maxX+r&&n>=minN-r&&n<=maxN+r;
 const contains=(x,n)=>nearby(x,n)&&pip(x,n,outline);
 const horseBlocked=(x,n,r)=>nearby(x,n,r)&&(contains(x,n)||outline.some((p,i)=>edgeDist([x,n],p,outline[(i+1)%outline.length]).d<r));
 const partIds=new Set(parts.map(p=>Number(p.id)));
 const plan={...config,id,name,parts,outline,door,contains,horseBlocked,owns:b=>partIds.has(Number(b.id)),seam,a,b};
 plan.layout=interiorLayout(plan);
 return plan.layout?plan:null;
}

export const SAARI_SHOPS=Object.freeze([
 {id:'rider',name:'Ratsastustarvikkeet',color:'#713e65'},
 {id:'pets',name:'Lemmikkikauppa',color:'#478b79'},
 {id:'kmarket',name:'K-Supermarket',color:'#e68125'},
 {id:'smarket',name:'S-market',color:'#2884b5'},
]);

// Search a fitted, uninterrupted arcade in the true polygon. Coordinates are
// local to a rigid frame, so all four shops face the central aisle. Reserve a
// cross-aisle at the midpoint and open passages around both ends.
export function interiorLayout(plan){
 const {outline,contains,door}=plan;
 const inside=p=>contains(...p)&&outline.every((q,i)=>edgeDist(p,q,outline[(i+1)%outline.length]).d>.45)&&!(plan.exclusions||[]).some(poly=>pip(...p,poly)||poly.some((q,i)=>edgeDist(p,q,poly[(i+1)%poly.length]).d<.6));
 const validRect=(at,w,l)=>{for(let x=-w/2;x<=w/2+.001;x+=Math.min(w/2,1.8))for(let n=-l/2;n<=l/2+.001;n+=Math.min(l/2,1.8))if(!inside(at(x,n)))return false;return [[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].every(p=>inside(at(...p)));};
 const finish=(center,angle,half,length,depth,bay)=>{
  const at=(x,n)=>[center[0]+x*Math.cos(angle)-n*Math.sin(angle),center[1]+x*Math.sin(angle)+n*Math.cos(angle)];
  const shops=SAARI_SHOPS.map((spot,i)=>{
   const side=i%2?1:-1,along=i<2?length*.24:-length*.24;
   const front=at(side*half,along),center=at(side*(half+depth/2),along);
   // Original local storefront faces -n; rotate so its normal points into aisle.
   const heading=angle-side*Math.PI/2;
   return {...spot,name:plan.shopNames?.[spot.id]||spot.name,side,along,w:bay,depth,heading,center,front,trigger:at(side*(half-.8),along)};
  });
  return {center,angle,half,length,depth,bay,at,shops};
 };
 // Saari's old central path already spans the full building. Keep that axis
 // but turn all new stores towards it instead of arranging them in the lobby.
 if(plan.id==='saari'){
  const l=finish([4,1092],0,3.3,96,7,10);
  if(l.shops.every(s=>validRect((x,n)=>plus(plus(s.center,[Math.cos(s.heading),Math.sin(s.heading)],x),[-Math.sin(s.heading),Math.cos(s.heading)],n),s.w,s.depth)))return l;
 }
 const minX=Math.min(...outline.map(p=>p[0])),maxX=Math.max(...outline.map(p=>p[0]));
 const minN=Math.min(...outline.map(p=>p[1])),maxN=Math.max(...outline.map(p=>p[1]));
 const angles=[0,Math.PI/2,...outline.map((p,i)=>{const q=outline[(i+1)%outline.length];return Math.atan2(q[1]-p[1],q[0]-p[0]);})];
 const seen=new Set(),centres=[];
 const step=Math.max(2.5,Math.min(maxX-minX,maxN-minN)/14);
 for(let x=minX+2;x<maxX-1;x+=step)for(let n=minN+2;n<maxN-1;n+=step)if(contains(x,n))centres.push([x,n]);
 centres.push([(minX+maxX)/2,(minN+maxN)/2]);
 centres.sort((p,q)=>Math.hypot(p[0]-(minX+maxX)/2,p[1]-(minN+maxN)/2)-Math.hypot(q[0]-(minX+maxX)/2,q[1]-(minN+maxN)/2));
 const orientations=angles.filter(a=>{const k=Math.round(((a%Math.PI+Math.PI)%Math.PI)*18/Math.PI);if(seen.has(k))return false;seen.add(k);return true;});
 for(const [half,length,depth,bay] of [[3.3,42,7,10],[3,32,6,9],[2.5,26,5,7],[2,21,4.2,6]]){
  for(const center of centres)for(const angle of orientations){
   const l=finish(center,angle,half,length,depth,bay);
   if(validRect(l.at,half*2+depth*2,length))return l;
  }
 }
 return null;
}

// Runtime controls are independent of graphics and use a true distance to
// the tether and storefront. No menu opens while someone is mounted.
export function mallInteraction(mall,player,foot){
 if(!mall)return null;
 const {entry,hitch,shops}=mall;
 if(mall.contains(player.x,player.n)){
  if(!foot)return {type:'guide',label:'Kauppakeskukseen vain jalan'};
  const inShop=shops.find(s=>{const x=player.x-s.center[0],n=player.n-s.center[1],u=x*Math.cos(s.heading)+n*Math.sin(s.heading),v=-x*Math.sin(s.heading)+n*Math.cos(s.heading);return Math.abs(u)<s.w/2&&Math.abs(v)<s.depth/2;});
  const nearest=shops.map(s=>({s,d:dist(s,player)})).sort((a,b)=>a.d-b.d)[0];
  const shop=inShop||(nearest&&nearest.d<Math.min(3.2,mall.plan.layout.half+0.2)?nearest.s:null);
  return shop?{type:shop.id==='rider'?'equipment':shop.id==='pets'?'pets':'food',shop,label:'Avaa '+shop.name}:null;
 }
 if(mall.hitchValid!==false&&dist(player,hitch)<4.8){
  if(!foot)return {type:'guide',label:'Nouse satulasta ja kiinnitä hevonen'};
  if(foot.tiedMall===mall.id||(!foot.tiedMall&&foot.tiedSaari&&mall.id==='saari'))return {type:'untie',label:'Irrota hevonen kiinnityspaikasta'};
  if(foot.tiedMall)return {type:'guide',label:'Hevonen on kiinnitetty toiseen kauppakeskukseen'};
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

export function buildSaariMall(scene,world,plan,options){return buildMall(scene,world,plan,options);}
export function buildMall(scene,world,plan,{block,foundationHigh=-Infinity,foundationEdges=null}){
 if(!plan)return null;
 const {a,b,outline,door,contains}=plan, root=new THREE.Group();root.name=plan.name;scene.add(root);
 const support=(x,n)=>Math.max(world.heightAt(x,n)+.05,world.roadHeightAt(x,n)+.02);
 const xs=outline.map(p=>p[0]),ns=outline.map(p=>p[1]);
 let floor=-Infinity;
 for(let x=Math.min(...xs);x<=Math.max(...xs);x+=1.2)for(let n=Math.min(...ns);n<=Math.max(...ns);n+=1.2)if(contains(x,n))floor=Math.max(floor,support(x,n));
 for(const [x,n] of outline)floor=Math.max(floor,support(x,n));
 floor=Math.max(floor,foundationHigh+.05)+.14;
 const high=floor+(plan.id==='saari'?6.8:Math.max(3.9,Number(plan.height)||Number(plan.parts[0].h)||5.6)),low=floor+3.9;
 const label=plan.id==='saari'?'Saaren':plan.name;
 const OPAQUE=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
 const GLASS=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.38,depthWrite:false,shininess:85,specular:'#e7f3ff'});
 const base=new THREE.MeshLambertMaterial({color:'#dedbd0',side:THREE.DoubleSide});
 const tile=mallFloorTexture();
 const tileMat=new THREE.MeshLambertMaterial({color:'#fffdf8',map:tile,side:THREE.DoubleSide,emissive:'#4b4842',emissiveMap:tile});
 const floorMesh=new THREE.Mesh(floorGeo(outline,floor),tileMat);floorMesh.name=label+' kävelylattia';floorMesh.receiveShadow=true;root.add(floorMesh);
 const roofGroup=new THREE.Group();roofGroup.name=label+' katot';root.add(roofGroup);
 const roofmat=new THREE.MeshLambertMaterial({color:'#545d66',side:THREE.DoubleSide});
 for(const [p,y] of [[a,high],...(b?[[b,low]]:[])]){const m=new THREE.Mesh(floorGeo(p,y),roofmat);m.castShadow=true;m.receiveShadow=true;roofGroup.add(m);}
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
 const edgeTop=(p,q)=>{if(!b)return high;const m=mix(p,q,.5);return a.some((r,i)=>edgeDist(m,r,a[(i+1)%a.length]).d<.25)?high:low;};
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
   const s=sign(plan.name.toUpperCase(),'#284a5d',center[0],center[1],floor+3.53,door.half*2-.25,.53,heading);
   wallGroups[direction(u)].attach(s);
   const canopy=plus(door.point,u,.9);
   box(C,canopy,door.half*2+.8,.18,2.0,floor+3.2,'#536b75',Math.atan2(t[1],t[0]));
  } else glaze(0,L);
 }
 for(let i=1;i<plan.seam.length;i++)segment(dec,plan.seam[i-1],plan.seam[i],low,high,.24,'#dbe0de');
 for(let i=0;i<4;i++){const c=collectors[i],g=wallGroups[i];for(const m of [c.solid.mesh(OPAQUE,label+' julkisivu'),c.glass.mesh(GLASS,label+' näyteikkunat')])if(m){m.castShadow=m.material===OPAQUE;g.add(m);}}
 // Entry ramp tied to actual exterior ground/sidewalk height. No road or tram
 // geometry is moved. Its outer end is before the east traffic lane.
 const rampHalf=door.half-.14;
 const rampPoint=(side,along)=>plus(plus(door.point,door.tangent,side),door.out,along);
 // Keep the actual mapped entrance and extend the slope only when the
 // local ground needs it. The geometry and physical support share this length.
 let rampLen=3;
 for(;rampLen<7;rampLen+=.5){
  const rise=Math.max(...[-rampHalf,0,rampHalf].map(s=>floor-support(...rampPoint(s,rampLen))));
  if(rise/rampLen<=.63)break;
 }
 const rampY=(s,d)=>{const e=rampPoint(s,rampLen),y=Math.min(floor,support(...e)+.04);return floor+(y-floor)*d/rampLen;};
 const pos=[],rampSteps=Math.round(rampLen/.5);for(let j=0;j<rampSteps;j++){const v=[[ -rampHalf,j*.5],[rampHalf,j*.5],[-rampHalf,(j+1)*.5],[rampHalf,(j+1)*.5]].map(([s,d])=>{const [x,n]=rampPoint(s,d);return [x,rampY(s,d),-n];});pos.push(...v[0],...v[2],...v[1],...v[1],...v[2],...v[3]);}
 const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geom.computeVertexNormals();root.add(new THREE.Mesh(geom,base));
 world.addFloor((x,n)=>{
  if(contains(x,n))return floor+.018;
  const dx=x-door.point[0],dn=n-door.point[1],s=dx*door.tangent[0]+dn*door.tangent[1],d=dx*door.out[0]+dn*door.out[1];
  return Math.abs(s)<=rampHalf&&d>=0&&d<=rampLen?rampY(s,d)+.018:-Infinity;
 });
 const entry=xy(rampPoint(0,rampLen+.6));
 const alongNorth=door.tangent[1]>0?door.tangent:door.tangent.map(v=>-v);
 let hitch=null,bar=null;
 for(const along of [8,10,12,-8,-10,-12,14,-14,5,-5,18,-18,22,-22])for(const out of [2.8,3.3,3.8,4.5,5.5,6.5]){
  if(hitch)break;
  const p=plus(plus(door.point,alongNorth,along),door.out,out);
  const b=plus(p,door.out,-1.45);
  if(contains(...p)||contains(...b)||!world.onLand(...p)||!world.walkable(...p,1.15)||!world.rideable(...p,1.05)||!world.walkable(...b,.35))continue;
  if(['asphalt','gravel'].includes(world.hoofSurface(...p)))continue;
  hitch=xy(p);bar=xy(b);
 }
 // Fallback remains on the same plaza: no horse teleport through a wall.
 if(!hitch){
  for(const radius of [10,14,18,22,28,34]){
   for(let i=0;i<32&&!hitch;i++){const a=i*Math.PI/16,p=[entry.x+Math.cos(a)*radius,entry.n+Math.sin(a)*radius],b=plus(p,door.out,-1.45);
    if(contains(...p)||contains(...b)||!world.onLand(...p)||!world.walkable(...p,1.15)||!world.rideable(...p,1.05)||!world.walkable(...b,.35)||['asphalt','gravel'].includes(world.hoofSurface(...p)))continue;
    hitch=xy(p);bar=xy(b);
   }
   if(hitch)break;
  }
 }
 const hitchValid=!!hitch;
 if(!hitch){console.warn('No walkable outdoor hitch for '+plan.name);hitch=entry;bar=entry;}
 const hy=support(bar.x,bar.n),heading=Math.atan2(door.out[0],-door.out[1]);
 for(const x of [-1,1])box(dec,plus([bar.x,bar.n],alongNorth,x*1.35),.16,1.28,.16,hy+.64,'#79543d',heading);
 box(dec,[bar.x,bar.n],2.9,.13,.15,hy+1.15,'#926745',heading);
 sign('🐴 HEVOSEN KIINNITYS','#765337',bar.x,bar.n,hy+1.95,4,0.65,heading);
 const hitchRing=new THREE.Vector3(bar.x,hy+1.15,-bar.n);
 const rope=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1,6),new THREE.MeshLambertMaterial({color:'#9c3e31'}));rope.name=label+' kiinnitysköysi';rope.visible=false;root.add(rope);
 const up=new THREE.Vector3(0,1,0),dv=new THREE.Vector3();

 // The same retail arcade is fitted to every envelope. No floorplan is
 // presented as a claim about these real shops' actual interior.
 const interior=collector(),trim=collector(),bright=collector(),glazed=collector(),solidFixtures=[];
 const {layout}=plan,{at,angle,half,length,shops:spots}=layout;
 const paints=['#d39251','#80a75e','#bd6952','#ede1b6','#547993','#b8c2c7','#a53d4d'];
 const fit=(p,w,l,h=angle,margin=.4)=>blockPoly(p[0],p[1],w+margin*2,l+margin*2,h).every(v=>contains(...v)&&!(plan.exclusions||[]).some(poly=>pip(...v,poly)));
 const fixture=(c,p,w,h,l,y,color,heading=angle,solid=false)=>{
  if(!fit(p,w,l,heading))return false;
  box(c,p,w,h,l,floor+y,color,heading,solid);
  if(solid)solidFixtures.push({x:p[0],n:p[1],w,l});
  return true;
 };
 const carpet=(p,w,l,color,y=.024,h=angle)=>{
  if(fit(p,w,l,h))interior.add(floorGeo(blockPoly(p[0],p[1],w,l,h),floor+y),color);
 };
 // Bright wide tile strips, with coloured edge lines, from end to end.
 for(let n=-length/2+2;n<length/2;n+=4){
  const len=Math.min(4,length/2-n+2);
  carpet(at(0,n),half*2,len,'#dedfda');
  for(const side of [-1,1])carpet(at(side*(half-.15),n),.19,len,'#7898a3',.027);
 }
 const shops=[];
 for(const spot of spots){
  const {w,depth,color,heading,center}=spot;
  const p=(x,n)=>[center[0]+x*Math.cos(heading)-n*Math.sin(heading),center[1]+x*Math.sin(heading)+n*Math.cos(heading)];
  const f=(c,x,n,W,H,L,y,col,solid=false)=>fixture(c,p(x,n),W,H,L,y,col,heading,solid);
  carpet(center,w,depth,spot.id==='rider'?'#d9bfc4':spot.id==='pets'?'#c5dfd1':'#d4ddd9',.04,heading);
  const front=-depth/2;
  f(dec,0,depth/2-.15,w,2.85,.22,1.425,'#e4e6df',true);
  for(const side of [-1,1]){
   f(dec,side*(w/2-.12),0,.22,2.85,depth,1.425,'#d0d5cd',true);
   // Internal show windows face the aisle; an open central doorway.
   const span=(w-2.65)/2;
   f(glazed,side*(1.325+span/2),front,span,2.02,.06,1.29,'#99c9d6');
   f(dec,side*(1.325+span/2),front,span,.30,.18,.15,color,true);
   f(trim,side*1.35,front,.15,2.64,.24,1.32,color,true);
  }
  f(trim,0,front,w,.65,.38,2.85,color);
  f(bright,0,front,w-.3,.07,.39,2.50,'#fff5d5');
  const sg=p(0,front-.22);sign(spot.name,color,...sg,floor+2.86,w-.3,.48,heading);
  // Checkout and richly stocked side/rear shelving leave the doorway clear.
  f(dec,-w/2+.85,front+1.15,1.35,.96,.8,.48,'#797e82',true);
  f(trim,-w/2+.85,front+1.15,1.4,.09,.85,1.01,color);
  f(dec,-w/2+.85,front+1.15,.42,.29,.26,1.18,'#252e32');
  f(bright,-w/2+.85,front+1.0,.30,.16,.03,1.19,'#ade0eb');
  const bays=Math.min(3,Math.max(2,Math.floor(w/2.5)));
  for(let i=0;i<bays;i++){
   const sx=(-.5+(i+.5)/bays)*w,sn=depth/2-.76,sw=Math.min(1.9,w/bays-.20);
   f(dec,sx,sn,sw,1.68,.78,.84,'#a5a097',true);
   for(let j=0;j<3;j++){
    const shelf=.18+j*.48;
    f(trim,sx,sn-.4,sw,.06,.10,shelf,color);
    for(let k=0;k<4;k++){
     const px=sx+(-.5+(k+.5)/4)*sw,pp=p(px,sn-.32),col=paints[(i+j+k)%paints.length];
     if(spot.id==='rider'&&j===1){const g=new THREE.SphereGeometry(.14,8,6,0,Math.PI*2,0,Math.PI*.66);g.scale(1,.85,1.1);g.rotateY(heading);g.translate(pp[0],floor+shelf+.12,-pp[1]);dec.add(g,col);}
     else if(spot.id==='pets'&&j===1){const g=new THREE.TorusGeometry(.09,.022,5,10);g.rotateY(heading);g.translate(pp[0],floor+shelf+.14,-pp[1]);dec.add(g,col);}
     else if(spot.id==='pets'&&j===0){const g=new THREE.CylinderGeometry(.11,.08,.08,9);g.translate(pp[0],floor+shelf+.06,-pp[1]);dec.add(g,col);}
     else {f(dec,px,sn-.32,.26,j===2?.18:.34,.23,shelf+.17,col);f(trim,px,sn-.445,.19,.075,.015,shelf+.17,'#f3edda');}
    }
   }
  }
  shops.push({...spot,...xy(spot.trigger),door:xy(spot.front)});
 }
 // Pillars, seating and signs remain above/outside the clear walking strip.
 let islands=0,displayBays=0,arcades=0,aisleSeats=0;
 const shopFree=(p,w,l)=>spots.every(s=>{const dx=p[0]-s.center[0],dn=p[1]-s.center[1],u=dx*Math.cos(s.heading)+dn*Math.sin(s.heading),v=-dx*Math.sin(s.heading)+dn*Math.cos(s.heading);return Math.abs(u)>s.w/2+w/2+1||Math.abs(v)>s.depth/2+l/2+1;});
 for(let n=-length/2+3;n<length/2-1;n+=Math.max(4,Math.min(10,length/6))){
  const y=3.56;
  if(fixture(trim,at(0,n),half*2+.6,.18,.35,y,'#6b7f88')){
   fixture(bright,at(0,n),half*2,.055,.23,y-.12,'#fff6dc');arcades++;
  }
  for(const side of [-1,1]){
   const pp=at(side*(half+1.1),n);
   if(!shopFree(pp,1.1,2.5)||Math.hypot(pp[0]-door.point[0],pp[1]-door.point[1])<8)continue;
   if(fixture(interior,pp,1.0,.43,2.3,.215,'#ac8c6f',angle,true)){
    fixture(trim,pp,1.06,.08,2.34,.47,'#796354');aisleSeats++;islands++;
    const cap=at(side*(half+1.1),n+.72);
    fixture(interior,cap,.66,.48,.66,.74,'#927558');
    if(fit(cap,.7,.7)){const g=new THREE.ConeGeometry(.32,.68,9);g.translate(cap[0],floor+1.27,-cap[1]);interior.add(g,'#518455');}
   }
  }
 }
 for(const side of [-1,1])for(const n of [-length*.43,0,length*.43]){
  const pp=at(side*(half+2.6),n);
  if(!shopFree(pp,1.8,2.4)||Math.hypot(pp[0]-door.point[0],pp[1]-door.point[1])<9||Math.abs(n)<2)continue;
  if(fixture(interior,pp,1.65,.90,1.65,.45,'#b6ada2',angle,true)){
   fixture(trim,pp,1.72,.075,1.72,.93,'#5e7d86');
   const g=new THREE.CylinderGeometry(.24,.32,.43,10);g.translate(pp[0],floor+1.17,-pp[1]);interior.add(g,paints[displayBays++%paints.length]);
  }
 }
 // Find an actual unobstructed indoor route from the mapped door, including
 // irregular wings or retained tower bases. Direction markers follow this
 // route, not a straight arrow pointing through walls or shop inventory.
 const waypoints=[];
 const start=plus(door.point,door.out,-1.7),ddx=start[0]-layout.center[0],ddn=start[1]-layout.center[1];
 const end=at(0,Math.max(-length/2+1,Math.min(length/2-1,-ddx*Math.sin(angle)+ddn*Math.cos(angle))));
 const step=1.2,key=(x,n)=>x+':'+n,origin=start;
 const cells=[[0,0]],came=new Map([[key(0,0),null]]);
 let found=null;
 for(let i=0;i<cells.length&&i<40000;i++){
  const [x,n]=cells[i],p=[origin[0]+x*step,origin[1]+n*step];
  if(Math.hypot(p[0]-end[0],p[1]-end[1])<1.6){found=[x,n];break;}
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const u=x+a,v=n+b,q=[origin[0]+u*step,origin[1]+v*step],k=key(u,v);
   if(came.has(k)||!contains(...q)||!world.walkable(...q,.42)||!world.walkable((p[0]+q[0])/2,(p[1]+q[1])/2,.42))continue;
   came.set(k,[x,n]);cells.push([u,v]);
  }
 }
 for(let v=found;v;v=came.get(key(...v)))waypoints.push([origin[0]+v[0]*step,origin[1]+v[1]*step]);
 waypoints.reverse();
 if(waypoints.length>1){
  const first=waypoints[0],aim=waypoints[Math.min(3,waypoints.length-1)],heading=Math.atan2(first[0]-aim[0],aim[1]-first[1]);
  sign('↑ RATSASTUS · LEMMIKIT · RUOKA','#365d6f',...first,floor+2.88,3.8,.46,heading);
  const arrow=[[-.26,-.7],[.26,-.7],[.26,.08],[.57,.08],[0,.68],[-.57,.08],[-.26,.08]];
  for(let i=2;i<waypoints.length-1;i+=3){
   const p=waypoints[i],q=waypoints[i+1],dx=q[0]-p[0],dn=q[1]-p[1],l=Math.hypot(dx,dn)||1;
   const poly=arrow.map(([x,n])=>[p[0]+x*dn/l+n*dx/l,p[1]-x*dx/l+n*dn/l]);
   if(poly.every(v=>contains(...v)&&world.walkable(...v,.18)))interior.add(floorGeo(poly,floor+.050),'#518498');
   if(i%18===2)sign('↑ MYYMÄLÄT','#365d6f',...p,floor+2.89,2.4,.36,Math.atan2(-dx,dn));
  }
 }
 // Larger malls have enough vacant envelope for additional repeated planter
 // benches and overhead lights. They remain well outside the arcade, mapped
 // entry and checked wayfinding corridor, avoiding retained structures.
 const bb=[Math.min(...outline.map(v=>v[0])),Math.max(...outline.map(v=>v[0])),Math.min(...outline.map(v=>v[1])),Math.max(...outline.map(v=>v[1]))];
 let lobbyFixtures=0;
 for(let x=bb[0]+8;x<bb[1]-5;x+=18)for(let n=bb[2]+8;n<bb[3]-5;n+=18){
  const p=[x,n],lx=(x-layout.center[0])*Math.cos(angle)+(n-layout.center[1])*Math.sin(angle),ln=-(x-layout.center[0])*Math.sin(angle)+(n-layout.center[1])*Math.cos(angle);
  if(lobbyFixtures>=18||!fit(p,3,3,0,2)||Math.hypot(x-door.point[0],n-door.point[1])<8||Math.abs(lx)<half+layout.depth+3&&Math.abs(ln)<length/2+4||waypoints.some(v=>Math.hypot(x-v[0],n-v[1])<5)||!world.walkable(x,n,2.0))continue;
  if(fixture(interior,p,2.35,.44,1.05,.22,'#ac8c6f',0,true)){
   fixture(trim,p,2.42,.09,1.10,.48,'#796354',0);
   const v=[x+.65,n],g=new THREE.ConeGeometry(.38,.82,8);g.translate(v[0],floor+1.23,-v[1]);interior.add(g,'#588557');
   fixture(trim,p,3.1,.12,.43,3.59,'#687782',0);fixture(bright,p,2.9,.07,.34,3.49,'#fff3d4',0);
   lobbyFixtures++;
  }
 }
 // Free space between shops and around the mapped entrance stays open.
 // Light strips and window material make each mall visibly lit at night too.
 const lights=collector(),frames=collector();
 for(let n=-length/2+2;n<length/2;n+=5)for(const x of [0,-half-1.6,half+1.6]){
  fixture(frames,at(x,n),2.8,.12,.43,3.59,'#687782');
  fixture(lights,at(x,n),2.6,.07,.34,3.49,'#fff3d4');
 }
 for(const [c,mat,n] of [[interior,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:'#45423e'}),label+' aulat ja käytävät'],[trim,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:'#45423e'}),label+' sisusteet'],[bright,new THREE.MeshBasicMaterial({vertexColors:true}),label+' myymälöiden valot'],[glazed,GLASS,label+' myymälöiden ikkunat'],[dec,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:'#38342f'}),label+' myymälät ja kiinnityspaikka'],[frames,OPAQUE,label+' valaisinkiskot'],[lights,new THREE.MeshBasicMaterial({vertexColors:true}),label+' sisävalaistus']]){
  const m=c.mesh(mat,n);if(m)root.add(m);
 }
 // One non-shadow-casting ceiling lamp nearest the player is enabled only
 // indoors; it lights rider and pet at night without keeping all malls'
 // point lights active on mobile. Strip meshes and emissive surfaces remain
 // visible through the glazing from outside.
 const indoorLamp=new THREE.PointLight('#fff1d2',30,14,2);indoorLamp.name=label+' aktiivinen sisävalo';indoorLamp.visible=false;root.add(indoorLamp);
 return {id:plan.id,name:plan.name,hitchValid,rampLen,root,contains,entry,hitch:{...hitch,h:Math.atan2(bar.x-hitch.x,-(bar.n-hitch.n))},bar,floor,shops,plan,decor:{islands,displayBays,arcades,aisleSeats,solidFixtures,waypoints,lobbyFixtures},
  update(dt,p,eye=p,ring=null){
   const t=Array.from({length:13},(_,i)=>({x:p.x+(eye.x-p.x)*i/12,n:p.n+(eye.n-p.n)*i/12}));
   const hidden=t.some(v=>contains(v.x,v.n));roofGroup.visible=!hidden;
   indoorLamp.visible=contains(p.x,p.n);
   if(indoorLamp.visible)indoorLamp.position.set(p.x,floor+3.42,-p.n);
   // Hide only the facade nearest the eye when the camera is outside the room.
   for(let i=0;i<4;i++){const g=wallGroups[i];g.visible=!(hidden&&contains(p.x,p.n)&&!contains(eye.x,eye.n)&&collectors[i].edges.some(([a,b])=>t.some(v=>edgeDist([v.x,v.n],a,b).d<1.15)));}
   rope.visible=!!ring;
   if(ring){dv.subVectors(ring,hitchRing);rope.position.copy(hitchRing).addScaledVector(dv,.5);rope.scale.y=Math.max(.02,dv.length());rope.quaternion.setFromUnitVectors(up,dv.normalize());}
  }};
}
