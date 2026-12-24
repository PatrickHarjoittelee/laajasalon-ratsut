import * as THREE from 'three';
import { fenceSegments, makeFenceIndex } from './map-fences.mjs';
// One shared instanced mesh, divided by existing distance/visibility tiles.
export function buildMapFences(scene, data, {heightAt,onLand,inReserve}) {
  const segments=fenceSegments(data,(a,b,m)=>[a,b,m].every(([x,n])=>onLand(x,n)&&!inReserve(x,n)));
  const boxes=[], posts=new Set();
  const position=(p,h)=>new THREE.Vector3(p[0],heightAt(...p)+h,-p[1]);
  const add=(a,b,h,thickness,color,verticalSize=thickness)=>{
    const p=position(a,h),q=position(b,h), delta=q.clone().sub(p); if(delta.length()<.05)return;
    const rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0),delta.clone().normalize());
    boxes.push({p:p.add(q).multiplyScalar(.5),rotation,scale:new THREE.Vector3(delta.length(),verticalSize,thickness),color});
  };
  for(const s of segments) {
    const {a,b,height,color,mode}=s;
    if(mode==='panel') add(a,b,height*.5,.16,color,height);
    else if(mode==='mesh') { add(a,b,.15,.035,color);add(a,b,height,.045,color); }
    else { add(a,b,height-.08,.09,color,.11);add(a,b,height*.5,.07,color,.075); }
    const count=mode==='mesh'?Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.55):1;
    for(let k=0;k<=count;k++) {
      const t=k/count,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],key=`${Math.round(p[0]*10)}:${Math.round(p[1]*10)}:${height}`;
      if(posts.has(key))continue;posts.add(key);
      const w=mode==='mesh'&&k>0&&k<count?.025:.095;
      boxes.push({p:position(p,height*.5),rotation:new THREE.Quaternion(),scale:new THREE.Vector3(w,height+.03,w),color});
    }
  }
  if(boxes.length) {
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:'#fff'}),boxes.length);
    mesh.name='Kartan aidat ja kaiteet';mesh.userData.tiles='near';
    const m=new THREE.Matrix4();for(let i=0;i<boxes.length;i++){const o=boxes[i];mesh.setMatrixAt(i,m.compose(o.p,o.rotation,o.scale));mesh.setColorAt(i,new THREE.Color(o.color));}
    mesh.computeBoundingSphere();scene.add(mesh);
  }
  return {segments,...makeFenceIndex(segments)};
}
