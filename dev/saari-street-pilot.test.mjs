import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const THREE=await import('three');
const { buildWorld }=await import('../js/world.js');
const { SAARI_PILOT,inSaariPilot,curbAllowed,detailSaariRoad,makeSaariAggregate }=await import('../js/saari-street-pilot.js');
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
const read=f=>JSON.parse(readFileSync(new URL('../data/'+f,import.meta.url)));
test('Saari pilot stays at actual east frontage with open crossings',()=>{
  const data=read('laajasalo.json');
  assert.ok(data.landmarks.some(l=>l.name==='Kauppakeskus Saari'));
  for(const [x,n] of [[50.3,1056.1],[48.4,1070.4],[34.8,1131.4],[24.7,1177]]) {
    assert.ok(data.roads.some(r=>r.kind==='road'&&r.pts.some(p=>p[0]===x&&p[1]===n)));
    assert.ok(inSaariPilot(x,n));
  }
  assert.ok(!inSaariPilot(-54.6,1105.2));
  assert.ok(!inSaariPilot(59,983.2));
  for(const n of SAARI_PILOT.crossings)assert.ok(!curbAllowed(48.4+(n-1070.4)*(-.223),n));
});
test('baked real map with measured surfaces creates local granite strips and unchanged riding support',()=>{
  const d=read('laajasalo.json'), e=read('elevation.json'), bytes=readFileSync(new URL('../data/elevation.bin',import.meta.url));
  d.elev={...e,vals:new Int16Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))};
  d.built=read('rakennettu.json');
  const scene=new THREE.Scene(), world=buildWorld(scene,d,{lite:true});
  const curbs=scene.children.filter(g=>g.name.startsWith('Saari · graniitti'));
  assert.ok(curbs.length>0);
  scene.updateMatrixWorld(true);
  let minN=Infinity,maxN=-Infinity,count=0;
  for(const m of curbs){
    const p=m.geometry.attributes.position;
    count+=p.count;
    for(let i=0;i<p.count;i++){
      const n=-p.getZ(i),x=p.getX(i);
      assert.ok(inSaariPilot(x,n));
      assert.ok(SAARI_PILOT.crossings.every(c=>Math.abs(n-c)>1));
      minN=Math.min(minN,n);maxN=Math.max(maxN,n);
    }
  }
  assert.ok(count>1000&&count<10000);
  assert.ok(maxN-minN>90);
  const road=scene.children.filter(o=>o.name.startsWith('Tie: road'));
  for(const [x,n] of [[48.4,1070.4],[42,1099.1],[34.8,1131.4],[29,1157.6]]){
    const expected=new THREE.Raycaster(new THREE.Vector3(x,100,-n),new THREE.Vector3(0,-1,0)).intersectObjects(road,false)[0]?.point.y;
    assert.ok(Number.isFinite(expected));
    // Existing registered road triangles, not the curb decoration.
    assert.ok(world.roadHeightAt(x,n)>=expected-1e-5);
  }
  const tex=makeSaariAggregate(); assert.equal(tex.image.width,128);
  const mat=new THREE.MeshLambertMaterial({map:tex}), fake=new THREE.Mesh(new THREE.BufferGeometry(),mat);
  detailSaariRoad(fake,tex,'road');
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>'};
  mat.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('vSaariPos'));assert.ok(shader.fragmentShader.includes('1070.4'));assert.equal(shader.uniforms.saariAggregate.value,tex);
});
