import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshot, readTicket, restored, backups, deviceSession} from '../js/cloud.mjs';

const guest={started:true,id:'player',secret:'private',alias:'Rento Kettu',coins:56,home:{x:1,n:5},msg:{i:1},homework:{},pets:{owned:['dog']},tack:{blanket:3},share:true};
test('Suojattu profiili säilyttää saavutukset ja yksityiset tiedot jäävät laitteelle',()=>{
  const data=snapshot(guest);
  for(const key of ['id','secret','home','homework','msg','share','invite','cloud'])assert.ok(!(key in data));
  assert.deepEqual(data.pets,guest.pets);
  const result={id:guest.id,device:'one',revision:1,owner:true,data};
  const own=restored(guest,result,'device1');
  assert.equal(own.secret,null);
  assert.deepEqual(own.home,guest.home);
  assert.equal(own.cloud.revision,1);
  const next=restored({...guest,id:'other'},result,'device2');
  assert.equal(next.id,guest.id);
  assert.equal(next.share,false);
  assert.equal(next.home,undefined);
  assert.equal(next.coins,56);
});
test('Vain tunnistetun tyyppinen täysi kertakäyttölinkki hyväksytään',()=>{
  const token='ab'.repeat(24);
  for(const kind of ['siirto','kirjaudu','vahvista'])assert.deepEqual(readTicket('#'+kind+'='+token),{kind,token});
  for(const bad of ['#siirto=1234','#muu='+token,'#siirto='+token+'?a=1'])assert.equal(readTicket(bad),null);
});
test('Muuttumaton peli ei lähetä uutta versiota eikä vanha laite ohita ristiriitaa',async()=>{
  const s={...guest,cloud:{revision:1}};
  let calls=0;
  const c=backups(s,async(action,body)=>{
    calls++;
    assert.equal(body.data.secret,undefined);
    if(body.revision===1)return {revision:2,updated:1};
    throw new Error('conflict');
  },()=>{});
  await Promise.all([c.save(),c.save()]);
  assert.equal(s.cloud.revision,2);
  assert.ok(await c.save());
  assert.equal(calls,1);
  s.coins+=1;
  assert.equal(await c.save(),false);
  assert.equal(c.error,'conflict');
  assert.equal(await c.save(),false);
  assert.equal(calls,2);
});
test('Istunto uusitaan allekirjoituksella, selaimeen ei tallenneta istuntotunnusta',async()=>{
  const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
  const s={id:'player',cloud:{device:'abc',key:'key1'}};
  let calls=0;
  const get=deviceSession(s,async(action,body)=>{
    calls++;
    if(action==='resume')return {challenge:'challenge'};
    assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},keys.publicKey,Buffer.from(body.signature,'base64'),Buffer.from('challenge')));
    return {id:s.id,secret:'session'};
  },async()=>keys.privateKey);
  assert.deepEqual(await Promise.all([get(),get()]),['session','session']);
  assert.equal(await get(),'session');
  assert.equal(calls,2);
  assert.ok(!JSON.stringify(s).includes('session'));
});
