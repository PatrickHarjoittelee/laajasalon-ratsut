import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const THREE=await import('three');
const {createPetModel,PET_MODEL_VARIANTS,PET_COLLAR_NAMES}=await import('../js/pet-models.mjs');
const box=g=>new THREE.Box3().setFromObject(g,true);
const paws=g=>{const out=[];g.traverse(o=>{if(o.isGroup&&o.name.startsWith('Pet paw '))out.push(o);});return out;};
function meshSignature(g){const a=[];g.traverse(o=>{if(o.geometry){const b=o.geometry.attributes.position,colors=o.geometry.attributes.color;a.push([b.count,b.array.slice(0,12).join(','),colors.array.slice(0,12).join(',')]);}});return JSON.stringify(a);}

test('all 3 species have three distinct options, visible colors, compact geometry and ground origin',()=>{
  assert.deepEqual(Object.keys(PET_MODEL_VARIANTS),['dog','cat','capybara']);
  for(const kind of Object.keys(PET_MODEL_VARIANTS)){
    const signatures=new Set();
    for(let i=0;i<3;i++){
      const p=createPetModel(kind,i,0);const b=box(p.group),size=b.getSize(new THREE.Vector3());
      assert.equal(p.species,kind);assert.equal(p.variant,i);
      assert(Math.abs(b.min.y)<.004,`${kind} ${i}: ground ${b.min.y}`);
      assert(size.x>.12&&size.x<.42&&size.y>.3&&size.y<.85&&size.z>.45&&size.z<1.17,`${kind} ${i}: size ${size.toArray()}`);
      assert(b.max.z>.25&&b.min.z<-.2);
      let vertices=0,meshes=0;p.group.traverse(o=>{if(o.geometry){meshes++;const a=o.geometry.attributes.position;vertices+=a.count;assert(a.array.every(Number.isFinite));assert(o.geometry.attributes.color.array.every(Number.isFinite));}});
      assert(vertices<12500&&meshes<=16,`${kind}: ${vertices} vertices, ${meshes} meshes`);
      assert.equal(paws(p.group).length,4);signatures.add(meshSignature(p.group));
      const clip=p.leashAnchor.getWorldPosition(new THREE.Vector3());assert(clip.y>.25&&clip.y<.72&&clip.z>0);
      console.log(`${kind} ${i} dimensions(m)`,size.toArray().map(n=>n.toFixed(3)).join(' x '));
      p.dispose();
    }assert.equal(signatures.size,3);
  }
});
test('every collar is a distinct painted accessory and leash anchor transforms with the rig',()=>{
  assert.equal(PET_COLLAR_NAMES.length,4);
  for(const kind of Object.keys(PET_MODEL_VARIANTS)){
    const signatures=new Set();
    for(let i=0;i<4;i++){
      const p=createPetModel(kind,1,i);p.group.position.set(12,1,7);p.group.rotation.y=.7;p.group.scale.setScalar(.4);
      const ac=p.leashAnchor.getWorldPosition(new THREE.Vector3());assert(ac.distanceTo(p.group.position)<.4&&ac.y>1.10);
      p.group.position.x+=1;assert(Math.abs(p.leashAnchor.getWorldPosition(new THREE.Vector3()).x-ac.x-1)<1e-10);
      const mesh=p.group.getObjectByName('Pet body and collar');signatures.add(`${mesh.geometry.attributes.position.count}:${mesh.geometry.attributes.color.array.join(',')}`);
      p.dispose();
    }assert.equal(signatures.size,4);
  }
});
test('four articulated legs walk with grounded support and tuck while carried; update does not move group',()=>{
  for(const kind of Object.keys(PET_MODEL_VARIANTS)){
    const p=createPetModel(kind,0,2),start=p.group.position.clone(),feet=paws(p.group);
    const idle=feet.map(f=>f.getWorldPosition(new THREE.Vector3()));let moved=false;
    for(let i=0;i<100;i++){
      p.update(.03,1.3);p.group.updateMatrixWorld(true);const min=feet.map(f=>box(f).min.y);
      assert(min.every(y=>y>-.006),`${kind} walking: ${min}`);
      assert(min.some(y=>y<.006),`${kind} walking support: ${min}`);
      moved ||= feet.some((f,j)=>f.getWorldPosition(new THREE.Vector3()).distanceTo(idle[j])>.04);
    }assert(moved,kind);assert(p.group.position.equals(start));
    p.setCarried(true);p.group.updateMatrixWorld(true);const folded=feet.map(f=>f.getWorldPosition(new THREE.Vector3()));
    assert(feet.every(f=>box(f).min.y>.04));
    for(let j=0;j<20;j++)p.update(.05,true);assert(feet.every((f,j)=>f.getWorldPosition(new THREE.Vector3()).distanceTo(folded[j])<1e-8));
    p.setCarried(false);p.group.updateMatrixWorld(true);assert(feet.every(f=>Math.abs(box(f).min.y)<.006));
    p.dispose();
  }
});
