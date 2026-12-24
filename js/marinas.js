// Static OSM marine geometry; model widths, elevations and moored boats are stylized.
import * as THREE from 'three';
import { pip, WORLD } from './geo.js';
import { densify } from './road-shape.mjs';
import { roadTile } from './road-surfaces.mjs';
import { WATER_Y } from './swimming.mjs';
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const unit=(a,b)=>{const d=length(a,b)||1;return [(b[0]-a[0])/d,(b[1]-a[1])/d];};
const norm=(d)=>[-d[1],d[0]], clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const inside=(x,n)=>x>=WORLD.minX&&x<=WORLD.maxX&&n>=WORLD.minN&&n<=WORLD.maxN;
const validPts=(p,min)=>Array.isArray(p)&&p.length>=min&&p.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)&&inside(...q));

export function marineData(raw){
 if(raw?.v!==1)return {piers:[],marinas:[]};
 return {piers:(raw.piers||[]).filter(p=>Number.isSafeInteger(p.id)&&['pier','breakwater'].includes(p.kind)&&['wood','concrete','rock'].includes(p.mat)&&validPts(p.pts,p.area?3:2)&&(p.area||Number.isFinite(p.w)&&p.w>0)),
 marinas:(raw.marinas||[]).filter(m=>typeof m.id==='string'&&(validPts(m.pts,3)||validPts([m.point],1)))};
}
// Actual polygons remain intact. For OSM centerlines, use a joined strip
// whose modeled width is recorded separately in the source snapshot.
export function pierOutline(p){
 if(p.area)return p.pts;
 const ps=p.pts, half=p.w/2, sides=[[],[]];
 for(let i=0;i<ps.length;i++){
  const prev=i?unit(ps[i-1],ps[i]):unit(ps[0],ps[1]),next=i<ps.length-1?unit(ps[i],ps[i+1]):prev;
  const a=norm(prev),b=norm(next),x=a[0]+b[0],n=a[1]+b[1],l=Math.hypot(x,n)||1, d=[x/l,n/l];
  const m=half/clamp(d[0]*b[0]+d[1]*b[1],.6,1);
  // A short square cap bridges a single mapping seam, not a fictional extension.
  const cap=i===0?-.3:i===ps.length-1?.3:0;
  for(let k=0;k<2;k++){const sign=k?-1:1;sides[k].push([ps[i][0]+next[0]*cap+sign*d[0]*m,ps[i][1]+next[1]*cap+sign*d[1]*m]);}
 }
 return sides[0].concat(sides[1].reverse());
}
function polygonCenter(ps){
 let a=0,x=0,n=0;
 for(let i=0;i<ps.length;i++){const p=ps[i],q=ps[(i+1)%ps.length],v=p[0]*q[1]-q[0]*p[1];a+=v;x+=(p[0]+q[0])*v;n+=(p[1]+q[1])*v;}
 return Math.abs(a)>.01?[x/(3*a),n/(3*a)]:ps[0];
}
export function marinaLabels(raw){
 const list=[];
 for(const m of marineData(raw).marinas){
  if(!m.name)continue;
  const [x,n]=m.point||polygonCenter(m.pts);
  const old=list.find(p=>p.name.toLocaleLowerCase('fi')===m.name.toLocaleLowerCase('fi')&&Math.hypot(p.x-x,p.n-n)<400);
  if(!old)list.push({id:m.id,name:m.name,x,n,emoji:'⚓',color:'#2f9d9d'});
 }
 return list;
}
const add=(m,position,index,uv)=>{const off=m.pos.length/3;for(const v of position)m.pos.push(v);for(const i of index)m.idx.push(i+off);if(uv)for(const v of uv)m.uv.push(v);};
function material(name){
 if(name!=='wood')return new THREE.MeshLambertMaterial({color:name==='rock'?'#777c7b':'#a3aba9',side:THREE.DoubleSide});
 const tex=new THREE.DataTexture(roadTile('wood',64,128),64,128);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return new THREE.MeshLambertMaterial({map:tex,color:'#e8e2d5',side:THREE.DoubleSide});
}
function mesh(scene,b,mat,name,uv=false){
 if(!b.idx.length)return;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));g.setIndex(b.idx);
 if(uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));g.computeVertexNormals();
 const m=new THREE.Mesh(g,mat);m.name=name;m.userData.tiles='view';m.receiveShadow=true;scene.add(m);return m;
}
function batch(scene,geometry,mat,sp,name){
 if(!sp.length)return;
 const m=new THREE.InstancedMesh(geometry,mat,sp.length),dummy=new THREE.Object3D();
 for(let i=0;i<sp.length;i++){const s=sp[i];dummy.position.set(s.x,s.y,-s.n);dummy.rotation.set(0,s.h||0,0);dummy.scale.set(...s.scale);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(s.color)m.setColorAt(i,new THREE.Color(s.color));}
 m.computeBoundingSphere();m.name=name;m.userData.tiles='near';scene.add(m);return m;
}
function hullGeometry(){
 // tapered displacement hull, deck above water, smooth simple silhouettes
 const top=[[-.48,-.48],[.48,-.48],[.52,.08],[.31,.37],[0,.58],[-.31,.37],[-.52,.08]], vertices=[],indices=[];
 for(const [x,z] of top)vertices.push(x,.23,z,x*.76,-.22,z*.86);
 for(let i=0;i<top.length;i++){const a=i*2,b=((i+1)%top.length)*2;indices.push(a,a+1,b,b,a+1,b+1);}
 for(let i=1;i<top.length-1;i++)indices.push(0,(i+1)*2,i*2);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
export function buildMarinas(scene,world,hoofGround,raw){
 const data=marineData(raw),outlines=[],tops=new Map(['wood','concrete','rock'].map(x=>[x,{pos:[],idx:[],uv:[]}]));
 const sides={pos:[],idx:[]},posts=[],boats=[],cabins=[],masts=[];
 // Existing pavement may already cover a pier approach. Keep the deck at or
 // above the matching support surface, but never raise intersecting tracks.
 const deckHeight=(x,n,p)=>Math.max(p.mat==='rock'?.54:p.floating?.25:.45,
    world.heightAt(x,n)+.065,Number.isFinite(hoofGround.heightAt(x,n))?hoofGround.heightAt(x,n)+.018:-Infinity);
 for(const p of data.piers){
  const poly=pierOutline(p.area?p:{...p,pts:densify(p.pts,4)});if(poly.length<3)continue;
  // Densify long perimeter edges before triangulation. Interior triangle
  // subdivision follows the shore's sampled height on both deck and hooves.
  const boundary=densify(poly.concat([poly[0]]),7).slice(0,-1);
  const facePoints=poly;
  const tris=[];
  if(p.area)tris.push(...THREE.ShapeUtils.triangulateShape(poly.map(([x,n])=>new THREE.Vector2(x,n)),[]));
  else {const k=poly.length/2;for(let i=0;i<k-1;i++){const j=poly.length-1-i;tris.push([i,i+1,j],[i+1,j-1,j]);}}
  if(!tris.length)continue;
  const best=poly.reduce((prev,a,i)=>{const b=poly[(i+1)%poly.length];return length(a,b)>length(...prev)?[a,b]:prev;},[poly[0],poly[1]]);
  let lift=0;
  const d=unit(...best),a=norm(d),x0=poly[0][0],n0=poly[0][1],vertex=(x,n)=>[x,deckHeight(x,n,p)+lift,-n];
  const uv=(x,n)=>[((x-x0)*a[0]+(n-n0)*a[1])/2.3,((x-x0)*d[0]+(n-n0)*d[1])/4];
  const pos=[],idx=[],uvs=[];
  const triangle=(A,B,C,depth=0)=>{
   const max=Math.max(length(A,B),length(B,C),length(C,A));
   if(p.area&&max>14&&depth<7){
    const m=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    if(length(A,B)===max){const q=m(A,B);triangle(A,q,C,depth+1);triangle(q,B,C,depth+1);}
    else if(length(B,C)===max){const q=m(B,C);triangle(A,B,q,depth+1);triangle(A,q,C,depth+1);}
    else {const q=m(C,A);triangle(A,B,q,depth+1);triangle(q,B,C,depth+1);}return;
   }
   const i=pos.length/3;for(const q of [A,B,C]){pos.push(...vertex(...q));uvs.push(...uv(...q));}idx.push(i,i+1,i+2);
  };
  for(const [i,j,k] of tris)triangle(facePoints[i],facePoints[j],facePoints[k]);
  // One geometry supplies both visible deck and its exact collision/support.
  if(!idx.length)continue;
  // A coarse DEM triangle can peak inside a deck face. Sample the full
  // face (not merely its vertices) and lift that dock as one continuous
  // structure only if needed. The same lift is applied to side walls.
  let needed=0;
  for(let k=0;k<idx.length;k+=3){
   const A=idx[k]*3,B=idx[k+1]*3,C=idx[k+2]*3,dx=pos[B]-pos[A],dz=pos[B+2]-pos[A+2],ex=pos[C]-pos[A],ez=pos[C+2]-pos[A+2];
   const count=Math.max(2,Math.ceil(Math.max(Math.hypot(dx,dz),Math.hypot(ex,ez),Math.hypot(dx-ex,dz-ez))/1.5));
   for(let i=0;i<=count;i++)for(let j=0;j<=count-i;j++){
    const u=i/count,v=j/count,x=pos[A]+dx*u+ex*v,n=-(pos[A+2]+dz*u+ez*v),y=pos[A+1]+(pos[B+1]-pos[A+1])*u+(pos[C+1]-pos[A+1])*v;
    needed=Math.max(needed,world.heightAt(x,n)+.04-y);
   }
  }
  lift=needed>0?needed+.025:0;
  if(lift)for(let i=1;i<pos.length;i+=3)pos[i]+=lift;
  add(tops.get(p.mat),pos,idx,uvs);
  // All pier supports are walkable; breakwaters use a rough stone sound.
  // Register all after heights evaluated to avoid stacking touching structures.
  outlines.push({p,poly,pos,idx});
  const thickness=p.mat==='wood'?.24:p.mat==='rock'?.85:.55;
  for(let i=0;i<boundary.length;i++){
   const A=boundary[i],B=boundary[(i+1)%boundary.length],P=vertex(...A),Q=vertex(...B);
   add(sides,[...P,...Q,P[0],P[1]-thickness,P[2],Q[0],Q[1]-thickness,Q[2]],[0,2,1,1,2,3]);
   if(p.kind==='pier'&&p.mat==='wood'&&length(A,B)>2&&i%3===0){
    const x=(A[0]+B[0])/2,n=(A[1]+B[1])/2,y=deckHeight(x,n,p)+lift;
    if(world.inSea(x,n)&&!p.floating&&y-WATER_Y<2.2)posts.push({x,n,y:(y+WATER_Y-.3)/2,scale:[.19,y-WATER_Y+.3,.19]});
   }
  }
 }
 for(const {p,pos,idx} of outlines)hoofGround.addMesh(pos,idx,p.mat==='wood'?'pavers':p.mat==='rock'?'gravel':'asphalt',25);
 for(const [k,b] of tops)mesh(scene,b,material(k),'Laiturit: '+k,true);
 mesh(scene,sides,new THREE.MeshLambertMaterial({color:'#655a4a',side:THREE.DoubleSide}),'Laiturien reunat');
 batch(scene,new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:'#555c5b'}),posts,'Laituripaalut');
 // Decorative moored boats only inside actual marina polygons, with real
 // open water and a clear hull footprint. No random boats in the open sea.
 const occupied=[]; const palette=['#a13430','#385c7e','#e7e5d6','#347b75','#fafafa','#4b555f'];
 const harborPolys=data.marinas.filter(m=>m.pts);
 const harborCount=new Map();
 for(const {p,poly} of outlines){
  if(p.kind!=='pier'||boats.length>=180)continue;
  const ed=p.area?poly.concat([poly[0]]):p.pts;
  for(let i=1;i<ed.length;i++){
   const A=ed[i-1],B=ed[i],L=length(A,B);if(L<8)continue;
   const d=unit(A,B),v=norm(d);
   for(let t=4;t<L-3;t+=11){
    for(const sign of [-1,1]){
     const offset=(p.area?0:p.w/2)+1.85,x=A[0]+d[0]*t+v[0]*offset*sign,n=A[1]+d[1]*t+v[1]*offset*sign;
     const harbor=harborPolys.find(m=>pip(x,n,m.pts)); if(!harbor||(harborCount.get(harbor.id)||0)>=8)continue;
     // Hull longitudinal 5.2m, beam 1.8m. No intersection with actual decks or land.
     const samples=[-2.8,0,2.8].flatMap(a=>[-1.05,0,1.05].map(b=>[x+d[0]*a+v[0]*b,n+d[1]*a+v[1]*b]));
     if(samples.some(([x,n])=>!world.inSea(x,n)||Number.isFinite(hoofGround.heightAt(x,n))))continue;
     if(occupied.some(q=>length(q,[x,n])<6))continue;
     const h=Math.atan2(d[0],-d[1]),seed=(p.id+i+Math.round(t))%palette.length;
     boats.push({x,n,h,y:WATER_Y+.18,scale:[1.65,1.35,4.8],color:palette[seed]});
     cabins.push({x:x-d[0]*.45,n:n-d[1]*.45,h,y:WATER_Y+.65,scale:[1.13,.45,1.75]});
     if(seed===4)masts.push({x,n,h,y:WATER_Y+2.7,scale:[.07,5,.07]});
     occupied.push([x,n]);harborCount.set(harbor.id,(harborCount.get(harbor.id)||0)+1);
     if(boats.length>=180)break;
    }
    if(boats.length>=180)break;
   }
   if(boats.length>=180)break;
  }
 }
 batch(scene,hullGeometry(),new THREE.MeshLambertMaterial({color:'#ffffff',side:THREE.DoubleSide}),boats,'Satamien veneet');
 batch(scene,new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:'#e4e9e9'}),cabins,'Veneiden kajuutat');
 batch(scene,new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:'#787e81'}),masts,'Veneiden mastot');
 return {outlines,boats,labels:marinaLabels(raw)};
}
