import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const {createHorse,BREEDS,encodeLook,decodeLook}=await import('../js/lumi.js');
const {horseSurface}=await import('../js/lumi-model.js');
const {PAD_COLORS,BLANKET_COLORS,normalizeTack}=await import('../js/horse-tack.mjs');
const T=await import('three');
const count=(geometry,c)=>{const a=geometry.attributes.color;const col=new T.Color(c);let n=0;for(let i=0;i<a.count;i++) if(Math.abs(a.getX(i)-col.r)<1e-6&&Math.abs(a.getY(i)-col.g)<1e-6&&Math.abs(a.getZ(i)-col.b)<1e-6)n++;return n;};

test('all selectable pad colors recolor the existing fitted layer, retaining leather and skin weights',()=>{
  const B=BREEDS[7],look=decodeLook(7);
  for(const [id,pad] of Object.entries(PAD_COLORS)) {
    const geo=horseSurface(B,look,'#80391e','#141414','#bb4422',true,{pad:id});
    assert.ok(count(geo,pad)>80,`${id} pad color`);
    assert.ok(count(geo,'#bb4422')>80,'saddle leather remains independently colored');
    assert.equal(geo.attributes.position.count,geo.attributes.skinWeight.count);
    geo.dispose();
  }
  assert.deepEqual(normalizeTack({pad:'__proto__',blanket:'bad',saddlebag:1}),{pad:'none',blanket:'none',saddlebag:false});
});
test('a fitted blanket covers the barrel and flanks, removes the saddle only when dismounted, and retains bridles',()=>{
  const B=BREEDS[7],look=decodeLook(7);
  const base=horseSurface(B,look,'#80391e','#141414','#bb4422',true,{pad:'navy'});
  for(const [key,baseColor] of Object.entries(BLANKET_COLORS)) {
    const g=horseSurface(B,look,'#80391e','#141414','#bb4422',true,{pad:'navy',blanket:key});
    const p=g.attributes.position,c=g.attributes.color,w=g.attributes.skinWeight,b=g.attributes.skinIndex;
    const target=new T.Color(baseColor),cloth=[];
    for(let i=0;i<p.count;i++) {
      const x=c.getX(i)/target.r,y=c.getY(i)/target.g,z=c.getZ(i)/target.b;
      if(Math.abs(x-y)<1e-5&&Math.abs(x-z)<1e-5&&x>.60&&x<1.01) cloth.push(i);
    }
    assert.ok(cloth.length>700,`${key}: ${cloth.length} cloth points`);
    assert.ok(cloth.some(i=>p.getX(i)>.28)&&cloth.some(i=>p.getX(i)<-.28));
    assert.ok(cloth.some(i=>p.getZ(i)<-.68)&&cloth.some(i=>p.getZ(i)>.28));
    assert.ok(cloth.every(i=>p.getY(i)>1.0&&p.getZ(i)<.52&&p.getZ(i)>-.90));
    assert.ok(count(g,'#bb4422')===0&&count(g,PAD_COLORS.navy)===0);
    assert.ok(g.attributes.position.count>base.attributes.position.count);
    for(const i of cloth) {
      let sum=0;for(let k=0;k<4;k++){sum+=w.getComponent(i,k);assert.ok(b.getComponent(i,k)<18);}
      assert.ok(Math.abs(sum-1)<.018,'interpolated skin weight sum');
    }
    g.dispose();
  }
  base.dispose();
});
test('every breed carries the bag behind its rider and follows animated body; dismount toggles blanket and anchor',()=>{
  for(let breed=0;breed<BREEDS.length;breed++){
    const h=createHorse({look:encodeLook({...decodeLook(0),breed}),tack:{pad:'rose',blanket:'forest',saddlebag:true}});
    const body=h.group.getObjectByName('Body'),carrier=h.group.getObjectByName('Lemmikin satulalaukku'),anchor=carrier.getObjectByName('Lemmikin paikka');
    const mesh=h.group.getObjectByProperty('isSkinnedMesh',true);let saddled=mesh.geometry;
    assert.ok(carrier.visible);assert.equal(carrier.parent,body);
    assert.ok(h.petAnchor(new T.Vector3()).distanceTo(anchor.getWorldPosition(new T.Vector3()))<1e-7);
    h.setTack({pad:'rose',blanket:'forest',saddlebag:true},true);assert.equal(mesh.geometry,saddled,'no repeated geometry rebuild');
    h.setRider(false);assert.equal(carrier.visible,false);assert.equal(h.petAnchor(new T.Vector3()),null);assert.notEqual(mesh.geometry,saddled);
    assert.ok(count(mesh.geometry,PAD_COLORS.rose)===0);
    h.setRider(true);assert.ok(carrier.visible);assert.ok(count(mesh.geometry,PAD_COLORS.rose)>80);
    h.group.position.set(6,2,9);h.group.rotation.y=1.3;
    for(const [speed,air,vy] of [[0,0,0],[2.5,0,0],[6.5,0,0],[12,0,0],[18,0,0],[12,1,7],[12,1,0],[12,1,-7]]){
      for(let f=0;f<18;f++)h.animate(speed,1/60,air,vy);
      h.group.updateMatrixWorld(true);
      const a=h.petAnchor(new T.Vector3());assert.ok(a.toArray().every(Number.isFinite));
      assert.ok(a.distanceTo(anchor.getWorldPosition(new T.Vector3()))<1e-7);
      const local=body.worldToLocal(a.clone());assert.ok(local.distanceTo(new T.Vector3(0,.421,-.585))<1e-6);
      // The rider remains forward of the carrier opening in the animated Body frame.
      const upper=h.group.getObjectByName('Ratsastaja'),matrix=new T.Matrix4().copy(body.matrixWorld).invert();
      let minZ=Infinity;
      upper.traverse(o=>{if(!o.isMesh)return;const pos=o.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          const p=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).applyMatrix4(matrix);
          if(Math.abs(p.x)<.22&&p.y>.32&&p.y<.8)minZ=Math.min(minZ,p.z);
        }
      });
      assert.ok(minZ>-.45,`${BREEDS[breed].name} ${speed} ${vy}: rider z=${minZ}`);
    }
    h.setRider(false);h.setTack({pad:'cream',blanket:'none',saddlebag:true},false);assert.ok(carrier.visible);assert.equal(h.petAnchor(new T.Vector3()),null);
    h.setTack({pad:'cream',blanket:'none',saddlebag:false},true);assert.equal(carrier.visible,false);assert.equal(h.petAnchor(new T.Vector3()),null);
    h.dispose();
  }
});
