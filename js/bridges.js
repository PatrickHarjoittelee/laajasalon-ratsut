// Named bridge silhouettes from real OSM footprint extents (original simplified 3D models).
import * as THREE from 'three';
import {project,WORLD,pip} from './geo.js';
import {BRIDGES} from './bridge-footprints.mjs';
import {bridgeSections,bridgeTriangles,sideGuards} from './bridge-profile.mjs';
import {createColliders} from './collision.mjs';
import {buildBridgeLights,floodlit} from './bridge-lights.js';
const deckMat=new THREE.MeshLambertMaterial({color:'#84888a',side:THREE.DoubleSide});
const concrete=new THREE.MeshLambertMaterial({color:'#c7c9c7'});
const white=new THREE.MeshLambertMaterial({color:'#f0f0ec'});
const steel=new THREE.MeshLambertMaterial({color:'#717e80'});
const litWhite=floodlit(white,'pylon'),litSteel=floodlit(steel,'cable');
function beamBatch(scene,beams,material,name){
 if(!beams.length)return;
 const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,beams.length),matrix=new THREE.Matrix4(),v=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),q=new THREE.Quaternion(),scale=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
 beams.forEach(([p,r,w,d],i)=>{
  a.set(...p);b.set(...r);v.subVectors(b,a);const len=v.length();q.setFromUnitVectors(up,v.normalize());matrix.compose(a.add(b).multiplyScalar(.5),q,scale.set(w,len,d??w));mesh.setMatrixAt(i,matrix);
 });
 mesh.name=name;mesh.computeBoundingSphere();mesh.userData.tiles='view';scene.add(mesh);
}
// Retain the surveyed OSM span and extend the game-only approach far enough
// to join the rasterized shoreline. Without the approach, the 3m water grid
// and 4m cross sections leave a gap between Merihaansilta and Merihaka.
function modelFootprint(spec){
 const poly=spec.footprint.map(([lat,lon])=>{const p=project(lat,lon);return [p.x,p.n];});
 if(!spec.westApproach)return poly;
 const west=Math.min(...poly.map(p=>p[0]));
 return poly.map(([x,n])=>[x<west+1?x-spec.westApproach:x,n]);
}
// Existing road ribbon geometry is retained on shore approaches but removed
// over open water inside the structural bridge footprint to avoid doubled decks.
export function bridgeInterior(enabled=true){
 const polys=enabled?BRIDGES.map(modelFootprint).map(poly=>({
   poly,x0:Math.min(...poly.map(p=>p[0])),x1:Math.max(...poly.map(p=>p[0])),
   n0:Math.min(...poly.map(p=>p[1])),n1:Math.max(...poly.map(p=>p[1]))
 })): [];
 const active=polys.filter(p=>p.x0>WORLD.minX&&p.x1<WORLD.maxX&&p.n0>WORLD.minN&&p.n1<WORLD.maxN);
 return (x,n)=>active.some(p=>x>=p.x0&&x<=p.x1&&n>=p.n0&&n<=p.n1&&pip(x,n,p.poly));
}
export function buildNamedBridges(scene,world,hoofGround,enabled=true){
 const guard=createColliders(), bridges=[];
 if(!enabled)return {blocked:()=>false,bridges,setDaylight(){}};
 const rods=[],pylons=[],cables=[],arches=[],rail=[],supports=[],sidePos=[];
 const surf=(x,n)=>{
   const y=hoofGround.heightAt(x,n);
   return Math.max(world.heightAt(x,n),Number.isFinite(y)?y:0)+0.05;
 };
 const vec=(p,y)=>[p[0],y,-p[1]];
 const at=(p,side,y)=>vec(p[side],p.y+y);
 for(const spec of BRIDGES){
  const poly=modelFootprint(spec);
  if(!poly.every(([x,n])=>x>WORLD.minX&&x<WORLD.maxX&&n>WORLD.minN&&n<WORLD.maxN))continue;
  const sections=bridgeSections(poly,surf,spec.peak); if(sections.length<2)continue;
  // A single continuous top occupies real footprint. Existing over-water road meshes are suppressed;
  // all rendered top triangles are indexed by the same hoof support registry.
  const top=bridgeTriangles(sections),g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(top.position,3));g.setIndex(top.index);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,deckMat);mesh.name=spec.name+' kansi';mesh.userData.tiles='view';mesh.receiveShadow=true;scene.add(mesh);
  hoofGround.addMesh(top.position,top.index,'asphalt',30);
  for(const quad of sideGuards(sections))guard.addPolygon(quad);
  bridges.push({...spec,sections});
  for(let i=1;i<sections.length;i++){
   const a=sections[i-1],b=sections[i];
   for(const s of ['left','right']){
    rail.push([at(a,s,1.35),at(b,s,1.35),.14],[at(a,s,.48),at(b,s,.48),.075]);
    const A=at(a,s,0),B=at(b,s,0),C=at(a,s,-.75),D=at(b,s,-.75);
    sidePos.push(...A,...C,...B,...B,...C,...D);
    if(i===1||Math.floor(a.s/5)!==Math.floor(b.s/5))rail.push([at(b,s,0),at(b,s,1.45),.12]);
   }
  }
  const station=t=>sections[Math.max(0,Math.min(sections.length-1,Math.round(t*(sections.length-1))))];
  const pier=p=>supports.push([vec(p.center,-.7),vec(p.center,p.y-.65),Math.min(3.2,p.width*.45),Math.min(5,p.width*.65)]);
  if(spec.style==='cable'){
    // Distinct 135m diamond-like two-leg pylon and cable fans; 17 pairs each side of span.
    const pylon=project(60.17425,25.00186); // OSM way 1205899468, actual pylon footprint
    const p=sections.reduce((best,c)=>Math.hypot(c.center[0]-pylon.x,c.center[1]-pylon.n)<Math.hypot(best.center[0]-pylon.x,best.center[1]-pylon.n)?c:best,sections[0]);
    const frac=sections.indexOf(p)/(sections.length-1),mid=p.center,l=p.left,r=p.right,cy=p.y;
    const low=vec(mid,-1),left=vec(l,cy+3),right=vec(r,cy+3);
    const middle=vec(mid,78),head=vec(mid,135);
    bridges.at(-1).pylon={x:mid[0],n:mid[1],top:135};
    pylons.push([low,left,5.5],[low,right,5.5],[left,middle,4.2],[right,middle,4.2],[middle,head,3.8],[left,right,4]);
    for(let i=0;i<17;i++)for(const sign of [-1,1]){
     const t=frac+sign*(.045+.17*i/16),target=station(t),anchor=vec(mid,101+32*i/16);
     for(const side of ['left','right'])cables.push([anchor,at(target,side,.3),.15]);
    }
    for(let i=1;i<20;i++){const f=i/20;if(Math.abs(f-frac)>.235)pier(station(f));}
  }else if(spec.style==='arch'){
   for(const side of ['left','right']){
    let last=null;
    for(let i=0;i<=48;i++){const t=i/48,p=station(t),y=14*Math.sin(Math.PI*t),cur=at(p,side,y);
     if(last) arches.push([last,cur,.65]);last=cur;
     if(i%4===0&&i!==0&&i!==48)rods.push([at(p,side,.3),cur,.12]);
    }
   }
  }else{
   for(let i=1;i<=spec.supports;i++)pier(station(i/(spec.supports+1)));
  }
 }
 if(sidePos.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(sidePos,3));g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:'#b8bdbd',side:THREE.DoubleSide}));m.name='Siltojen sivupalkit';m.userData.tiles='view';scene.add(m);}
 beamBatch(scene,pylons,litWhite,'Siltojen pyloni ja kaaret');beamBatch(scene,arches,white,'Siltojen pyloni ja kaaret');beamBatch(scene,cables,litSteel,'Siltojen vinoköydet ja vetotangot');beamBatch(scene,rods,steel,'Siltojen vinoköydet ja vetotangot');beamBatch(scene,rail,steel,'Siltojen suojakaiteet');beamBatch(scene,supports,concrete,'Siltojen välituet');
 return {blocked:(x,n,r)=>guard.hits(x,n,r),bridges,setDaylight:buildBridgeLights(scene,bridges).setDaylight};
}
