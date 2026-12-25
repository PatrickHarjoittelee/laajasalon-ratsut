import * as THREE from 'three';
import { planParking, localPoint } from './parking-plan.mjs';
import { CAR_STYLES, parkingStyle, carColor, parkingGeometries } from './car-models.js';

export function createParkedCars(scene,world,data,raw,options={}){
  const plan=planParking(world,data,raw,options);
  if(!plan.spots.length)return plan;
  const painted=new THREE.MeshLambertMaterial({color:'#fff',flatShading:true});
  const fixed=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const f=new THREE.Vector3(),r=new THREE.Vector3(),up=new THREE.Vector3(),m=new THREE.Matrix4(),col=new THREE.Color();
  // Same orientation around the true support plane under all four wheels.
  const groups=CAR_STYLES.map(()=>[]);for(const p of plan.spots)groups[CAR_STYLES.indexOf(parkingStyle(p.seed))].push(p);
  for(const [type,spots] of groups.entries()){
    if(!spots.length)continue;
    const [paint,trim]=parkingGeometries(CAR_STYLES[type]);
    const a=new THREE.InstancedMesh(paint,painted,spots.length),b=new THREE.InstancedMesh(trim,fixed,spots.length);
    spots.forEach((p,i)=>{
      f.set(p.dx,p.front,-p.dn).normalize();r.set(-p.dn,p.side,-p.dx).normalize();up.crossVectors(f,r).normalize();r.crossVectors(up,f).normalize();
      m.makeBasis(r,up,f).setPosition(p.x,p.y,-p.n);a.setMatrixAt(i,m);b.setMatrixAt(i,m);
      a.setColorAt(i,col.set(carColor(p.seed)));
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
