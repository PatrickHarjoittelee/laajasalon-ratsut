import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
registerHooks({resolve(s,c,next){return s==='three'?next(new URL('../vendor/three.module.js',import.meta.url).href,c):next(s,c);}});
const THREE=await import('three');
const {skyState,cloudSample,cloudTexture,createSky}=await import('../js/sky.mjs');
const date=s=>new Date(s);

test('Helsinki solar clock and moon state, including winter noon and always-day override',()=>{
  const day=skyState(date('2026-06-21T10:20:00Z')), night=skyState(date('2026-12-25T22:20:00Z'));
  assert.ok(day.elDeg>40&&day.sunVisibility===1&&day.moonVisibility===0);
  assert.ok(night.elDeg< -20&&night.sunVisibility===0&&night.moonVisibility===1&&night.moon[1]>.07&&night.moon[1]<.18);
  assert.ok(day.sun[1]<.34 && day.sunLight[1]>.6); // visible disc, preserved solar lighting
  const winter=skyState(date('2026-12-25T10:20:00Z')); assert.ok(winter.elDeg>0&&winter.sunVisibility===1);
  const forced=skyState(date('2026-12-25T22:20:00Z'),true); assert.equal(forced.sunVisibility,1); assert.equal(forced.moonVisibility,0); assert.equal(forced.daylight,1);
  for(const s of [day,night,winter,forced]) for(const dir of [s.sun,s.moon]) assert.ok(Math.abs(Math.hypot(...dir)-1)<1e-10);
});
test('clouds are seamless, deterministic and cover the sky in broken rather than solid patches',()=>{
  let clear=0,cloud=0;
  for(let y=0;y<40;y++)for(let x=0;x<40;x++){
    const u=x/40,v=y/40,[a,b]=cloudSample(u,v),r=cloudSample(u+1,v-1);
    assert.ok(a>=0&&a<=1&&b>=0&&b<=1);
    assert.ok(Math.abs(a-r[0])<1e-9&&Math.abs(b-r[1])<1e-9);
    if(a<.1)clear++; if(a>.45)cloud++;
  }
  assert.ok(clear>200&&cloud>200,`clear ${clear} cloud ${cloud}`);
  const t=cloudTexture(64);assert.equal(t.image.data.length,64*64*4);assert.equal(t.wrapS,THREE.RepeatWrapping);assert.equal(t.wrapT,THREE.RepeatWrapping);assert.ok(t.generateMipmaps);t.dispose();
});
test('one sky mesh follows the camera and clouds drift independently of day/night, no depth write or fog',()=>{
  const scene=new THREE.Scene(),sky=createSky(scene),{mesh}=sky,u=mesh.material.uniforms;
  assert.equal(scene.children.length,1); assert.equal(mesh.material.depthWrite,false); assert.equal(mesh.material.fog,false);assert.equal(mesh.material.side,THREE.BackSide);
  const d=skyState(date('2026-12-25T22:20:00Z'));sky.update(d,new THREE.Color('#162441'),new THREE.Color('#050a16'));
  assert.equal(u.moonVisibility.value,1);assert.equal(u.sunVisibility.value,0);assert.equal(u.daylight.value,0);
  sky.follow(new THREE.Vector3(1180,5,-1500),0);const first=u.cloudOffset.value.clone();sky.follow(new THREE.Vector3(-2500,12,510),100);
  assert.deepEqual(mesh.position.toArray(),[-2500,12,510]);assert.notDeepEqual(u.cloudOffset.value.toArray(),first.toArray());
  const tex=u.clouds.value;sky.update(skyState(date('2026-12-25T22:20:00Z'),true),new THREE.Color('#cfe6f2'),new THREE.Color('#4f90cf'));
  assert.equal(u.sunVisibility.value,1);assert.equal(u.moonVisibility.value,0);assert.equal(u.clouds.value,tex);
  tex.dispose();mesh.material.dispose();mesh.geometry.dispose();
  const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');assert.match(main,/const sky = createSky\(scene\)/);assert.match(main,/skyState\(new Date\(\), S.alwaysDay\)/);assert.match(main,/sky\.follow\(camera\.position/);
});
