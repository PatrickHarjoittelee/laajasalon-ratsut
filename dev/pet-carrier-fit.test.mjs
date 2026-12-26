import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const T=await import('three');
const {createPetModel,PET_MODEL_VARIANTS}=await import('../js/pet-models.mjs');
const {petCoatChoices}=await import('../js/pet-coats.mjs');
const {carrierOpening,fitCarriedPet}=await import('../js/pet-carrier-fit.mjs');
const {createHorse,BREEDS,encodeLook,decodeLook}=await import('../js/lumi.js');
const variants=Object.keys(PET_MODEL_VARIANTS).flatMap(kind=>[0,1,2].map(variant=>({kind,variant})));
function geometrySignature(group,attr){
  const a=[];group.traverse(o=>{if(o.isMesh){const b=o.geometry.attributes[attr];a.push(`${b.count}|${Buffer.from(b.array.buffer,b.array.byteOffset,b.array.byteLength).toString('base64')}`);}});return a.join('/');
}
test('all 27 independent coat choices recolor the same geometry without changing breed, ownership ID or original defaults',()=>{
  for(const {kind,variant} of variants){
    const choices=petCoatChoices(kind,variant);assert.equal(choices.length,3);assert.equal(new Set(choices.map(c=>c.color)).size,3);
    const original=createPetModel(kind,variant,1),base=createPetModel(kind,variant,1,0);
    const geometry=geometrySignature(base.group,'position');assert.equal(geometry,geometrySignature(original.group,'position'));
    assert.equal(geometrySignature(base.group,'color'),geometrySignature(original.group,'color'));
    const signatures=new Set();
    for(let i=0;i<3;i++){
      const p=createPetModel(kind,variant,1,i);assert.equal(p.species,kind);assert.equal(p.variant,variant);assert.equal(p.coat,i);assert.equal(p.collar,1);
      assert.equal(geometry,geometrySignature(p.group,'position'));signatures.add(geometrySignature(p.group,'color'));
      p.dispose();
    }assert.equal(signatures.size,3);original.dispose();base.dispose();
  }
});
function checkFit(pet,anchor){
  assert.ok(fitCarriedPet(pet,anchor),`${pet.species} ${pet.variant}`);
  pet.group.updateWorldMatrix(true,true);const inv=anchor.matrixWorld.clone().invert(),local=new T.Matrix4().multiplyMatrices(inv,pet.group.matrixWorld);
  const ss=new T.Vector3().setFromMatrixScale(local);assert.ok(Math.abs(ss.x-ss.y)<1e-6&&Math.abs(ss.x-ss.z)<1e-6,'uniform scale in carrier coordinates');
  assert.ok(ss.x>.60&&ss.x<=1.001,`substantially sized pet ${ss.x}`);
  const opening=carrierOpening(anchor),v=new T.Vector3(),m=new T.Matrix4();let minY=Infinity,topHead=-Infinity;
  const check=(a,b,c)=>{const axis=(value,min,max)=>assert.ok(value>=min-.00005&&value<=max+.00005,`${pet.species} ${pet.variant}: ${value} not in ${min}..${max}`);
    for(const [coordinate,cutoff,min,max] of [[0,opening.sideLip,opening.minX,opening.maxX],[2,opening.endLip,opening.minZ,opening.maxZ]]){
      for(const [u,w] of [[a,b],[b,c],[c,a]]){
        if(u.y<=cutoff)axis(u.getComponent(coordinate),min,max);
        if((u.y<=cutoff)!==(w.y<=cutoff)){
          const q=u.clone().lerp(w,(cutoff-u.y)/(w.y-u.y));axis(q.getComponent(coordinate),min,max);
        }
      }
    }
  };
  pet.group.traverse(o=>{
    const pos=o.geometry?.attributes.position;if(!o.isMesh||!pos)return;m.multiplyMatrices(inv,o.matrixWorld);
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(m);minY=Math.min(minY,v.y);
      if(o.name==='Pet head')topHead=Math.max(topHead,v.y);
      assert.ok(v.toArray().every(Number.isFinite));
      // Rear-facing head may protrude above the rear lip; nothing extends
      // into the rider side of the opening.
      assert.ok(v.z<opening.maxZ-.01,`${pet.species} extends into rider`);
    }
    const idx=o.geometry.index;for(let i=0;i<(idx?.count??pos.count);i+=3){
      const vs=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(pos,idx?idx.getX(i+j):i+j).applyMatrix4(m));check(...vs);
    }
  });
  assert.ok(Math.abs(minY-.004)<.0001,`bottom supported on cushion ${minY}`);
  assert.ok(topHead-opening.sideLip>.18,`head must clearly show above lip: ${topHead}`);
}
test('all nine animals fit the actual carrier on every skinned horse breed; animation follows the same bag frame',()=>{
  const models=variants.map(({kind,variant})=>createPetModel(kind,variant,3,2));
  for(let breed=0;breed<BREEDS.length;breed++){
    const h=createHorse({look:encodeLook({...decodeLook(0),breed}),tack:{saddlebag:true}}),scene=new T.Scene();scene.add(h.group);h.group.position.set(6,2,-9);h.group.rotation.y=1.2;
    const anchor=h.group.getObjectByName('Lemmikin paikka');assert(anchor);
    for(const m of models){scene.add(m.group);checkFit(m,anchor);}
    // The local fit remains unchanged under every horse motion; verify
    // exact animated pose matrix and check actual geometry in a jump.
    const p=models[0];fitCarriedPet(p,anchor);const before=new T.Matrix4().copy(anchor.matrixWorld).invert().multiply(p.group.matrixWorld);
    for(const [speed,air,vy] of [[2.6,0,0],[6.5,0,0],[12,0,0],[18,0,0],[12,1,7],[12,1,0],[12,1,-7]]){
      for(let j=0;j<6;j++)h.animate(speed,1/60,air,vy);
      h.group.updateMatrixWorld(true);p.update(.05,false);assert.ok(fitCarriedPet(p,anchor));p.group.updateMatrixWorld(true);
      const local=anchor.matrixWorld.clone().invert().multiply(p.group.matrixWorld);for(let k=0;k<16;k++)assert.ok(Math.abs(local.elements[k]-before.elements[k])<1e-6,`breed ${breed}, action ${h.action}`);
    }
    checkFit(p,anchor);h.dispose();for(const m of models)scene.remove(m.group);
  }
  for(const m of models){m.setCarried(false);assert.equal(m.group.matrixAutoUpdate,true);m.group.scale.setScalar(1);m.group.position.set(0,0,0);m.group.rotation.set(0,0,0);m.group.updateMatrixWorld(true);const b=new T.Box3().setFromObject(m.group,true);assert.ok(Math.abs(b.min.y)<.004,'walking ground restored');m.dispose();}
});
