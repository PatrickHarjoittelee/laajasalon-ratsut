import * as T from 'three';
import data from '../assets/lumi.mjs';
import { BREEDS, MANES, DEFAULT_LOOK, decodeLook } from './horse.js';
import { gaitAt, traitsOf } from './breed-traits.mjs';
import { material, bytes, proportions, horseSurface, horseLegGear, riderModel } from './lumi-model.js';
import { strideTable, strideAt, isStride, hoofAt, crossed, strideDrop, legAngles } from './horse-stride.mjs';
import { createReins } from './horse-reins.mjs';
import { riderColors } from './rider.mjs';
import { createPetSaddlebag, normalizeTack } from './horse-tack.mjs';
import { rosetteMesh } from './experience-gear.mjs';
export * from './horse.js';
export { createWalker } from './lumi-model.js';

const stride=data.bones.length*7;
const clips=Object.fromEntries(Object.entries(data.clips).map(([name,s])=>{
  const frames=new Int16Array(bytes(s).buffer);
  return [name,{ frames, duration:(frames.length/stride-1)/25 }];
}));
const gaits={walk:'Kaynti',trot:'Ravi',canter:'Laukka',gallop:'Kiitolaukka'};
const strides=strideTable(data.bones,clips);
const clamp=T.MathUtils.clamp;
const bit=new T.Vector3(),hand=new T.Vector3(),foot=new T.Vector3(),offset=new T.Vector3();
const local=new T.Matrix4(),inv=new T.Matrix4(),q=new T.Quaternion(),euler=new T.Euler();
const ids=['F-1','F1','H-1','H1'];
const hoof=new T.CylinderGeometry(.055,.105,.174,12);
const feathers=new T.MeshLambertMaterial({vertexColors:true});

export function createHorse(options={}) {
  const {coat='#8b5a2b',look=DEFAULT_LOOK,mane,withRider=true,riderLook}=options;
  const L=decodeLook(look), B=BREEDS[L.breed], [width,height,length]=proportions[L.breed];
  const tack=options.riderColor?.saddle || (riderLook?riderColors(riderLook).saddle:options.saddle) || '#613622';
  const group=new T.Group(),model=new T.Group();
  group.name=B.name;group.scale.setScalar(B.scale);group.add(model);
  model.scale.set(width,height,length);
  const bones=data.bones.map(([name])=>{ const b=new T.Bone();b.name=name;return b; });
  const rig=Object.fromEntries(bones.map(b=>[b.name,b]));
  const rest=data.bones.map(([,parent,x,y,z],i)=>{
    const point=new T.Vector3(x,y,z);
    if(parent>=0) point.sub(new T.Vector3().fromArray(data.bones[parent],2));
    (bones[parent] || model).add(bones[i]);bones[i].position.copy(point);
    return point;
  });
  const gear={ears:options.gear?.ears};
  let tackLook=normalizeTack(options.tack), mounted=withRider;
  // Rider-free NPCs remain bare; only custom tack-equipped horses allocate a bag.
  const visibleBlanket=()=>!mounted?tackLook.blanket:'none';
  let appliedPad=tackLook.pad,appliedBlanket=visibleBlanket();
  const mesh=new T.SkinnedMesh(horseSurface(B,L,coat,mane||MANES[L.mane],tack,withRider||!!options.tack,{...gear,pad:appliedPad,blanket:appliedBlanket}),material);
  mesh.name='Lumi • '+B.name;mesh.castShadow=true;
  model.add(mesh);
  group.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(bones));
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1.42,0),2.65);
  const body=new T.Group();body.position.y=-1.36;rig.Body.add(body);
  if(options.gear?.rosette==='gold') {const r=rosetteMesh(material);r.position.set(.142,.075,.20);rig.Head.add(r);}
  let carrier=null;
  function updateTack() {
    const blanket=visibleBlanket();
    if(tackLook.pad!==appliedPad||blanket!==appliedBlanket) {
      const old=mesh.geometry;
      mesh.geometry=horseSurface(B,L,coat,mane||MANES[L.mane],tack,withRider||!!options.tack,{...gear,pad:tackLook.pad,blanket});
      old.dispose();appliedPad=tackLook.pad;appliedBlanket=blanket;
    }
    if(tackLook.saddlebag&&!carrier) {carrier=createPetSaddlebag(tack);rig.Body.add(carrier.group);}
    if(carrier)carrier.group.visible=tackLook.saddlebag&&blanket==='none';
  }
  function setTack(next,mountedState=mounted) {
    tackLook=normalizeTack(next);mounted=!!mountedState;updateTack();
  }
  updateTack();
  const ankles=ids.map(id=>rig[id+'2']);
  if(['boots','wraps'].includes(options.gear?.legs)) for(const id of ids) {
    const at=new T.Vector3().fromArray(data.bones.find(([name])=>name===id+'1'),2);
    rig[id+'1'].add(horseLegGear(options.gear.legs,Math.sign(at.x),at,B.lw));
  }
  const hoofPoint=new T.Vector3();
  const legs=ids.map((id,i)=>{
    const joints=[0,1,2].map(k=>rig[id+k]),at=joints.map(b=>rest[bones.indexOf(b)]);
    return {joints,at,upper:-at[1].y,lower:-at[2].y,knee:i<2?1:-1,slip:[0,0,0],goal:[0,0,0]};
  });
  // Where a hoof is now in model space, so a new gait can start from it.
  const pitchOf=b=>2*Math.atan2(b.quaternion.x,b.quaternion.w);
  function hoofNow(leg) {
    local.multiplyMatrices(inv,leg.joints[2].matrixWorld);
    return [local.elements[14],local.elements[13],leg.joints.reduce((a,b)=>a+pitchOf(b),pitchOf(rig.Body))];
  }
  if (B.feather) for (const ankle of ankles) {
    const geo=hoof.clone(),pos=geo.attributes.position,arr=[],c=new T.Color(coat).multiplyScalar(.42);
    for(let i=0;i<pos.count;i++) {
      const t=pos.getY(i);
      if(t<0) pos.setY(i,t+.013*Math.sin(i*3.2));
      arr.push(c.r,c.g,c.b);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(arr,3));
    const hair=new T.Mesh(geo,feathers);
    hair.name='Vuohiskarvat';hair.position.set(0,.01,.014);
    hair.scale.setScalar(B.feather===2?1.12:.82);ankle.add(hair);
  }
  let rider,reins;
  if (withRider) {
    rider=riderModel(options);
    rider.group.position.y=-1.76;rider.legs.position.y=-1.68;
    const fit=B.riderK/B.scale;
    // Keep the seat and boots fitted to the barrel. Compensate for pony
    // proportions at the hip, so shoulders don't widen with the horse.
    rig.Rider.scale.set(1,fit/height,fit/length);
    rider.group.scale.x=fit/width;
    rig.Seat.add(rider.group);rig.Rider.add(rider.legs);
    reins=createReins();model.add(reins.mesh);
  }
  function setRider(on) {
    mounted=!!on;updateTack();
    if (!rider) return;
    rider.group.visible=rider.legs.visible=reins.mesh.visible=mounted;
  }
  let current='',clock=0,age=0,idle=0,special='',launch=0;
  function play(name) {
    if (!['Ravistelu','Laidunnus','Pystyyn'].includes(name)) return;
    special=name;clock=age=idle=0;
  }
  function animate(speed,dt,air=0,vy=0,ground=null) {
    const sp=Math.abs(speed), moving=sp>=.4;
    if (moving || air) { special='';idle=0; }
    else if (!special && (idle+=dt)>9) play(rider?.group.visible?'Ravistelu':'Laidunnus');
    if (special && clock>=clips[special].duration) {special='';idle=0;}
    const name=air?'Estehyppy':moving?gaits[gaitAt(speed,traitsOf(L.breed))]:special||'Lepo';
    const {frames,duration}=clips[name];
    const gait=isStride(name)?strideAt(name,sp/(B.scale*length),B.scale*height):null;
    const before=clock/duration;
    let settle=null;
    if (name!==current) {
      if (gait) {
        model.updateWorldMatrix(true,true);inv.copy(model.matrixWorld).invert();
        settle=legs.map(hoofNow);
      }
      if (air) launch=clamp(vy+22*dt,6.2,8.8);
      clock=0;age=0;current=name;
    }
    if (air) {
      // The game owns vertical travel. Sample just the airborne part by vy.
      clock=duration*(.495-.24*clamp(vy/launch,-1,1));
    } else {
      clock+=dt*Math.sign(speed||1)*(gait?gait.tempo*duration:1);
    }
    const phase=air||special?clamp(clock,0,duration-.00001):T.MathUtils.euclideanModulo(clock,duration);
    const frame=phase*25, f=Math.floor(frame), t=frame-f;
    const blend=!age&&!dt?1:1-Math.exp(-dt*(air?30:19));
    age+=dt;
    const sample=k=>(frames[k]+(frames[k+stride]-frames[k])*t)*.0001;
    for(let i=0;i<bones.length;i++) {
      const b=bones[i],k=f*stride+i*7;
      q.setFromEuler(euler.set(sample(k),sample(k+1),sample(k+2)));
      offset.set(sample(k+3),air && b===rig.Body?0:sample(k+4),sample(k+5)).add(rest[i]);
      if (gait && b===rig.Body) offset.y-=strideDrop(gait.reach);
      b.position.lerp(offset,blend);b.quaternion.slerp(q,blend);
      if (b===rig.Body) b.scale.x+=(1+sample(k+6)-b.scale.x)*blend;
    }
    if (gait) for(const [i,leg] of legs.entries()) {
      const {joints,at,goal,slip}=leg;
      hoofAt(strides[name][i],clock/duration,gait,goal);
      for(let k=0;k<3;k++) {
        slip[k]=settle?settle[i][k]-goal[k]:slip[k]*Math.exp(-dt*11);
        goal[k]+=slip[k];
      }
      // Solve in the body's frame: the hoof stays put while the body bounces.
      foot.set(0,goal[1],goal[0]).sub(rig.Body.position).applyQuaternion(q.copy(rig.Body.quaternion).invert());
      const a=legAngles(foot.y-at[0].y,foot.z-at[0].z,leg.upper,leg.lower,leg.knee);
      joints[0].position.copy(at[0]).z+=a.shift;
      joints[1].position.copy(at[1]).multiplyScalar(a.stretch);
      joints[0].rotation.set(a.hip,0,0);joints[1].rotation.set(a.bend,0,0);
      joints[2].rotation.set(goal[2]-pitchOf(rig.Body)-a.hip-a.bend,0,0);
      leg.stretch=a.stretch;
    }
    // Ground offsets are applied after sampling, never fed back into a clip.
    ankles.forEach((ankle,i)=>ankle.position.copy(rest[bones.indexOf(ankle)]).multiplyScalar(gait?legs[i].stretch:1));
    model.updateWorldMatrix(true,true);
    inv.copy(model.matrixWorld).invert();
    let lifted=0;
    for(let i=0;i<4;i++) {
      const ankle=ankles[i];
      local.multiplyMatrices(inv,ankle.matrixWorld);
      foot.set(0,-.195,.07).applyMatrix4(local);
      if ((air || foot.y>.015) && !(gait && crossed(strides[name][i],before,clock/duration))) lifted|=1<<i;
      if (ground && !air) {
        const rise=clamp(ground(foot.x*width,foot.z*length)/height,-.22,.22);
        if(Number.isFinite(rise) && rise) {
          local.multiplyMatrices(inv,ankle.parent.matrixWorld).invert();
          offset.set(0,rise,0).transformDirection(local).multiplyScalar(Math.abs(rise));
          ankle.position.add(offset);
          ankle.updateMatrixWorld(true);
        }
      }
    }
    if (reins?.mesh.visible) for(let i=0;i<2;i++) {
      const sign=i?1:-1;
      hand.set(sign*.126*rider.sw,1.918,.257).applyMatrix4(rider.group.matrixWorld).applyMatrix4(inv);
      bit.set(sign*.107,-.264,.4).applyMatrix4(rig.Head.matrixWorld).applyMatrix4(inv);
      reins.update(i,hand,bit);
    }
    return lifted;
  }
  animate(0,0);
  return { group,body,breed:B.name,animate,setRider,setTack,play,
    petCarrier(){return mounted&&carrier?.group.visible?carrier.anchor:null;},
    petAnchor(out){
      if(!mounted||!carrier?.group.visible)return null;
      carrier.anchor.updateWorldMatrix(true,false);return carrier.anchor.getWorldPosition(out);
    },
    get action(){return current;},
    leadRing(out){rig.Head.updateWorldMatrix(true,false);return rig.Head.localToWorld(out.set(0,-.264,.4));},
    // Kavion paikka askeleen kohdalla: sivulle ja eteen hevosen keskeltä (m)
    hoofSpot(i){ankles[i].updateWorldMatrix(true,false);const p=group.worldToLocal(hoofPoint.setFromMatrixPosition(ankles[i].matrixWorld));return [p.x*B.scale,p.z*B.scale];},
    get bodyCenter(){return B.scale*height*(rig.Body.position.y-.1);},
    riderFocus:B.scale*height*1.68+B.riderK*.685,
    dispose(){mesh.skeleton.dispose();group.traverse(o=>o.geometry?.dispose());reins?.mesh.material.dispose();carrier?.dispose();},
  };
}
