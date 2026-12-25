import test from 'node:test';
import assert from 'node:assert/strict';
import {createContacts,impactSpeed,HARD_IMPACT_SPEED,carLanding,beginRecovery,nearestCare,careReady,recover,chargeFine} from '../js/traffic-contact.mjs';

const horse={x:0,n:0,h:0,y:0,vy:0,scale:1,ground:2,speed:7.5};
const group=(x=0,z=0,y=2,yaw=0)=>({visible:true,position:{x,y,z},rotation:{y:yaw}});
const actor=(kind,g=group())=>({kind,group:g,material:{opacity:1}});

test('bus is oriented along its road and cannot be jumped at full gallop',()=>{
  const detect=createContacts(),bus=actor('bus',group(4,0,2,Math.PI/2));
  assert.equal(detect({...horse,y:1.75},{actors:[bus]}).crash,'Bussi');
  bus.group.rotation.y=0;
  assert.equal(detect(horse,{actors:[bus]}).crash,null);
  bus.group.visible=false;bus.group.position.x=0;
  assert.equal(detect(horse,{actors:[bus]}).crash,null);
  bus.group.visible=true;bus.material.opacity=.1;
  assert.equal(detect(horse,{actors:[bus]}).crash,null);
});

test('each tram segment collides independently, never across bridge levels',()=>{
  const detect=createContacts(),tram={root:group(),parts:[group(10),group(),group(-10)]};
  const scan=h=>detect(h,null,{vehicles:[tram]}).crash;
  assert.equal(scan(horse),'Raitiovaunu');
  assert.equal(scan({...horse,y:1.7}),'Raitiovaunu');
  assert.equal(scan({...horse,ground:7}),null);
  assert.equal(scan({...horse,ground:-4}),null);
  tram.root.visible=false;
  assert.equal(scan(horse),null);
});

test('car collision, jump assist, landing, jump over and departure',()=>{
  const detect=createContacts(),car=actor('car');
  const scan=h=>detect(h,{actors:[car]});
  assert.equal(scan(horse).crash,'Auto');
  const rising={...horse,y:.28,vy:6};
  assert.equal(scan(rising).crash,null);
  assert.equal(carLanding(rising,scan(rising).roof,2),false);
  assert.ok(rising.vy>0 && rising.y>=1.53);
  const high={...horse,y:1.72};
  assert.equal(scan(high).crash,null);
  assert.equal(carLanding(high,scan(high).roof,2),false);
  const landing={...horse,y:1.4,vy:-3};
  assert.ok(carLanding(landing,scan(landing).roof,2));
  assert.equal(landing.vy,0);assert.ok(Math.abs(landing.y-1.53)<1e-6);
  assert.equal(scan(landing).crash,null);
  car.group.position.x=4;
  assert.equal(scan(landing).roof,null);
});

test('one fine per distinct pedestrian or bike until fully separated',()=>{
  const detect=createContacts(),ped=actor('pedestrian'),bike=actor('bike');
  const scan=()=>detect(horse,{actors:[ped,bike]});
  const state={coins:795};
  assert.equal(chargeFine(state,scan().fines.length),200);
  assert.equal(state.coins,595);
  for(let i=0;i<100;i++) assert.deepEqual(scan().fines,[]);
  ped.group.position.x=2;scan();ped.group.position.x=0;
  assert.deepEqual(scan().fines,['pedestrian']);
  assert.equal(chargeFine({coins:44},1),44);
  assert.equal(chargeFine({coins:0},1),0);
});

test('recovery survives a reload, needs a led horse and restores all stats for free',()=>{
  const original={coins:0,stats:{food:60,water:45,mood:10,energy:100,clean:40}};
  beginRecovery(original,horse);
  const state=JSON.parse(JSON.stringify(original));
  assert.ok(Object.values(state.stats).every(v=>v===0));
  const lead={...horse,leading:true};
  const places=[{type:'landmark',x:1,n:0},{type:'kiosk',x:20,n:0,r:11},{type:'stable',x:60,n:0,r:14}];
  assert.equal(nearestCare(places,lead).place.type,'kiosk');
  for(const place of [{type:'homestable'},{type:'stable'},{type:'landmark',shop:true},{type:'kiosk'}]){
    assert.equal(nearestCare([{...place,x:3,n:0}],lead).distance,3);
  }
  const player={x:18,n:0};
  assert.equal(recover(state,lead,player,nearestCare(places,lead)),false);
  lead.x=16;
  const target=nearestCare(places,lead);
  assert.equal(careReady(state,lead,player,target),false);
  state.recovery.walked=16;
  assert.equal(careReady(state,{...lead,leading:false},player,target),false);
  assert.equal(recover(state,lead,player,target),true);
  assert.ok(Object.values(state.stats).every(v=>v===100));
  assert.equal(state.coins,0);assert.equal(state.recovery,undefined);
});

test('dog walker is one pedestrian contact, separate from ordinary traffic',()=>{
  const detect=createContacts(), walker=actor('pedestrian'), regular=actor('pedestrian',group(5));
  const dogs={actors:[walker]}, traffic={actors:[regular]};
  assert.deepEqual(detect(horse,traffic,null,dogs).fines,['pedestrian']);
  assert.deepEqual(detect(horse,traffic,null,dogs).fines,[]);
  regular.group.position.x=0;
  assert.deepEqual(detect(horse,traffic,null,dogs).fines,['pedestrian']);
  walker.group.visible=false;
  assert.deepEqual(detect(horse,traffic,null,dogs).fines,[]);
  walker.group.visible=true;
  assert.deepEqual(detect(horse,traffic,null,dogs).fines,['pedestrian']);
});

test('walking, a bike arriving at the stationary horse and stopped motion are all fine-free',()=>{
  const detect=createContacts(),ped=actor('pedestrian'),bike=actor('bike');
  const actors={actors:[ped,bike]};
  for(const speed of [0,1.8,3,4.4,4.99,-2.5])
    assert.deepEqual(detect({...horse,speed},actors).fines,[]);
  assert.equal(impactSpeed({x:1,n:1,v:7.5},1,1,.05),0);
  assert.ok(Math.abs(impactSpeed({x:1.15,n:1,v:7.5},1,1,.05)-3)<1e-8);
  assert.equal(impactSpeed({x:100,n:1,v:7.5},1,1,.05),0,'teleport/reposition is not impact motion');
  assert.equal(impactSpeed({x:1,n:1,v:5},0,1,0),0);
});
test('gentle contact becomes one fine and fall only if accelerated to hard impact',()=>{
  const detect=createContacts(),ped=actor('pedestrian');
  let knocks=0;ped.knockDown=()=>{ped.fall={age:0};knocks++;};
  const scan=(speed,x=0)=>detect({...horse,speed,x},{actors:[ped]});
  assert.deepEqual(scan(3).fines,[]);
  assert.deepEqual(scan(HARD_IMPACT_SPEED).fines,['pedestrian']);
  assert.deepEqual(scan(24).fines,[]);
  scan(24,5);
  assert.deepEqual(scan(24).fines,[],'no further fine on a fallen actor');
  ped.fall=null;
  assert.deepEqual(scan(24).fines,[],'no extra fine when actor stands up while still touching');
  scan(24,5);
  assert.deepEqual(scan(24).fines,['pedestrian']);assert.equal(knocks,2);
});
test('swept hard motion cannot tunnel sideways through an actor at low frame rate',()=>{
  const detect=createContacts(),ped=actor('pedestrian');
  // Small pony, move transversely from one side to the other in 50ms.
  const h={...horse,scale:.7,x:.63,prevX:-.63,prevN:0,speed:24};
  assert.deepEqual(detect(h,{actors:[ped]}).fines,['pedestrian']);
  assert.deepEqual(detect(h,{actors:[ped]}).fines,[]);
});
