import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';

registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return next(new URL('../vendor/three.module.js', import.meta.url).href, context);
  if (specifier.startsWith('three/addons/')) {
    return next(new URL('../vendor/addons/' + specifier.slice('three/addons/'.length), import.meta.url).href, context);
  }
  return next(specifier, context);
}});
const { createHorse, createWalker, BREEDS, encodeLook, decodeLook } = await import('../js/lumi.js');
const { gaitSpeeds, traitsOf } = await import('../js/breed-traits.mjs');
const { Vector3 } = await import('three');
const { botHorse, BOTS } = await import('../js/lctalli.js');

test('each stable ID round-trips and binds an independent horse and rider',()=>{
  assert.equal(BREEDS.length,8);
  const sizes=new Set();
  for (const [breed,B] of BREEDS.entries()) {
    const appearance={breed,face:2,socks:2,mane:3,pat:2,body:3};
    const look=encodeLook(appearance);
    assert.deepEqual(decodeLook(look),appearance);
    for(const body of ['girl','boy']) {
      const h=createHorse({look,riderLook:{body}});
      assert.equal(h.breed,B.name);
      const mesh=h.group.getObjectByProperty('isSkinnedMesh',true);
      assert.equal(mesh.skeleton.bones.length,18);
      sizes.add(mesh.parent.scale.toArray().join(','));
      const rider=h.group.getObjectByName('Ratsastaja'), reins=h.group.getObjectByName('Ohjakset');
      assert.ok(rider && reins);
      for(const on of [false,true]) {
        h.setRider(on);
        assert.equal(rider.visible,on);assert.equal(reins.visible,on);
        assert.equal(h.group.getObjectByName('Rider').children.find(o=>o.isMesh).visible,on);
        assert.equal(mesh.visible,true);
      }
      h.group.position.set(11,2,37);h.group.rotation.y=1.2;
      const gaits=gaitSpeeds(traitsOf(BREEDS.findIndex(b=>b.name===h.breed)));
      for(const [speed,air,vy,clip] of [[0,0,0,'Lepo'],[2,0,0,'Kaynti'],[gaits[1],0,0,'Ravi'],[gaits[2],0,0,'Laukka'],[gaits[3],0,0,'Kiitolaukka'],[13,1,7,'Estehyppy'],[13,1,0,'Estehyppy'],[13,1,-7,'Estehyppy']]) {
        for(let i=0;i<14;i++) h.animate(speed,1/60,air,vy,()=>.035);
        assert.equal(h.action,clip);
        h.group.updateMatrixWorld(true);
        assert.ok(h.leadRing(new Vector3()).toArray().every(Number.isFinite));
        if(air) assert.ok(Math.abs(h.group.getObjectByName('Body').position.y-1.36)<.005);
        for(let i=0;i<mesh.geometry.attributes.position.count;i+=83)
          assert.ok(mesh.getVertexPosition(i,new Vector3()).toArray().every(Number.isFinite));
        const p=reins.geometry.attributes.position;
        for(const [i,sign] of [-1,1].entries()) {
          const hand=rider.localToWorld(new Vector3(sign*.126*(body==='boy'?1.12:1),1.918,.257));
          const bit=h.group.getObjectByName('Head').localToWorld(new Vector3(sign*.107,-.264,.4));
          for(const [k,target] of [[i*p.count/2,hand],[(i+1)*p.count/2-4,bit]]) {
            const center=new Vector3();
            for(let j=0;j<4;j++)center.add(new Vector3().fromBufferAttribute(p,k+j));
            assert.ok(reins.localToWorld(center.multiplyScalar(.25)).distanceTo(target)<1e-5);
          }
        }
      }
      h.dispose();
    }
  }
  assert.equal(sizes.size,8);
});
test('idle, special moves, bots, walking, and interrupted actions',()=>{
  const h=botHorse(BOTS[0],false);
  assert.equal(h.group.getObjectByName('Ratsastaja'),undefined);
  for(let i=0;i<560;i++)h.animate(0,1/60);
  assert.equal(h.action,'Laidunnus');
  for(const name of ['Pystyyn','Ravistelu','Laidunnus']) {
    h.play(name);h.animate(0,.05);assert.equal(h.action,name);
    h.animate(2,.05);assert.equal(h.action,'Kaynti');
  }
  h.dispose();
  for(const body of ['girl','boy']) {
    const w=createWalker({riderLook:{body}});
    for(const pose of [null,'sit','cook','eat']) {
      w.animate(1,.1,true,pose);
      assert.ok(w.leadHand(new Vector3()).toArray().every(Number.isFinite));
    }
    w.dispose();
  }
});

test('saddle layers follow the barrel on both sides and use its skin weights',async()=>{
  const {horseSurface}=await import('../js/lumi-model.js');
  const {Color}=await import('three');
  const look=decodeLook(7);
  const surface=tacked=>horseSurface(BREEDS[7],look,'#80391e','#141414','#bb4422',tacked);
  const bare=surface(false), saddled=surface(true);
  const {position:p,color,skinWeight,skinIndex}=saddled.attributes;
  const skin=bare.attributes.position;
  const samples=[0,0];
  const palette=['#105866','#bb4422','#dfa553'].map(s=>new Color(s));
  for(let i=0;i<p.count;i++){
    const v=new Vector3().fromBufferAttribute(p,i);
    if(Math.abs(v.x)<.245 || v.y<1.28 || v.y>1.55 || Math.abs(v.z)>.4) continue;
    if(!palette.some(c=>Math.abs(color.getX(i)-c.r)<1e-6 && Math.abs(color.getY(i)-c.g)<1e-6)) continue;
    const r=Math.hypot(v.x,v.y-1.25);
    for(let j=0;j<skin.count;j++){
      if(skin.getZ(j)!==v.z || Math.sign(skin.getX(j))!==Math.sign(v.x)) continue;
      const d=r-Math.hypot(skin.getX(j),skin.getY(j)-1.25);
      if(skin.getY(j)<1.25 || Math.abs(skin.getX(j)-v.x*(1-d/r))>1e-6) continue;
      assert.ok(d>.0029 && d<.0091,'flap must be within 9 mm of the base mesh');
      for(const attr of [skinWeight,skinIndex]) {
        const original=attr===skinWeight?bare.attributes.skinWeight:bare.attributes.skinIndex;
        for(let k=0;k<4;k++) assert.equal(attr.getComponent(i,k),original.getComponent(j,k));
      }
      samples[Number(v.x>0)]++;break;
    }
  }
  assert.ok(samples.every(n=>n>80),String(samples));
  bare.dispose();saddled.dispose();
});

test('dismounting preserves rider size for every breed and both body types', async()=>{
  const {Box3}=await import('three');
  const bounds=o=>{o.updateWorldMatrix(true,true);return new Box3().setFromObject(o,true);};
  for(const [breed,B] of BREEDS.entries()) for(const body of ['girl','boy']) {
    const look=encodeLook({...decodeLook(0),breed});
    const options={look,riderLook:{body,hairStyle:'bun',glasses:'clear'}};
    const h=createHorse(options),w=createWalker(options);
    const mounted=bounds(h.group.getObjectByName('Ratsastaja')).getSize(new Vector3());
    const walking=bounds(w.group.getObjectByName('Ratsastaja')).getSize(new Vector3());
    assert.ok(Math.abs(walking.y-mounted.y)<.004,`${B.name} ${body}: torso height changed from ${mounted.y} to ${walking.y}`);
    const standing=bounds(w.group);
    const height=standing.getSize(new Vector3()).y;
    // Original standing height with this outfit was 1.43302 m at unit scale.
    assert.ok(Math.abs(height-(1.43302*B.riderK+.10))<.002,`${B.name} height ${height}`);
    const legs=h.group.getObjectByName('Rider').children.find(o=>o.isMesh);
    const ankleDrop=(1.68-1.0462)*B.riderK+.10;
    const hip=legs.localToWorld(new Vector3(0,1.68,0));
    assert.ok(Math.abs(hip.y-bounds(legs).min.y-ankleDrop)<.001,'stirrups follow boots');
    for(let i=0;i<60;i++){
      w.animate(1.8,1/60);
      assert.ok(bounds(w.group).min.y>=-.005,'no foot below ground during walking');
    }
    assert.ok(Math.abs(standing.min.y)<.005,'feet stay at ground level');
    // Leading, rotation and translation use the new world-space hand position.
    for(let i=0;i<60;i++) w.animate(1.8,1/60,true);
    const hand=w.leadHand(new Vector3());
    assert.ok(hand.y>.35 && hand.y<height);
    w.group.position.set(6,2,-3); w.group.rotation.y=.8;
    const transformed=hand.clone().applyAxisAngle(new Vector3(0,1,0),.8).add(w.group.position);
    assert.ok(w.leadHand(new Vector3()).distanceTo(transformed)<1e-6);
    w.group.position.set(0,0,0);w.group.rotation.y=0;
    // The existing furniture specifies seat height in world metres.
    for(let i=0;i<120;i++) w.animate(0,1/60,false,'sit',.49);
    const pelvis=w.group.children[0].localToWorld(new Vector3(0,.89,0));
    assert.ok(Math.abs(pelvis.y-(.49+.12*w.group.scale.y))<1e-3);
    assert.ok(bounds(w.group).min.y>=-.005);
    for(let i=0;i<120;i++) w.animate(0,1/60,false,null);
    assert.ok(Math.abs(bounds(w.group).min.y)<.005);
    h.dispose();w.dispose();
  }
});
