import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dailySubjects, normalizeHomework, advanceHomework, homeworkLocked, homeworkProgress, beginHomework, answerHomework } from '../js/homework-state.mjs';
import { SUBJECTS, drawHomework } from '../js/homework-questions.mjs';
import { kioskWaterOption,parkCareOptions } from '../js/kiosk-care.mjs';
const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const range=(start,end)=>main.slice(main.indexOf(start),main.indexOf(end));
const section=range('function homeworkDue()','function mallContext()');
const payCode=range('function pay(cost)','// ---------- Näppäimet ----------');
const homeCode=range('// Mitä E tekee kodin ovella','function sitDown(spot');
const careCode=range('function stableMenu(poi)','// ---------- Kioski ja kaverit ----------')+range('function guardCare(items)','function hangoutMenu(poi)');
class Element {
  constructor(){this.children=[];this.classList={toggle(){}};}
  append(...nodes){this.children.push(...nodes);}
  addEventListener(){}
}
const document={createElement:()=>new Element()};
const school={id:'a',name:'Testikoulu',hitchValid:true,hitch:{x:1,n:1,h:0},entry:{x:8,n:1},contains:(x,n)=>x>=10&&x<20,desks:[{id:1,spot:{x:13,n:1,h:0,y:.46}}]};
const world={schools:[school],schoolAt:(x,n)=>school.contains(x,n)?school:null,findFree:(x,n)=>({x,n})};
const home={houseFront:{x:50,n:40,h:Math.PI},inHouse:(x,n)=>Math.abs(x-50)<5&&Math.abs(n-50)<5,
  doorAt:(x,n)=>home.inHouse(x,n)?'out':null,spotAt:(x,n,table)=>table&&x>52?{kind:'table',x:53,n:50,h:0,y:.49}:null};
const schoolInteraction=(m,p,f)=>m.contains(p.x,p.n)?f?.seat?{type:'stand',label:'Nouse'}:{type:'desk',desk:m.desks[0],label:'Pulpetti'}:
  f?.tiedSchool===m.id?{type:'untie',label:'Irrota'}:f?{type:'tie',label:'Kiinnitä'}:{type:'guide',label:'Alas'};
function harness(s){
  const init=new Function('S','world','schoolInteraction','document','SUBJECTS','dailySubjects','drawHomework','normalizeHomework','advanceHomework','homeworkLocked','homeworkProgress','beginHomework','answerHomework','kioskWaterOption','parkCareOptions','home',`
    let foot={x:1,n:1,h:0},player={x:1,n:1,h:0},started=true,loadingArea=false,menuBuild=null,big={open:false};
    let roofRide=null,cameraJump=false,camOffYaw=0;let saves=0;
    const messages=[],XP={answer:1,subject:10},levelMenu=()=>{};let xp=0;const gainXp=v=>xp+=v;
    const button={classList:{toggle(){}},addEventListener(){}},$=()=>button;
    const toast=t=>messages.push(t),save=()=>saves++,refreshHud=()=>{};
    const openMenu=(build,opts={})=>{menuBuild=build;homeworkView=!!opts.homework;};
    const closeMenu=()=>{menuBuild=null;homeworkView=false;};
    const closeBigMap=()=>{},missing=()=>null,teleport=()=>true;
    const standUp=()=>{Object.assign(player,foot.seat.back);foot.seat=null;};
    const sitDown=(spot)=>{foot.seat={y:spot.y,back:{...player}};Object.assign(player,spot);};
    const setLeading=(v)=>foot.leading=v,showMountButton=()=>{},mountUp=()=>{foot=null;};
    const courses={active:null,cancel(){}},homestead=S.home?home:null,toOwnStall=()=>{};
    const addStat=(k,v)=>S.stats[k]+=v,feed=v=>addStat('food',v),mealPercent=v=>v,traits=()=>null;
    let kitchen=null;const DISHES={},EAT_TIME=4,steadHere=()=>homestead,homeDoor=()=>homestead?.doorAt(player.x,player.n)??null,cookMenu=()=>{},useHomeDoor=()=>{};
    ${homeCode}
    ${section}
    ${payCode}
    ${careCode}
    return {get foot(){return foot},dismount(at){foot={x:player.x,n:player.n,h:0,seat:null};Object.assign(player,at);},player,schoolAction,homeworkMenu,homeworkGuard,pay,stableMenu,snackItems,guardCare,
      travelToSchool,travelHomeToStudy,homeAction,menu:()=>menuBuild?.(),closeMenu,get xp(){return xp},get saves(){return saves},messages};
  `);
  return init(s,world,schoolInteraction,document,SUBJECTS,dailySubjects,drawHomework,normalizeHomework,advanceHomework,homeworkLocked,homeworkProgress,beginHomework,answerHomework,kioskWaterOption,parkCareOptions,home);
}
const state=()=>({homework:normalizeHomework(null),coins:12,stats:{food:30,water:20,clean:20,energy:40,mood:50}});
test('actual school menu requires a desk, ties and unties at correct school, records only one answer per button and unlocks after 20',()=>{
  const s=state(), app=harness(s);
  app.homeworkMenu();assert.ok(app.menu().items.slice(0,3).every(i=>i.disabled));
  app.closeMenu();app.schoolAction().run();assert.equal(app.foot.tiedSchool,'a');
  Object.assign(app.player,{x:13,n:1});app.schoolAction().run();
  assert.ok(app.foot.seat?.school==='a');assert.ok(app.menu().items.slice(0,3).every(i=>!i.disabled));
  app.menu().items[0].run();const id=dailySubjects(s.homework)[0],a=s.homework.subjects[id];
  const first=app.menu().items[a.questions[0].correct].run;
  first();first();assert.equal(a.index,1);assert.equal(s.coins,14);assert.equal(app.xp,1);
  // A stale clicked button safely exits to subject selection.
  app.homeworkMenu();app.menu().items[0].run();
  for(let i=1;i<20;i++)app.menu().items[a.questions[i].correct].run();
  assert.equal(s.coins,52);assert.equal(app.xp,30);assert.equal(homeworkProgress(s.homework),1);assert.equal(app.homeworkGuard(),true);
  assert.equal(app.pay(3),true);assert.equal(s.coins,49);
  app.homeworkMenu();assert.equal(app.menu().items[0].disabled,true);
  app.menu().items.find(i=>i.label==='Nouse pulpetista').run();
  Object.assign(app.player,school.hitch);app.schoolAction().run();assert.equal(app.foot.tiedSchool,null);
});
test('paid and free care are blocked even if menu callbacks predate the next hourly lock',()=>{
  const s=state(),app=harness(s);
  assert.equal(app.pay(0),false);assert.equal(app.pay(3),false);
  app.snackItems()[1].run();assert.equal(s.stats.water,20);
  app.stableMenu({type:'homestable',name:'Koti'});assert.equal(app.menu(),undefined);
  const id=dailySubjects(s.homework)[0],a=beginHomework(s.homework,id,drawHomework);for(let i=0;i<20;i++)answerHomework(s.homework,id,s.homework.day,i,a.questions[i].correct,s.coins);
  assert.equal(app.homeworkGuard(),true);app.stableMenu({type:'homestable',name:'Koti'});
  const cached=app.menu().items.find(i=>i.label==='Juota').run;
  s.homework.due=2;cached();assert.equal(s.stats.water,20);
  const clean=app.guardCare(parkCareOptions({addStat:(k,v)=>s.stats[k]+=v,toast:()=>{},save:()=>{},refreshHud:()=>{}}))[1];
  clean.run();assert.equal(s.stats.clean,20);assert.equal(s.coins,12);
});
test('free school travel works at zero balance and energy without restoring stats',()=>{
  const s=state(),app=harness(s);s.coins=0;s.stats.energy=0;
  assert.equal(app.travelToSchool(school),true);
  assert.equal(s.coins,0);assert.equal(s.stats.energy,0);assert.equal(s.stats.water,20);
  assert.equal(app.player.x,school.hitch.x);assert.equal(app.player.n,school.hitch.n);assert.equal(app.foot,null);
});

test('homework can be done at the own kitchen table, and the lock allows a free trip home',()=>{
  const s=state();s.coins=0;s.home={x:50,n:50,sx:70,sn:50};const app=harness(s);
  app.homeworkMenu();
  const trip=app.menu().items.find(i=>i.label==='🏠 Koti');assert.equal(trip.note,'Ilmainen kotimatka');
  assert.equal(trip.run(),true);assert.equal(s.coins,0);assert.equal(app.player.n,40);
  app.dismount({x:51,n:50});assert.equal(app.homeAction().label,'Mene ulos');
  app.homeworkMenu();assert.ok(app.menu().items.slice(0,3).every(i=>i.disabled),'needs the table');app.closeMenu();
  app.dismount({x:52.5,n:50});assert.match(app.homeAction().label,/läksyjä/);app.homeAction().run();
  const id=dailySubjects(s.homework)[0];app.menu().items[0].run();const a=s.homework.subjects[id];
  for(let i=0;i<20;i++)app.menu().items[a.questions[i].correct].run();
  assert.equal(homeworkProgress(s.homework),1);assert.equal(s.coins,40);assert.equal(app.homeworkGuard(),true);
  app.homeAction().run();app.menu().items.find(i=>i.label==='Nouse pöydästä').run();assert.equal(app.foot.seat,null);
});
test('sitting on the sofa does not count as a homework desk',()=>{
  const s=state();s.home={x:50,n:50,sx:70,sn:50};const app=harness(s);
  app.dismount({x:51,n:50});app.foot.seat={y:.6,back:{x:51,n:50}};
  app.homeworkMenu();assert.ok(app.menu().items.slice(0,3).every(i=>i.disabled));
});
