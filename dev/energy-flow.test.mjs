import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {energyAfterMovement} from '../js/stamina.mjs';
import {createContacts,impactSpeed,carLanding,chargeFine,applyVehicleImpact,retireRecovery} from '../js/traffic-contact.mjs';
import {traitsOf,gaitSpeeds,gaitAt,foodAfter} from '../js/breed-traits.mjs';
import {slideStep} from '../js/collision.mjs';
import {stickSteer,walkTurn,rideTurn,turnDamper,DAMPING} from '../js/steering.mjs';
const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const range=(start,end)=>main.slice(main.indexOf(start),main.indexOf(end));
const flow=range('function updateOnFoot(', 'let camGround =');
const mount=range('function mountFromGround()', 'let leadRope =')+range('function mountUp()', 'function showMountButton()');
const group=(x=0,z=0)=>({visible:true,position:{x,y:2,z},rotation:{y:0}});
const actor=(kind,g=group())=>({kind,group:g,material:{opacity:1}});
const state=(energy=100)=>({coins:50,stats:{food:80,water:80,clean:80,mood:80,energy}});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);

function harness(S) {
  return new Function('S','energyAfterMovement','createContacts','impactSpeed','carLanding','chargeFine','applyVehicleImpact','slideStep','traitsOf','gaitSpeeds','gaitAt','foodAfter','stickSteer','walkTurn','rideTurn','turnDamper','DAMPING',`
    const turning=turnDamper();
    const traits=()=>traitsOf(0);
    const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
    const player={x:0,n:0,h:0,v:0,y:0,vy:0,swim:false,sink:0,dist:0};
    let foot=null,swim=false;
    const figure={group:{position:{set(){}},rotation:{}},animate(){},dispose(){}};
    const horse={group:{scale:{x:1},position:{set(){}},rotation:{}},animate(){return 0;},setRider(){}};
    const keys={},touch={x:0,y:0},big={open:false};
    let menuBuild=null,zooVisit=null,saariTraffic={actors:[]},trams={vehicles:[]},dogWalkers=null;
    const courses={racing:false,active:null,collide(){},update(){},hud(){return ''},cancel(){this.active=null}};
    let gaitSel=0,jumpReq=-1e9,leadRope=null,camOffYaw=0;
    const world={inWater:()=>swim,deepWater:()=>swim,wadeDepth:()=>0,wadeable:()=>false,rideable:()=>true,rideableTerrain:()=>true,walkable:()=>true,mallAt:()=>null,hoofSurface:()=> 'grass',isSea:()=>swim};
    const SWIM_SPEED=7.5,SWIM_DEPTH=.56,WATER_Y=-.25,createSplashes=()=>({group:{},hit(){},update(){}}),hoofSplashes=()=>0,ridingSupport=()=>0,stepLimit=()=>0,trackedGroundPose=()=>({y:2}),sinkStep=()=>0,swimY=y=>y;
    const gameAudio={impacts:[],sample(){},impact(kind){this.impacts.push(kind)}};
    const hoofContacts=()=>({}),seaDistance=()=>0,makeWake=()=>({mesh:{},update(){}});
    const scene={add(){},remove(){}},element={hidden:false,textContent:''},$=()=>element;
    const addStat=(k,v)=>S.stats[k]=clamp(S.stats[k]+v,0,100);
    const messages=[],toast=t=>messages.push(t),save=()=>{},refreshHud=()=>{};
    const showMountButton=()=>{},showMountMenu=()=>{},refreshSpeedButton=()=>{},homeDoor=()=>null,horseAway=()=>0;
    const MOUNT_REACH=4;
    const level=()=>10,speedReach=()=>1,energyThrift=()=>1,turnBoost=()=>1,addMetres=()=>null,showLevelUp=()=>{},today=()=>'',gearOf=()=>({});
    const updateWaitingHorse=()=>{},standUp=()=>{};
    ${flow}
    ${mount}
    return {player,keys,gameAudio,messages,traffic:saariTraffic,trams,updatePlayer,trafficStep,mountFromGround,
      setSwim:v=>swim=v,setGait:v=>gaitSel=v,setRace:c=>{courses.active=c;courses.racing=!!c;},foot:()=>foot,
      ground(speed){foot={figure,x:player.x,n:player.n,h:player.h,v:speed,calling:false}}};
  `)(S,energyAfterMovement,createContacts,impactSpeed,carLanding,chargeFine,applyVehicleImpact,slideStep,traitsOf,gaitSpeeds,gaitAt,foodAfter,stickSteer,walkTurn,rideTurn,turnDamper,DAMPING);
}

test('actual trafficStep applies one crash, preserves non-energy meters, does not dismount; zero-energy riding works',()=>{
  const S=state(), app=harness(S), bus=actor('bus');
  app.traffic.actors.push(bus);
  app.trafficStep(2,0,0,0);
  assert.deepEqual(S,state(50));
  assert.equal(app.foot(),null);
  for(let i=0;i<180;i++)app.trafficStep(2,0,0,0);
  assert.equal(S.stats.energy,50);assert.deepEqual(app.gameAudio.impacts,['vehicle']);
  app.traffic.actors.length=0;app.trafficStep(2,0,0,0);
  app.trams.vehicles.push({root:group(),parts:[group()]});
  app.trafficStep(2,0,0,0);
  assert.deepEqual(S,state(0));assert.equal(app.foot(),null);
  app.trams.vehicles.length=0;
  app.keys.KeyW=true;
  const n=app.player.n;
  app.updatePlayer(.05);
  assert.ok(app.player.n<n,'mounted motion at zero energy');
  assert.ok(app.player.v>0);assert.ok(S.stats.energy>0);assert.equal(app.foot(),null);
  assert.deepEqual(app.gameAudio.impacts,['vehicle','vehicle']);
});

test('actual player frame updates recover at rest and walking mounted or leading exactly once; no swimming recovery',()=>{
  for(const speed of [0,1.8,3]){
    for(const mode of ['mounted','foot']){
      const S=state(40), app=harness(S);
      if(mode==='foot')app.ground(speed);
      else if(speed>0){app.keys.KeyW=true;app.player.v=speed;}
      for(let i=0;i<1200;i++)app.updatePlayer(.05);
      close(S.stats.energy,50);
      assert.ok(S.stats.food<80&&S.stats.water<80,'ordinary drains remain');
    }
  }
  const S=state(40),swimmer=harness(S);swimmer.setSwim(true);
  for(let i=0;i<1200;i++)swimmer.updatePlayer(.05);
  assert.ok(S.stats.energy<40);
});

test('loaded legacy collision lock can be removed and mount from ground at zero energy',()=>{
  const S=state(0);S.recovery={x:0,n:0,h:0,walked:0};retireRecovery(S);
  assert.deepEqual(S,state(0));
  const app=harness(S);app.ground(0);app.mountFromGround();assert.equal(app.foot(),null);
  assert.equal(S.stats.energy,0);
  assert.ok(app.messages.includes('Selkään!'));
  assert.ok(main.indexOf('retireRecovery(S)')>main.indexOf('Object.assign(S, JSON.parse(localStorage'));
  assert.doesNotMatch(main,/S\.recovery|isExhausted|refuseRide|exhausted/);
});

test('both pururata races allow full gallop and adjust gait without reducing the breed top speed',()=>{
  for(const id of ['laajasalo-pururata','aittasaari']){
    const app=harness(state(40));
    // The same mounted frame loop that drives the actual speed indicator.
    app.setRace({id,trail:true,targetPace:8.5});
    app.setGait(3);app.keys.KeyW=true;
    for(let i=0;i<200;i++)app.updatePlayer(.05);
    assert.ok(app.player.v*3.6>49.9,id+' '+app.player.v*3.6);
    app.setGait(2);
    for(let i=0;i<160;i++)app.updatePlayer(.05);
    assert.ok(Math.abs(app.player.v*3.6-36)<.01,id+' canter');
    app.setGait(3);
    for(let i=0;i<200;i++)app.updatePlayer(.05);
    assert.ok(app.player.v*3.6>49.9,id+' resumed gallop');
  }
  assert.match(main,/if \(c.kind === 'xc'\) \{ gaitSel = 3;/);
});

test('autolaukka on oletuksena pois: kisassa hevonen seisoo, kunnes pelaaja ratsastaa; päällä se laukkaa itse',()=>{
  const S=state(60),app=harness(S);
  app.setRace({id:'rantaralli',long:true});app.setGait(3);
  const ride=n=>{for(let i=0;i<n;i++)app.updatePlayer(.05);return app.player.v*3.6;};
  assert.equal(ride(60),0);
  app.keys.KeyW=true;assert.ok(ride(200)>49.9);
  app.setGait(1);const trot=ride(200);assert.ok(trot<25&&trot>5,'vauhtinappi toimii kisassa '+trot);
  app.keys.KeyW=false;assert.ok(ride(100)<.5,'pysähtyy, kun ohjaus päästetään');
  S.autoGallop=true;app.setGait(3);assert.ok(ride(200)>49.9,'autolaukka');
  app.keys.KeyS=true;assert.ok(ride(100)<0,'taakse jarruttaa myös autolaukassa');
  assert.match(main,/autoGallop: false/);
});
