import * as T from 'three';
import {houses,home,routes,rescue,reward} from './monkeys.mjs';

const ball=new T.SphereGeometry(1,12,9), cube=new T.BoxGeometry(), paints=new Map();
function part(g,color,x,y,z,w,h,d,geo=ball){
  if(!paints.has(color)) paints.set(color,new T.MeshStandardMaterial({color,roughness:.82}));
  const m=new T.Mesh(geo,paints.get(color));
  m.position.set(x,y,z); m.scale.set(w,h,d); g.add(m);
  return m;
}
const block=(...args)=>part(...args,cube);
const dark=0x251d21, cream=0xffdfaa, wood=0x71442d, frame=0x214942;
const MONKEY=.55;                                      // karkulaisen koko: selvästi ratsastajaa pienempi
function animal(kind){
  const g=new T.Group(), fur=[wood,0xcd3632,0xee8b2f,0x684333,0x243546,0xfff6dc][kind];
  const monkey=kind===0,bird=kind===1||kind===4,panda=kind===5;
  const limbs=[];
  part(g,fur,0,.49,0,.32,.39,.29);
  part(g,bird?0xffebce:cream,0,.49,.136,.24,.31,.17);
  part(g,fur,0,.96,.04,.36,.33,.32);
  for(const s of [-1,1]){
    if(!bird){
      part(g,panda?dark:fur,s*(monkey?.34:.24),monkey?.99:1.21,.04,.133,.14,.085);
      part(g,monkey?0xf9aa83:cream,s*(monkey?.34:.24),monkey?.99:1.21,.096,.082,.09,.04);
    }
    if(monkey||panda) part(g,panda?dark:cream,s*.124,.985,.294,.15,.17,.074);
    part(g,dark,s*.125,1,.36,.048,.061,.038);
    part(g,0xffffff,s*.125-.014,1.022,.395,.013,.013,.009);
    const arm=part(g,bird?0x17507a:panda?dark:fur,s*.31,.53,0,.095,.25,.115);
    arm.rotation.z=s*.28;
    const foot=part(g,bird?0xffac27:dark,s*.15,.115,.065,.115,.116,.174);
    limbs.push({arm,foot,s});
    if(kind===2) for(let j=0;j<3;j++)
      part(g,dark,s*(.29-j*.018),.98-j*.065,.21,.085,.018,.046).rotation.z=s*.24;
  }
  if(bird) part(g,0xffaa23,0,.881,.38,.115,.095,.17).rotation.x=.42;
  else {
    part(g,cream,0,.84,.326,.202,.131,.099);
    part(g,dark,0,.87,.42,.065,.038,.03);
  }
  if(monkey){
    const curve=new T.CatmullRomCurve3([[0,.33,-.18],[0,.3,-.56],[.19,.67,-.68],[.31,.78,-.56],[.31,.67,-.48]].map(p=>new T.Vector3(...p)));
    g.add(new T.Mesh(new T.TubeGeometry(curve,16,.041,6,false),paints.get(wood)));
  }
  return {g,run(t){
    for(const {arm,foot,s} of limbs){
      arm.rotation.x=s*Math.sin(t)*.95;
      foot.position.z=.06-s*Math.sin(t)*.16;
    }
  }};
}

function exhibit(scene,world,label,[x,n,name],kind){
  const g=new T.Group();
  scene.add(g);
  const y=Math.max(...[-4,0,4].flatMap(a=>[-3,0,3].map(b=>world.heightAt(x+a,n+b))))+.1;
  g.position.set(x,y,-n);
  world.addBlockers([[x-4,n-3,x+4,n+3,0]]);
  block(g,0x787263,0,-.62,0,8,1.24,6);
  block(g,kind===4?0x7bb5c2:0xb89c68,0,.04,0,8,.08,6);
  block(g,frame,0,3.8,0,8.5,.28,6.45);
  const pane=new T.MeshStandardMaterial({color:0x91e5ef,transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide});
  for(const s of [-1,1]){
    for(const a of [-1,1])block(g,wood,s*3.89,1.84,a*2.9,.23,3.68,.22);
    block(g,frame,0,.19,s*2.94,8,.22,.12);
    block(g,frame,s*3.94,.19,0,.12,.22,6);
    block(g,frame,s*3.94,1.95,0,.05,3.4,5.8).material=pane;
    const door=kind===0&&s===1;
    block(g,frame,door?-1.1:0,1.95,s*2.94,door?5.6:7.8,3.4,.05).material=pane;
    part(g,0x827c6f,s*2.6,.24,-1.7,.93,.52,.73);
    if(kind!==4){
      block(g,wood,s*2.9,1.25,-2,.22,2.4,.22);
      part(g,0x509256,s*2.9,2.55,-2,.92,.78,.85);
      part(g,0x82b95a,s*2.3,2.15,-2,.64,.59,.65);
    }
  }
  const sign=label(name); sign.position.y=4.62;sign.scale.set(6,1.31,1);g.add(sign);
  let gate;
  if(!kind){
    gate=new T.Group();g.add(gate);gate.position.set(3.8,0,2.98);
    for(let i=0;i<8;i++)block(gate,wood,-.14-i*.26,1.83,0,.14,3.6,.13);
    for(const h of [.48,3.08])block(gate,frame,-1.05,h,0,2.1,.18,.17);
    block(gate,0xffcc4a,-1.85,1.4,.12,.23,.22,.15);
  }
  const resident=animal(kind).g;g.add(resident);
  resident.scale.setScalar([.72,1.04,1.61,1.85,1.26,1.61][kind]);
  resident.position.y=.09;
  if(kind===1)block(g,wood,0,.53,0,3,1,.48);
  return {x,n,y,name,draw(p,t,done){
    g.visible=Math.abs(p.x-x)<215&&Math.abs(p.n-n)<215;
    if(!g.visible)return;
    if(gate)gate.rotation.y=done?0:-1.38;
    resident.position.x=Math.sin(t*.56+kind)*.82;
    resident.position.y=(kind===1?1.05:.09)+.035*Math.abs(Math.sin(t*3));
    resident.rotation.y=Math.atan2(p.x-x-resident.position.x,n-p.n);
  }};
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n);
export function createZoo(scene,world,visit,state,label){
  const quest=rescue(state), exhibits=houses.map((p,i)=>exhibit(scene,world,label,p,i));
  const free=world.flora.free;
  world.flora.free=(x,n,r=0)=>free(x,n,r)&&(x> -3400||x< -3900||
    !houses.some(([a,b])=>Math.abs(x-a)<6+r&&Math.abs(n-b)<6+r));
  const runners=routes.map(([x,n],id)=>{
    const {g,run}=animal(0);g.scale.setScalar(MONKEY);scene.add(g);g.visible=false;
    const marker=label('Karkulainen');marker.scale.set(3.6/MONKEY,.79/MONKEY,1);marker.position.y=1.35/MONKEY;g.add(marker);
    return {x,n,id,g,run};
  });
  const pack=animal(0).g;pack.scale.setScalar(.36);pack.rotation.y=Math.PI;
  pack.position.set(0,1.83,-.25);
  block(pack,0x246e71,0,.29,0,.92,.61,.8);
  block(pack,0xf5b544,0,.48,.42,.84,.08,.04);
  let time=0, viewing=null, lastActor=null;
  function windowAt(p){
    return exhibits.find(h=>Math.abs(p.x-h.x)<3.9 && Math.abs(p.n-h.n)<6.6);
  }
  function target(p){
    if(!visit.hasAccess(state)||!visit.contains(p.x,p.n))return null;
    if(quest.carrying)return home;
    let best=null;
    for(const r of runners)if(quest.free(r.id)&&(!best||distance(p,r)<distance(p,best)))best=r;
    return best;
  }
  return {
    quest,target,
    view(camera,p){
      if(!viewing)return;
      if(distance(p,viewing.at)>.55){viewing=null;return;}
      const {x,n,y}=viewing.house;
      camera.position.set(x,y+1.6,-n+Math.sign(n-p.n)*3.25);
      camera.lookAt(x,y+1.18,-n);
    },
    action(p){
      if(!visit.hasAccess(state)||!visit.contains(p.x,p.n))return null;
      if(viewing)return {label:'Lopeta katselu',run:()=>{viewing=null;}};
      const house=windowAt(p);
      if(house && !(house===exhibits[0]&&quest.carrying&&distance(p,home)<=3.8))
        return {label:'Katso lasin läpi · '+house.name,run:()=>{viewing={house,at:{x:p.x,n:p.n}};}};
      const goal=target(p);
      if(!goal||distance(p,goal)>3.8)return null;
      return goal===home?{label:'Palauta apina · +100 €',run:()=>quest.deliver()&&
        (quest.count===routes.length?'Kaikki 15 kotona! Ovi lukittu · +100 €':'Apina kotona · +'+reward+' € · '+quest.count+'/15')}:
        {label:'Nosta apina selkään',run:()=>quest.catch(goal.id)&&'Vie apina Apinatarhan ovelle. Seuraa keltaista viivaa.'};
    },
    update(dt,p,actor){
      time+=dt;
      if(quest.carrying){
        if(!pack.parent||actor!==lastActor) actor.getObjectByName('Ratsastaja')?.add(pack);
        lastActor=actor;
      }else pack.removeFromParent();
      for(const house of exhibits)house.draw(p,time,quest.count===routes.length);
      for(const r of runners){
        const phase=time*(.28+.025*(r.id%5))+r.id;
        r.x=routes[r.id][0]+10*Math.sin(phase);
        r.g.visible=quest.free(r.id)&&distance(p,r)<95;
        if(!r.g.visible)continue;
        const t=phase*29;
        r.g.position.set(r.x,Math.max(world.heightAt(r.x,r.n),world.roadHeightAt(r.x,r.n))+.04+.075*Math.abs(Math.sin(t)),-r.n);
        r.g.rotation.y=Math.cos(phase)>0?Math.PI/2:-Math.PI/2;
        r.run(t);
      }
    },
  };
}
