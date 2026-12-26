import test from 'node:test';
import assert from 'node:assert/strict';
import {createContacts,impactSpeed,HARD_IMPACT_SPEED,carLanding,applyVehicleImpact,retireRecovery,chargeFine} from '../js/traffic-contact.mjs';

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

test('vehicle impacts alter only energy by percentage points, with the old lock retired safely',()=>{
  const state={coins:17,stats:{food:60,water:45,mood:10,energy:100,clean:40}};
  assert.equal(applyVehicleImpact(state,'Auto'),50);
  assert.deepEqual(state,{coins:17,stats:{food:60,water:45,mood:10,energy:50,clean:40}});
  state.stats.energy=33;
  assert.equal(applyVehicleImpact(state,'Bussi'),33);
  assert.equal(state.stats.energy,0);
  state.stats.energy=82;
  assert.equal(applyVehicleImpact(state,'Raitiovaunu'),82);
  assert.deepEqual(state,{coins:17,stats:{food:60,water:45,mood:10,energy:0,clean:40}});
  state.recovery={x:0,n:0,h:0,walked:3};
  const save=JSON.parse(JSON.stringify(state)),stats={...save.stats};
  retireRecovery(save);retireRecovery(save);
  assert.equal(save.recovery,undefined);assert.deepEqual(save.stats,stats);assert.equal(save.coins,17);
});

test('one crash per distinct vehicle until separation; tram takes precedence over simultaneous bus',()=>{
  const detect=createContacts(),bus=actor('bus'),car=actor('car');
  const tram={root:group(),parts:[group(-4),group(),group(4)]};
  const scan=(h=horse)=>detect(h,{actors:[car,bus]},{vehicles:[tram]});
  let c=scan();assert.equal(c.crash,'Raitiovaunu');assert.equal(c.impact,'Raitiovaunu');
  for(let i=0;i<100;i++)assert.equal(scan().impact,null);
  assert.equal(scan({...horse,x:4}).impact,null,'other segment of same tram is not a new impact');
  scan({...horse,x:20});
  tram.root.visible=false;bus.group.visible=false;
  assert.equal(scan().impact,'Auto');
  assert.equal(scan().impact,null);
  const rising={...horse,y:.28,vy:6};
  assert.equal(scan(rising).impact,null);assert.equal(scan(rising).roof,car.group);
  const landing={...horse,y:1.4,vy:-3};
  assert.ok(carLanding(landing,scan(landing).roof,2));
  assert.equal(scan(landing).impact,null);
  scan({...horse,x:20});bus.group.visible=true;car.group.visible=false;
  assert.equal(scan().impact,'Bussi');
  assert.equal(scan().impact,null);
  scan({...horse,x:1.7}); // bus's width plus overlap hysteresis
  assert.equal(scan().impact,null,'small edge jitter must not count twice');
  scan({...horse,x:20});
  assert.equal(scan().impact,'Bussi');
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
