// Fit seated companions to the actual open saddlebag, not a breed-independent
// magic scale. Calculations work in the carrier-anchor coordinate system;
// the final matrix follows the animated horse exactly (including inclined
// terrain, gait, jumping, and breed proportions). No per-frame mesh scan.
import * as T from 'three';
const shapeCache=new WeakMap(),fitCache=new WeakMap();
const eps=.007;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function meshBox(m,anchor){
  m.geometry.computeBoundingBox();m.updateMatrix();
  return m.geometry.boundingBox.clone().applyMatrix4(m.matrix).translate(anchor.position.clone().negate());
}
export function carrierOpening(anchor){
  if(!anchor?.parent)return null;
  if(shapeCache.has(anchor))return shapeCache.get(anchor);
  const meshes=anchor.parent.children.filter(o=>o.isMesh),boxes=name=>meshes.filter(m=>m.name===name).map(m=>meshBox(m,anchor));
  const side=boxes('Satulalaukku • pehmustettu reuna'),end=boxes('Satulalaukku • päätypehmuste');
  if(side.length!==2||end.length!==2)return null;
  side.sort((a,b)=>a.min.x-b.min.x);end.sort((a,b)=>a.min.z-b.min.z);
  const opening={minX:side[0].max.x,maxX:side[1].min.x,minZ:end[0].max.z,maxZ:end[1].min.z,
    sideLip:Math.max(...side.map(x=>x.max.y)),endLip:Math.max(...end.map(x=>x.max.y)),
    outerX:Math.max(Math.abs(side[0].min.x),Math.abs(side[1].max.x)),outerRear:end[0].min.z};
  if(!Object.values(opening).every(Number.isFinite)||opening.maxX<=opening.minX||opening.maxZ<=opening.minZ)return null;
  shapeCache.set(anchor,opening);return opening;
}

// Collect the complete model triangles in the pet root coordinates. Facing
// backwards toward the game camera makes the head visible and leaves the
// rider's back clear. The profile includes the collar and folded paws.
function profile(model){
  model.group.updateWorldMatrix(true,true);
  const inv=model.group.matrixWorld.clone().invert(),m=new T.Matrix4(),v=new T.Vector3(),tri=[];
  let minY=Infinity,maxY=-Infinity,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  model.group.traverse(o=>{
    const pos=o.geometry?.attributes.position;if(!o.isMesh||!pos)return;
    m.multiplyMatrices(inv,o.matrixWorld);
    const index=o.geometry.index;
    for(let i=0;i<(index?.count??pos.count);i++){
      v.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(m);
      // Rotation by π about Y in anchor coordinates.
      const x=-v.x,y=v.y,z=-v.z;
      tri.push(x,y,z);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
    }
  });
  return {tri:new Float32Array(tri),minX,maxX,minY,maxY,minZ,maxZ};
}
// Extremes of each clipped triangle, not just vertices strictly under the
// lip. Edges intersecting the lip plane are included to avoid wall clipping.
function extentBelow(p,axis,h){
  const a=p.tri;let lo=Infinity,hi=-Infinity;
  for(let i=0;i<a.length;i+=9){
    for(let k=0;k<3;k++){
      const q=i+k*3,r=i+((k+1)%3)*3,below=a[q+1]<=h,next=a[r+1]<=h;
      if(below){lo=Math.min(lo,a[q+axis]);hi=Math.max(hi,a[q+axis]);}
      if(below!==next){const f=(h-a[q+1])/(a[r+1]-a[q+1]),v=a[q+axis]+(a[r+axis]-a[q+axis])*f;lo=Math.min(lo,v);hi=Math.max(hi,v);}
    }
  }
  return [lo,hi];
}
function interval(a,b,c,d,scale){return [c-a*scale,d-b*scale];}
// The bag has an open top: constrain every portion below its two differently
// sized lips to the physical opening, while allowing head/shoulders to rise.
// Limit rear overhang and keep the front inside the opening so the animal
// cannot occupy the rider's seat. Sitting scale may be near walking scale.
function fit(profile,opening){
  if(!Number.isFinite(profile.minY))return null;
  const floor=.004;
  for(let scale=1;scale>=.39;scale-=.015){
    const xs=extentBelow(profile,0,profile.minY+(opening.sideLip+eps-floor)/scale);
    const zs=extentBelow(profile,2,profile.minY+(opening.endLip+eps-floor)/scale);
    if(!Number.isFinite(xs[0])||!Number.isFinite(zs[0]))continue;
    const x=interval(xs[0],xs[1],opening.minX+eps,opening.maxX-eps,scale),z=interval(zs[0],zs[1],opening.minZ+eps,opening.maxZ-eps,scale);
    const upperX=interval(profile.minX,profile.maxX,-opening.outerX-.018,opening.outerX+.018,scale);
    const upperZ=interval(profile.minZ,profile.maxZ,opening.outerRear-.095,opening.maxZ-.018,scale);
    const x0=Math.max(x[0],upperX[0]),x1=Math.min(x[1],upperX[1]),z0=Math.max(z[0],upperZ[0]),z1=Math.min(z[1],upperZ[1]);
    if(x0>x1||z0>z1)continue;
    return {scale,x:clamp(-(xs[0]+xs[1])*scale/2,x0,x1),y:floor-profile.minY*scale,z:clamp(-(zs[0]+zs[1])*scale/2,z0,z1),
      aboveLip:(profile.maxY-profile.minY)*scale+floor-opening.sideLip};
  }
  return null;
}
const poseMatrix=new T.Matrix4(),position=new T.Vector3(),scaleV=new T.Vector3(),yaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI),parentInverse=new T.Matrix4();
export function fitCarriedPet(model,anchor){
  if(!model?.group||!anchor)return false;
  const opening=carrierOpening(anchor);if(!opening)return false;
  model.setCarried(true);
  let record=fitCache.get(model);
  const signature=JSON.stringify(opening);
  if(!record||record.signature!==signature){record={signature,fit:fit(profile(model),opening)};fitCache.set(model,record);}
  const f=record.fit;if(!f)return false;
  const group=model.group;
  anchor.updateWorldMatrix(true,false);
  poseMatrix.compose(position.set(f.x,f.y,f.z),yaw,scaleV.setScalar(f.scale));
  group.matrix.multiplyMatrices(anchor.matrixWorld,poseMatrix);
  if(group.parent){group.parent.updateWorldMatrix(true,false);parentInverse.copy(group.parent.matrixWorld).invert();group.matrix.premultiply(parentInverse);}
  group.matrixAutoUpdate=false;group.matrixWorldNeedsUpdate=true;
  group.matrix.decompose(group.position,group.quaternion,group.scale);
  return true;
}
