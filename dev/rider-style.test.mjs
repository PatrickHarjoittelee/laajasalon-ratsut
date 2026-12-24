import { registerHooks } from 'node:module';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import { RIDER_CATALOG, normalizeWardrobe, buyRiderOption, riderOption } from '../js/rider.mjs';
import { garmentAccent } from '../js/rider-patterns.mjs';

registerHooks({resolve(s,c,next){
  if(s==='three') return next(new URL('../vendor/three.module.js',import.meta.url).href,c);
  if(s.startsWith('three/addons/')) return next(new URL('../vendor/addons/'+s.slice(13),import.meta.url).href,c);
  return next(s,c);
}});
const { createHorse, createWalker } = await import('../js/horse.js');
const defaults=normalizeWardrobe(null,null).look;
const options=key=>RIDER_CATALOG.find(g=>g.key===key).options;
function fingerprint(group) {
  const h=createHash('sha256'); let meshes=0;
  group.traverse(o=>{
    if (!o.geometry) return;
    for(const k of ['position','color']) {
      const a=o.geometry.getAttribute(k)?.array;
      if(a) {
        assert(a.every(Number.isFinite),k+' nonfinite');
        h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
      }
    }
    meshes++;
  });
  assert(meshes>0);
  return h.digest('hex');
}
test('paid clothing patterns use the same wardrobe transaction and survive reload; old saves stay plain',()=>{
  let owned=[],coins=80;
  for(const [key,id] of [['shirtPattern','diamonds'],['pantsPattern','panels'],['hairStyle','braid']]) {
    const price=riderOption(key,id).price;
    const r=buyRiderOption(owned,coins,key,id);
    assert.equal(r.coins,coins-price);
    coins=r.coins;owned=r.owned;
    assert.equal(buyRiderOption(owned,coins,key,id),null);
  }
  for(const body of ['girl','boy']) {
    const look={...defaults,body,shirtPattern:'diamonds',pantsPattern:'panels',hairStyle:'braid'};
    assert.deepEqual(normalizeWardrobe(JSON.parse(JSON.stringify(look)),owned).look,look);
    const legacy=normalizeWardrobe({body,shirt:'blue',hairStyle:'straight'},[]).look;
    assert.equal(legacy.shirtPattern,'plain');assert.equal(legacy.pantsPattern,'plain');
    assert.equal(legacy.eyeColor,'brown');assert.equal(legacy.faceDetail,'natural');
  }
});
test('all new garments have visible contrasting samples and change the moving rider mesh',()=>{
  for(const group of ['shirtPattern','pantsPattern']) {
    const hashes=new Set();
    for(const {id} of options(group)) {
      if(id!=='plain') {
        const sample=Array.from({length:60*60},(_,i)=>garmentAccent(id,(i%60+.5)/60,(Math.floor(i/60)+.5)/60));
        assert(sample.some(x=>x>.5));assert(sample.some(x=>x===0));
      }
      const look={...defaults,body:'boy',[group]:id};
      const walker=createWalker({riderLook:look});walker.animate(4,1/60);
      const horse=createHorse({riderLook:look});horse.animate(13,1/60,0,0);
      hashes.add(fingerprint(walker.group));
      fingerprint(horse.group.getObjectByName('Ratsastaja'));
      walker.dispose();horse.group.traverse(o=>o.geometry?.dispose());
    }
    assert.equal(hashes.size,options(group).length);
  }
});
test('all hair styles differ for both body types and appear in both seated and walking rider meshes',()=>{
  for(const body of ['girl','boy']) {
    const hashes=new Set(), seats=new Set();
    for(const {id} of options('hairStyle')) {
      const look={...defaults,body,hairStyle:id,hairLength:'long'};
      const walker=createWalker({riderLook:look});
      const horse=createHorse({riderLook:look});
      hashes.add(fingerprint(walker.group));
      seats.add(fingerprint(horse.group.getObjectByName('Ratsastaja')));
      walker.dispose();horse.group.traverse(o=>o.geometry?.dispose());
    }
    assert.equal(hashes.size,options('hairStyle').length);
    assert.equal(seats.size,options('hairStyle').length);
  }
  const lengths=new Set(options('hairLength').map(({id})=>{
    const w=createWalker({riderLook:{...defaults,hairLength:id}});
    const hash=fingerprint(w.group);w.dispose();return hash;
  }));
  assert.equal(lengths.size,options('hairLength').length);
});
test('eye colors and facial-feature choices modify real geometry and colors',()=>{
  for(const key of ['eyeColor','faceDetail']) {
    const hashes=new Set(options(key).map(({id})=>{
      const w=createWalker({riderLook:{...defaults,[key]:id}});
      const hash=fingerprint(w.group);w.dispose();return hash;
    }));
    assert.equal(hashes.size,options(key).length);
  }
});
