// A deliberately local visual trial on the east frontage of Kauppakeskus Saari.
// These are the mapped drive/footway coordinates; no route, terrain or collider
// is moved. OSM path crossings at 1070.4, 1131.4 and 1177 stay unobstructed.
import * as THREE from 'three';
export const SAARI_PILOT = Object.freeze({ minN: 1056.1, maxN: 1177, xAt: 48.4, nAt: 1070.4, slope: -.223, crossings: [1070.4,1131.4,1177] });
const center = n => SAARI_PILOT.xAt + (n-SAARI_PILOT.nAt)*SAARI_PILOT.slope;
export const inSaariPilot = (x,n,margin=11.5) => n>=SAARI_PILOT.minN && n<=SAARI_PILOT.maxN && Math.abs(x-center(n))<=margin;
export function curbAllowed(x,n) {
  return inSaariPilot(x,n,2.4) && n>SAARI_PILOT.minN+2 && n<SAARI_PILOT.maxN-2 && SAARI_PILOT.crossings.every(c=>Math.abs(n-c)>3.8);
}
const mix = (a,b,t) => a+(b-a)*t;
const mixPt = (a,b,t) => a.map((v,i)=>mix(v,b[i],t));
function readPos(p,i,y) { return [p.getX(i), p.getY(i)+y, p.getZ(i)]; }
function midpoint(a,b) { return mixPt(a,b,.5); }

// Follow the exact final ribbon vertices, which already include its terrain
// slope and rounded bends. The thin granite pieces are decoration only.
export function saariCurbs(mesh, crossing = () => false) {
  const pos = mesh.geometry.attributes.position, indices = mesh.geometry.index.array;
  const positions=[], colors=[], c=new THREE.Color();
  const quad=(a,b,d,e,color)=>{
    c.set(color);
    for(const p of [a,b,d,a,d,e]) { positions.push(...p); colors.push(c.r,c.g,c.b); }
  };
  const raised=(p,q,dx,dy)=>[
    p[0]+(p[0]-q[0])*dx,p[1]+dy,p[2]+(p[2]-q[2])*dx
  ];
  // Ribbon emits [a,b,c,b,d,c]: two vertices per cross section.
  for(let i=0;i<indices.length;i+=6) {
    const a=readPos(pos,indices[i],mesh.position.y),b=readPos(pos,indices[i+1],mesh.position.y),
      d=readPos(pos,indices[i+2],mesh.position.y),e=readPos(pos,indices[i+4],mesh.position.y);
    const m=midpoint(a,b), n=midpoint(d,e), mid=midpoint(m,n);
    if(!inSaariPilot(mid[0],-mid[2],2.7)) continue;
    const steps=Math.max(1,Math.ceil(Math.hypot(n[0]-m[0],n[2]-m[2])/.92));
    for(let k=0;k<steps;k++){
      const lo=k/steps, hi=(k+1)/steps, cm=midpoint(mixPt(m,n,lo),mixPt(m,n,hi));
      if(!curbAllowed(cm[0],-cm[2]) || crossing(cm[0],-cm[2],5) ||
        !curbAllowed(mixPt(m,n,lo)[0],-mixPt(m,n,lo)[2]) ||
        !curbAllowed(mixPt(m,n,hi)[0],-mixPt(m,n,hi)[2])) continue;
      for(const side of [[a,d,b,e],[b,e,a,d]]) {
        const [p0,p1,q0,q1]=side, w=Math.hypot(p0[0]-q0[0],p0[2]-q0[2]);
        if(w<5.8 || w>7.1)continue;
        // Segmented, low granite cap; exact inner road edge unchanged.
        const end=(hi-lo)*.023/(Math.hypot(p1[0]-p0[0],p1[2]-p0[2])*(hi-lo)||1);
        const t0=lo+end/2,t1=hi-end/2;
        if(t1<=t0)continue;
        const p=mixPt(p0,p1,t0),q=mixPt(p0,p1,t1),pOpp=mixPt(q0,q1,t0),qOpp=mixPt(q0,q1,t1);
        const top0=raised(p,pOpp,.004,.046), top1=raised(q,qOpp,.004,.046);
        const outer0=raised(p,pOpp,.031,.040), outer1=raised(q,qOpp,.031,.040);
        const bottom0=raised(p,pOpp,.004,.003),bottom1=raised(q,qOpp,.004,.003);
        const outerFoot0=raised(p,pOpp,.031,-.018),outerFoot1=raised(q,qOpp,.031,-.018);
        const shade=['#97948c','#a4a19a','#aaa69d','#989b99'][Math.abs(Math.floor(cm[2]*9+k))%4];
        quad(top0,top1,outer1,outer0,shade);
        quad(bottom0,bottom1,top1,top0,'#777872');
        quad(outer0,outer1,outerFoot1,outerFoot0,'#8e9089');
      }
    }
  }
  if(!positions.length)return null;
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geom.computeVertexNormals();
  const result=new THREE.Mesh(geom,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  result.name='Saari · graniittireunus (koepätkä)';result.receiveShadow=true;result.userData.tiles='near';
  return result;
}

// Tiny seamless repeatable aggregate detail; reused by all local surfaces.
export function makeSaariAggregate(){
  const n=128, bytes=new Uint8Array(n*n*4);
  let seed=9103;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<n*n;i++){
    const v=Math.floor(110+rnd()*40+(rnd()<.17?49:0)-(rnd()<.16?41:0));
    bytes.set([v,v,v,255],i*4);
  }
  const t=new THREE.DataTexture(bytes,n,n);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
  return t;
}

// Only the local strip samples the additional texture. Existing asphalt map,
// lane markings, colors, road meshes and hoof support stay intact.
export function detailSaariRoad(mesh,aggregate,kind){
  const pavement=kind==='path';
  mesh.material.onBeforeCompile=shader=>{
    shader.uniforms.saariAggregate={value:aggregate};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSaariPos;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSaariPos=(modelMatrix*vec4(transformed,1.0)).xyz;');
    // Keep onBeforeCompile compatible with Three.js Lambert and its generated
    // vMapUv even after tile partitioning; branch outside the trial region.
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSaariPos; uniform sampler2D saariAggregate;')
      .replace('#include <map_fragment>',`#include <map_fragment>
      float nn=-vSaariPos.z;
      float fromRoad=abs(vSaariPos.x-(48.4+(nn-1070.4)*(-0.223)));
      float pilot=smoothstep(1056.1,1062.1,nn)*(1.0-smoothstep(1171.0,1177.0,nn))*(1.0-smoothstep(10.0,12.0,fromRoad));
      if(pilot>0.001){
        float fine=texture2D(saariAggregate,vSaariPos.xz*1.65).r;
        float coarse=texture2D(saariAggregate,vSaariPos.xz*.11).r;
        float edge=min(vMapUv.x,1.0-vMapUv.x);
        float colorStrength=${pavement?'0.65':'0.86'};
        float dust=1.0-smoothstep(0.025,0.11,edge);
        float roadWear=${pavement?'0.0':'0.07*(1.0-smoothstep(0.075,0.19,min(abs(vMapUv.x-0.26),abs(vMapUv.x-0.74))))'};
        // Do not turn white markers gray; focus aggregate on asphalt.
        float darkSurface=1.0-smoothstep(0.35,0.64,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b));
        vec3 result=diffuseColor.rgb*((1.0+colorStrength*(fine-.5)+.28*(coarse-.5)-roadWear)*darkSurface+1.0-darkSurface);
        result=mix(result,result*vec3(1.13,1.10,1.06),dust*.25);
        diffuseColor.rgb=mix(diffuseColor.rgb,result,pilot);
      }`);
  };
  mesh.material.customProgramCacheKey=()=>pavement?'saari-pilot-walk':'saari-pilot-road';
  mesh.material.needsUpdate=true;
}
