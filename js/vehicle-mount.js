import * as T from 'three';
import { BREEDS, decodeLook, DEFAULT_LOOK } from './horse.js';
import { riderModel } from './lumi-model.js';
import { riderColors } from './rider.mjs';
import { createPetSaddlebag, normalizeTack, PAD_COLORS } from './horse-tack.mjs';
import { VEHICLES } from './vehicle-mode.mjs';

const vec=(x,y,z)=>new T.Vector3(x,y,z);
const UP=vec(0,1,0);
// This is only a replacement model for the existing horse API. It does not
// handle movement, speed, collisions, resources, tasks, saves or the network.
export function createVehicleMount(id,options={}) {
  const spec=VEHICLES[id];if(!spec)throw new Error('Tuntematon ajoneuvo');
  const breed=BREEDS[decodeLook(options.look??DEFAULT_LOOK).breed], riderScale=breed.riderK;
  const group=new T.Group();group.name=spec.label;group.scale.setScalar(breed.scale);
  // Preserve the outer scale read by the world collision and ground solver.
  // Vehicle wheelbase is expressed in metres inside that existing wrapper.
  const frame=new T.Group();frame.scale.setScalar(1/breed.scale);group.add(frame);
  const rig=new T.Group();frame.add(rig);
  const body=new T.Group();body.position.set(0,.15,0);body.scale.setScalar(.52);rig.add(body);
  const mats=[];
  const material=(color,metalness=0,roughness=.7,emissive=null)=>{
    const m=new T.MeshStandardMaterial({color,metalness,roughness,...(emissive?{emissive,emissiveIntensity:1.6}:{})});
    mats.push(m);return m;
  };
  const paint=material(options.coat||'#d75b31',.24,.38);
  const dark=material('#273239'),rubber=material('#152125'),steel=material('#a9b5b6',.72,.35);
  const frontLight=material('#fff3bc',.15,.42,'#ffe9ac'),tailLight=material('#e83d37',0,.4,'#ff2929');
  const mesh=(p,g,m,x=0,y=0,z=0)=>{const a=new T.Mesh(g,m);a.position.set(x,y,z);a.castShadow=true;p.add(a);return a;};
  const box=(p,w,h,d,m,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
  const ell=(p,x,y,z,rx,ry,rz,m)=>{const a=mesh(p,new T.SphereGeometry(1,14,9),m,x,y,z);a.scale.set(rx,ry,rz);return a;};
  const fit=(m,a,b)=>{
    const d=b.clone().sub(a);m.position.copy(a).lerp(b,.5);m.scale.y=Math.max(.001,d.length());m.quaternion.setFromUnitVectors(UP,d.normalize());return m;
  };
  const bar=(p,a,b,r,m,r2=r)=>fit(mesh(p,new T.CylinderGeometry(r2,r,1,12),m),vec(...a),vec(...b));
  const {radius:r,front,rear}=spec;const scooter=id==='scooter';
  const steering=new T.Group();steering.position.set(0,r,front);rig.add(steering);
  function wheel(p,z,wide){
    const w=new T.Group();w.position.z=z;p.add(w);
    const tire=mesh(w,new T.TorusGeometry(r*.87,r*.13,10,36),rubber);tire.rotation.y=Math.PI/2;tire.scale.z=wide;
    const ring=mesh(w,new T.TorusGeometry(r*.70,r*.035,8,36),steel);ring.rotation.y=Math.PI/2;
    for(let i=0;i<12;i++){const a=i*Math.PI/6;bar(w,[0,0,0],[0,r*.71*Math.sin(a),r*.71*Math.cos(a)],.006,steel);}
    const hub=mesh(w,new T.CylinderGeometry(r*.21,r*.21,.13,14),dark);hub.rotation.z=Math.PI/2;
    return w;
  }
  const rearAxle=new T.Group();rearAxle.position.y=r;rig.add(rearAxle);
  const backWheel=wheel(rearAxle,rear,scooter?1.5:1.17),frontWheel=wheel(steering,0,scooter?1.5:1.12);
  backWheel.name='Takapyörä';frontWheel.name='Etupyörä';
  const seatZ=scooter?-.12:-.25, seatY=scooter?.25:id==='bmx'?.94:1.03, crankY=r+.13, crankZ=-.10;
  const hipY=scooter?seatY+.83*riderScale:seatY+.09*riderScale, hipZ=seatZ;
  const barY=scooter?1.16:id==='bmx'?1.11:1.15;
  const barZ=scooter?front-.12:front-.23, handleWidth=scooter?.32:.29;
  let crank=null;
  if(scooter){
    box(rig,.29,.12,.87,dark,0,.19,-.02);box(rig,.27,.055,.82,paint,0,.145,-.02);
    bar(steering,[0,0,0],[0,barY-r,barZ-front],.036,paint);bar(rig,[0,r,rear],[0,.19,-.30],.063,paint);
    ell(rig,0,r+.12,rear,.13,.06,.19,dark);
  }else{
    bar(rig,[0,r,rear],[0,crankY,crankZ],.044,paint);bar(rig,[0,crankY,crankZ],[0,seatY-.05,seatZ],.047,paint);
    bar(rig,[0,r,rear],[0,seatY-.09,seatZ],.039,paint);bar(rig,[0,crankY,crankZ],[0,r+.48,front-.16],.055,paint);
    bar(rig,[0,seatY-.09,seatZ],[0,r+.48,front-.16],.038,paint);
    for(const s of [-1,1])bar(steering,[s*.05,0,0],[s*.035,.48,-.16],.032,steel);
    bar(steering,[0,.48,-.16],[0,barY-r,barZ-front],.034,paint);bar(rig,[0,seatY-.17,seatZ],[0,seatY,seatZ],.026,steel);
    ell(rig,0,seatY,seatZ,.115,.045,.18,dark);
    box(rig,.13,.12,.32,dark,0,crankY+.20,.06);ell(rig,0,crankY,crankZ,.12,.11,.11,dark);
    crank=new T.Group();crank.position.set(0,crankY,crankZ);rig.add(crank);
    for(const s of [-1,1]){
      bar(crank,[s*.07,0,0],[s*.15,s*.14,0],.024,steel);
      box(crank,.15,.036,.13,dark,s*.19,s*.14,0);
    }
  }
  bar(steering,[-handleWidth,barY-r,barZ-front],[handleWidth,barY-r,barZ-front],.024,steel);
  for(const s of [-1,1])bar(steering,[s*(handleWidth-.09),barY-r,barZ-front],[s*(handleWidth+.02),barY-r,barZ-front],.036,dark);
  box(steering,.11,.085,.075,frontLight,0,barY-r-.08,.035);
  box(rig,.12,.065,.065,tailLight,0,r+.15,rear-.16);
  // Keep the existing avatar's face, hair, helmet, body and wardrobe.
  const rider=new T.Group();rider.name='Ajaja';rig.add(rider);
  const look=options.riderLook,colors=riderColors(look||{}),upper=riderModel(options,true);
  const torso=new T.Group();torso.position.set(0,hipY,hipZ);torso.rotation.x=scooter?.05:.45;rider.add(torso);
  upper.mesh.scale.setScalar(riderScale/1.56);upper.mesh.position.y=-1.94*riderScale/1.56;torso.add(upper.mesh);
  const shirt=material(upper.shirt), skin=material(upper.skin), trousers=material(upper.pants), boot=material(colors.boots||'#252e33');
  const protect=material('#243039',0,.65);
  const arms=[],legs=[];
  for(const s of [-1,1]){
    const aa=mesh(rider,new T.CylinderGeometry(.062*riderScale,.067*riderScale,1,12),shirt);
    const ab=mesh(rider,new T.CylinderGeometry(.048*riderScale,.057*riderScale,1,12),skin);
    const hand=ell(rider,0,0,0,.055*riderScale,.048*riderScale,.06*riderScale,skin);
    const elbowPad=ell(rider,0,0,0,.068,.065,.073,protect);
    arms.push({s,aa,ab,hand,elbowPad});
    const thigh=mesh(rider,new T.CylinderGeometry(.088*riderScale,.10*riderScale,1,12),trousers);
    const shin=mesh(rider,new T.CylinderGeometry(.065*riderScale,.075*riderScale,1,12),trousers);
    const shoe=ell(rider,0,0,0,.075*riderScale,.06*riderScale,.134*riderScale,boot);
    const kneePad=ell(rider,0,0,0,.087,.08,.094,protect);
    legs.push({s,thigh,shin,shoe,kneePad});
  }
  const handPoint=(s)=>vec(s*handleWidth,barY-r,barZ-front).applyEuler(steering.rotation).add(steering.position);
  function pose(a){
    for(const {s,aa,ab,hand,elbowPad} of arms){
      const shoulder=vec(s*.15*upper.sw*riderScale,.40*riderScale,0).applyEuler(torso.rotation).add(torso.position);
      const h=handPoint(s), elbow=shoulder.clone().lerp(h,.48);elbow.x+=s*.075;elbow.y-=.10;
      fit(aa,shoulder,elbow);fit(ab,elbow,h);hand.position.copy(h);elbowPad.position.copy(elbow);
    }
    for(const {s,thigh,shin,shoe,kneePad} of legs){
      const hip=vec(s*.105*riderScale,hipY,hipZ);
      const foot=scooter?vec(s*.08,.31,s>0?.19:-.25):vec(s*.19,crankY+s*.14*Math.cos(a),crankZ+s*.14*Math.sin(a));
      const knee=hip.clone().lerp(foot,.49);knee.z+=(scooter?.10:.20)*riderScale;
      fit(thigh,hip,knee);fit(shin,knee,foot);shoe.position.copy(foot).add(vec(0,.015,.04));kneePad.position.copy(knee);
    }
  }
  let mounted=options.withRider!==false,tack=normalizeTack(options.tack),carrier=null,phase=0,special=0,action='Lepo',lastHeading=null;
  const pad=box(rig,.22,.043,.35,material(PAD_COLORS[tack.pad]),0,seatY-.018,seatZ);
  function setTack(next,mountedState=mounted){
    tack=normalizeTack(next);mounted=!!mountedState;rider.visible=mounted;pad.material.color.set(PAD_COLORS[tack.pad]);pad.visible=!scooter&&tack.pad!=='none';
    if(tack.saddlebag&&!carrier){
      carrier=createPetSaddlebag(colors.saddle||'#613622');carrier.group.position.set(0,Math.max(r+.26,seatY-.03),rear-.15);
      carrier.group.scale.setScalar(.85);rig.add(carrier.group);
      box(rig,.39,.042,.46,steel,0,carrier.group.position.y-.035,rear-.15);
    }
    if(carrier)carrier.group.visible=mounted&&tack.saddlebag;
  }
  setTack(tack,mounted);pose(0);
  const ring=vec(0,barY-r,barZ-front);
  return {
    group,body,breed:breed.name,vehicle:id,
    setRider(on){setTack(tack,on);},
    setTack,
    play(name){if(name==='Pystyyn'){special=.8;}},
    animate(speed,dt,air=0,vy=0,ground=null){
      phase+=speed*dt/r;backWheel.rotation.x=frontWheel.rotation.x=phase;
      const heading=group.rotation.y;
      const turn=lastHeading===null||dt<=0?0:Math.atan2(Math.sin(heading-lastHeading),Math.cos(heading-lastHeading))/dt;
      lastHeading=heading;
      steering.rotation.y+=(T.MathUtils.clamp(turn*.19,-.38,.38)-steering.rotation.y)*Math.min(1,dt*12);
      rig.rotation.z+=(T.MathUtils.clamp(-turn*Math.abs(speed)*.018,-.22,.22)-rig.rotation.z)*Math.min(1,dt*8);
      if(crank)crank.rotation.x=phase*.52;
      pose(crank?.rotation.x||0);
      special=Math.max(0,special-dt);
      const roadPitch=ground&& !air ? -Math.atan2((ground(0,front/breed.scale)||0)-(ground(0,rear/breed.scale)||0),front-rear):0;
      const wheelie=special>0?-.24*Math.sin(special/.8*Math.PI):0;
      rig.rotation.x=air?T.MathUtils.clamp(-vy*.035,-.23,.23):T.MathUtils.clamp(roadPitch,-.26,.26)+wheelie;
      action=air?'Estehyppy':special?'Pystyyn':Math.abs(speed)>.4?'Ajo':'Lepo';
      return air?15:0;
    },
    petCarrier(){return mounted&&carrier?.group.visible?carrier.anchor:null;},
    petAnchor(out){const anchor=this.petCarrier();return anchor?anchor.getWorldPosition(out):null;},
    leadRing(out){return steering.localToWorld(out.copy(ring));},
    hoofSpot(i){return [i%2?.13:-.13,i<2?front:rear];},
    get bodyCenter(){return r+.10;},
    get riderFocus(){return hipY+.86*riderScale;},
    get action(){return action;},
    dispose(){group.traverse(o=>o.geometry?.dispose());mats.forEach(m=>m.dispose());carrier?.dispose();},
  };
}
