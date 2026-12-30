import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
import { vehicleMode, vehicleFromLook, vehicleLook, selectedLook, mountChoice, VEHICLES } from '../js/vehicle-mode.mjs';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const { createVehicleMount } = await import('../js/vehicle-mount.js');
const { BREEDS, encodeLook, decodeLook, DEFAULT_LOOK, FACE_NAMES, SOCK_NAMES, BODY_NAMES, PAT_NAMES, MANES, MANE_NAMES, randomLook } = await import('../js/horse.js');
const { createHorse } = await import('../js/lumi.js');
const { traitsOf, gaitSpeeds, rangeKm, traitRows, foodAfter, raceTarget } = await import('../js/breed-traits.mjs');
const { snapshot, restored } = await import('../js/cloud.mjs');
const { Vector3, Box3 } = await import('three');
const { normalizeWardrobe } = await import('../js/rider.mjs');
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('only known explicit URL choices select a vehicle; ordinary and invite URLs stay ordinary',()=>{
  for(const id of Object.keys(VEHICLES))assert.equal(vehicleMode('?ajoneuvo='+id),id);
  for(const q of ['', '?tili=1', '?demo=1','?ajoneuvo=horse','?ajoneuvo=__proto__','?ajoneuvo=bmx&ajoneuvo=ebike'])assert.equal(vehicleMode(q),null);
  assert.equal(vehicleMode('?demo=1&ajoneuvo=bmx'),'bmx');
});
test('all vehicle models implement the current mount API with stable wheel spin, rider and pet anchor',()=>{
  for(const id of Object.keys(VEHICLES))for(const [breed,B] of BREEDS.entries()){
    for(const body of ['girl','boy']){
      const opts={look:encodeLook({breed,face:0,socks:0,mane:0,pat:0,body:0}),riderLook:normalizeWardrobe({body}).look,tack:{saddlebag:true}};
      const h=createVehicleMount(id,opts);
      assert.equal(h.group.scale.x,B.scale,'existing collision scale preserved');
      assert.equal(h.breed,B.name);assert.equal(h.vehicle,id);
      const rider=h.group.getObjectByName('Ajaja');assert.ok(rider.visible);
      const wheel=h.group.getObjectByName('Etupyörä'),rear=h.group.getObjectByName('Takapyörä');
      assert.ok(wheel&&rear);
      h.group.position.set(13,2,7);h.group.rotation.y=.4;
      for(const [speed,air,vy] of [[0,0,0],[4,0,0],[19,0,0],[12,1,6],[12,1,-6],[-2,0,0]]){
        for(let i=0;i<5;i++)h.animate(speed,.05,air,vy,(x,z)=>z*.02);
        h.group.updateMatrixWorld(true);
        assert.ok(h.leadRing(new Vector3()).toArray().every(Number.isFinite));
        assert.ok(h.petAnchor(new Vector3()).toArray().every(Number.isFinite));
        const bound=new Box3().setFromObject(h.group,true);
        assert.ok([...bound.min.toArray(),...bound.max.toArray()].every(Number.isFinite));
      }
      assert.notEqual(wheel.rotation.x,0);assert.equal(wheel.rotation.x,rear.rotation.x);
      h.setRider(false);assert.equal(rider.visible,false);assert.equal(h.petCarrier(),null);
      h.setRider(true);assert.equal(rider.visible,true);assert.ok(h.petCarrier());
      h.setTack({saddlebag:false});assert.equal(h.petCarrier(),null);
      h.dispose();
    }
  }
});
test('the LC Ride launcher starts the exact original main game and no independent simulation',()=>{
  const launcher=read('ajo/index.html'),main=read('js/main.js');
  for(const id of Object.keys(VEHICLES))assert.match(launcher,new RegExp('href="\\.\\.\\/\\?ajoneuvo='+id+'"'));
  assert.doesNotMatch(launcher,/<script\b|<canvas\b/);
  assert.match(main,/const SAVE_KEY = 'laajasalon-ratsut-v1'/);
  assert.match(main,/const traits = \(\) => traitsOf\(mountChoice\(S.look, decodeLook\(S.look\).breed\)\)/);
  assert.match(main,/horse = ownMount\(\{ coat: S.coat, look: S.look, riderLook: S.rider, tack: S.tack, gear: gearOf\(\) \}\)/);
  assert.match(main,/const id = vehicleFromLook\(options.look\)/);
  assert.match(main,/return id \? createVehicleMount\(id, \{ ...options, look: DEFAULT_LOOK \}\) : createHorse\(options\)/);
  assert.match(main,/\$\('#tGallop'\)\.addEventListener\('pointerdown', \(\) => cycleGait\(\)\)/);
  execFileSync(process.execPath,['--check',fileURLToPath(new URL('../js/vehicle-mount.js',import.meta.url))]);
});

test('vehicle codes do not collide with any valid old horse appearance or exceed network limits',()=>{
  for(let breed=0;breed<8;breed++)for(let face=0;face<4;face++)for(let socks=0;socks<3;socks++)for(let body=0;body<4;body++)for(let mane=0;mane<6;mane++)for(let pat=0;pat<3;pat++){
    const look=encodeLook({breed,face,socks,body,mane,pat});
    assert.equal(vehicleFromLook(look),null);
    assert.deepEqual(decodeLook(look),{breed,face,socks,body,mane,pat});
  }
  const horse=encodeLook({...decodeLook(DEFAULT_LOOK),breed:5});
  for(const id of Object.keys(VEHICLES)){
    const look=vehicleLook(id);
    assert.ok(look>=0&&look<16384);
    assert.equal(vehicleFromLook(look),id);
    assert.equal(mountChoice(look,decodeLook(look).breed),id);
    assert.equal(decodeLook(look).breed,0,'older clients can render a valid horse');
    assert.equal(selectedLook(horse,horse,'?ajoneuvo='+id),look);
    assert.equal(selectedLook(look,horse,''),look);
    assert.equal(selectedLook(look,horse,'?ajoneuvo=horse'),horse);
    assert.equal(selectedLook(look,horse,'?ajoneuvo=bmx&ajoneuvo=ebike'),look);
    assert.equal(selectedLook(look,horse,'?ajoneuvo=invalid'),look);
    const s={id:'a',look,horseLook:horse,coins:42};
    const data=snapshot(s);
    assert.equal(data.look,look);assert.equal(data.horseLook,horse);
    const reloaded=restored({id:'b'},{id:'a',data},'key');
    assert.equal(reloaded.look,look);assert.equal(reloaded.horseLook,horse);assert.equal(reloaded.coins,42);
  }
  assert.equal(mountChoice(horse,decodeLook(horse).breed),5);
});

test('three vehicle profiles balance speed and range while sharing the unmodified horse calculations',()=>{
  const ids=['scooter','bmx','ebike'], expected=[[45,2,1],[50,3,2],[60,4,3]];
  const normal=[],boost=[];
  ids.forEach((id,i)=>{
    const t=traitsOf(id);
    assert.deepEqual([t.kmh,t.stomach,t.use],expected[i]);
    assert.equal(Math.round(gaitSpeeds(t)[3]*3.6),t.kmh);
    normal.push(rangeKm(t,'trot'));boost.push(rangeKm(t,'gallop'));
    assert.ok(foodAfter(100,0,1000,t,'canter')<100);
    assert.ok(raceTarget({target:100},{long:true,length:1000},t)>0);
    assert.match(traitRows(t,true)[1][0],/Akun/);
  });
  assert.ok(normal[0]>normal[1]&&normal[1]>normal[2]);
  assert.ok(boost[0]>boost[1]&&boost[1]>boost[2]);
  assert.match(traitRows(traitsOf(0))[1][0],/Ruokavarasto/);
});

test('the actual editor lists exactly 8 breeds and 3 vehicles, previews drafts and changes only on save',()=>{
  class Element {
    constructor(tag){this.tagName=tag;this.children=[];this.style={};this.dataset={};this.classList={toggle(){}};}
    set textContent(v){this.text=v;this.children=[];}
    get textContent(){return this.text;}
    set innerHTML(v){
      this.html=v;
      if(v.includes('id="rows"')) {
        this.input=new Element('input');this.input.value='Salama';
        this.canvas=new Element('canvas');this.rows=new Element('div');
        this.info=new Element('p');this.table=new Element('table');
      }else if(v.includes('<button'))this.children=[new Element('button')];
    }
    get firstChild(){return this.children[0];}
    append(...children){this.children.push(...children);}
    add(opt){this.children.push(opt);}
    setAttribute(){}
    focus(){}
    querySelector(sel){
      if(this.rows){return ({'#hn':this.input,canvas:this.canvas,'#rows':this.rows,'#binfo':this.info,'.traits':this.table})[sel]||null;}
      if(sel==='select')return this.children.flatMap(n=>n?.children||[]).find(x=>x?.tagName==='select')||null;
      return null;
    }
  }
  class Option{constructor(label,value){this.label=label;this.value=String(value);}}
  const doc={createElement:tag=>new Element(tag)};
  const main=read('js/main.js');
  const src=main.slice(main.indexOf('function horseEditor('),main.indexOf('function horseMenu('));
  const horse=encodeLook({...decodeLook(DEFAULT_LOOK),breed:6,pat:2});
  const S={name:'Salama',coat:'#804222',look:horse,horseLook:horse,coins:97,stats:{food:77},rider:{body:'boy'}};
  const calls=[],specs=[];
  const h=new Function('document','Option','S','esc','decodeLook','encodeLook','vehicleFromLook','vehicleLook','VEHICLES','BREEDS','COATS','FACE_NAMES','SOCK_NAMES','BODY_NAMES','PAT_NAMES','MANES','MANE_NAMES','randomLook','drawTraits','renderPreview','ownMount','traitsOf',src+'\nreturn {horseEditor,saveMountEditor}')(doc,Option,S,String,decodeLook,encodeLook,vehicleFromLook,vehicleLook,VEHICLES,BREEDS,['#804222'],FACE_NAMES,SOCK_NAMES,BODY_NAMES,PAT_NAMES,MANES,MANE_NAMES,randomLook,(table,t,v)=>specs.push([t,v]),(cv,coat,look)=>calls.push(look),()=>{},traitsOf);
  let ed=h.horseEditor(true);
  const select=()=>ed.node.rows.querySelector('select');
  const choose=v=>{const el=select();el.value=String(v);el.onchange();};
  assert.deepEqual(select().children.map(x=>x.label),[...BREEDS.map(b=>b.name),...Object.values(VEHICLES).map(v=>v.label)]);
  const before=JSON.stringify(S);
  for(const id of Object.keys(VEHICLES)){
    choose(id);
    assert.equal(ed.look,vehicleLook(id));assert.equal(calls.at(-1),vehicleLook(id));
    assert.deepEqual(specs.at(-1),[traitsOf(id),true]);
    assert.equal(JSON.stringify(S),before,'draft only');
    assert.equal(select().value,id);
  }
  h.saveMountEditor(ed);
  assert.equal(S.look,vehicleLook('ebike'));assert.equal(S.horseLook,horse);
  assert.equal(S.coins,97);assert.equal(S.stats.food,77);
  ed=h.horseEditor(true);assert.equal(select().value,'ebike');
  choose(6);assert.equal(ed.look,horse);h.saveMountEditor(ed);assert.equal(S.look,horse);
  assert.deepEqual(S.rider,{body:'boy'});
});

test('actual model factory switches between original horses and all vehicle models; remote uses same factory',()=>{
  const main=read('js/main.js');
  const src=main.slice(main.indexOf('const ownMount = '),main.indexOf('// ---------- Paikallinen'));
  const factory=new Function('vehicleFromLook','createVehicleMount','createHorse','DEFAULT_LOOK',src+'\nreturn ownMount')(vehicleFromLook,createVehicleMount,createHorse,DEFAULT_LOOK);
  for(const id of Object.keys(VEHICLES)){
    const m=factory({look:vehicleLook(id),withRider:true});
    assert.equal(m.vehicle,id);assert.equal(m.group.scale.x,1);m.dispose();
  }
  const h=factory({look:encodeLook({...decodeLook(DEFAULT_LOOK),breed:6})});
  assert.equal(h.breed,BREEDS[6].name);h.dispose();
  assert.match(main,/const h = ownMount\(remoteStyle\(f, outfit.look\)\)/);
  assert.match(main,/r.horse = ownMount\(style\)/);
  assert.match(main,/if \(r.look !== f.look \|\| r.coat !== f.coat\) dressRemote/);
});
