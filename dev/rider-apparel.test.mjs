import { registerHooks } from 'node:module';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeWardrobe,buyRiderOption,riderOption } from '../js/rider.mjs';
registerHooks({resolve(s,c,next){if(s==='three')return next(new URL('../vendor/three.module.js',import.meta.url).href,c);if(s.startsWith('three/addons/'))return next(new URL('../vendor/addons/'+s.slice(13),import.meta.url).href,c);return next(s,c);}});
const {createHorse,createWalker}=await import('../js/lumi.js');
const {Color,Vector3}=await import('three');
const defaults=normalizeWardrobe(null,null).look;
const variants={helmet:['sport','skull','wide'],shirtStyle:['polo','tshirt']};
function meshHash(group){let h=createHash('sha256');group.traverse(o=>{if(o.geometry){const a=o.geometry.attributes.position.array;assert.ok(a.every(Number.isFinite));h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}});return h.digest('hex');}
function skinCount(group){const c=new Color('#f0c9a0');let n=0;group.traverse(o=>{const a=o.geometry?.attributes.color;if(a)for(let i=0;i<a.count;i++){if(Math.abs(a.getX(i)-c.r)<1e-5&&Math.abs(a.getY(i)-c.g)<1e-5&&Math.abs(a.getZ(i)-c.b)<1e-5)n++;}});return n;}
test('new garment products are paid, preserve legacy choices and round-trip ownership',()=>{
 let owned=['shirt:red','helmet:rose'],coins=1000;
 const old=normalizeWardrobe({body:'boy',shirt:'red',helmet:'rose'},owned);assert.equal(old.look.shirtStyle,'classic');assert.equal(old.look.helmet,'rose');assert.equal(old.look.shirt,'red');
 for(const [key,ids] of Object.entries(variants))for(const id of ids){const price=riderOption(key,id).price;assert.ok(price>0);assert.equal(buyRiderOption(owned,price-1,key,id),null);const r=buyRiderOption(owned,coins,key,id);assert.equal(r.coins,coins-price);owned=r.owned;coins=r.coins;assert.equal(buyRiderOption(owned,coins,key,id),null);assert.equal(normalizeWardrobe({[key]:id},JSON.parse(JSON.stringify(owned))).look[key],id);}
 assert.equal(normalizeWardrobe({shirtStyle:'polo'},[]).look.shirtStyle,'classic');
});
test('each helmet and shirt style changes real mounted and walking geometry, for both body types',()=>{
 for(const body of ['girl','boy'])for(const [key,ids] of Object.entries(variants)){
  const mounted=new Set(),walking=new Set();
  for(const id of [defaults[key],...ids]){const look={...defaults,body,[key]:id};const h=createHorse({riderLook:look});const w=createWalker({riderLook:look});h.animate(8,.05);w.animate(2,.05);const r=h.group.getObjectByName('Ratsastaja');assert.ok(r);mounted.add(meshHash(r));walking.add(meshHash(w.group));if(id!==defaults[key])assert.ok(r.getObjectByName('Varusteiden yksityiskohdat'));assert.ok(w.petHand(new Vector3()).distanceTo(w.leadHand(new Vector3()))>.1);h.dispose();w.dispose();}
  assert.equal(mounted.size,ids.length+1);assert.equal(walking.size,ids.length+1);
 }
});
test('short sleeves expose the forearm in game rigs, while legacy sleeves stay coloured',()=>{
 const look={...defaults,shirt:'blue'};let last=0;
 for(const style of ['classic','tshirt','polo']){const h=createHorse({riderLook:{...look,shirtStyle:style}}),w=createWalker({riderLook:{...look,shirtStyle:style}});const sleeve=h.group.getObjectByName('Hihan alavarsi'),arm=w.group.getObjectByName('Kävelijän käsivarsi');assert.ok(sleeve&&arm);const count=skinCount(arm);if(style==='classic'){assert.equal(skinCount(sleeve),0);last=count;}else{assert.ok(skinCount(sleeve)>100);assert.ok(count>last+100);}h.dispose();w.dispose();}
});
