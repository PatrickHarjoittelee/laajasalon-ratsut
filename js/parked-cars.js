import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { planParking, localPoint } from './parking-plan.mjs';

// Low-poly 4.2 m car: a tapered body/roof, wraparound glazing, wheels,
// bumper trim, mirrors, front/rear lamp clusters. Only the paint varies per
// instance; dark glass/rubber and lights keep their own natural colors.
function carGeometry(wagon=false){
  const paint=[],trim=[];
  function part(g,out,color,x=0,y=0,z=0,rz=0){
    if(rz)g.rotateZ(rz);g.translate(x,y,z);
    if(out===trim){const c=new THREE.Color(color),n=g.attributes.position.count,cols=new Float32Array(n*3);
      for(let i=0;i<n;i++){cols[3*i]=c.r;cols[3*i+1]=c.g;cols[3*i+2]=c.b;}g.setAttribute('color',new THREE.BufferAttribute(cols,3));}
    out.push(g);
  }
  function box(out,w,h,l,c,x,y,z){part(new THREE.BoxGeometry(w,h,l),out,c,x,y,z);}
  // Stack longitudinal cross sections to keep rounded/bevelled edges cheap.
  function loft(rings,out,col){
    const verts=[],ix=[];
    for(const [z,w,bottom,top] of rings){
      const corn=[[w*.79,bottom], [w,bottom+.12],[w,top-.10],[w*.80,top],[-w*.80,top],[-w,top-.10],[-w,bottom+.12],[-w*.79,bottom]];
      for(const [x,y] of corn)verts.push(x,y,z);
    }
    for(let j=1;j<rings.length;j++)for(let i=0;i<8;i++){const a=(j-1)*8+i,b=(j-1)*8+(i+1)%8,c=j*8+i,d=j*8+(i+1)%8;ix.push(a,b,c,b,d,c);}
    for(let i=1;i<7;i++){ix.push(0,i+1,i);const k=(rings.length-1)*8;ix.push(k,k+i,k+i+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(ix);g.computeVertexNormals();part(g,out,col);
  }
  loft([[-2.08,.72,.44,.78],[-1.76,.86,.37,.94],[-1.3,.88,.34,.97],[1.27,.88,.34,.89],[1.88,.84,.40,.77],[2.08,.72,.46,.66]],paint);
  // Window wedge: front rakes toward the back and the estate has long glazing.
  loft([[-(wagon?1.55:1.16),.69,.88,1.07],[-(wagon?1.31:.93),.71,.89,1.45],[.34,.71,.89,1.45],[1.12,.69,.88,1.04]],trim,'#304b5d');
  box(paint,1.46,.11,wagon?1.69:1.30,null,0,1.455,wagon?-.48:-.27);
  for(const s of [-1,1]){
    box(paint,.07,.45,.10,null,s*.705,1.18,-.34);
    box(paint,.15,.13,.22,null,s*.94,1.04,.66);
    box(trim,.43,.13,.055,'#fff0c4',s*.55,.66,2.095);
    box(trim,.40,.15,.055,'#ac303b',s*.56,.75,-2.085);
    for(const z of [-1.30,1.30]){
      part(new THREE.CylinderGeometry(.30,.30,.23,10),trim,'#24272a',s*.77,.30,z,Math.PI/2);
      part(new THREE.CylinderGeometry(.165,.165,.245,10),trim,'#b3bbbf',s*.77,.30,z,Math.PI/2);
    }
  }
  for(const s of [-1,1]){
    box(trim,1.49,.12,.08,'#41474c',0,.43,s*2.08);
    box(trim,.42,.12,.025,'#eee9df',0,.55,s*2.13);
  }
  // Normalize shared attributes, because custom loft lacks UVs.
  for(const g of [...paint,...trim])g.deleteAttribute('uv');
  const finish=parts=>{const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());return g;};
  return [finish(paint),finish(trim)];
}
const colors=['#c5ced1','#e8e4df','#4c5360','#2b323a','#9f3435','#365e76','#9b9d91','#5e7884','#32493c','#af906b'];
export function createParkedCars(scene,world,data,raw,options={}){
  const plan=planParking(world,data,raw,options);
  if(!plan.spots.length)return plan;
  const painted=new THREE.MeshLambertMaterial({color:'#fff',flatShading:true});
  const fixed=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const f=new THREE.Vector3(),r=new THREE.Vector3(),up=new THREE.Vector3(),m=new THREE.Matrix4(),col=new THREE.Color();
  // Same orientation around the true support plane under all four wheels.
  const groups=[[],[]];for(const p of plan.spots)groups[p.seed%3===0?1:0].push(p);
  for(const [type,spots] of groups.entries()){
    if(!spots.length)continue;
    const [paint,trim]=carGeometry(!!type);
    const a=new THREE.InstancedMesh(paint,painted,spots.length),b=new THREE.InstancedMesh(trim,fixed,spots.length);
    spots.forEach((p,i)=>{
      f.set(p.dx,p.front,-p.dn).normalize();r.set(-p.dn,p.side,-p.dx).normalize();up.crossVectors(f,r).normalize();r.crossVectors(up,f).normalize();
      m.makeBasis(r,up,f).setPosition(p.x,p.y,-p.n);a.setMatrixAt(i,m);b.setMatrixAt(i,m);
      a.setColorAt(i,col.set(colors[p.seed%colors.length]));
    });
    for(const mesh of [a,b]){mesh.name='Pysäköidyt autot';mesh.computeBoundingSphere();mesh.userData.tiles='near';mesh.receiveShadow=true;scene.add(mesh);}
  }
  // On the expanded map some actual mapped lots have no baked paving color.
  // A small terrain-following surface under the parked car avoids green
  // rectangles beneath wheels without changing the map's physical surfaces.
  const vertices=[],clrs=[];
  for(const p of plan.spots)if(p.patch){
    col.set(p.surface?'#aaa18b':'#65676b');
    const pt=(s,l)=>{const [x,n]=localPoint(p,s,l);return [x,world.heightAt(x,n)+.035,-n];};
    for(let i=0;i<2;i++)for(let j=0;j<4;j++){
      const a=pt(-1.15+i*1.15,-2.45+j*1.225),b=pt(-1.15+(i+1)*1.15,-2.45+j*1.225),c=pt(-1.15+i*1.15,-2.45+(j+1)*1.225),d=pt(-1.15+(i+1)*1.15,-2.45+(j+1)*1.225);
      for(const v of [a,c,b,b,c,d]){vertices.push(...v);clrs.push(col.r,col.g,col.b);}
    }
  }
  if(vertices.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('color',new THREE.Float32BufferAttribute(clrs,3));g.computeVertexNormals();const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));mesh.name='Parkkiruutujen pinta';mesh.userData.tiles='near';mesh.receiveShadow=true;scene.add(mesh);}
  // A bounded local lookup avoids growing the per-frame grass scan or
  // removing explicitly mapped trees elsewhere in the scene.
  const flora=world.flora;
  if(flora){
    const free=flora.free,grassAt=flora.grassAt;
    flora.free=(x,n,room=0)=>!plan.covers(x,n,Math.max(.15,room))&&free(x,n,room);
    flora.grassAt=(x,n)=>plan.covers(x,n,.1)?null:grassAt(x,n);
  }
  return plan;
}
